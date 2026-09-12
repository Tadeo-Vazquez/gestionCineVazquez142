import { Funcion } from './funcion.interface';
import { Producto } from './producto.interface';

export interface ProductoCompra extends Producto {
	cantidad: number;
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
	funcion: Funcion;
	 peliculaTitulo: string;
	butacas: string[];
	productos: ProductoCompra[];
	comprador: DatosComprador;
	metodoPago: 'tarjeta' | 'transferencia';
	total: number;
	fechaCompra: string;
}
