import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { DecimalPipe } from '@angular/common';
import { RouterLink } from '@angular/router';
import { AdminHeading } from '../../../shared/admin/admin-heading';
import { AccesoRapido } from '../../../core/models/acceso-rapido.interface';
import { AccesoRapidoService } from '../../../core/services/acceso-rapido';
import { CandyBarService } from '../../../core/services/candy-bar';
import { PeliculaService } from '../../../core/services/pelicula';
import { ReporteService } from '../../../core/services/reporte';
import { ConfirmModal } from '../../../shared/modals/confirm-modal/confirm-modal';

type Rango = 'semana' | 'mes';

@Component({
  imports: [AdminHeading, RouterLink, DecimalPipe, ConfirmModal],
  selector: 'app-dashboard',
  styleUrls: ['../../../shared/admin/admin-shared.css', './dashboard.css'],
  templateUrl: './dashboard.html',
})
export class Dashboard implements OnInit {
  private readonly accesoRapidoService = inject(AccesoRapidoService);
  readonly rango = signal<Rango>('semana');
  readonly cargando = signal(true);
  readonly rankingPeliculas = signal<{ pelicula_id: string; titulo: string; entradas: number }[]>([]);
  readonly rankingCandy = signal<{ nombre: string; cantidad: number }[]>([]);
  readonly kpiHoy = signal({ entradas: 0, facturacion: 0 });
  readonly accesosRapidos = signal<AccesoRapido[]>([]);
  readonly editarAccesos = signal(false);
  readonly actualizandoAcceso = signal('');
  readonly errorAccesos = signal('');
  readonly accesosActivos = computed(() => this.accesosRapidos().filter((acceso) => acceso.activo));
  readonly maxEntradas = computed(() => Math.max(1, ...this.rankingPeliculas().map((fila) => fila.entradas)));
  readonly maxCandy = computed(() => Math.max(1, ...this.rankingCandy().map((fila) => fila.cantidad)));

  constructor(
    private readonly peliculaService: PeliculaService,
    private readonly candyBarService: CandyBarService,
    private readonly reporteService: ReporteService,
  ) {}

  ngOnInit(): void {
    this.cargar();
  }

  cambiarRango(rango: Rango): void {
    this.rango.set(rango);
    this.cargar();
  }

  alternarEditorAccesos(): void {
    this.editarAccesos.update((abierto) => !abierto);
  }

  alternarAcceso(acceso: AccesoRapido): void {
    const activo = !acceso.activo;
    this.actualizandoAcceso.set(acceso.id);
    this.errorAccesos.set('');
    this.accesoRapidoService.alternarActivo(acceso.id, activo).then(() => {
      this.accesosRapidos.update((accesos) =>
        accesos.map((item) => item.id === acceso.id ? { ...item, activo } : item),
      );
    }, () => this.errorAccesos.set('No se pudo actualizar el acceso rápido.'))
      .finally(() => this.actualizandoAcceso.set(''));
  }

  private cargar(): void {
    this.cargando.set(true);
    const desde = this.calcularDesde();
    const hoy = new Date().toISOString().slice(0, 10);

    // Los indicadores se consultan en paralelo para reducir el tiempo de carga;
    // el rango elegido afecta los rankings y la facturación diaria siempre usa hoy.
    Promise.all([
      this.peliculaService.obtenerRankingVentas(desde),
      this.candyBarService.obtenerMasVendidos(desde),
      this.reporteService.obtenerFacturacionDiaria(hoy, hoy),
      this.accesoRapidoService.listar(),
    ]).then(([peliculas, candy, hoyReporte, accesos]) => {
      this.rankingPeliculas.set(peliculas.slice(0, 6));
      this.rankingCandy.set(candy.slice(0, 6));
      const totalHoy = hoyReporte[0];
      this.kpiHoy.set({
        entradas: totalHoy?.entradasVendidas ?? 0,
        facturacion: totalHoy?.facturacionTotal ?? 0,
      });
      this.accesosRapidos.set(accesos);
    }).finally(() => this.cargando.set(false));
  }

  private calcularDesde(): string {
    // Se envía una fecha ISO para que Supabase filtre ventas de la última semana
    // o del último mes sin duplicar la lógica en cada consulta.
    const fecha = new Date();
    if (this.rango() === 'semana') fecha.setDate(fecha.getDate() - 7);
    else fecha.setMonth(fecha.getMonth() - 1);
    return fecha.toISOString();
  }
}
