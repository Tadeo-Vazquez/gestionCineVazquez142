import { Component, OnInit, signal } from '@angular/core';
import { DecimalPipe } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { AdminNav } from '../../../shared/admin/admin-nav';
import { ReporteDiario, ReporteService } from '../../../core/services/reporte';

@Component({
  imports: [FormsModule, DecimalPipe, AdminNav],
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
  constructor(private readonly reporteService: ReporteService) {}
  ngOnInit(): void { this.consultar(); }
  consultar(): void { this.cargando.set(true); this.reporteService.obtenerFacturacionDiaria(this.desde, this.hasta).then((datos) => this.reportes.set(datos), () => this.error.set('No se pudo cargar el reporte.')).finally(() => this.cargando.set(false)); }
  periodo(dias: number): void { const fecha = new Date(); fecha.setDate(fecha.getDate() - dias); this.desde = fecha.toISOString().slice(0, 10); this.hasta = new Date().toISOString().slice(0, 10); this.consultar(); }
  exportarPdf(): void { this.reporteService.exportarPdf(this.reportes(), this.desde, this.hasta); }
  exportarExcel(): void { this.reporteService.exportarExcel(this.reportes(), this.desde, this.hasta); }
  total(campo: 'entradasVendidas' | 'facturacionTotal'): number { return this.reportes().reduce((total, fila) => total + fila[campo], 0); }
}
