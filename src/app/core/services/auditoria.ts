import { Injectable, inject } from '@angular/core';
import { Supabase } from './supabase';

export interface LogActividad {
	id: string;
	fecha_hora: string;
	usuario_email: string;
	accion: string;
	detalle: string | null;
}

export interface FiltroAuditoria {
	desde?: string;
	hasta?: string;
	usuario?: string;
	accion?: string;
}

@Injectable({ providedIn: 'root' })
export class Auditoria {
	private readonly supabase = inject(Supabase).client;

	// Registra una acción administrativa; se usa desde el resto de los módulos de gestión.
	async registrar(accion: string, detalle?: string): Promise<void> {
		const { data: userData } = await this.supabase.auth.getUser();
		const { error } = await this.supabase.from('log_actividad').insert({
			usuario_email: userData?.user?.email ?? 'desconocido',
			accion,
			detalle: detalle ?? null,
			fecha_hora: new Date().toISOString(),
		});

		// Un fallo al auditar no debe interrumpir la operación principal.
		if (error) console.error('No se pudo registrar la auditoría:', error.message);
	}

	/** Consulta hasta 300 registros recientes y aplica los filtros opcionales indicados. */
	async listar(filtro: FiltroAuditoria = {}): Promise<LogActividad[]> {
		let query = this.supabase
			.from('log_actividad')
			.select('*')
			.order('fecha_hora', { ascending: false })
			.limit(300);

		if (filtro.desde) query = query.gte('fecha_hora', filtro.desde);
		if (filtro.hasta) query = query.lte('fecha_hora', filtro.hasta);
		if (filtro.usuario) query = query.ilike('usuario_email', `%${filtro.usuario}%`);
		if (filtro.accion) query = query.ilike('accion', `%${filtro.accion}%`);

		const { data, error } = await query;
		if (error) throw new Error(error.message);
		return (data ?? []) as LogActividad[];
	}
}

export { Auditoria as AuditoriaService };
