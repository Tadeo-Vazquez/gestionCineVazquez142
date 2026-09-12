export type FormatoFuncion = '2D' | '3D' | '4D' | '5D';
export type AudioFuncion = 'Castellano' | 'Subtitulada';

export interface Funcion {
	id: string;
	pelicula_id: string;
	sala_id: number | null;
	fecha_hora_inicio: string;
	fecha_hora_fin: string;
	formato: FormatoFuncion;
	audio: AudioFuncion;
	precio_base: number;
	created_at?: string;
}
