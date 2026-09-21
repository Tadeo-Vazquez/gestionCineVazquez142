import { Pelicula } from './pelicula.interface';

export interface DatosPerfilUsuario {
	nombre: string;
	apellido: string;
	fecha_nacimiento: string;
	tipo_sangre: string;
	color_ojos: string;
	dias_vacaciones: number;
}

export interface PeliculaVista {
	pelicula: Pelicula;
	fechaFuncion: string | null;
	calificacion: number | null;
	resena: string | null;
}

export interface CanjePuntos {
	id: string;
	descripcion: string;
	puntos: number;
	fecha: string;
}

export interface MovimientoCredito {
	id: string;
	descripcion: string;
	monto: number;
	fecha: string;
}