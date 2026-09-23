import { Component, OnInit, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { AdminHeading } from '../../../shared/admin/admin-heading';
import { EquivalenciaDraft, EquivalenciaPuntos, PuntosConfigService } from '../../../core/services/puntos-config';
import { ConfirmDialog } from '../../../shared/modals/confirm-dialog/confirm-dialog';

@Component({
  imports: [FormsModule, AdminHeading, ConfirmDialog],
  selector: 'app-gestion-puntos',
  styleUrls: ['../../../shared/admin/admin-shared.css', './gestion-puntos.css'],
  templateUrl: './gestion-puntos.html',
})
export class GestionPuntos implements OnInit {
  readonly vista = signal<'menu' | 'crear' | 'ver'>('menu');
  readonly equivalencias = signal<EquivalenciaPuntos[]>([]);
  readonly error = signal('');
  readonly mensaje = signal('');
  readonly confirmandoEliminacion = signal(false);
  readonly equivalenciaPendienteNombre = signal('');
  private equivalenciaPendiente: EquivalenciaPuntos | null = null;
  readonly puntosPorPeso = 1;
  formulario: EquivalenciaDraft = { nombre: '', tipo: 'entrada', puntos_requeridos: 100, activo: true };
  constructor(private readonly puntos: PuntosConfigService) {}
  ngOnInit(): void { this.cargar(); }
  mostrarVista(vista: 'menu' | 'crear' | 'ver'): void { this.vista.set(vista); }
  volverAlMenu(): void { this.vista.set('menu'); }
  cargar(): void { this.puntos.listar().then((datos) => this.equivalencias.set(datos), () => this.error.set('No se pudieron cargar las equivalencias.')); }
  guardar(): void { this.puntos.crear(this.formulario).then(() => { this.mensaje.set('Equivalencia creada.'); this.formulario = { nombre: '', tipo: 'entrada', puntos_requeridos: 100, activo: true }; this.cargar(); }, (e: Error) => this.error.set(e.message)); }
  toggle(item: EquivalenciaPuntos): void { this.puntos.actualizar(item.id, { activo: !item.activo }).then(() => this.cargar(), () => this.error.set('No se pudo actualizar la equivalencia.')); }
  eliminar(item: EquivalenciaPuntos): void { this.equivalenciaPendiente = item; this.equivalenciaPendienteNombre.set(item.nombre); this.confirmandoEliminacion.set(true); }
  cancelarEliminacion(): void { this.equivalenciaPendiente = null; this.equivalenciaPendienteNombre.set(''); this.confirmandoEliminacion.set(false); }
  confirmarEliminacion(): void { const item = this.equivalenciaPendiente; this.cancelarEliminacion(); if (!item) return; this.puntos.eliminar(item.id).then(() => this.cargar(), () => this.error.set('No se pudo eliminar la equivalencia.')); }
}
