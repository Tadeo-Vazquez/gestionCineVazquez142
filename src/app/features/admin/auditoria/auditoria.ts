import { DatePipe } from '@angular/common';
import { Component, OnInit, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { AdminNav } from '../../../shared/admin/admin-nav';
import { AuditoriaService, LogActividad } from '../../../core/services/auditoria';
import { convertirFecha, formatearFecha } from '../../../shared/utils/fecha-format';

@Component({
  imports: [FormsModule, AdminNav, DatePipe],
  selector: 'app-auditoria',
  styleUrls: ['../../../shared/admin/admin-shared.css', './auditoria.css'],
  templateUrl: './auditoria.html',
})
export class Auditoria implements OnInit {
  readonly registros = signal<LogActividad[]>([]);
  readonly cargando = signal(false);
  readonly error = signal('');
  fechaDesde = '';
  fechaHasta = '';
  fechaDesdeInput = '';
  fechaHastaInput = '';
  usuario = '';
  accion = '';
  constructor(private readonly auditoria: AuditoriaService) {}
  ngOnInit(): void { this.buscar(); }
  buscar(): void {
    this.fechaDesde = convertirFecha(this.fechaDesdeInput) ?? '';
    this.fechaHasta = convertirFecha(this.fechaHastaInput) ?? '';
    this.cargando.set(true);
    this.auditoria.listar({ desde: this.fechaDesde || undefined, hasta: this.fechaHasta ? `${this.fechaHasta}T23:59:59` : undefined, usuario: this.usuario || undefined, accion: this.accion || undefined }).then((datos) => this.registros.set(datos), () => this.error.set('No se pudo cargar el log de actividad.')).finally(() => this.cargando.set(false));
  }
  formatearFecha(campo: 'desde' | 'hasta', event: Event): void { const value = formatearFecha((event.target as HTMLInputElement).value); if (campo === 'desde') this.fechaDesdeInput = value; else this.fechaHastaInput = value; }
  limpiar(): void { this.fechaDesde = ''; this.fechaHasta = ''; this.fechaDesdeInput = ''; this.fechaHastaInput = ''; this.usuario = ''; this.accion = ''; this.buscar(); }
}
