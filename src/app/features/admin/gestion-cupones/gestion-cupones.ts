import { Component, OnInit, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { AdminNav } from '../../../shared/admin/admin-nav';
import { CuponDraft, CuponService } from '../../../core/services/cupon';
import { Cupon as CuponModel } from '../../../core/models/cupon.interface';

@Component({
  imports: [FormsModule, AdminNav],
  selector: 'app-gestion-cupones',
  styleUrls: ['../../../shared/admin/admin-shared.css', './gestion-cupones.css'],
  templateUrl: './gestion-cupones.html',
})
export class GestionCupones implements OnInit {
  readonly cupones = signal<CuponModel[]>([]);
  readonly error = signal('');
  readonly mensaje = signal('');
  formulario: CuponDraft = this.nuevoFormulario();
  constructor(private readonly cuponService: CuponService) {}
  ngOnInit(): void { this.cargar(); }
  cargar(): void { this.cuponService.listar().then((datos) => this.cupones.set(datos), () => this.error.set('No se pudieron cargar los cupones.')); }
  guardar(): void { this.cuponService.crear(this.formulario).then(() => { this.mensaje.set('Cupón creado.'); this.formulario = this.nuevoFormulario(); this.cargar(); }, (e: Error) => this.error.set(e.message)); }
  toggle(cupon: CuponModel): void { this.cuponService.alternarActivo(cupon.id, !cupon.activo).then(() => this.cargar(), () => this.error.set('No se pudo actualizar el cupón.')); }
  eliminar(cupon: CuponModel): void { if (!confirm(`¿Eliminar ${cupon.codigo}?`)) return; this.cuponService.eliminar(cupon.id).then(() => this.cargar(), () => this.error.set('No se pudo eliminar el cupón.')); }
  private nuevoFormulario(): CuponDraft { return { codigo: '', tipo: 'primera_compra', descuento_porcentaje: 10, activo: true, usos_maximos: null, fecha_inicio: null, fecha_fin: null, descripcion: '', edad_minima: 50 }; }
}
