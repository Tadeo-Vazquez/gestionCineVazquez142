import { DatePipe } from '@angular/common';
import { Component, OnInit, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { AdminNav } from '../../../shared/admin/admin-nav';
import { AuditoriaService, LogActividad } from '../../../core/services/auditoria';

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
  usuario = '';
  accion = '';
  constructor(private readonly auditoria: AuditoriaService) {}
  ngOnInit(): void { this.buscar(); }
  buscar(): void { this.cargando.set(true); this.auditoria.listar({ desde: this.fechaDesde || undefined, hasta: this.fechaHasta ? `${this.fechaHasta}T23:59:59` : undefined, usuario: this.usuario || undefined, accion: this.accion || undefined }).then((datos) => this.registros.set(datos), () => this.error.set('No se pudo cargar el log de actividad.')).finally(() => this.cargando.set(false)); }
  limpiar(): void { this.fechaDesde = ''; this.fechaHasta = ''; this.usuario = ''; this.accion = ''; this.buscar(); }
}
