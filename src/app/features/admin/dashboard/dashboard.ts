import { AfterViewInit, Component, ElementRef, OnDestroy, OnInit, ViewChild, computed, inject, signal } from '@angular/core';
import { DecimalPipe } from '@angular/common';
import { RouterLink } from '@angular/router';
import type { Chart as ChartInstance, ChartConfiguration } from 'chart.js';
import { AdminHeading } from '../../../shared/admin/admin-heading';
import { AccesoRapido } from '../../../core/models/acceso-rapido.interface';
import { AccesoRapidoService } from '../../../core/services/acceso-rapido';
import { CandyBarService } from '../../../core/services/candy-bar';
import { PeliculaService } from '../../../core/services/pelicula';
import { ReporteService } from '../../../core/services/reporte';
import { ConfirmModal } from '../../../shared/modals/confirm-modal/confirm-modal';

type Rango = 'semana' | 'mes';

// Panel principal de administración: KPIs de hoy, rankings de películas/candy
// (gráficos de barras con Chart.js) y accesos rápidos configurables.
@Component({
  imports: [AdminHeading, RouterLink, DecimalPipe, ConfirmModal],
  selector: 'app-dashboard',
  styleUrls: ['../../../shared/admin/admin-shared.css', './dashboard.css'],
  templateUrl: './dashboard.html',
})
export class Dashboard implements OnInit, AfterViewInit, OnDestroy {
  @ViewChild('peliculasCanvas') private peliculasCanvas!: ElementRef<HTMLCanvasElement>;
  @ViewChild('candyCanvas') private candyCanvas!: ElementRef<HTMLCanvasElement>;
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
  private peliculasChart?: ChartInstance;
  private candyChart?: ChartInstance;
  private destruido = false;
  readonly accesosActivos = computed(() => this.accesosRapidos().filter((acceso) => acceso.activo));

  constructor(
    private readonly peliculaService: PeliculaService,
    private readonly candyBarService: CandyBarService,
    private readonly reporteService: ReporteService,
  ) {}

  /** Carga indicadores, rankings y accesos rápidos cuando se abre el panel. */
  ngOnInit(): void {
    this.cargar();
  }

  /** Inicializa los gráficos cuando el template ya tiene disponibles sus canvas. */
  ngAfterViewInit(): void {
    void this.inicializarGraficos();
  }

  /** Libera los gráficos al salir para evitar mantener recursos de Chart.js. */
  ngOnDestroy(): void {
    this.destruido = true;
    this.peliculasChart?.destroy();
    this.candyChart?.destroy();
  }

  /** Actualiza el rango de análisis y vuelve a solicitar los datos del dashboard. */
  cambiarRango(rango: Rango): void {
    this.rango.set(rango);
    this.cargar();
  }

  /** Muestra u oculta las opciones de edición de accesos rápidos. */
  alternarEditorAccesos(): void {
    this.editarAccesos.update((abierto) => !abierto);
  }

  /** Cambia el estado de un acceso rápido y sincroniza el resultado en la vista. */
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

  /** Consulta en paralelo los rankings, indicadores del día y accesos rápidos. */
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
      this.actualizarGraficos();
    }).finally(() => this.cargando.set(false));
  }

  // Carga Chart.js de forma perezosa (import dinámico) para no incluirlo en el
  // bundle inicial de toda la app, ya que solo se usa en esta pantalla.
  private async inicializarGraficos(): Promise<void> {
    const { default: Chart } = await import('chart.js/auto');
    if (this.destruido) return;

    this.peliculasChart = new Chart(this.peliculasCanvas.nativeElement, this.configuracionGrafico('Entradas vendidas', '#18252b'));
    this.candyChart = new Chart(this.candyCanvas.nativeElement, this.configuracionGrafico('Unidades vendidas', '#18252b'));
    this.actualizarGraficos();
  }

  // Configuración base de un gráfico de barras horizontal (mismo estilo para
  // el ranking de películas y el de candy bar, solo cambia la etiqueta).
  private configuracionGrafico(etiqueta: string, color: string): ChartConfiguration<'bar', number[], string> {
    return {
      type: 'bar',
      data: { labels: [], datasets: [{ label: etiqueta, data: [], backgroundColor: color, borderRadius: 3 }] },
      options: {
        indexAxis: 'y',
        responsive: true,
        maintainAspectRatio: false,
        plugins: { legend: { display: false } },
        scales: {
          x: { beginAtZero: true, ticks: { precision: 0 }, grid: { color: '#e5e8e5' } },
          y: { grid: { display: false } },
        },
      },
    };
  }

  // Vuelca los datos ya cargados (rankings) dentro de los gráficos existentes;
  // se llama tanto al cargar datos nuevos como al crear los gráficos por primera vez.
  private actualizarGraficos(): void {
    if (this.peliculasChart) {
      this.peliculasChart.data.labels = this.rankingPeliculas().map((fila) => fila.titulo);
      this.peliculasChart.data.datasets[0].data = this.rankingPeliculas().map((fila) => fila.entradas);
      this.peliculasChart.update();
    }

    if (this.candyChart) {
      this.candyChart.data.labels = this.rankingCandy().map((fila) => fila.nombre);
      this.candyChart.data.datasets[0].data = this.rankingCandy().map((fila) => fila.cantidad);
      this.candyChart.update();
    }
  }

  /** Calcula la fecha inicial según el rango semanal o mensual seleccionado. */
  private calcularDesde(): string {
    // Se envía una fecha ISO para que Supabase filtre ventas de la última semana
    // o del último mes sin duplicar la lógica en cada consulta.
    const fecha = new Date();
    if (this.rango() === 'semana') fecha.setDate(fecha.getDate() - 7);
    else fecha.setMonth(fecha.getMonth() - 1);
    return fecha.toISOString();
  }
}
