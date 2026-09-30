import { DatePipe } from '@angular/common';
import { Component, OnInit, computed, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { AdminHeading } from '../../../shared/admin/admin-heading';
import { AuditoriaService, LogActividad } from '../../../core/services/auditoria';
import { convertirFecha, formatearFecha } from '../../../shared/utils/fecha-format';
import { ConfirmModal } from '../../../shared/modals/confirm-modal/confirm-modal';
import { calcularTotalPaginas, crearNumerosPagina, limitarPagina, obtenerElementosPagina } from '../../../shared/utils/paginacion';

// Visor del log de actividad administrativa: permite filtrar por rango de fechas,
// usuario y acción, con paginación sobre los últimos 300 registros que trae el servicio.
@Component({
  imports: [FormsModule, AdminHeading, DatePipe, ConfirmModal],
  selector: 'app-auditoria',
  styleUrls: ['../../../shared/admin/admin-shared.css', './auditoria.css'],
  templateUrl: './auditoria.html',
})
export class Auditoria implements OnInit {
  readonly registros = signal<LogActividad[]>([]);
  readonly pagina = signal(1);
  readonly elementosPorPagina = 10;
  readonly totalPaginas = computed(() => calcularTotalPaginas(this.registros().length, this.elementosPorPagina));
  readonly paginas = computed(() => crearNumerosPagina(this.totalPaginas()));
  readonly registrosVisibles = computed(() => obtenerElementosPagina(this.registros(), this.pagina(), this.elementosPorPagina));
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
    this.auditoria.listar({ desde: this.fechaDesde || undefined, hasta: this.fechaHasta ? `${this.fechaHasta}T23:59:59` : undefined, usuario: this.usuario || undefined, accion: this.accion || undefined }).then((datos) => { this.registros.set(datos); this.pagina.set(1); }, () => this.error.set('No se pudo cargar el log de actividad.')).finally(() => this.cargando.set(false));
  }
  irA(pagina: number): void { this.pagina.set(limitarPagina(pagina, this.totalPaginas())); }
  formatearFecha(campo: 'desde' | 'hasta', event: Event): void { const value = formatearFecha((event.target as HTMLInputElement).value); if (campo === 'desde') this.fechaDesdeInput = value; else this.fechaHastaInput = value; }
  limpiar(): void { this.fechaDesde = ''; this.fechaHasta = ''; this.fechaDesdeInput = ''; this.fechaHastaInput = ''; this.usuario = ''; this.accion = ''; this.buscar(); }
}
