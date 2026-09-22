export interface Sala {
	id: number;
	nombre: string;
	capacidad_total: number;
	activa: boolean;
}

export interface SalaConCapacidad extends Sala {
	capacidad: number;
}
