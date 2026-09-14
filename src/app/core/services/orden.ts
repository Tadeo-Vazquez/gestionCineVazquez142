import { Injectable, inject } from '@angular/core';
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

@Injectable({ providedIn: 'root' })
export class OrdenService {
	private readonly supabase = inject(Supabase).client;
	private readonly clave = 'gestion-cine-orden-pendiente';

	async obtenerOCrearPendiente(funcionId: string, montoTotal: number, userId: string | null): Promise<OrdenRegistro> {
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
		const { error } = await this.supabase
			.from('ordenes')
			.update({ monto_total: montoTotal, estado: 'confirmada' })
			.eq('id', ordenId);

		if (error) throw new Error(`No se pudo confirmar la orden: ${error.message}`);
		sessionStorage.removeItem(this.clave);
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
