export type EstadoPelicula = 'cartelera' | 'proximamente' | 'finalizada';

export interface Genero {
	id: string;
	nombre: string;
}

export interface Pelicula {
	id: string;
	titulo: string;
	sinopsis: string;
	poster_url: string;
	duracion_minutos: number;
	fecha_estreno: string;
	estado: EstadoPelicula;
	restriccion_edad: string;
	preventa_habilitada: boolean;
	dias_preventa: number;
	precio_regular: number;
	precio_preventa: number | null;
	visible: boolean;
	destacada: boolean;
	generos?: Genero[];
	created_at?: string;
	updated_at?: string;
}
