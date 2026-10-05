import { Component, OnInit, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { AdminHeading } from '../../../shared/admin/admin-heading';
import { SalaConCapacidad, Sala } from '../../../core/models/sala.interface';
import { SalaService, SalaDraft } from '../../../core/services/sala';
import { ConfirmDialog } from '../../../shared/modals/confirm-dialog/confirm-dialog';
import { ConfirmModal } from '../../../shared/modals/confirm-modal/confirm-modal';

@Component({
  imports: [FormsModule, AdminHeading, ConfirmDialog, ConfirmModal],
  selector: 'app-gestion-salas',
  styleUrls: ['../../../shared/admin/admin-shared.css', './gestion-salas.css'],
  templateUrl: './gestion-salas.html',
})
export class GestionSalas implements OnInit {
  readonly vista = signal<'menu' | 'crear' | 'ver'>('menu');
  readonly salas = signal<SalaConCapacidad[]>([]);
  readonly cargando = signal(true);
  readonly error = signal('');
  readonly mensaje = signal('');
  readonly capacidadBase = 518;
  readonly mapaAmpliado = signal(false);
  readonly confirmandoEliminacion = signal(false);
  readonly salaPendienteNombre = signal('');
  private salaPendiente: Sala | null = null;
  formulario: SalaDraft = { nombre: '', activa: true };

  constructor(private readonly salaService: SalaService) {}

  /** Carga el listado de salas al abrir el módulo. */
  ngOnInit(): void {
    this.cargar();
  }
  /** Cambia entre el menú, la creación y el listado de salas. */
  mostrarVista(vista: 'menu' | 'crear' | 'ver'): void {
    this.vista.set(vista);
  }
  /** Regresa al menú de administración de salas. */
  volverAlMenu(): void {
    this.vista.set('menu');
  }
  /** Amplía el mapa de asientos para facilitar su consulta. */
  abrirMapa(): void {
    this.mapaAmpliado.set(true);
  }
  /** Cierra la vista ampliada del mapa de asientos. */
  cerrarMapa(): void {
    this.mapaAmpliado.set(false);
  }
  /** Obtiene las salas del servicio y actualiza el estado de carga y los errores. */
  cargar(): void {
    this.cargando.set(true);
    this.salaService
      .listar()
      .then(
        (datos) => this.salas.set(datos),
        () => this.error.set('No se pudieron cargar las salas.'),
      )
      .finally(() => this.cargando.set(false));
  }

  /** Crea una sala con los datos del formulario y actualiza el listado tras el éxito. */
  guardar(): void {
    this.error.set('');
    this.salaService.crear(this.formulario).then(
      () => {
        this.mensaje.set('Sala creada con 19 filas y 518 butacas.');
        this.formulario = { nombre: '', activa: true };
        this.cargar();
      },
      (e: Error) => this.error.set(e.message),
    );
  }

  /** Activa o desactiva la sala y vuelve a cargar el listado. */
  toggle(sala: Sala): void {
    this.salaService.actualizar(sala.id, { activa: !sala.activa }).then(
      () => this.cargar(),
      () => this.error.set('No se pudo actualizar el estado.'),
    );
  }
  /** Abre la confirmación de eliminación para la sala seleccionada. */
  eliminar(sala: Sala): void {
    this.salaPendiente = sala;
    this.salaPendienteNombre.set(sala.nombre);
    this.confirmandoEliminacion.set(true);
  }
  /** Cancela la eliminación pendiente y cierra el diálogo. */
  cancelarEliminacion(): void {
    this.salaPendiente = null;
    this.salaPendienteNombre.set('');
    this.confirmandoEliminacion.set(false);
  }
  /** Elimina la sala confirmada y actualiza el listado. */
  confirmarEliminacion(): void {
    const sala = this.salaPendiente;
    this.cancelarEliminacion();
    if (!sala) return;
    this.salaService.eliminar(sala.id).then(
      () => this.cargar(),
      () => this.error.set('No se pudo eliminar la sala.'),
    );
  }
}
