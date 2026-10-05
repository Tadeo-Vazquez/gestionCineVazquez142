import { Component, OnDestroy, OnInit, computed, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { AdminHeading } from '../../../shared/admin/admin-heading';
import { AuditoriaService } from '../../../core/services/auditoria';
import { EstadoPelicula, Genero, Pelicula } from '../../../core/models/pelicula.interface';
import { PeliculaDraft, PeliculaService } from '../../../core/services/pelicula';
import { ConfirmDialog } from '../../../shared/modals/confirm-dialog/confirm-dialog';
import { ConfirmModal } from '../../../shared/modals/confirm-modal/confirm-modal';
import { calcularTotalPaginas, crearNumerosPagina, limitarPagina, obtenerElementosPagina } from '../../../shared/utils/paginacion';

const RESTRICCIONES = ['ATP', '+13', '+18'] as const;
type VistaPeliculas = 'menu' | 'crear' | 'ver';

// CRUD de películas para el panel de administración: alta/edición con subida de
// póster (arrastrar y soltar o input de archivo), asignación de géneros, marcado
// de "destacada" y paginación del listado. Cada acción relevante queda en auditoría.
@Component({
  imports: [FormsModule, AdminHeading, ConfirmDialog, ConfirmModal],
  selector: 'app-gestion-peliculas',
  styleUrls: ['../../../shared/admin/admin-shared.css', './gestion-peliculas.css'],
  templateUrl: './gestion-peliculas.html',
})
export class GestionPeliculas implements OnInit, OnDestroy {
  readonly vista = signal<VistaPeliculas>('menu');
  readonly peliculas = signal<Pelicula[]>([]);
  readonly pagina = signal(1);
  readonly elementosPorPagina = 8;
  readonly totalPaginas = computed(() => calcularTotalPaginas(this.peliculas().length, this.elementosPorPagina));
  readonly paginas = computed(() => crearNumerosPagina(this.totalPaginas()));
  readonly peliculasVisibles = computed(() => obtenerElementosPagina(this.peliculas(), this.pagina(), this.elementosPorPagina));
  readonly generosDisponibles = signal<Genero[]>([]);
  readonly cargando = signal(true);
  readonly guardando = signal(false);
  readonly error = signal('');
  readonly mensaje = signal('');
  readonly modalVisible = signal(false);
  readonly modalMessage = signal('');
  readonly confirmandoEliminacion = signal(false);
  readonly peliculaPendienteNombre = signal('');
  private peliculaPendiente: Pelicula | null = null;
  readonly actualizandoDestacada = signal<string | null>(null);
  readonly rankingVentas = signal<{ pelicula_id: string; titulo: string; entradas: number }[]>([]);
  readonly estados: EstadoPelicula[] = ['cartelera', 'proximamente', 'finalizada'];
  readonly restricciones = RESTRICCIONES;
  posterSeleccionado: File | null = null;
  posterPreviewUrl = '';
  isDragging = false;
  readonly formularioInicial: PeliculaDraft = {
    titulo: '',
    sinopsis: '',
    poster_url: '',
    duracion_minutos: 120,
    fecha_estreno: new Date().toISOString().slice(0, 10),
    estado: 'proximamente',
    restriccion_edad: 'ATP',
    preventa_habilitada: false,
    dias_preventa: 7,
    precio_regular: 5000,
    precio_preventa: null,
    visible: true,
    destacada: false,
  };
  formulario: PeliculaDraft = { ...this.formularioInicial };
  generosSeleccionados: string[] = [];
  editandoId: string | null = null;

  constructor(
    private readonly peliculaService: PeliculaService,
    private readonly auditoria: AuditoriaService,
  ) {}

  /** Carga el listado, los géneros disponibles y el ranking inicial de ventas. */
  ngOnInit(): void {
    this.cargar();
    this.peliculaService.obtenerGeneros().then((generos) => this.generosDisponibles.set(generos));
    this.peliculaService.obtenerRankingVentas().then((ranking) => this.rankingVentas.set(ranking.slice(0, 3)));
  }

  /** Libera la URL temporal de la vista previa al destruir el componente. */
  ngOnDestroy(): void {
    this.limpiarPosterPreview();
  }

  /** Actualiza el listado de películas y vuelve a la primera página. */
  cargar(): void {
    this.cargando.set(true);
		this.pagina.set(1);
    this.peliculaService.listar(undefined, false).then(
      (peliculas) => this.peliculas.set(peliculas),
      () => this.error.set('No pudimos cargar las películas.'),
    ).finally(() => this.cargando.set(false));
  }

  /** Cambia a la página solicitada del listado. */
  irA(pagina: number): void {
    this.pagina.set(limitarPagina(pagina, this.totalPaginas()));
  }

  /** Cambia de vista, reinicia el formulario y limpia mensajes anteriores. */
  mostrarVista(vista: VistaPeliculas): void {
    this.vista.set(vista);
    this.reiniciarFormulario();
    this.mensaje.set('');
    this.error.set('');
  }

  /** Regresa al menú y descarta los cambios no guardados del formulario. */
  volverAlMenu(): void {
    this.vista.set('menu');
    this.reiniciarFormulario();
  }

  /** Retrocede una página del listado de películas. */
  paginaAnterior(): void {
    this.irA(this.pagina() - 1);
  }

  /** Avanza una página del listado de películas. */
  paginaSiguiente(): void {
    this.irA(this.pagina() + 1);
  }

  /** Indica si la película identificada está marcada como destacada. */
  estaDestacada(peliculaId: string): boolean {
    return this.peliculas().find((pelicula) => pelicula.id === peliculaId)?.destacada ?? false;
  }

  /** Actualiza el estado destacado de la película y registra la acción en auditoría. */
  async alternarDestacada(peliculaId: string, destacada: boolean): Promise<void> {
    this.actualizandoDestacada.set(peliculaId);
    this.error.set('');

    try {
      await this.peliculaService.actualizarDestacada(peliculaId, destacada);
      this.peliculas.update((peliculas) => peliculas.map((pelicula) =>
        pelicula.id === peliculaId ? { ...pelicula, destacada } : pelicula,
      ));
      this.mensaje.set(destacada ? 'Película marcada como destacada.' : 'Película quitada de destacadas.');
      await this.auditoria.registrar(
        destacada ? 'Película marcada como destacada' : 'Película quitada de destacadas',
        peliculaId,
      );
    } catch {
      this.error.set('No se pudo actualizar el estado destacado.');
    } finally {
      this.actualizandoDestacada.set(null);
    }
  }

  /** Copia los datos de una película al formulario de edición y carga sus géneros. */
  editar(pelicula: Pelicula): void {
    this.vista.set('crear');
    this.editandoId = pelicula.id;
    this.formulario = {
      titulo: pelicula.titulo,
      sinopsis: pelicula.sinopsis,
      poster_url: pelicula.poster_url,
      duracion_minutos: pelicula.duracion_minutos,
      fecha_estreno: pelicula.fecha_estreno,
      estado: pelicula.estado,
      restriccion_edad: pelicula.restriccion_edad,
      preventa_habilitada: pelicula.preventa_habilitada,
      dias_preventa: pelicula.dias_preventa,
      precio_regular: pelicula.precio_regular,
      precio_preventa: pelicula.precio_preventa,
      visible: pelicula.visible,
      destacada: pelicula.destacada,
    };
    this.posterSeleccionado = null;
    this.limpiarPosterPreview();
    this.generosSeleccionados = (pelicula.generos ?? []).map((genero) => genero.id);
    this.mensaje.set('');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  /** Cancela la edición y vuelve a los valores iniciales del formulario. */
  cancelar(): void {
    this.reiniciarFormulario();
  }

  /** Restablece datos, póster, géneros y estado de arrastre del formulario. */
  private reiniciarFormulario(): void {
    this.editandoId = null;
    this.formulario = { ...this.formularioInicial };
    this.posterSeleccionado = null;
    this.limpiarPosterPreview();
    this.generosSeleccionados = [];
    this.isDragging = false;
  }

  /** Toma el archivo seleccionado en el campo de carga para validarlo y previsualizarlo. */
  seleccionarPoster(evento: Event): void {
    const input = evento.target as HTMLInputElement;
    const archivo = input.files?.[0];
    if (!archivo) return;
    this.procesarPoster(archivo, input);
  }

  /** Evita la apertura del archivo durante el arrastre y activa el estilo de zona receptora. */
  onDragOver(evento: DragEvent): void {
    evento.preventDefault();
    this.isDragging = true;
  }

  /** Desactiva el estilo de arrastre cuando el archivo sale de la zona receptora. */
  onDragLeave(evento: DragEvent): void {
    evento.preventDefault();
    this.isDragging = false;
  }

  /** Recibe el archivo soltado y lo envía al mismo proceso de validación del selector. */
  onDrop(evento: DragEvent): void {
    evento.preventDefault();
    this.isDragging = false;
    const archivo = evento.dataTransfer?.files[0];
    if (archivo) this.procesarPoster(archivo);
  }

  // Valida tipo y tamaño del archivo, y genera una URL local (blob) para mostrar
  // la vista previa antes de subirlo realmente a Supabase Storage al guardar.
  private procesarPoster(archivo: File, input?: HTMLInputElement): void {
    if (!archivo.type.startsWith('image/')) {
      this.error.set('El póster debe ser una imagen válida.');
      if (input) input.value = '';
      return;
    }
    if (archivo.size > 5 * 1024 * 1024) {
      this.error.set('El póster no puede superar los 5 MB.');
      if (input) input.value = '';
      return;
    }

    this.error.set('');
    this.posterSeleccionado = archivo;
    this.limpiarPosterPreview();
    this.posterPreviewUrl = URL.createObjectURL(archivo);
  }

  /** Revoca la URL temporal del póster para liberar memoria del navegador. */
  private limpiarPosterPreview(): void {
    if (this.posterPreviewUrl.startsWith('blob:')) {
      URL.revokeObjectURL(this.posterPreviewUrl);
    }
    this.posterPreviewUrl = '';
  }

  /** Agrega o quita un género de la lista de géneros seleccionados. */
  alternarGenero(id: string, marcado: boolean): void {
    this.generosSeleccionados = marcado
      ? [...this.generosSeleccionados, id]
      : this.generosSeleccionados.filter((generoId) => generoId !== id);
  }

  // Sube el póster (si se eligió uno nuevo), crea o actualiza la película y por
  // último sincroniza sus géneros. Todo se registra en el log de auditoría.
  async guardar(): Promise<void> {
    const errorValidacion = this.validarFormulario();
    if (errorValidacion) {
      this.error.set(errorValidacion);
      return;
    }

    this.guardando.set(true);
    this.error.set('');
    this.modalMessage.set(this.editandoId ? 'Actualizando película...' : 'Creando película...');
    this.modalVisible.set(true);

    try {
      const posterUrl = this.posterSeleccionado
        ? await this.peliculaService.subirPoster(this.posterSeleccionado)
        : this.formulario.poster_url;
      if (!posterUrl) {
        this.error.set('Selecciona un póster para la película.');
        return;
      }

      const datos = { ...this.formulario, poster_url: posterUrl };
      const pelicula = this.editandoId
        ? await this.peliculaService.actualizar(this.editandoId, datos)
        : await this.peliculaService.crear(datos);
      await this.peliculaService.asignarGeneros(pelicula.id, this.generosSeleccionados);
      await this.auditoria.registrar(
        this.editandoId ? 'Actualización de película' : 'Creación de película',
        pelicula.titulo,
      );
      this.mensaje.set(this.editandoId ? 'Película actualizada.' : 'Película creada.');
        this.modalMessage.set(this.editandoId ? 'Película actualizada.' : 'Película creada.');
      this.cancelar();
      this.cargar();
        window.setTimeout(() => this.modalVisible.set(false), 1200);
    } catch (error) {
        this.modalVisible.set(false);
      this.error.set(error instanceof Error
        ? error.message
        : 'No se pudo guardar la película. Revisa los datos e intenta nuevamente.');
    } finally {
      this.guardando.set(false);
    }
  }

  /** Comprueba los campos obligatorios y las reglas del formulario antes de guardar. */
  private validarFormulario(): string | null {
    if (!this.formulario.titulo.trim()) return 'El título es obligatorio.';
    if (!this.formulario.sinopsis.trim()) return 'La sinopsis es obligatoria.';
    if (!this.formulario.fecha_estreno) return 'La fecha de estreno es obligatoria.';
    if (!this.posterSeleccionado && !this.formulario.poster_url) return 'El póster es obligatorio.';
    if (this.formulario.duracion_minutos <= 0) return 'La duración debe ser mayor a cero.';
    if (this.formulario.precio_regular < 0) return 'El precio regular no puede ser negativo.';
    if (!this.generosSeleccionados.length) return 'Selecciona al menos un género.';
    if (this.formulario.preventa_habilitada) {
      if (!this.formulario.dias_preventa || this.formulario.dias_preventa <= 0) {
        return 'Los días de preventa son obligatorios.';
      }
      if (this.formulario.precio_preventa === null || this.formulario.precio_preventa < 0) {
        return 'El precio de preventa es obligatorio.';
      }
    }
    return null;
  }

  /** Abre la confirmación de eliminación de la película elegida. */
  eliminar(pelicula: Pelicula): void {
    this.peliculaPendiente = pelicula;
    this.peliculaPendienteNombre.set(pelicula.titulo);
    this.confirmandoEliminacion.set(true);
  }

  /** Descarta la película pendiente y cierra el diálogo de eliminación. */
  cancelarEliminacion(): void {
    this.peliculaPendiente = null;
    this.peliculaPendienteNombre.set('');
    this.confirmandoEliminacion.set(false);
  }

  /** Elimina la película, registra la acción y actualiza el listado. */
  async confirmarEliminacion(): Promise<void> {
    const pelicula = this.peliculaPendiente;
    this.cancelarEliminacion();
    if (!pelicula) return;
    try {
      await this.peliculaService.eliminar(pelicula.id);
      await this.auditoria.registrar('Eliminación de película', pelicula.titulo);
      this.mensaje.set('Película eliminada.');
      this.cargar();
    } catch {
      this.error.set('No se pudo eliminar la película.');
    }
  }

}
