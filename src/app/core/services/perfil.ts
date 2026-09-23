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

      const { data: ventas, error: ventasError } = await this.supabase
        .from('ventas')
        .select('orden_id, pelicula_id, funcion_id, monto_total, vendida_en')
        .eq('user_id', user.id)
        .order('vendida_en', { ascending: false });
      if (ventasError) throw new Error(`No pudimos cargar tu historial: ${ventasError.message}`);
      const puntosGanados = Math.floor(
        (ventas ?? []).reduce((total, venta) => total + Number(venta.monto_total ?? 0), 0),
      );
      await this.cargarPeliculasVistas(ventas ?? [], user.id);
      await Promise.all([this.cargarCanjes(user.id), this.cargarCredito(user.id)]);
      this.puntos.set(
        Math.max(
          0,
          puntosGanados - this.canjes().reduce((total, canje) => total + canje.puntos, 0),
        ),
      );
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
        .from('resenas')
        .select('pelicula_id, calificacion, comentario')
        .eq('user_id', userId),
    ]);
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
            fechaFuncion: funcion?.fecha_hora_inicio ?? String(venta['vendida_en'] ?? ''),
            calificacion: resena?.calificacion ?? null,
            resena: resena?.comentario ?? null,
          };
        })
        .filter((item): item is PeliculaVista => Boolean(item)),
    );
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
    const { data } = await this.supabase
      .from('creditos')
      .select('*')
      .eq('user_id', userId)
      .order('created_at', { ascending: false });
    this.movimientosCredito.set(
      (data ?? []).map((item) => ({
        id: String(item.id),
        descripcion: String(item.descripcion ?? item.motivo ?? 'Crédito a favor'),
        monto: Number(item.monto ?? item.saldo ?? 0),
        fecha: String(item.created_at ?? item.fecha ?? ''),
      })),
    );
    this.saldoCredito.set(
      this.movimientosCredito().reduce((total, movimiento) => total + movimiento.monto, 0),
    );
  }
}
