import { DatePipe } from '@angular/common';
import { Component, OnInit, computed, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { AdminHeading } from '../../../shared/admin/admin-heading';
import {
  FuncionAdmin,
  FuncionDraft,
  FuncionService,
  PatronAsignacion,
} from '../../../core/services/funcion';
import { PeliculaService } from '../../../core/services/pelicula';
import { Pelicula } from '../../../core/models/pelicula.interface';
import { SalaConCapacidad } from '../../../core/models/sala.interface';
import { SalaService } from '../../../core/services/sala';
import {
  convertirFecha,
  convertirFechaHora,
  formatearFecha,
  formatearFechaHora,
} from '../../../shared/utils/fecha-format';
import { MostrarFechaHoraPipe } from '../../../shared/pipes/mostrar-fecha-hora.pipe';
import { ConfirmDialog } from '../../../shared/modals/confirm-dialog/confirm-dialog';
import {
  calcularTotalPaginas,
  crearNumerosPagina,
  limitarPagina,
  obtenerElementosPagina,
} from '../../../shared/utils/paginacion';

type VistaFunciones = 'menu' | 'crear' | 'patron' | 'ver';

// CRUD de funciones (horarios) para el panel de administración. Además de crear/editar
// una función individual, permite generar varias de una vez con un "patrón" recurrente
// (mismos días de la semana, misma hora, en un rango de fechas).
@Component({
  imports: [FormsModule, AdminHeading, DatePipe, ConfirmDialog],
  selector: 'app-gestion-funciones',
  styleUrls: ['../../../shared/admin/admin-shared.css', './gestion-funciones.css'],
  templateUrl: './gestion-funciones.html',
})
export class GestionFunciones implements OnInit {
  readonly vista = signal<VistaFunciones>('menu');
  readonly funciones = signal<FuncionAdmin[]>([]);
  readonly pagina = signal(1);
  readonly elementosPorPagina = 10;
  readonly totalPaginas = computed(() =>
    calcularTotalPaginas(this.funciones().length, this.elementosPorPagina),
  );
  readonly paginas = computed(() => crearNumerosPagina(this.totalPaginas()));
  readonly funcionesVisibles = computed(() =>
    obtenerElementosPagina(this.funciones(), this.pagina(), this.elementosPorPagina),
  );
  readonly peliculas = signal<Pelicula[]>([]);
  readonly salas = signal<SalaConCapacidad[]>([]);
  readonly cargando = signal(true);
  readonly procesando = signal(false);
  readonly error = signal('');
  readonly mensaje = signal('');
  readonly confirmandoEliminacion = signal(false);
  readonly funcionPendienteNombre = signal('');
  private funcionPendiente: FuncionAdmin | null = null;
  readonly editandoId = signal<string | null>(null);
  readonly peliculasFiltradas = computed(() => {
    const termino = this.busquedaPelicula().trim().toLowerCase();
    if (!termino) return this.peliculas();
    return this.peliculas().filter((pelicula) => pelicula.titulo.toLowerCase().includes(termino));
  });
  readonly peliculasFiltradasPatron = computed(() => {
    const termino = this.busquedaPeliculaPatron().trim().toLowerCase();
    if (!termino) return this.peliculas();
    return this.peliculas().filter((pelicula) => pelicula.titulo.toLowerCase().includes(termino));
  });
  readonly dias = ['Domingo', 'Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes', 'Sábado'];
  formulario: FuncionDraft = this.nuevoFormulario();
  busquedaPelicula = signal('');
  busquedaPeliculaPatron = signal('');
  peliculaSeleccionada = signal('');
  peliculaSeleccionadaPatron = signal('');
  horaPatronInput = '18:00';
  fechaHoraInicioInput = '';
  fechaHoraFinInput = '';
  peliculaEditando = '';
  fechaDesdeInput = '';
  fechaHastaInput = '';
  patron: PatronAsignacion = {
    pelicula_id: '',
    sala_id: null,
    diasSemana: [1, 2, 5],
    hora: '18:00',
    formato: '2D',
    audio: 'Castellano',
    precio_base: 5000,
    fecha_desde: new Date().toISOString().slice(0, 10),
    fecha_hasta: new Date().toISOString().slice(0, 10),
  };

  constructor(
    private readonly funcionService: FuncionService,
    private readonly peliculaService: PeliculaService,
    private readonly salaService: SalaService,
  ) {}

  /** Carga las funciones, películas y salas activas necesarias para administrar horarios. */
  ngOnInit(): void {
    this.cargar();
    this.peliculaService.listar(undefined, false).then((datos) => this.peliculas.set(datos));
    this.salaService.listar().then((datos) => this.salas.set(datos.filter((sala) => sala.activa)));
  }

  /** Actualiza el listado de funciones desde el servicio y vuelve a la primera página. */
  cargar(): void {
    this.cargando.set(true);
    this.pagina.set(1);
    this.funcionService
      .listarTodas()
      .then(
        (datos) => this.funciones.set(datos),
        () => this.error.set('No se pudieron cargar las funciones.'),
      )
      .finally(() => this.cargando.set(false));
  }

  /** Cambia a la página solicitada dentro del rango disponible. */
  irA(pagina: number): void {
    this.pagina.set(limitarPagina(pagina, this.totalPaginas()));
  }

  /** Retrocede una página en el listado de funciones. */
  paginaAnterior(): void {
    this.irA(this.pagina() - 1);
  }

  /** Avanza una página en el listado de funciones. */
  paginaSiguiente(): void {
    this.irA(this.pagina() + 1);
  }

  /** Cambia la sección visible y limpia mensajes y el estado de edición cuando corresponde. */
  mostrarVista(vista: VistaFunciones): void {
    this.mensaje.set('');
    this.error.set('');
    this.vista.set(vista);
    if (vista !== 'crear') this.editandoId.set(null);
  }

  /** Vuelve al menú principal y restablece el estado de edición. */
  volverAlMenu(): void {
    this.mensaje.set('');
    this.error.set('');
    this.vista.set('menu');
    this.editandoId.set(null);
  }

  /**
   * Valida fechas y película, calcula el fin automáticamente al crear y guarda
   * una función nueva o actualiza la que está en edición.
   */
  guardar(): void {
    this.error.set('');
    const id = this.editandoId();
    const inicio = convertirFechaHora(this.fechaHoraInicioInput);
    if (!inicio) {
      this.error.set('Ingresá una fecha y hora de inicio válida con formato DD / MM / AAAA HH:mm.');
      return;
    }
    let fin: string | null;
    if (id) {
      fin = convertirFechaHora(this.fechaHoraFinInput);
    } else {
      const pelicula = this.peliculas().find((item) => item.id === this.formulario.pelicula_id);
      if (!pelicula) {
        this.error.set('Seleccioná una película para crear la función.');
        return;
      }
      if (!Number.isFinite(pelicula.duracion_minutos) || pelicula.duracion_minutos <= 0) {
        this.error.set('La película seleccionada no tiene una duración válida.');
        return;
      }
      fin = new Date(new Date(inicio).getTime() + pelicula.duracion_minutos * 60_000).toISOString();
      this.formulario.precio_base = pelicula.precio_regular;
    }
    if (!fin) {
      this.error.set('Ingresá una fecha y hora de fin válida con formato DD / MM / AAAA HH:mm.');
      return;
    }
    const formulario = { ...this.formulario, fecha_hora_inicio: inicio, fecha_hora_fin: fin };
    const operacion = id
      ? this.funcionService.actualizar(id, formulario)
      : this.funcionService.crear(formulario);
    this.procesando.set(true);
    operacion
      .then(
        () => {
          this.mensaje.set(id ? 'Función actualizada.' : 'Función creada.');
          this.cancelar();
          if (id) this.vista.set('ver');
          this.cargar();
        },
        (e: Error) => this.error.set(e.message || 'No se pudo guardar la función.'),
      )
      .finally(() => this.procesando.set(false));
  }

  /** Copia los datos de una función al formulario para permitir su edición. */
  editar(funcion: FuncionAdmin): void {
    this.vista.set('ver');
    this.editandoId.set(funcion.id);
    this.formulario = {
      pelicula_id: funcion.pelicula_id,
      sala_id: funcion.sala_id,
      fecha_hora_inicio: funcion.fecha_hora_inicio,
      fecha_hora_fin: funcion.fecha_hora_fin,
      formato: funcion.formato,
      audio: funcion.audio,
      precio_base: funcion.precio_base,
    };
    this.fechaHoraInicioInput = MostrarFechaHoraPipe.formatear(funcion.fecha_hora_inicio);
    this.fechaHoraFinInput = MostrarFechaHoraPipe.formatear(funcion.fecha_hora_fin);
    this.peliculaEditando = funcion.pelicula_titulo || funcion.pelicula_id;
  }

  /** Restablece los datos de edición, campos de fecha y búsquedas de película. */
  cancelar(): void {
    this.editandoId.set(null);
    this.formulario = this.nuevoFormulario();
    this.fechaHoraInicioInput = '';
    this.fechaHoraFinInput = '';
    this.peliculaEditando = '';
    this.busquedaPelicula.set('');
    this.busquedaPeliculaPatron.set('');
    this.peliculaSeleccionada.set('');
    this.peliculaSeleccionadaPatron.set('');
  }

  /** Cancela la edición actual y regresa al listado de funciones. */
  cerrarEdicion(): void {
    this.cancelar();
    this.vista.set('ver');
  }

  /** Asigna la película seleccionada al formulario individual o al patrón recurrente. */
  seleccionarPelicula(pelicula: Pelicula, patron = false, event?: Event): void {
    event?.preventDefault();
    event?.stopPropagation();
    if (patron) {
      this.patron.pelicula_id = pelicula.id;
      this.peliculaSeleccionadaPatron.set(pelicula.titulo);
      this.busquedaPeliculaPatron.set('');
    } else {
      this.formulario.pelicula_id = pelicula.id;
      this.peliculaSeleccionada.set(pelicula.titulo);
      this.busquedaPelicula.set('');
    }
  }

  /** Actualiza la búsqueda y descarta la selección previa si se empieza a escribir otra. */
  buscarPelicula(value: string, patron = false): void {
    if (patron) {
      this.busquedaPeliculaPatron.set(value);
      if (value.trim()) {
        this.patron.pelicula_id = '';
        this.peliculaSeleccionadaPatron.set('');
      }
    } else {
      this.busquedaPelicula.set(value);
      if (value.trim()) {
        this.formulario.pelicula_id = '';
        this.peliculaSeleccionada.set('');
      }
    }
  }

  /** Limpia el ID, el nombre seleccionado y el texto de búsqueda de película. */
  limpiarSeleccion(patron = false): void {
    if (patron) {
      this.patron.pelicula_id = '';
      this.peliculaSeleccionadaPatron.set('');
      this.busquedaPeliculaPatron.set('');
    } else {
      this.formulario.pelicula_id = '';
      this.peliculaSeleccionada.set('');
      this.busquedaPelicula.set('');
    }
  }

  /** Da formato HH:mm a los dígitos introducidos para la hora del patrón. */
  formatearHora(event: Event): void {
    const input = event.target as HTMLInputElement;
    const digits = input.value.replace(/\D/g, '').slice(0, 4);
    this.horaPatronInput = digits.length > 2 ? `${digits.slice(0, 2)}:${digits.slice(2)}` : digits;
  }

  /** Comprueba que la hora tenga formato válido y esté dentro del horario permitido. */
  horaValida(value: string): boolean {
    const match = value.match(/^(\d{2}):(\d{2})$/);
    if (!match) return false;
    const hour = Number(match[1]);
    const minute = Number(match[2]);
    return hour >= 8 && hour <= 24 && minute < 60 && (hour < 24 || minute === 0);
  }

  /** Da formato de fecha y hora al campo de inicio o fin de una función. */
  formatearFechaHoraInput(campo: 'inicio' | 'fin', event: Event): void {
    const value = formatearFechaHora((event.target as HTMLInputElement).value);
    if (campo === 'inicio') this.fechaHoraInicioInput = value;
    else this.fechaHoraFinInput = value;
  }

  /** Da formato de fecha a uno de los límites del rango del patrón. */
  formatearFechaInput(campo: 'desde' | 'hasta', event: Event): void {
    const value = formatearFecha((event.target as HTMLInputElement).value);
    if (campo === 'desde') this.fechaDesdeInput = value;
    else this.fechaHastaInput = value;
  }

  /** Abre la confirmación de eliminación para la función seleccionada. */
  eliminar(funcion: FuncionAdmin): void {
    this.funcionPendiente = funcion;
    this.funcionPendienteNombre.set(funcion.pelicula_titulo || 'esta película');
    this.confirmandoEliminacion.set(true);
  }

  /** Descarta la función pendiente y cierra la confirmación de eliminación. */
  cancelarEliminacion(): void {
    this.funcionPendiente = null;
    this.funcionPendienteNombre.set('');
    this.confirmandoEliminacion.set(false);
  }

  /** Elimina la función confirmada y recarga el listado. */
  confirmarEliminacion(): void {
    const funcion = this.funcionPendiente;
    this.cancelarEliminacion();
    if (!funcion) return;
    this.funcionService.eliminar(funcion.id).then(
      () => this.cargar(),
      () => this.error.set('No se pudo eliminar la función.'),
    );
  }

  /** Agrega o quita un día de la semana en el patrón recurrente. */
  seleccionarDia(dia: number, marcado: boolean): void {
    this.patron.diasSemana = marcado
      ? [...this.patron.diasSemana, dia]
      : this.patron.diasSemana.filter((actual) => actual !== dia);
  }

  // Valida los datos del patrón en el formulario y delega en el servicio la
  // generación de todas las funciones (una por cada fecha que coincide con los días elegidos).
  crearDesdePatron(): void {
    this.error.set('');
    const pelicula = this.peliculas().find((item) => item.id === this.patron.pelicula_id);
    if (!pelicula) {
      this.error.set('Seleccioná una película para crear el patrón.');
      return;
    }
    if (!this.horaValida(this.horaPatronInput)) {
      this.error.set('Ingresá una hora válida entre 08:00 y 24:00.');
      return;
    }
    const desde = convertirFecha(this.fechaDesdeInput);
    const hasta = convertirFecha(this.fechaHastaInput);
    if (!desde || !hasta) {
      this.error.set('Ingresá fechas válidas con formato DD / MM / AAAA.');
      return;
    }
    this.procesando.set(true);
    this.funcionService
      .crearDesdePatron({
        ...this.patron,
        precio_base: pelicula.precio_regular,
        hora: this.horaPatronInput,
        fecha_desde: desde,
        fecha_hasta: hasta,
      })
      .then(
        (resultado) => {
          this.mensaje.set(
            `${resultado.creadas.length} funciones creadas.${resultado.conflictos.length ? ` ${resultado.conflictos.length} conflictos.` : ''}`,
          );
          this.cargar();
        },
        (e: Error) => this.error.set(e.message),
      )
      .finally(() => this.procesando.set(false));
  }

  /** Devuelve los valores iniciales para crear una función individual. */
  private nuevoFormulario(): FuncionDraft {
    return {
      pelicula_id: '',
      sala_id: null,
      fecha_hora_inicio: '',
      fecha_hora_fin: '',
      formato: '2D',
      audio: 'Castellano',
      precio_base: 5000,
    };
  }
}
