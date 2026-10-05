import { Injectable, inject } from '@angular/core';
import { RealtimeChannel } from '@supabase/supabase-js';
import { Butaca, ButacaOcupada } from '../models/butaca.interface';
import { Supabase } from './supabase';

const DURACION_BLOQUEO_MINUTOS = 5;

// Gestiona el bloqueo temporal de butacas mientras el usuario completa el checkout
// (evita que dos personas compren el mismo asiento) y su confirmación definitiva.
@Injectable({ providedIn: 'root' })
export class ButacaService {
	private readonly supabase = inject(Supabase).client;
	private readonly sessionId = this.obtenerSessionId();
	private canal: RealtimeChannel | null = null;

	/** Lista las butacas de la sala en el orden usado para presentar el mapa. */
	async listarPorSala(salaId: number): Promise<Butaca[]> {
		// El mapa se construye con las butacas de la sala de la función elegida.
		const { data, error } = await this.supabase
			.from('butacas')
			.select('id, sala_id, fila, columna, numero_asiento, tipo')
			.eq('sala_id', salaId)
			.order('fila')
			.order('columna')
			.order('numero_asiento');

		if (error) throw new Error(error.message);
		return (data ?? []) as Butaca[];
	}

	/** Obtiene los bloqueos de asientos de una función que todavía no vencieron. */
	async listarBloqueosVigentes(funcionId: string): Promise<ButacaOcupada[]> {
		// Solo se consideran bloqueos cuyo vencimiento todavía no pasó.
		const { data, error } = await this.supabase
			.from('butacas_ocupadas')
			.select('*')
			.eq('funcion_id', funcionId)
			.gt('expires_at', new Date().toISOString());

		if (error) throw new Error(error.message);
		return (data ?? []) as ButacaOcupada[];
	}

	/** Devuelve los nombres de las butacas vendidas y no reembolsadas para una función. */
	async listarButacasVendidas(funcionId: string): Promise<string[]> {
		const { data, error } = await this.supabase
			.from('ventas')
			.select('butacas')
			.eq('funcion_id', funcionId)
			.eq('reembolsada', false);

		if (error) throw new Error(`No se pudieron consultar las butacas vendidas: ${error.message}`);
		return (data ?? []).flatMap((venta) => venta.butacas ?? []);
	}

	/** Limpia un bloqueo vencido y crea uno temporal asociado a esta sesión. */
	async bloquear(funcionId: string, butacaId: number, userId: string | null): Promise<ButacaOcupada> {
		// Primero se limpian bloqueos vencidos de esa función y butaca; después se crea
		// uno nuevo asociado a la sesión actual para confirmarlo más adelante.
		const expiresAt = new Date(Date.now() + DURACION_BLOQUEO_MINUTOS * 60_000).toISOString();
		const { error: limpiarError } = await this.supabase
			.from('butacas_ocupadas')
			.delete()
			.eq('funcion_id', funcionId)
			.eq('butaca_id', butacaId)
			.lte('expires_at', new Date().toISOString());
		if (limpiarError) throw new Error(`No se pudo limpiar un bloqueo vencido: ${limpiarError.message}`);

		const { data, error } = await this.supabase
			.from('butacas_ocupadas')
			.insert({
				funcion_id: funcionId,
				butaca_id: butacaId,
				user_id: userId,
				session_id: this.sessionId,
				expires_at: expiresAt,
			})
			.select()
			.single();

		if (error) throw new Error(error.message);
		return data as ButacaOcupada;
	}

	/** Elimina el bloqueo indicado y verifica que se haya encontrado para liberar. */
	async liberar(bloqueoId: string): Promise<void> {
		// Al quitar el registro, la butaca vuelve a estar disponible para otros usuarios.
		const { data, error } = await this.supabase
			.from('butacas_ocupadas')
			.delete()
			.eq('id', bloqueoId)
			.select('id');

		if (error) throw new Error(error.message);
		if (!data?.length) {
			throw new Error('No se pudo liberar la butaca.');
		}
	}

	/** Confirma mediante RPC los bloqueos de esta sesión como parte de la compra. */
	async confirmarCompra(funcionId: string, butacaIds: number[]): Promise<void> {
		// La RPC valida en Supabase que los asientos sigan perteneciendo a esta sesión
		// y convierte los bloqueos temporales en una reserva definitiva.
		const { error } = await this.supabase.rpc('confirmar_butacas_compra', {
			p_funcion_id: funcionId,
			p_session_id: this.sessionId,
			p_butaca_ids: butacaIds,
		});

		if (error) throw new Error(`No se pudieron confirmar permanentemente las butacas: ${error.message}`);
	}

	/** Escucha cambios en los bloqueos de la función y notifica los registros relevantes. */
	suscribir(funcionId: string, alCambiar: (cambio: ButacaOcupada, evento: string) => void): RealtimeChannel {
		// Realtime informa altas, cambios y bajas de bloqueos hechos desde otras pestañas.
		this.canal = this.supabase
			.channel(`butacas-${funcionId}`)
			.on('postgres_changes', {
				event: '*',
				schema: 'public',
				table: 'butacas_ocupadas',
			}, (payload) => {
				const registro = payload.eventType === 'DELETE' ? payload.old : payload.new;
				const cambio = registro as Partial<ButacaOcupada>;
				if (payload.eventType === 'DELETE') {
					if (typeof cambio.id === 'string') alCambiar(cambio as ButacaOcupada, payload.eventType);
					return;
				}
				if (cambio?.funcion_id === funcionId && cambio.butaca_id !== null && cambio.butaca_id !== undefined) {
					alCambiar(cambio as ButacaOcupada, payload.eventType);
				}
			})
			.subscribe();

		return this.canal;
	}

	/** Cierra el canal de Realtime activo y libera la referencia local. */
	destruirSuscripcion(): void {
		// Se cierra el canal al abandonar la pantalla para evitar listeners innecesarios.
		if (this.canal) void this.supabase.removeChannel(this.canal);
		this.canal = null;
	}

	/** Recupera o genera el identificador persistente de esta sesión de selección de asientos. */
	obtenerSessionId(): string {
		const clave = 'gestion-cine-seat-session';
		const existente = sessionStorage.getItem(clave);
		if (existente) return existente;

		// Permite reconocer los bloqueos creados por esta pestaña aunque no haya usuario logueado.
		const nueva = crypto.randomUUID();
		sessionStorage.setItem(clave, nueva);
		return nueva;
	}

	// Identifica si el bloqueo pertenece a esta pestaña/sesión (para mostrarlo como
	// "seleccionado por mí" en vez de "ocupado por otro usuario").
	/** Indica si el bloqueo fue creado por la sesión actual. */
	esMiBloqueo(bloqueo: ButacaOcupada): boolean {
		return bloqueo.session_id === this.sessionId;
	}
}