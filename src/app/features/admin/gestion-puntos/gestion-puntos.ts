import { Component, OnInit, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { AdminHeading } from '../../../shared/admin/admin-heading';
import {
  EquivalenciaDraft,
  EquivalenciaPuntos,
  PuntosConfigService,
  TipoEquivalencia,
} from '../../../core/services/puntos-config';
import { ConfirmDialog } from '../../../shared/modals/confirm-dialog/confirm-dialog';
import { CandyBarService } from '../../../core/services/candy-bar';
import { CandyCombo } from '../../../core/models/candy.interface';

// Define cuántos puntos cuesta canjear una entrada (por formato) o un combo de
// Candy Bar. El tipo elegido ('entrada' o 'combo') habilita el campo correspondiente.
@Component({
  imports: [FormsModule, AdminHeading, ConfirmDialog],
  selector: 'app-gestion-puntos',
  styleUrls: ['../../../shared/admin/admin-shared.css', './gestion-puntos.css'],
  templateUrl: './gestion-puntos.html',
})
export class GestionPuntos implements OnInit {
  readonly vista = signal<'menu' | 'crear' | 'ver'>('menu');
  readonly equivalencias = signal<EquivalenciaPuntos[]>([]);
  readonly combos = signal<CandyCombo[]>([]);
  readonly error = signal('');
  readonly mensaje = signal('');
  readonly confirmandoEliminacion = signal(false);
  readonly equivalenciaPendienteNombre = signal('');
  private equivalenciaPendiente: EquivalenciaPuntos | null = null;
  // Equivalencias: tipo entrada vincula un formato; tipo combo vincula un producto Candy Bar.
  readonly puntosPorPeso = 1;
  formulario: EquivalenciaDraft = this.nuevaEquivalencia();
  constructor(
    private readonly puntos: PuntosConfigService,
    private readonly candyBar: CandyBarService,
  ) {}
  /** Carga las equivalencias y los combos disponibles al iniciar la administración. */
  ngOnInit(): void {
    this.cargar();
    void this.candyBar.cargarCatalogo().then(() => this.combos.set(this.candyBar.combos()));
  }
  /** Cambia entre el menú, el formulario de creación y el listado. */
  mostrarVista(vista: 'menu' | 'crear' | 'ver'): void {
    this.vista.set(vista);
  }
  /** Regresa al menú y limpia el mensaje de resultado. */
  volverAlMenu(): void {
    this.vista.set('menu');
    this.mensaje.set('');
  }
  /** Obtiene las equivalencias configuradas desde el servicio. */
  cargar(): void {
    this.puntos.listar().then(
      (datos) => this.equivalencias.set(datos),
      () => this.error.set('No se pudieron cargar las equivalencias.'),
    );
  }
  /** Ajusta las referencias del formulario para que coincidan con el tipo de equivalencia. */
  cambiarTipo(tipo: TipoEquivalencia): void {
    // Mantiene la forma que exige la tabla: cada tipo tiene solo su referencia correspondiente.
    this.formulario = {
      ...this.formulario,
      tipo,
      combo_id: tipo === 'combo' ? this.formulario.combo_id : null,
      formato_entrada: tipo === 'entrada' ? (this.formulario.formato_entrada ?? '2D') : null,
    };
  }
  /** Valida los datos requeridos y crea una nueva equivalencia de puntos. */
  guardar(): void {
    this.error.set('');
    // Validación de interfaz previa a las restricciones equivalentes de la base de datos.
    if (this.formulario.tipo === 'combo' && this.formulario.combo_id === null) {
      this.error.set('Seleccioná un combo para esta equivalencia.');
      return;
    }
    if (this.formulario.tipo === 'entrada' && this.formulario.formato_entrada === null) {
      this.error.set('Seleccioná el formato de entrada para esta equivalencia.');
      return;
    }
    this.puntos.crear(this.formulario).then(
      () => {
        this.mensaje.set('Equivalencia creada.');
        this.formulario = this.nuevaEquivalencia();
        this.cargar();
      },
      (e: Error) => this.error.set(e.message),
    );
  }
  /** Activa o desactiva una equivalencia sin eliminar su configuración. */
  toggle(item: EquivalenciaPuntos): void {
    // Desactivar oculta temporalmente la equivalencia en los checkouts sin borrarla.
    this.puntos.actualizar(item.id, { activo: !item.activo }).then(
      () => this.cargar(),
      () => this.error.set('No se pudo actualizar la equivalencia.'),
    );
  }
  /** Abre el diálogo de confirmación para eliminar una equivalencia. */
  eliminar(item: EquivalenciaPuntos): void {
    this.equivalenciaPendiente = item;
    this.equivalenciaPendienteNombre.set(item.nombre);
    this.confirmandoEliminacion.set(true);
  }
  /** Cancela la eliminación y limpia la equivalencia pendiente. */
  cancelarEliminacion(): void {
    this.equivalenciaPendiente = null;
    this.equivalenciaPendienteNombre.set('');
    this.confirmandoEliminacion.set(false);
  }
  /** Elimina la equivalencia confirmada y recarga los datos. */
  confirmarEliminacion(): void {
    const item = this.equivalenciaPendiente;
    this.cancelarEliminacion();
    if (!item) return;
    this.puntos.eliminar(item.id).then(
      () => this.cargar(),
      () => this.error.set('No se pudo eliminar la equivalencia.'),
    );
  }

  /** Busca el nombre del combo asociado o informa que ya no está disponible. */
  nombreCombo(comboId: number | null): string {
    return this.combos().find((combo) => combo.id === comboId)?.nombre ?? 'Combo no disponible';
  }

  /** Crea los valores iniciales para una equivalencia de entrada nueva. */
  private nuevaEquivalencia(): EquivalenciaDraft {
    return {
      nombre: '',
      tipo: 'entrada',
      puntos_requeridos: 100,
      activo: true,
      combo_id: null,
      formato_entrada: '2D',
    };
  }
}
