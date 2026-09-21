import { Component, OnInit, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { AdminNav } from '../../../shared/admin/admin-nav';
import { SalaConCapacidad, Sala } from '../../../core/models/sala.interface';
import { SalaService, SalaDraft } from '../../../core/services/sala';

@Component({
  imports: [FormsModule, AdminNav],
  selector: 'app-gestion-salas',
  styleUrls: ['../../../shared/admin/admin-shared.css', './gestion-salas.css'],
  templateUrl: './gestion-salas.html',
})
export class GestionSalas implements OnInit {
  readonly salas = signal<SalaConCapacidad[]>([]);
  readonly cargando = signal(true);
  readonly error = signal('');
  readonly mensaje = signal('');
  readonly capacidadBase = 19 * 14;
  formulario: SalaDraft = { nombre: '', costo_extra_vip: 0, activa: true };

  constructor(private readonly salaService: SalaService) {}

  ngOnInit(): void { this.cargar(); }
  cargar(): void { this.cargando.set(true); this.salaService.listar().then((datos) => this.salas.set(datos), () => this.error.set('No se pudieron cargar las salas.')).finally(() => this.cargando.set(false)); }

  guardar(): void {
    this.error.set('');
    this.salaService.crear(this.formulario).then(() => { this.mensaje.set('Sala creada con 19 filas y 266 butacas.'); this.formulario = { nombre: '', costo_extra_vip: 0, activa: true }; this.cargar(); }, (e: Error) => this.error.set(e.message));
  }

  toggle(sala: Sala): void { this.salaService.actualizar(sala.id, { activa: !sala.activa }).then(() => this.cargar(), () => this.error.set('No se pudo actualizar el estado.')); }
  eliminar(sala: Sala): void { if (!confirm(`¿Eliminar ${sala.nombre}?`)) return; this.salaService.eliminar(sala.id).then(() => this.cargar(), () => this.error.set('No se pudo eliminar la sala.')); }
}
