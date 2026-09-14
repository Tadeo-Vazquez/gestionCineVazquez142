import { DecimalPipe } from '@angular/common';
import { Component, OnDestroy, OnInit, computed, inject, signal } from '@angular/core';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { RealtimeChannel } from '@supabase/supabase-js';
import { Butaca, ButacaOcupada } from '../../../core/models/butaca.interface';
import { Funcion as FuncionModel } from '../../../core/models/funcion.interface';
import { Auth } from '../../../core/services/auth';
import { ButacaService } from '../../../core/services/butaca';
import { Funcion } from '../../../core/services/funcion';

interface FilaMapa {
  clave: string;
  etiqueta: string;
  columnas: Butaca[][];
  tipo: 'estandar' | 'adaptada' | 'vip';
}

@Component({
  imports: [DecimalPipe, RouterLink],
  selector: 'app-seleccion-butacas',
  styleUrl: './seleccion-butacas.css',
  templateUrl: './seleccion-butacas.html',
})
export class SeleccionButacas implements OnInit, OnDestroy {
	// Los computed recalculan mapa, selección y total cuando cambian los signals base.
  readonly funcion = signal<FuncionModel | null>(null);
  readonly butacas = signal<Butaca[]>([]);
  readonly bloqueos = signal<ButacaOcupada[]>([]);
  readonly seleccionadas = signal<number[]>([]);
  readonly cargando = signal(true);
  readonly guardando = signal(false);
  readonly error = signal('');
  readonly aviso = signal('');
  readonly peliculaId = signal('');
  readonly filas = computed(() => this.construirMapa(this.butacas()));
  readonly butacasSeleccionadas = computed(() =>
    this.butacas().filter((butaca) => this.seleccionadas().includes(butaca.id)),
  );
  readonly total = computed(() => this.butacasSeleccionadas().reduce(
    (total, butaca) => total + this.precioDe(butaca), 0,
  ));
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly funcionService = inject(Funcion);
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
      const [butacas, bloqueos] = await Promise.all([
		// Se cargan en paralelo el mapa físico y las reservas temporales actuales.
        this.butacaService.listarPorSala(funcion.sala_id),
        this.butacaService.listarBloqueosVigentes(this.funcionId),
      ]);
      this.funcion.set(funcion);
      this.butacas.set(butacas);
      this.bloqueos.set(bloqueos);
      this.seleccionadas.set(
        bloqueos
          .filter((bloqueo) => this.butacaService.esMiBloqueo(bloqueo))
          .map((bloqueo) => bloqueo.butaca_id)
          .filter((id): id is number => id !== null),
      );
      this.canal = this.butacaService.suscribir(this.funcionId, (cambio, evento) => {
        this.actualizarBloqueo(cambio, evento);
      });
    } catch {
      this.error.set('No pudimos cargar el mapa de butacas. Intentá nuevamente.');
    } finally {
      this.cargando.set(false);
    }
  }

  ngOnDestroy(): void {
	// Siempre se libera la suscripción realtime al salir de la pantalla.
    if (this.canal) this.butacaService.destruirSuscripcion();
  }

  estadoDe(butaca: Butaca): 'disponible' | 'seleccionada' | 'bloqueada' {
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
        await this.butacaService.bloquear(this.funcionId, butaca.id, usuario);
        this.seleccionadas.update((ids) => [...ids, butaca.id]);
      }
    } catch {
      this.aviso.set('No se pudo actualizar la reserva. Verificá los permisos DELETE de Supabase.');
      this.bloqueos.set(await this.butacaService.listarBloqueosVigentes(this.funcionId));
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
    // Las filas R, S y T representan butacas VIP con recargo del 50%.
    const esVip = butaca.tipo?.toLowerCase() === 'vip' || ['R', 'S', 'T'].includes(butaca.fila);
    return (this.funcion()?.precio_base ?? 0) * (esVip ? 1.5 : 1);
  }

  esVip(butaca: Butaca): boolean {
    return butaca.tipo?.toLowerCase() === 'vip' || ['R', 'S', 'T'].includes(butaca.fila);
  }

  esAdaptada(butaca: Butaca): boolean {
    return ['J', 'K'].includes(butaca.fila) || butaca.tipo?.toLowerCase() === 'adaptada';
  }

  private bloqueoDe(butacaId: number): ButacaOcupada | undefined {
    return this.bloqueos().find((bloqueo) => bloqueo.butaca_id === butacaId);
  }

  private actualizarBloqueo(cambio: ButacaOcupada, evento: string): void {
	// Replica en memoria el cambio recibido desde Supabase Realtime.
    if (evento === 'DELETE') {
      this.bloqueos.update((bloqueos) => bloqueos.filter((bloqueo) => bloqueo.id !== cambio.id));
      if (this.butacaService.esMiBloqueo(cambio) && cambio.butaca_id !== null) {
        this.seleccionadas.update((ids) => ids.filter((id) => id !== cambio.butaca_id));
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

  private construirMapa(butacas: Butaca[]): FilaMapa[] {
	// Agrupa las butacas por fila y las separa en las tres columnas visuales.
    const filas = new Map<string, Butaca[]>();
    for (const butaca of butacas) {
      const clave = ['J', 'K'].includes(butaca.fila) ? 'JK' : butaca.fila;
      filas.set(clave, [...(filas.get(clave) ?? []), butaca]);
    }
    return [...filas.entries()]
      .sort(([a], [b]) => this.ordenFila(a) - this.ordenFila(b))
      .map(([clave, asientos]) => ({
        clave,
        etiqueta: clave === 'JK' ? 'J-K' : clave,
        columnas: [1, 2, 3].map((columna) => asientos
          .filter((butaca) => butaca.columna === columna)
          .sort((a, b) => a.numero_asiento - b.numero_asiento)),
        tipo: (clave === 'JK' ? 'adaptada' : ['R', 'S', 'T'].includes(clave) ? 'vip' : 'estandar') as FilaMapa['tipo'],
      }));
  }

  private ordenFila(fila: string): number {
    return fila === 'JK' ? 9 : fila.charCodeAt(0) - 65;
  }
}
