import { Component, OnInit, signal } from '@angular/core';
import { DecimalPipe } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { AdminHeading } from '../../../shared/admin/admin-heading';
import { ReporteDiario, ReporteService } from '../../../core/services/reporte';
import { convertirFecha, formatearFecha } from '../../../shared/utils/fecha-format';

@Component({
  imports: [FormsModule, DecimalPipe, AdminHeading],
  selector: 'app-reportes',
  styleUrls: ['../../../shared/admin/admin-shared.css', './reportes.css'],
  templateUrl: './reportes.html',
})
export class Reportes implements OnInit {
  readonly reportes = signal<ReporteDiario[]>([]);
  readonly cargando = signal(false);
  readonly error = signal('');
  desde = new Date().toISOString().slice(0, 10);
  hasta = new Date().toISOString().slice(0, 10);
  desdeInput = formatearFecha(this.desde.split('-').reverse().join(''));
  hastaInput = formatearFecha(this.hasta.split('-').reverse().join(''));
  constructor(private readonly reporteService: ReporteService) {}
  /** Consulta el reporte con las fechas iniciales al abrir la pantalla. */
  ngOnInit(): void {
    this.consultar();
  }
  /** Convierte las fechas ingresadas y solicita la facturación del período indicado. */
  consultar(): void {
    this.desde = convertirFecha(this.desdeInput) ?? '';
    this.hasta = convertirFecha(this.hastaInput) ?? '';
    if (!this.desde || !this.hasta) {
      this.error.set('Ingresá fechas válidas con formato DD / MM / AAAA.');
      return;
    }
    this.cargando.set(true);
    this.reporteService
      .obtenerFacturacionDiaria(this.desde, this.hasta)
      .then(
        (datos) => this.reportes.set(datos),
        () => this.error.set('No se pudo cargar el reporte.'),
      )
      .finally(() => this.cargando.set(false));
  }

  /** Da formato DD / MM / AAAA al valor que se está escribiendo en uno de los campos. */
  formatearFecha(campo: 'desde' | 'hasta', event: Event): void {
    const value = formatearFecha((event.target as HTMLInputElement).value);
    if (campo === 'desde') this.desdeInput = value;
    else this.hastaInput = value;
  }

  /** Establece como período los últimos días indicados y vuelve a consultar el reporte. */
  periodo(dias: number): void {
    const fecha = new Date();
    fecha.setDate(fecha.getDate() - dias);
    this.desde = fecha.toISOString().slice(0, 10);
    this.hasta = new Date().toISOString().slice(0, 10);
    this.desdeInput = formatearFecha(this.desde.split('-').reverse().join(''));
    this.hastaInput = formatearFecha(this.hasta.split('-').reverse().join(''));
    this.consultar();
  }

  /** Exporta los datos del reporte actual como PDF. */
  exportarPdf(): void {
    this.reporteService.exportarPdf(this.reportes(), this.desde, this.hasta);
  }

  /** Exporta los datos del reporte actual como hoja de cálculo Excel. */
  exportarExcel(): void {
    this.reporteService.exportarExcel(this.reportes(), this.desde, this.hasta);
  }
  
  /** Suma los valores de la columna indicada en todas las filas del reporte. */
  total(campo: 'entradasVendidas' | 'facturacionTotal'): number {
    return this.reportes().reduce((total, fila) => total + fila[campo], 0);
  }
}
