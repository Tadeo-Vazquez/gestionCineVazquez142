import { Funcion } from './funcion.interface';
import { Producto } from './producto.interface';
import { TipoItemCandy } from './candy.interface';

export interface ProductoCompra extends Producto {
	cantidad: number;
	tipoCandy?: TipoItemCandy;
	referenciaCandy?: number;
	// Metadatos presentes en productos agregados mediante un canje fijo de puntos.
	puntosCanje?: number;
	equivalenciaPuntosId?: string;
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
	// Total de puntos gastados, incluyendo equivalencias fijas y puntos usados como descuento.
	puntosCanjeados?: number;
	creditosUsados?: number;
	puntosSumados?: number;
	puntosTotales?: number;
	aviso?: string;
	fechaCompra: string;
}
