import { Injectable, inject } from '@angular/core';
import { DatosComprador, ProductoCompra } from '../models/compra.interface';
import { Supabase } from './supabase';

interface OrdenPendienteSesion {
	funcionId: string;
	ordenId: string;
	qrToken: string;
}

interface OrdenRegistro {
	id: string;
	codigo_qr_token: string;
}

interface RegistroVenta {
	ordenId: string;
	userId: string | null;
	funcionId: string;
	peliculaId: string;
	entradasVendidas: number;
	butacas: string[];
	productos: ProductoCompra[];
	comprador: DatosComprador;
	metodoPago: 'tarjeta' | 'transferencia';
	montoEntradas: number;
	montoCandy: number;
	montoTotal: number;
}

@Injectable({ providedIn: 'root' })
export class OrdenService {
	private readonly supabase = inject(Supabase).client;
	private readonly clave = 'gestion-cine-orden-pendiente';

	async obtenerOCrearPendiente(funcionId: string, montoTotal: number, userId: string | null): Promise<OrdenRegistro> {
		// Se reutiliza la orden guardada en sessionStorage para evitar duplicarla
		// si el usuario recarga checkout durante la misma función.
		const guardada = this.obtenerDeSesion();
		if (guardada?.funcionId === funcionId) {
			return { id: guardada.ordenId, codigo_qr_token: guardada.qrToken };
		}

		const ordenId = crypto.randomUUID();
		const qrToken = crypto.randomUUID();
		const { error } = await this.supabase
			.from('ordenes')
			.insert({
				id: ordenId,
				user_id: userId,
				monto_total: montoTotal,
				estado: 'pendiente',
				codigo_qr_token: qrToken,
			});

		if (error) throw new Error(`No se pudo crear la orden pendiente: ${error.message}`);
		const orden = { id: ordenId, codigo_qr_token: qrToken };
		sessionStorage.setItem(this.clave, JSON.stringify({ funcionId, ordenId: orden.id, qrToken: orden.codigo_qr_token }));
		return orden;
	}

	async confirmar(ordenId: string, montoTotal: number): Promise<void> {
		// La orden pasa de pendiente a confirmada solo después de confirmar las butacas.
		const { error } = await this.supabase
			.from('ordenes')
			.update({ monto_total: montoTotal, estado: 'confirmada' })
			.eq('id', ordenId);

		if (error) throw new Error(`No se pudo confirmar la orden: ${error.message}`);
		sessionStorage.removeItem(this.clave);
	}

	async registrarVenta(venta: RegistroVenta): Promise<void> {
		// La venta reúne entradas, Candy Bar, comprador y método de pago para reportes.
		// upsert evita duplicarla si el proceso se reintenta con la misma orden.
		const { error } = await this.supabase
			.from('ventas')
			.upsert({
				orden_id: venta.ordenId,
				user_id: venta.userId,
				funcion_id: venta.funcionId,
				pelicula_id: venta.peliculaId,
				entradas_vendidas: venta.entradasVendidas,
				butacas: venta.butacas,
				productos: venta.productos,
				comprador: venta.comprador,
				metodo_pago: venta.metodoPago,
				monto_entradas: venta.montoEntradas,
				monto_candy: venta.montoCandy,
				monto_total: venta.montoTotal,
			}, { onConflict: 'orden_id' });

		if (error) throw new Error(`No se pudo registrar la venta: ${error.message}`);
	}

	async registrarVentaCandy(
		userId: string,
		productos: ProductoCompra[],
		comprador: DatosComprador,
		metodoPago: 'tarjeta' | 'transferencia',
		montoTotal: number,
	): Promise<void> {
		const { error } = await this.supabase
			.from('ventas')
			.insert({
				orden_id: crypto.randomUUID(),
				user_id: userId,
				funcion_id: null,
				pelicula_id: null,
				entradas_vendidas: 0,
				butacas: [],
				productos,
				comprador,
				metodo_pago: metodoPago,
				monto_entradas: 0,
				monto_candy: montoTotal,
				monto_total: montoTotal,
			});

		if (error) throw new Error(`No se pudo registrar la venta de Candy Bar: ${error.message}`);
	}

	private obtenerDeSesion(): OrdenPendienteSesion | null {
		const guardada = sessionStorage.getItem(this.clave);
		if (!guardada) return null;

		try {
			return JSON.parse(guardada) as OrdenPendienteSesion;
		} catch {
			return null;
		}
	}
}
