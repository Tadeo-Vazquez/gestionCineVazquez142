import { DecimalPipe } from '@angular/common';
import { Component, OnDestroy, OnInit, computed, inject, signal } from '@angular/core';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { RealtimeChannel } from '@supabase/supabase-js';
import { Butaca, ButacaOcupada } from '../../../core/models/butaca.interface';
import { Pelicula as PeliculaModel } from '../../../core/models/pelicula.interface';
import { calcularPrecioButaca, construirMapaButacas, esButacaAdaptada, esButacaVip } from '../../../core/utils/butaca';
import { esPreventaVigente, obtenerPrecioBaseEntrada } from '../../../core/utils/precio-entrada';
import { Funcion as FuncionModel } from '../../../core/models/funcion.interface';
import { Auth } from '../../../core/services/auth';
import { ButacaService } from '../../../core/services/butaca';
import { Funcion } from '../../../core/services/funcion';
import { Pelicula as PeliculaService } from '../../../core/services/pelicula';
import { ConfirmModal } from '../../../shared/modals/confirm-modal/confirm-modal';

// Mapa interactivo de butacas para una función: muestra disponibilidad en tiempo real
// (Realtime de Supabase) y bloquea temporalmente los asientos que el usuario va eligiendo.
@Component({
  imports: [DecimalPipe, RouterLink, ConfirmModal],
  selector: 'app-seleccion-butacas',
  styleUrl: './seleccion-butacas.css',
  templateUrl: './seleccion-butacas.html',
})
export class SeleccionButacas implements OnInit, OnDestroy {
	// Los computed recalculan mapa, selección y total cuando cambian los signals base.
  readonly funcion = signal<FuncionModel | null>(null);
  readonly pelicula = signal<PeliculaModel | null>(null);
  readonly butacas = signal<Butaca[]>([]);
  readonly bloqueos = signal<ButacaOcupada[]>([]);
  readonly butacasVendidas = signal<Set<string>>(new Set());
  readonly seleccionadas = signal<number[]>([]);
  readonly cargando = signal(true);
  readonly guardando = signal(false);
  readonly error = signal('');
  readonly aviso = signal('');
  readonly peliculaId = signal('');
  readonly filas = computed(() => construirMapaButacas(this.butacas()));
  readonly butacasSeleccionadas = computed(() =>
    this.butacas().filter((butaca) => this.seleccionadas().includes(butaca.id)),
  );
  readonly total = computed(() => this.butacasSeleccionadas().reduce(
    (total, butaca) => total + this.precioDe(butaca), 0,
  ));
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly funcionService = inject(Funcion);
  private readonly peliculaService = inject(PeliculaService);
  private readonly butacaService = inject(ButacaService);
  private readonly auth = inject(Auth);
  private canal: RealtimeChannel | null = null;
  private funcionId = '';

  async ngOnInit(): Promise<void> {
	// La película viene como parámetro de ruta y la función como query param.
    this.peliculaId.set(this.route.snapshot.paramMap.get('id') ?? '');
    this.funcionId = this.route.snapshot.queryParamMap.get('funcionId') ?? '';
    if (!this.funcionId) {
      this.error.set('No encontramos la función seleccionada.');
      this.cargando.set(false);
      return;
    }

    try {
      const funcion = await this.funcionService.obtenerPorId(this.funcionId);
      if (funcion.sala_id === null) throw new Error('La función no tiene una sala asignada.');
      const [butacas, bloqueos, pelicula, vendidas] = await Promise.all([
		// Se cargan en paralelo el mapa físico y las reservas temporales actuales.
        this.butacaService.listarPorSala(funcion.sala_id),
        this.butacaService.listarBloqueosVigentes(this.funcionId),
        this.peliculaService.obtenerPorId(funcion.pelicula_id),
        this.butacaService.listarButacasVendidas(this.funcionId),
      ]);
      this.funcion.set(funcion);
      this.butacas.set(butacas);
      this.bloqueos.set(bloqueos);
      this.pelicula.set(pelicula);
      const vendidasSet = new Set(vendidas);
      this.butacasVendidas.set(vendidasSet);
      const idsVendidos = new Set(
        butacas
          .filter((butaca) => vendidasSet.has(`${butaca.fila}${butaca.numero_asiento}`))
          .map((butaca) => butaca.id),
      );
      this.seleccionadas.set(
        bloqueos
          .filter((bloqueo) =>
            this.butacaService.esMiBloqueo(bloqueo) &&
            bloqueo.butaca_id !== null &&
            !idsVendidos.has(bloqueo.butaca_id),
          )
          .map((bloqueo) => bloqueo.butaca_id)
          .filter((id): id is number => id !== null),
      );
      this.canal = this.butacaService.suscribir(this.funcionId, (cambio, evento) => {
        this.actualizarBloqueo(cambio, evento);
      });
    } catch (error) {
      this.error.set(error instanceof Error ? error.message : 'No pudimos cargar el mapa de butacas. Intentá nuevamente.');
    } finally {
      this.cargando.set(false);
    }
  }

  ngOnDestroy(): void {
	// Siempre se libera la suscripción realtime al salir de la pantalla.
    if (this.canal) this.butacaService.destruirSuscripcion();
  }

