import { Injectable, inject } from '@angular/core';
import { DatosComprador, ProductoCompra } from '../models/compra.interface';
import { Supabase } from './supabase';

// Datos de la orden pendiente que se guardan en sessionStorage para no duplicarla
// si el usuario recarga la página de checkout antes de confirmar.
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

export interface VentaParaValidar {
	orden_id: string;
	funcion_id: string | null;
	entradas_vendidas: number | null;
	butacas: string[] | null;
	productos: { nombre?: string; cantidad?: number; precio?: number }[];
	comprador: { nombre?: string; apellido?: string; email?: string; telefono?: string };
	monto_total: number;
	usada: boolean;
	peliculas: { titulo: string } | null;
	funciones: { fecha_hora_inicio: string; formato: string; audio: string } | null;
}

// Gestiona el ciclo de vida de una compra: crear la orden pendiente, confirmarla,
// registrar la venta final y validar el QR que usa el empleado en la puerta.
@Injectable({ providedIn: 'root' })
export class OrdenService {
	private readonly supabase = inject(Supabase).client;
	private readonly clave = 'gestion-cine-orden-pendiente';

	// Busca la venta asociada a un QR escaneado y valida que el token coincida
	// con el de la orden (evita aceptar un QR falso con solo el ID adivinado).
	/** Consulta la venta por orden y, si se proporciona, verifica también el token QR. */
	async obtenerVentaParaValidar(ordenId: string, token?: string): Promise<VentaParaValidar | null> {
		const { data, error } = await this.supabase
			.from('ventas')
			.select('orden_id, funcion_id, entradas_vendidas, butacas, productos, comprador, monto_total, usada, peliculas(titulo), funciones(fecha_hora_inicio, formato, audio), ordenes!inner(codigo_qr_token)')
			.eq('orden_id', ordenId)
			.maybeSingle();

		if (error) throw new Error(`No se pudo consultar la venta: ${error.message}`);
		if (!data) return null;

		const relacionOrden = data.ordenes as unknown as { codigo_qr_token: string } | { codigo_qr_token: string }[];
		const orden = Array.isArray(relacionOrden) ? relacionOrden[0] : relacionOrden;
		if (!orden) return null;
		if (token && orden.codigo_qr_token !== token) return null;

		return data as unknown as VentaParaValidar;
	}

	// Marca la venta como usada solo si todavía no lo estaba. Esto evita validar
	// dos veces una entrada o entregar dos veces un pedido independiente de Candy Bar.
	/** Marca una venta como utilizada solo si todavía no fue confirmada. */
	async marcarVentaUsada(ordenId: string): Promise<boolean> {
		const { data, error } = await this.supabase
			.from('ventas')
			.update({ usada: true })
			.eq('orden_id', ordenId)
			.eq('usada', false)
			.select('orden_id')
			.maybeSingle();

		if (error) throw new Error(`No se pudo confirmar la entrada: ${error.message}`);
		return Boolean(data);
	}

	/** Reutiliza una orden pendiente de esta sesión o crea una nueva para la función indicada. */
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

	/** Cambia la orden a confirmada y elimina de la sesión la referencia pendiente. */
	async confirmar(ordenId: string, montoTotal: number): Promise<void> {
		// La orden pasa de pendiente a confirmada solo después de confirmar las butacas.
		const { data, error } = await this.supabase
			.from('ordenes')
			.update({ monto_total: montoTotal, estado: 'confirmada' })
			.eq('id', ordenId)
			.select('id')
			.maybeSingle();

		if (error) throw new Error(`No se pudo confirmar la orden: ${error.message}`);
		if (!data) throw new Error('Supabase no actualizó la orden. Revisá los permisos RLS de actualización para la tabla ordenes.');
		sessionStorage.removeItem(this.clave);
	}

	/** Registra los datos de la venta asociados a una orden, evitando duplicados por reintento. */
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

	// Compra independiente de Candy Bar (sin entradas ni función asociada): crea la
	// orden ya confirmada y su venta en un solo paso.
	/** Crea una orden confirmada de Candy Bar y registra sus productos como venta. */
	async registrarVentaCandy(
		userId: string,
		productos: ProductoCompra[],
		comprador: DatosComprador,
		metodoPago: 'tarjeta' | 'transferencia',
		montoTotal: number,
	): Promise<OrdenRegistro> {
		const orden: OrdenRegistro = {
			id: crypto.randomUUID(),
			codigo_qr_token: crypto.randomUUID(),
		};
		const { error: errorOrden } = await this.supabase
			.from('ordenes')
			.insert({
				id: orden.id,
				user_id: userId,
				monto_total: montoTotal,
				estado: 'confirmada',
				codigo_qr_token: orden.codigo_qr_token,
			});

		if (errorOrden) throw new Error(`No se pudo crear la orden de Candy Bar: ${errorOrden.message}`);

		const { error } = await this.supabase
			.from('ventas')
			.insert({
				orden_id: orden.id,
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

		if (error) {
			await this.supabase.from('ordenes').delete().eq('id', orden.id);
			throw new Error(`No se pudo registrar la venta de Candy Bar: ${error.message}`);
		}

		return orden;
	}

	// Lee la orden pendiente guardada en esta pestaña (si existe) para reutilizarla.
	/** Recupera la orden pendiente de la sesión; devuelve null si no existe o no se puede parsear. */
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
