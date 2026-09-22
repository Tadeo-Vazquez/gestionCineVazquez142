import { DatePipe } from '@angular/common';
import { Component, OnInit, computed, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { AdminNav } from '../../../shared/admin/admin-nav';
import { FuncionAdmin, FuncionDraft, FuncionService, PatronAsignacion } from '../../../core/services/funcion';
import { PeliculaService } from '../../../core/services/pelicula';
import { Pelicula } from '../../../core/models/pelicula.interface';
import { SalaConCapacidad } from '../../../core/models/sala.interface';
import { SalaService } from '../../../core/services/sala';
import { convertirFecha, convertirFechaHora, formatearFecha, formatearFechaHora } from '../../../shared/utils/fecha-format';
import { MostrarFechaHoraPipe } from '../../../shared/pipes/mostrar-fecha-hora.pipe';

type VistaFunciones = 'menu' | 'crear' | 'patron' | 'ver';

@Component({
  imports: [FormsModule, AdminNav, DatePipe],
  selector: 'app-gestion-funciones',
  styleUrls: ['../../../shared/admin/admin-shared.css', './gestion-funciones.css'],
  templateUrl: './gestion-funciones.html',
})
export class GestionFunciones implements OnInit {
  readonly vista = signal<VistaFunciones>('menu');
  readonly funciones = signal<FuncionAdmin[]>([]);
  readonly pagina = signal(1);
  readonly elementosPorPagina = 10;
  readonly totalPaginas = computed(() => Math.max(1, Math.ceil(this.funciones().length / this.elementosPorPagina)));
  readonly paginas = computed(() => Array.from({ length: this.totalPaginas() }, (_, indice) => indice + 1));
  readonly funcionesVisibles = computed(() => {
    const inicio = (this.pagina() - 1) * this.elementosPorPagina;
    return this.funciones().slice(inicio, inicio + this.elementosPorPagina);
  });
  readonly peliculas = signal<Pelicula[]>([]);
  readonly salas = signal<SalaConCapacidad[]>([]);
  readonly cargando = signal(true);
  readonly error = signal('');
  readonly mensaje = signal('');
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
  horaPatronInput = '18:00';
  fechaHoraInicioInput = '';
  fechaHoraFinInput = '';
  peliculaEditando = '';
  fechaDesdeInput = '';
  fechaHastaInput = '';
  patron: PatronAsignacion = {
    pelicula_id: '', diasSemana: [1, 2, 5], hora: '18:00', formato: '2D', audio: 'Castellano',
    precio_base: 5000, fecha_desde: new Date().toISOString().slice(0, 10), fecha_hasta: new Date().toISOString().slice(0, 10),
  };

  constructor(private readonly funcionService: FuncionService, private readonly peliculaService: PeliculaService, private readonly salaService: SalaService) {}

  ngOnInit(): void {
    this.cargar();
    this.peliculaService.listar(undefined, false).then((datos) => this.peliculas.set(datos));
    this.salaService.listar().then((datos) => this.salas.set(datos));
  }

  cargar(): void {
    this.cargando.set(true);
    this.pagina.set(1);
    this.funcionService.listarTodas().then((datos) => this.funciones.set(datos), () => this.error.set('No se pudieron cargar las funciones.')).finally(() => this.cargando.set(false));
  }

  irA(pagina: number): void { this.pagina.set(Math.min(Math.max(1, pagina), this.totalPaginas())); }

  paginaAnterior(): void { this.irA(this.pagina() - 1); }

  paginaSiguiente(): void { this.irA(this.pagina() + 1); }

  mostrarVista(vista: VistaFunciones): void {
    this.vista.set(vista);
    if (vista !== 'crear') this.editandoId.set(null);
  }

  volverAlMenu(): void {
    this.vista.set('menu');
    this.editandoId.set(null);
  }

  guardar(): void {
    this.error.set('');
    const id = this.editandoId();
    const inicio = convertirFechaHora(this.fechaHoraInicioInput);
    const fin = convertirFechaHora(this.fechaHoraFinInput);
    if (!inicio || !fin) {
      this.error.set('Ingresá fechas y horas válidas con formato DD / MM / AAAA HH:mm.');
      return;
    }
    const formulario = { ...this.formulario, fecha_hora_inicio: inicio, fecha_hora_fin: fin };
    const operacion = id ? this.funcionService.actualizar(id, formulario) : this.funcionService.crear(formulario);
    operacion.then(() => {
      this.mensaje.set(id ? 'Función actualizada.' : 'Función creada.');
      this.cancelar();
      if (id) this.vista.set('ver');
      this.cargar();
    }, (e: Error) => this.error.set(e.message || 'No se pudo guardar la función.'));
  }

  editar(funcion: FuncionAdmin): void {
    this.vista.set('ver');
    this.editandoId.set(funcion.id);
    this.formulario = { pelicula_id: funcion.pelicula_id, sala_id: funcion.sala_id, fecha_hora_inicio: funcion.fecha_hora_inicio, fecha_hora_fin: funcion.fecha_hora_fin, formato: funcion.formato, audio: funcion.audio, precio_base: funcion.precio_base };
    this.fechaHoraInicioInput = MostrarFechaHoraPipe.formatear(funcion.fecha_hora_inicio);
    this.fechaHoraFinInput = MostrarFechaHoraPipe.formatear(funcion.fecha_hora_fin);
    this.peliculaEditando = funcion.pelicula_titulo || funcion.pelicula_id;
  }

  cancelar(): void { this.editandoId.set(null); this.formulario = this.nuevoFormulario(); this.fechaHoraInicioInput = ''; this.fechaHoraFinInput = ''; this.peliculaEditando = ''; this.busquedaPelicula.set(''); this.busquedaPeliculaPatron.set(''); }

  cerrarEdicion(): void {
    this.cancelar();
    this.vista.set('ver');
  }

  seleccionarPelicula(pelicula: Pelicula, patron = false, event?: Event): void {
    event?.preventDefault();
    event?.stopPropagation();
    if (patron) {
      this.patron.pelicula_id = pelicula.id;
      this.busquedaPeliculaPatron.set(pelicula.titulo);
    } else {
      this.formulario.pelicula_id = pelicula.id;
      this.busquedaPelicula.set(pelicula.titulo);
    }
  }

  formatearHora(event: Event): void {
    const input = event.target as HTMLInputElement;
    const digits = input.value.replace(/\D/g, '').slice(0, 4);
    this.horaPatronInput = digits.length > 2 ? `${digits.slice(0, 2)}:${digits.slice(2)}` : digits;
  }

  horaValida(value: string): boolean {
    const match = value.match(/^(\d{2}):(\d{2})$/);
    if (!match) return false;
    const hour = Number(match[1]);
    const minute = Number(match[2]);
    return hour >= 8 && hour <= 24 && minute < 60 && (hour < 24 || minute === 0);
  }

  formatearFechaHoraInput(campo: 'inicio' | 'fin', event: Event): void {
    const value = formatearFechaHora((event.target as HTMLInputElement).value);
    if (campo === 'inicio') this.fechaHoraInicioInput = value;
    else this.fechaHoraFinInput = value;
  }

  formatearFechaInput(campo: 'desde' | 'hasta', event: Event): void {
    const value = formatearFecha((event.target as HTMLInputElement).value);
    if (campo === 'desde') this.fechaDesdeInput = value;
    else this.fechaHastaInput = value;
  }

  eliminar(funcion: FuncionAdmin): void {
    if (!confirm('¿Eliminar esta función?')) return;
    this.funcionService.eliminar(funcion.id).then(() => this.cargar(), () => this.error.set('No se pudo eliminar la función.'));
  }

  seleccionarDia(dia: number, marcado: boolean): void { this.patron.diasSemana = marcado ? [...this.patron.diasSemana, dia] : this.patron.diasSemana.filter((actual) => actual !== dia); }

  asignarAutomaticamente(): void {
    this.error.set('');
    if (!this.patron.pelicula_id) {
      this.error.set('Seleccioná una película para la asignación automática.');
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
    this.funcionService.asignacionAutomatica({ ...this.patron, hora: this.horaPatronInput, fecha_desde: desde, fecha_hasta: hasta }).then((resultado) => { this.mensaje.set(`${resultado.creadas.length} funciones asignadas.${resultado.conflictos.length ? ` ${resultado.conflictos.length} conflictos.` : ''}`); this.cargar(); }, (e: Error) => this.error.set(e.message));
  }

  private nuevoFormulario(): FuncionDraft { return { pelicula_id: '', sala_id: null, fecha_hora_inicio: '', fecha_hora_fin: '', formato: '2D', audio: 'Castellano', precio_base: 5000 }; }
}
