export interface CandyProducto {
	id: number;
	nombre: string;
	categoria: string;
	precio: number;
	imagen_url: string | null;
}

export interface CandyCombo {
	id: number;
	nombre: string;
	descripcion: string | null;
	precio_combo: number;
	destacado: boolean;
}

export type TipoItemCandy = 'producto' | 'combo';