import { Component, OnInit, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { AdminNav } from '../../../shared/admin/admin-nav';
import { EquivalenciaDraft, EquivalenciaPuntos, PuntosConfigService } from '../../../core/services/puntos-config';

@Component({
  imports: [FormsModule, AdminNav],
  selector: 'app-gestion-puntos',
  styleUrls: ['../../../shared/admin/admin-shared.css', './gestion-puntos.css'],
  templateUrl: './gestion-puntos.html',
})
export class GestionPuntos implements OnInit {
  readonly equivalencias = signal<EquivalenciaPuntos[]>([]);
  readonly error = signal('');
  readonly mensaje = signal('');
  readonly puntosPorPeso = 1;
  formulario: EquivalenciaDraft = { nombre: '', tipo: 'entrada', puntos_requeridos: 100, activo: true };
  constructor(private readonly puntos: PuntosConfigService) {}
  ngOnInit(): void { this.cargar(); }
  cargar(): void { this.puntos.listar().then((datos) => this.equivalencias.set(datos), () => this.error.set('No se pudieron cargar las equivalencias.')); }
  guardar(): void { this.puntos.crear(this.formulario).then(() => { this.mensaje.set('Equivalencia creada.'); this.formulario = { nombre: '', tipo: 'entrada', puntos_requeridos: 100, activo: true }; this.cargar(); }, (e: Error) => this.error.set(e.message)); }
  toggle(item: EquivalenciaPuntos): void { this.puntos.actualizar(item.id, { activo: !item.activo }).then(() => this.cargar(), () => this.error.set('No se pudo actualizar la equivalencia.')); }
  eliminar(item: EquivalenciaPuntos): void { if (!confirm(`¿Eliminar ${item.nombre}?`)) return; this.puntos.eliminar(item.id).then(() => this.cargar(), () => this.error.set('No se pudo eliminar la equivalencia.')); }
}
