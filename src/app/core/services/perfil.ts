import { Injectable, inject, signal } from '@angular/core';
import {
  DatosPerfilUsuario,
  CanjePuntos,
  MovimientoCredito,
  PeliculaVista,
} from '../models/perfil.interface';
import { Pelicula } from '../models/pelicula.interface';
import { Auth } from './auth';
import { Supabase } from './supabase';

@Injectable({ providedIn: 'root' })
export class PerfilService {
  readonly datos = signal<DatosPerfilUsuario | null>(null);
  readonly email = signal('');
  readonly peliculasVistas = signal<PeliculaVista[]>([]);
  readonly canjes = signal<CanjePuntos[]>([]);
  readonly movimientosCredito = signal<MovimientoCredito[]>([]);
  readonly puntos = signal(0);
  readonly saldoCredito = signal(0);
  readonly cargando = signal(false);
  readonly error = signal('');

  private readonly supabase = inject(Supabase).client;
  private readonly auth = inject(Auth);

  async obtenerPuntos(userId: string): Promise<number> {
    const { data: perfil, error } = await this.supabase
      .from('perfiles')
      .select('puntos')
      .eq('id', userId)
      .single();
    if (error) throw new Error(`No se pudieron consultar los puntos: ${error.message}`);

    return Number(perfil.puntos ?? 0);
  }

  async obtenerSaldoCredito(userId: string): Promise<number> {
    const { data: perfil, error } = await this.supabase
      .from('perfiles')
      .select('saldo_credito')
      .eq('id', userId)
      .single();
    if (error) throw new Error(`No se pudo consultar el saldo de crédito: ${error.message}`);

    return Number(perfil.saldo_credito ?? 0);
  }

  async procesarPuntosCompra(
    userId: string,
    montoPagado: number,
    puntosCanjeados: number,
    creditoUsado = 0,
  ): Promise<{ sumados: number; total: number }> {
    const { data: perfil, error: perfilError } = await this.supabase
      .from('perfiles')
      .select('puntos, saldo_credito')
      .eq('id', userId)
      .single();
    if (perfilError) throw new Error(`No se pudieron consultar los saldos: ${perfilError.message}`);

    const saldoActual = Number(perfil.puntos ?? 0);
    const saldoCreditoActual = Number(perfil.saldo_credito ?? 0);
    const puntosAGastar = Math.max(0, Math.floor(puntosCanjeados));
    const creditoAGastar = Math.max(0, Math.round(creditoUsado * 100) / 100);
    if (puntosAGastar > saldoActual) {
      throw new Error('No tenés puntos suficientes para realizar este canje.');
    }
    if (creditoAGastar > saldoCreditoActual) {
      throw new Error('No tenés crédito suficiente para realizar este canje.');
    }

    const puntosASumar = Math.floor(montoPagado);
    const puntosTotales = saldoActual - puntosAGastar + puntosASumar;
    const { data: perfilActualizado, error } = await this.supabase
      .from('perfiles')
      .update({
        puntos: puntosTotales,
        saldo_credito: Math.round((saldoCreditoActual - creditoAGastar) * 100) / 100,
      })
      .eq('id', userId)
      .select('puntos, saldo_credito')
      .single();
    if (error) throw new Error(`No se pudieron actualizar los puntos: ${error.message}`);

    const total = Number(perfilActualizado.puntos ?? puntosTotales);
    this.puntos.set(total);
    this.saldoCredito.set(Number(perfilActualizado.saldo_credito ?? 0));
    return { sumados: puntosASumar, total };
  }

  async sumarPuntos(userId: string, monto: number): Promise<{ sumados: number; total: number }> {
    const puntosASumar = Math.floor(monto);
    if (puntosASumar <= 0) return { sumados: 0, total: 0 };

    const { data: perfil, error: perfilError } = await this.supabase
      .from('perfiles')
      .select('puntos')
      .eq('id', userId)
      .single();
    if (perfilError) throw new Error(`No se pudieron acreditar los puntos: ${perfilError.message}`);

    const puntosTotales = Number(perfil.puntos ?? 0) + puntosASumar;
    const { data: perfilActualizado, error } = await this.supabase
      .from('perfiles')
      .update({ puntos: puntosTotales })
      .eq('id', userId)
      .select('puntos')
      .single();
    if (error) throw new Error(`No se pudieron acreditar los puntos: ${error.message}`);

    const total = Number(perfilActualizado.puntos ?? puntosTotales);
    this.puntos.set(total);
    return { sumados: puntosASumar, total };
  }

  async cargar(): Promise<void> {
    if (this.cargando()) return;
    this.cargando.set(true);
    this.error.set('');
    try {
      const user = await this.auth.getUser();
      if (!user) throw new Error('No encontramos tu sesión.');
      this.email.set(user.email ?? '');
      const metadata = (user.user_metadata?.['perfil'] ??
        user.user_metadata ??
        {}) as Partial<DatosPerfilUsuario>;
      this.datos.set({
        nombre: metadata.nombre ?? '',
        apellido: metadata.apellido ?? '',
        fecha_nacimiento: metadata.fecha_nacimiento ?? '',
        tipo_sangre: metadata.tipo_sangre ?? '',
        color_ojos: metadata.color_ojos ?? '',
        dias_vacaciones: Number(metadata.dias_vacaciones ?? 0),
      });
      this.puntos.set(await this.obtenerPuntos(user.id));

      const { data: ventas, error: ventasError } = await this.supabase
        .from('ventas')
        .select('orden_id, pelicula_id, funcion_id, monto_entradas, usada, reembolsada, vendida_en')
        .eq('user_id', user.id)
        .order('vendida_en', { ascending: false });
      if (ventasError) throw new Error(`No pudimos cargar tu historial: ${ventasError.message}`);
      await this.cargarPeliculasVistas(ventas ?? [], user.id);
      await Promise.all([this.cargarCanjes(user.id), this.cargarCredito(user.id)]);
    } catch (error) {
      this.error.set(error instanceof Error ? error.message : 'No pudimos cargar tu perfil.');
    } finally {
      this.cargando.set(false);
    }
  }

