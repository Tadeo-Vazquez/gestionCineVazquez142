import { Component, OnInit, computed, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { AdminNav } from '../../../shared/admin/admin-nav';
import { FuncionAdmin, FuncionDraft, FuncionService, PatronAsignacion } from '../../../core/services/funcion';
import { PeliculaService } from '../../../core/services/pelicula';
import { Pelicula } from '../../../core/models/pelicula.interface';
import { SalaConCapacidad } from '../../../core/models/sala.interface';
import { SalaService } from '../../../core/services/sala';

@Component({
  imports: [FormsModule, AdminNav],
  selector: 'app-gestion-funciones',
  styleUrls: ['../../../shared/admin/admin-shared.css', './gestion-funciones.css'],
  templateUrl: './gestion-funciones.html',
})
export class GestionFunciones implements OnInit {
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
  readonly horas = Array.from({ length: 34 }, (_, indice) => {
    const minutos = 8 * 60 + indice * 30;
    return `${String(Math.floor(minutos / 60)).padStart(2, '0')}:${String(minutos % 60).padStart(2, '0')}`;
  });
  readonly dias = ['Domingo', 'Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes', 'Sábado'];
  formulario: FuncionDraft = this.nuevoFormulario();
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

  guardar(): void {
    this.error.set('');
    const id = this.editandoId();
    const operacion = id ? this.funcionService.actualizar(id, this.formulario) : this.funcionService.crear(this.formulario);
    operacion.then(() => { this.mensaje.set(id ? 'Función actualizada.' : 'Función creada.'); this.cancelar(); this.cargar(); }, (e: Error) => this.error.set(e.message || 'No se pudo guardar la función.'));
  }

  editar(funcion: FuncionAdmin): void {
    this.editandoId.set(funcion.id);
    this.formulario = { pelicula_id: funcion.pelicula_id, sala_id: funcion.sala_id, fecha_hora_inicio: funcion.fecha_hora_inicio, fecha_hora_fin: funcion.fecha_hora_fin, formato: funcion.formato, audio: funcion.audio, precio_base: funcion.precio_base };
  }

  cancelar(): void { this.editandoId.set(null); this.formulario = this.nuevoFormulario(); }

  eliminar(funcion: FuncionAdmin): void {
    if (!confirm('¿Eliminar esta función?')) return;
    this.funcionService.eliminar(funcion.id).then(() => this.cargar(), () => this.error.set('No se pudo eliminar la función.'));
  }

  seleccionarDia(dia: number, marcado: boolean): void { this.patron.diasSemana = marcado ? [...this.patron.diasSemana, dia] : this.patron.diasSemana.filter((actual) => actual !== dia); }

  asignarAutomaticamente(): void {
    this.error.set('');
    this.funcionService.asignacionAutomatica(this.patron).then((resultado) => { this.mensaje.set(`${resultado.creadas.length} funciones asignadas.${resultado.conflictos.length ? ` ${resultado.conflictos.length} conflictos.` : ''}`); this.cargar(); }, (e: Error) => this.error.set(e.message));
  }

  private nuevoFormulario(): FuncionDraft { return { pelicula_id: '', sala_id: null, fecha_hora_inicio: '', fecha_hora_fin: '', formato: '2D', audio: 'Castellano', precio_base: 5000 }; }
}
