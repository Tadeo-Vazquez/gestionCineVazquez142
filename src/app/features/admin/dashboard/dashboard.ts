import { Component, OnInit, computed, signal } from '@angular/core';
import { DecimalPipe } from '@angular/common';
import { RouterLink } from '@angular/router';
import { AdminNav } from '../../../shared/admin/admin-nav';
import { CandyBarService } from '../../../core/services/candy-bar';
import { PeliculaService } from '../../../core/services/pelicula';
import { ReporteService } from '../../../core/services/reporte';

type Rango = 'semana' | 'mes';

@Component({
  imports: [AdminNav, RouterLink, DecimalPipe],
  selector: 'app-dashboard',
  styleUrls: ['../../../shared/admin/admin-shared.css', './dashboard.css'],
  templateUrl: './dashboard.html',
})
export class Dashboard implements OnInit {
  readonly rango = signal<Rango>('semana');
  readonly cargando = signal(true);
  readonly rankingPeliculas = signal<{ pelicula_id: string; titulo: string; entradas: number }[]>([]);
  readonly rankingCandy = signal<{ nombre: string; cantidad: number }[]>([]);
  readonly kpiHoy = signal({ entradas: 0, facturacion: 0 });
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

  private cargar(): void {
    this.cargando.set(true);
    const desde = this.calcularDesde();
    const hoy = new Date().toISOString().slice(0, 10);

    Promise.all([
      this.peliculaService.obtenerRankingVentas(desde),
      this.candyBarService.obtenerMasVendidos(desde),
      this.reporteService.obtenerFacturacionDiaria(hoy, hoy),
    ]).then(([peliculas, candy, hoyReporte]) => {
      this.rankingPeliculas.set(peliculas.slice(0, 6));
      this.rankingCandy.set(candy.slice(0, 6));
      const totalHoy = hoyReporte[0];
      this.kpiHoy.set({
        entradas: totalHoy?.entradasVendidas ?? 0,
        facturacion: totalHoy?.facturacionTotal ?? 0,
      });
    }).finally(() => this.cargando.set(false));
  }

  private calcularDesde(): string {
    const fecha = new Date();
    if (this.rango() === 'semana') fecha.setDate(fecha.getDate() - 7);
    else fecha.setMonth(fecha.getMonth() - 1);
    return fecha.toISOString();
  }
}