  private async cargarPeliculasVistas(
    ventas: Array<Record<string, unknown>>,
    userId: string,
  ): Promise<void> {
    const peliculaIds = [
      ...new Set(ventas.map((venta) => String(venta['pelicula_id'] ?? '')).filter(Boolean)),
    ];
    if (!peliculaIds.length) return;
    const funcionIds = [
      ...new Set(ventas.map((venta) => String(venta['funcion_id'] ?? '')).filter(Boolean)),
    ];
    const [{ data: peliculas }, { data: funciones }, resenas] = await Promise.all([
      this.supabase.from('peliculas').select('*').in('id', peliculaIds),
      funcionIds.length
        ? this.supabase.from('funciones').select('id, fecha_hora_inicio').in('id', funcionIds)
        : Promise.resolve({ data: [] }),
      this.supabase
        .from('reviews')
        .select('pelicula_id, calificacion, comentario')
        .eq('user_id', userId),
    ]);
    if (resenas.error) throw new Error(`No se pudieron cargar tus reseñas: ${resenas.error.message}`);
    const resenasData = resenas.data ?? [];
    this.peliculasVistas.set(
      ventas
        .map((venta) => {
          const pelicula = (peliculas ?? []).find(
            (item) => String(item.id) === String(venta['pelicula_id']),
          ) as Pelicula | undefined;
          if (!pelicula) return null;
          const funcion = (funciones ?? []).find(
            (item) => String(item.id) === String(venta['funcion_id']),
          );
          const resena = resenasData.find(
            (item) => String(item.pelicula_id) === String(venta['pelicula_id']),
          );
          return {
            pelicula,
            ordenId: String(venta['orden_id']),
            fechaFuncion: funcion?.fecha_hora_inicio ?? null,
            montoDevolucion: Number(venta['monto_entradas'] ?? 0),
            usada: Boolean(venta['usada']),
            reembolsada: Boolean(venta['reembolsada']),
            calificacion: resena?.calificacion ?? null,
            resena: resena?.comentario ?? null,
          };
        })
        .filter((item): item is PeliculaVista => Boolean(item)),
    );
  }

  async guardarResena(peliculaId: string, calificacion: number, comentario: string): Promise<void> {
    const user = await this.auth.getUser();
    if (!user) throw new Error('Iniciá sesión para calificar una película.');
    if (!Number.isInteger(calificacion) || calificacion < 1 || calificacion > 5) {
      throw new Error('La calificación debe ser de una a cinco estrellas.');
    }

    const { error } = await this.supabase
      .from('reviews')
      .upsert({
        pelicula_id: peliculaId,
        user_id: user.id,
        calificacion,
        comentario: comentario.trim() || null,
      }, { onConflict: 'pelicula_id,user_id' });

    if (error) throw new Error(`No se pudo guardar tu reseña: ${error.message}`);

    this.peliculasVistas.update((vistas) => vistas.map((vista) => vista.pelicula.id === peliculaId
      ? { ...vista, calificacion, resena: comentario.trim() || null }
      : vista));
  }

  async solicitarDevolucion(ordenId: string): Promise<number> {
    const { data, error } = await this.supabase.rpc('devolver_venta_antes_funcion', {
      p_orden_id: ordenId,
    });
    if (error) throw new Error(`No se pudo procesar la devolución: ${error.message}`);

    const monto = Number(data);
    this.peliculasVistas.update((vistas) => vistas.map((vista) => vista.ordenId === ordenId
      ? { ...vista, reembolsada: true }
      : vista));
    this.saldoCredito.update((saldo) => saldo + monto);
    return monto;
  }

  private async cargarCanjes(userId: string): Promise<void> {
    const { data } = await this.supabase
      .from('canjes')
      .select('*')
      .eq('user_id', userId)
      .order('created_at', { ascending: false });
    this.canjes.set(
      (data ?? []).map((item) => ({
        id: String(item.id),
        descripcion: String(item.descripcion ?? item.nombre ?? 'Canje de puntos'),
        puntos: Number(item.puntos ?? item.costo_puntos ?? 0),
        fecha: String(item.created_at ?? item.fecha ?? ''),
      })),
    );
  }

  private async cargarCredito(userId: string): Promise<void> {
    const [{ data: movimientos, error }, { data: perfil, error: perfilError }] = await Promise.all([
      this.supabase
        .from('creditos')
        .select('id, descripcion, monto, created_at')
        .eq('user_id', userId)
        .order('created_at', { ascending: false }),
      this.supabase
        .from('perfiles')
        .select('saldo_credito')
        .eq('id', userId)
        .single(),
    ]);
    if (error) throw new Error(`No se pudieron cargar los movimientos de crédito: ${error.message}`);
    if (perfilError) throw new Error(`No se pudo consultar el saldo a favor: ${perfilError.message}`);

    this.movimientosCredito.set((movimientos ?? []).map((item) => ({
      id: String(item.id),
      descripcion: String(item.descripcion),
      monto: Number(item.monto),
      fecha: String(item.created_at),
    })));
    this.saldoCredito.set(Number(perfil.saldo_credito ?? 0));
  }
}
