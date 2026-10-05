import { Component, OnInit, computed, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { AdminHeading } from '../../../shared/admin/admin-heading';
import { CuponDraft, CuponService } from '../../../core/services/cupon';
import { Cupon as CuponModel } from '../../../core/models/cupon.interface';
import { convertirFecha, formatearFecha } from '../../../shared/utils/fecha-format';
import { ConfirmDialog } from '../../../shared/modals/confirm-dialog/confirm-dialog';
import { calcularTotalPaginas, crearNumerosPagina, limitarPagina, obtenerElementosPagina } from '../../../shared/utils/paginacion';

// CRUD de cupones de descuento (código, tipo, porcentaje, vigencia y límites de uso).
// La validación real de esas reglas al momento de canjear vive en checkout.ts.
@Component({
  imports: [FormsModule, AdminHeading, ConfirmDialog],
  selector: 'app-gestion-cupones',
  styleUrls: ['../../../shared/admin/admin-shared.css', './gestion-cupones.css'],
  templateUrl: './gestion-cupones.html',
})
export class GestionCupones implements OnInit {
  readonly vista = signal<'menu' | 'crear' | 'ver'>('menu');
  readonly cupones = signal<CuponModel[]>([]);
  readonly pagina = signal(1);
  readonly elementosPorPagina = 8;
  readonly totalPaginas = computed(() => calcularTotalPaginas(this.cupones().length, this.elementosPorPagina));
  readonly paginas = computed(() => crearNumerosPagina(this.totalPaginas()));
  readonly cuponesVisibles = computed(() => obtenerElementosPagina(this.cupones(), this.pagina(), this.elementosPorPagina));
  readonly error = signal('');
  readonly mensaje = signal('');
  readonly confirmandoEliminacion = signal(false);
  readonly cuponPendienteNombre = signal('');
  private cuponPendiente: CuponModel | null = null;
  formulario: CuponDraft = this.nuevoFormulario();
  fechaInicioInput = '';
  fechaFinInput = '';
  constructor(private readonly cuponService: CuponService) {}
  /** Carga los cupones disponibles al abrir la pantalla. */
  ngOnInit(): void { this.cargar(); }
  /** Cambia la vista visible del módulo de cupones. */
  mostrarVista(vista: 'menu' | 'crear' | 'ver'): void { this.vista.set(vista); }
  /** Regresa al menú de gestión. */
  volverAlMenu(): void { this.vista.set('menu'); }
  /** Cambia la página actual dentro de los límites del listado. */
  irA(pagina: number): void { this.pagina.set(limitarPagina(pagina, this.totalPaginas())); }
  /** Obtiene los cupones y reinicia el listado desde la primera página. */
  cargar(): void { this.cuponService.listar().then((datos) => { this.cupones.set(datos); this.irA(1); }, () => this.error.set('No se pudieron cargar los cupones.')); }
  /** Convierte las fechas del formulario y crea un cupón con los datos ingresados. */
  guardar(): void {
    const datos = { ...this.formulario, fecha_inicio: convertirFecha(this.fechaInicioInput), fecha_fin: convertirFecha(this.fechaFinInput) };
    this.cuponService.crear(datos).then(() => { this.mensaje.set('Cupón creado.'); this.formulario = this.nuevoFormulario(); this.fechaInicioInput = ''; this.fechaFinInput = ''; this.cargar(); }, (e: Error) => this.error.set(e.message));
  }
  /** Da formato de fecha al campo de inicio o fin de vigencia. */
  formatearFecha(campo: 'inicio' | 'fin', event: Event): void { const value = formatearFecha((event.target as HTMLInputElement).value); if (campo === 'inicio') this.fechaInicioInput = value; else this.fechaFinInput = value; }
  /** Activa o desactiva el cupón y vuelve a cargar los datos actualizados. */
  toggle(cupon: CuponModel): void { this.cuponService.alternarActivo(cupon.id, !cupon.activo).then(() => this.cargar(), () => this.error.set('No se pudo actualizar el cupón.')); }
  /** Abre el diálogo de confirmación para eliminar un cupón. */
  eliminar(cupon: CuponModel): void { this.cuponPendiente = cupon; this.cuponPendienteNombre.set(cupon.codigo); this.confirmandoEliminacion.set(true); }
  /** Cancela la eliminación y limpia el cupón pendiente. */
  cancelarEliminacion(): void { this.cuponPendiente = null; this.cuponPendienteNombre.set(''); this.confirmandoEliminacion.set(false); }
  /** Elimina el cupón confirmado y recarga el listado. */
  confirmarEliminacion(): void { const cupon = this.cuponPendiente; this.cancelarEliminacion(); if (!cupon) return; this.cuponService.eliminar(cupon.id).then(() => this.cargar(), () => this.error.set('No se pudo eliminar el cupón.')); }
  /** Crea la estructura inicial del formulario para un cupón nuevo. */
  private nuevoFormulario(): CuponDraft { return { codigo: '', tipo: 'primera_compra', descuento_porcentaje: 10, activo: true, usos_maximos: null, fecha_inicio: null, fecha_fin: null, descripcion: '', edad_minima: 50 }; }
}
