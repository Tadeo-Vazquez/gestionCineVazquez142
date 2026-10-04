import { Funcion } from './funcion.interface';
import { Producto } from './producto.interface';
import { TipoItemCandy } from './candy.interface';

export interface ProductoCompra extends Producto {
	cantidad: number;
	tipoCandy?: TipoItemCandy;
	referenciaCandy?: number;
}

export interface DatosComprador {
	nombre: string;
	apellido: string;
	email: string;
	telefono: string;
}

export interface Compra {
	id: string;
	qr: string;
	funcion: Funcion | null;
	peliculaTitulo: string;
	esPreventa?: boolean;
	butacas: string[];
	butacasVip?: string[];
	productos: ProductoCompra[];
	comprador: DatosComprador;
	metodoPago: 'tarjeta' | 'transferencia';
	total: number;
	puntosCanjeados?: number;
	creditosUsados?: number;
	puntosSumados?: number;
	puntosTotales?: number;
	aviso?: string;
	fechaCompra: string;
}
