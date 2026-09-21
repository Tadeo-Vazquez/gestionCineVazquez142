export type TipoCupon = 'primera_compra' | 'mayor_50' | 'general';

export interface Cupon {
	id: string;
	codigo: string;
	tipo: TipoCupon;
	descuento_porcentaje: number;
	activo: boolean;
	usos_maximos: number | null;
	usos_actuales: number;
	fecha_inicio: string | null;
	fecha_fin: string | null;
	descripcion: string | null;
	edad_minima: number | null;
	created_at?: string;
}
