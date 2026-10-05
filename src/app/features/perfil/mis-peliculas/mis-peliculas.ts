import { DatePipe, DecimalPipe } from '@angular/common';
import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { PeliculaVista } from '../../../core/models/perfil.interface';
import { PerfilService } from '../../../core/services/perfil';
import { ConfirmDialog } from '../../../shared/modals/confirm-dialog/confirm-dialog';
import { ConfirmModal } from '../../../shared/modals/confirm-modal/confirm-modal';
import { calcularTotalPaginas, crearNumerosPagina, limitarPagina, obtenerElementosPagina } from '../../../shared/utils/paginacion';
import { DatosResena, ResenaModal } from './resena-modal/resena-modal';

@Component({
  imports: [DatePipe, DecimalPipe, RouterLink, ConfirmDialog, ConfirmModal, ResenaModal],
  selector: 'app-mis-peliculas',
  styleUrl: './mis-peliculas.css',
  templateUrl: './mis-peliculas.html',
})
export class MisPeliculas implements OnInit {
  readonly perfil = inject(PerfilService);
  readonly pagina = signal(1);
  readonly elementosPorPagina = 9;
  readonly totalPaginas = computed(() => calcularTotalPaginas(this.perfil.peliculasVistas().length, this.elementosPorPagina));
  readonly paginaActual = computed(() => limitarPagina(this.pagina(), this.totalPaginas()));
  readonly paginas = computed(() => crearNumerosPagina(this.totalPaginas()));
  readonly peliculasVisibles = computed(() => obtenerElementosPagina(
    this.perfil.peliculasVistas(),
    this.paginaActual(),
    this.elementosPorPagina,
  ));
  readonly peliculaParaCalificar = signal<PeliculaVista | null>(null);
  readonly guardandoResena = signal(false);
  readonly errorResena = signal('');
  readonly peliculaParaDevolver = signal<PeliculaVista | null>(null);
  readonly solicitandoDevolucion = signal(false);
  readonly errorDevolucion = signal('');

  /** Carga los datos del perfil y las películas vistas al iniciar la página. */
  ngOnInit(): void { void this.perfil.cargar(); }

  /** Cambia la página visible, limitando el valor al rango disponible. */
  irA(pagina: number): void { this.pagina.set(limitarPagina(pagina, this.totalPaginas())); }

  /** Indica si la función ya ocurrió y la entrada no fue reembolsada, por lo que se puede reseñar. */
  puedeCalificar(vista: PeliculaVista): boolean {
    if (!vista.fechaFuncion || vista.reembolsada) return false;
    const inicioFuncion = Date.parse(vista.fechaFuncion);
    return Number.isFinite(inicioFuncion) && inicioFuncion <= Date.now();
  }

  /** Indica si la función aún no ocurrió y la entrada cumple las condiciones para pedir devolución. */
  puedeSolicitarDevolucion(vista: PeliculaVista): boolean {
    if (!vista.fechaFuncion || vista.usada || vista.reembolsada || vista.montoDevolucion <= 0) return false;
    const inicioFuncion = Date.parse(vista.fechaFuncion);
    return Number.isFinite(inicioFuncion) && inicioFuncion > Date.now();
  }

  /** Abre el diálogo para solicitar una devolución y limpia cualquier error anterior. */
  abrirSolicitudDevolucion(vista: PeliculaVista): void {
    this.errorDevolucion.set('');
    this.peliculaParaDevolver.set(vista);
  }

  /** Cierra el diálogo de devolución, excepto mientras la solicitud está en curso. */
  cancelarSolicitudDevolucion(): void {
    if (this.solicitandoDevolucion()) return;
    this.peliculaParaDevolver.set(null);
    this.errorDevolucion.set('');
  }

  /** Solicita la devolución de la orden seleccionada y gestiona el estado y los errores del proceso. */
  async confirmarDevolucion(): Promise<void> {
    const vista = this.peliculaParaDevolver();
    if (!vista || this.solicitandoDevolucion()) return;

    this.solicitandoDevolucion.set(true);
    this.errorDevolucion.set('');
    try {
      await this.perfil.solicitarDevolucion(vista.ordenId);
      this.peliculaParaDevolver.set(null);
    } catch (error) {
      this.errorDevolucion.set(error instanceof Error ? error.message : 'No se pudo procesar la devolución.');
    } finally {
      this.solicitandoDevolucion.set(false);
    }
  }

  /** Abre el formulario de reseña para la película seleccionada y limpia errores anteriores. */
  abrirCalificacion(vista: PeliculaVista): void {
    this.errorResena.set('');
    this.peliculaParaCalificar.set(vista);
  }

  /** Cierra el formulario de reseña, excepto mientras se está guardando. */
  cerrarCalificacion(): void {
    if (this.guardandoResena()) return;
    this.peliculaParaCalificar.set(null);
    this.errorResena.set('');
  }

  /** Guarda la calificación y el comentario de la película seleccionada, gestionando el resultado. */
  async guardarCalificacion(datos: DatosResena): Promise<void> {
    const vista = this.peliculaParaCalificar();
    if (!vista) return;

    this.guardandoResena.set(true);
    this.errorResena.set('');
    try {
      await this.perfil.guardarResena(vista.pelicula.id, datos.calificacion, datos.comentario);
      this.peliculaParaCalificar.set(null);
    } catch (error) {
      this.errorResena.set(error instanceof Error ? error.message : 'No se pudo guardar tu reseña.');
    } finally {
      this.guardandoResena.set(false);
    }
  }
}