  // 'bloqueada' = otra sesión la tiene tomada; 'seleccionada' = la tomé yo (en
  // sessionStorage o en el estado local); 'disponible' = nadie la tiene reservada.
  estadoDe(butaca: Butaca): 'disponible' | 'seleccionada' | 'bloqueada' {
    if (this.butacasVendidas().has(`${butaca.fila}${butaca.numero_asiento}`)) return 'bloqueada';
    const bloqueo = this.bloqueoDe(butaca.id);
    if (bloqueo) {
      return this.butacaService.esMiBloqueo(bloqueo) ? 'seleccionada' : 'bloqueada';
    }
    if (this.seleccionadas().includes(butaca.id)) return 'seleccionada';
    return 'disponible';
  }

  async alternar(butaca: Butaca): Promise<void> {
    const estado = this.estadoDe(butaca);
    if (this.guardando() || estado === 'bloqueada') return;
    this.guardando.set(true);
    this.aviso.set('');
    try {
		// Una butaca seleccionada se libera; una disponible se bloquea por cinco minutos.
      const bloqueo = this.bloqueoDe(butaca.id);
      if (estado === 'seleccionada') {
        if (!bloqueo) throw new Error('No encontramos el bloqueo de la butaca seleccionada.');
        await this.butacaService.liberar(bloqueo.id);
        this.seleccionadas.update((ids) => ids.filter((id) => id !== butaca.id));
        this.bloqueos.update((bloqueos) => bloqueos.filter((item) => item.butaca_id !== butaca.id));
      } else if (!bloqueo) {
        const usuario = this.auth.currentUser()?.id ?? (await this.auth.getUser())?.id ?? null;
        const nuevoBloqueo = await this.butacaService.bloquear(this.funcionId, butaca.id, usuario);
        this.bloqueos.update((bloqueos) => [
          ...bloqueos.filter((actual) => actual.butaca_id !== butaca.id),
          nuevoBloqueo,
        ]);
        this.seleccionadas.update((ids) => ids.includes(butaca.id) ? ids : [...ids, butaca.id]);
      }
    } catch (error) {
      const mensaje = error instanceof Error ? error.message : 'No se pudo actualizar la reserva.';
      this.aviso.set(mensaje);
      try {
        this.bloqueos.set(await this.butacaService.listarBloqueosVigentes(this.funcionId));
      } catch (errorActualizacion) {
        const detalle = errorActualizacion instanceof Error
          ? errorActualizacion.message
          : 'No se pudo actualizar la disponibilidad de butacas.';
        this.aviso.set(`${mensaje} ${detalle}`);
      }
    } finally {
      this.guardando.set(false);
    }
  }

  continuar(): void {
    if (!this.seleccionadas().length) return;
    // Los ids seleccionados se pasan al checkout separados por comas.
    this.router.navigate(['/compras', this.route.snapshot.paramMap.get('id'), 'checkout'], {
      queryParams: { funcionId: this.funcionId, butacas: this.seleccionadas().join(',') },
    });
  }

  precioDe(butaca: Butaca): number {
    const precioBase = obtenerPrecioBaseEntrada(this.funcion()?.precio_base ?? 0, this.pelicula());
    return calcularPrecioButaca(precioBase, butaca);
  }

  esPreventa(): boolean {
    return esPreventaVigente(this.pelicula());
  }

  esVip(butaca: Butaca): boolean {
    return esButacaVip(butaca);
  }

  esAdaptada(butaca: Butaca): boolean {
    return esButacaAdaptada(butaca);
  }

  private bloqueoDe(butacaId: number): ButacaOcupada | undefined {
    return this.bloqueos().find((bloqueo) => bloqueo.butaca_id === butacaId);
  }

  private actualizarBloqueo(cambio: ButacaOcupada, evento: string): void {
	// Replica en memoria el cambio recibido desde Supabase Realtime.
    if (evento === 'DELETE') {
      const bloqueoEliminado = this.bloqueos().find((bloqueo) => bloqueo.id === cambio.id);
      const butacaId = cambio.butaca_id ?? bloqueoEliminado?.butaca_id;
      this.bloqueos.update((bloqueos) => bloqueos.filter((bloqueo) => bloqueo.id !== cambio.id));
      if (bloqueoEliminado && this.butacaService.esMiBloqueo(bloqueoEliminado) && butacaId !== null && butacaId !== undefined) {
        this.seleccionadas.update((ids) => ids.filter((id) => id !== butacaId));
      }
      return;
    }
    this.bloqueos.update((bloqueos) => [
      ...bloqueos.filter((bloqueo) => bloqueo.id !== cambio.id && bloqueo.butaca_id !== cambio.butaca_id),
      cambio,
    ]);
    if (cambio.butaca_id !== null) {
      if (this.butacaService.esMiBloqueo(cambio)) {
        this.seleccionadas.update((ids) => ids.includes(cambio.butaca_id!) ? ids : [...ids, cambio.butaca_id!]);
      } else {
        this.seleccionadas.update((ids) => ids.filter((id) => id !== cambio.butaca_id));
      }
    }
  }

}
