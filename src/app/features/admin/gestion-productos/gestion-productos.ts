import { Component, OnInit, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { AdminNav } from '../../../shared/admin/admin-nav';
import { CandyBarService } from '../../../core/services/candy-bar';
import { CandyCombo, CandyProducto } from '../../../core/models/candy.interface';

@Component({
  imports: [FormsModule, AdminNav],
  selector: 'app-gestion-productos',
  styleUrls: ['../../../shared/admin/admin-shared.css', './gestion-productos.css'],
  templateUrl: './gestion-productos.html',
})
export class GestionProductos implements OnInit {
  readonly productos = signal<CandyProducto[]>([]);
  readonly combos = signal<CandyCombo[]>([]);
  readonly pestana = signal<'productos' | 'combos'>('productos');
  seleccionarPestana(valor: 'productos' | 'combos'): void { this.pestana.set(valor); }
  readonly error = signal('');
  readonly mensaje = signal('');
  producto: Omit<CandyProducto, 'id'> = { nombre: '', categoria: 'Pochoclos', precio: 0, imagen_url: null };
  combo: Omit<CandyCombo, 'id'> = { nombre: '', descripcion: '', precio_combo: 0, destacado: false };

  constructor(private readonly candy: CandyBarService) {}

  ngOnInit(): void { this.cargar(); }
  cargar(): void { this.candy.cargarCatalogo(true).then(() => { this.productos.set(this.candy.productos()); this.combos.set(this.candy.combos()); }, () => this.error.set('No se pudo cargar el catálogo.')); }
  guardarProducto(): void { this.candy.crearProducto(this.producto).then(() => { this.mensaje.set('Producto creado.'); this.producto = { nombre: '', categoria: 'Pochoclos', precio: 0, imagen_url: null }; this.cargar(); }, (e: Error) => this.error.set(e.message)); }
  guardarCombo(): void { this.candy.crearCombo(this.combo).then(() => { this.mensaje.set('Combo creado.'); this.combo = { nombre: '', descripcion: '', precio_combo: 0, destacado: false }; this.cargar(); }, (e: Error) => this.error.set(e.message)); }
  eliminarProducto(producto: CandyProducto): void { if (!confirm(`¿Eliminar ${producto.nombre}?`)) return; this.candy.eliminarProducto(producto.id).then(() => this.cargar(), () => this.error.set('No se pudo eliminar el producto.')); }
  eliminarCombo(combo: CandyCombo): void { if (!confirm(`¿Eliminar ${combo.nombre}?`)) return; this.candy.eliminarCombo(combo.id).then(() => this.cargar(), () => this.error.set('No se pudo eliminar el combo.')); }
}
