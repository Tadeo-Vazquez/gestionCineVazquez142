import { Injectable } from '@angular/core';
import { Compra as CompraModel, DatosComprador, ProductoCompra } from '../models/compra.interface';

@Injectable({ providedIn: 'root' })
export class CompraService {
	private readonly clave = 'gestion-cine-compra-confirmada';

	guardar(compra: CompraModel): void {
		sessionStorage.setItem(this.clave, JSON.stringify(compra));
	}

	guardarCompraCandy(
		productos: ProductoCompra[],
		comprador: DatosComprador,
		metodoPago: CompraModel['metodoPago'],
		identificadores?: { id: string; qr: string },
	): CompraModel {
		const compra: CompraModel = {
			id: identificadores?.id ?? crypto.randomUUID(),
			qr: identificadores?.qr ?? crypto.randomUUID(),
			funcion: null,
			peliculaTitulo: 'Compra independiente de Candy Bar',
			butacas: [],
			productos,
			comprador,
			metodoPago,
			total: productos.reduce((total, producto) => total + producto.precio * producto.cantidad, 0),
			fechaCompra: new Date().toISOString(),
		};
		this.guardar(compra);
		return compra;
	}

	obtener(): CompraModel | null {
		const compra = sessionStorage.getItem(this.clave);
		if (!compra) return null;

		try {
			return JSON.parse(compra) as CompraModel;
		} catch {
			return null;
		}
	}

	limpiar(): void {
		sessionStorage.removeItem(this.clave);
	}
}
