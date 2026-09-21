export interface Sala {
	id: number;
	nombre: string;
	costo_extra_vip: number;
	activa: boolean;
	created_at?: string;
}

export interface SalaConCapacidad extends Sala {
	capacidad: number;
}
