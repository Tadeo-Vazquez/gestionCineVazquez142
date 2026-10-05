import { Component, OnInit, computed, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { AdminHeading } from '../../../shared/admin/admin-heading';
import { CandyBarService } from '../../../core/services/candy-bar';
import { CandyCombo, CandyProducto } from '../../../core/models/candy.interface';
import { ConfirmDialog } from '../../../shared/modals/confirm-dialog/confirm-dialog';
import { calcularTotalPaginas, crearNumerosPagina, limitarPagina, obtenerElementosPagina } from '../../../shared/utils/paginacion';

// CRUD del Candy Bar con dos pestañas independientes: productos individuales y
// combos, cada una con su propia paginación.
@Component({
  imports: [FormsModule, AdminHeading, ConfirmDialog],
  selector: 'app-gestion-productos',
  styleUrls: ['../../../shared/admin/admin-shared.css', './gestion-productos.css'],
  templateUrl: './gestion-productos.html',
})
export class GestionProductos implements OnInit {
  readonly vista = signal<'menu' | 'crear' | 'ver'>('menu');
  readonly productos = signal<CandyProducto[]>([]);
  readonly combos = signal<CandyCombo[]>([]);
  readonly pestana = signal<'productos' | 'combos'>('productos');
  readonly paginaProductos = signal(1);
  readonly paginaCombos = signal(1);
  readonly elementosPorPagina = 8;
  readonly productosVisibles = computed(() => obtenerElementosPagina(this.productos(), this.paginaProductos(), this.elementosPorPagina));
  readonly combosVisibles = computed(() => obtenerElementosPagina(this.combos(), this.paginaCombos(), this.elementosPorPagina));
  readonly totalPaginasProductos = computed(() => calcularTotalPaginas(this.productos().length, this.elementosPorPagina));
  readonly totalPaginasCombos = computed(() => calcularTotalPaginas(this.combos().length, this.elementosPorPagina));
  readonly paginasProductos = computed(() => crearNumerosPagina(this.totalPaginasProductos()));
  readonly paginasCombos = computed(() => crearNumerosPagina(this.totalPaginasCombos()));
  /** Cambia entre el menú, el formulario de creación y el listado del catálogo. */
  mostrarVista(vista: 'menu' | 'crear' | 'ver'): void { this.vista.set(vista); }
  /** Regresa a las opciones principales de gestión. */
  volverAlMenu(): void { this.vista.set('menu'); }
  /** Selecciona si se administran productos individuales o combos. */
  seleccionarPestana(valor: 'productos' | 'combos'): void { this.pestana.set(valor); }
  /** Cambia la página visible de productos, respetando los límites del listado. */
  irAProducto(pagina: number): void { this.paginaProductos.set(limitarPagina(pagina, this.totalPaginasProductos())); }
  /** Cambia la página visible de combos, respetando los límites del listado. */
  irACombo(pagina: number): void { this.paginaCombos.set(limitarPagina(pagina, this.totalPaginasCombos())); }
  readonly error = signal('');
  readonly mensaje = signal('');
  readonly confirmandoEliminacion = signal(false);
  readonly elementoPendienteNombre = signal('');
  private accionEliminacion: (() => Promise<void>) | null = null;
  producto: Omit<CandyProducto, 'id'> = { nombre: '', categoria: 'Pochoclos', precio: 0, imagen_url: null };
  combo: Omit<CandyCombo, 'id'> = { nombre: '', descripcion: '', precio_combo: 0, destacado: false };

  constructor(private readonly candy: CandyBarService) {}

  /** Carga el catálogo al inicializar la pantalla. */
  ngOnInit(): void { this.cargar(); }
  /** Obtiene productos y combos y reinicia la paginación de ambas listas. */
  cargar(): void { this.candy.cargarCatalogo(true).then(() => { this.productos.set(this.candy.productos()); this.combos.set(this.candy.combos()); this.irAProducto(1); this.irACombo(1); }, () => this.error.set('No se pudo cargar el catálogo.')); }
  /** Crea un producto con los datos del formulario, lo reinicia y actualiza el catálogo. */
  guardarProducto(): void { this.candy.crearProducto(this.producto).then(() => { this.mensaje.set('Producto creado.'); this.producto = { nombre: '', categoria: 'Pochoclos', precio: 0, imagen_url: null }; this.cargar(); }, (e: Error) => this.error.set(e.message)); }
  /** Crea un combo con los datos del formulario, lo reinicia y actualiza el catálogo. */
  guardarCombo(): void { this.candy.crearCombo(this.combo).then(() => { this.mensaje.set('Combo creado.'); this.combo = { nombre: '', descripcion: '', precio_combo: 0, destacado: false }; this.cargar(); }, (e: Error) => this.error.set(e.message)); }
  /** Solicita confirmación antes de eliminar el producto seleccionado. */
  eliminarProducto(producto: CandyProducto): void { this.abrirConfirmacion(producto.nombre, () => this.candy.eliminarProducto(producto.id)); }
  /** Solicita confirmación antes de eliminar el combo seleccionado. */
  eliminarCombo(combo: CandyCombo): void { this.abrirConfirmacion(combo.nombre, () => this.candy.eliminarCombo(combo.id)); }
  /** Guarda la acción pendiente y muestra el diálogo de confirmación. */
  private abrirConfirmacion(nombre: string, accion: () => Promise<void>): void { this.elementoPendienteNombre.set(nombre); this.accionEliminacion = accion; this.confirmandoEliminacion.set(true); }
  /** Descarta la eliminación pendiente y cierra el diálogo. */
  cancelarEliminacion(): void { this.accionEliminacion = null; this.elementoPendienteNombre.set(''); this.confirmandoEliminacion.set(false); }
  /** Ejecuta la eliminación confirmada y actualiza el catálogo al finalizar. */
  confirmarEliminacion(): void { const accion = this.accionEliminacion; this.cancelarEliminacion(); if (!accion) return; accion().then(() => this.cargar(), () => this.error.set('No se pudo eliminar el elemento.')); }
}
