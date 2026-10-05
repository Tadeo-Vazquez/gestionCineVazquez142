import { Injectable, inject } from '@angular/core';
import { AccesoRapido } from '../models/acceso-rapido.interface';
import { Supabase } from './supabase';

@Injectable({ providedIn: 'root' })
export class AccesoRapidoService {
	private readonly supabase = inject(Supabase).client;

	/** Obtiene los accesos rápidos ordenados según su fecha de creación. */
	async listar(): Promise<AccesoRapido[]> {
		const { data, error } = await this.supabase
			.from('accesos_rapidos')
			.select('*')
			.order('created_at', { ascending: true });

		if (error) throw new Error(error.message);
		return (data ?? []) as AccesoRapido[];
	}

	/** Actualiza el estado activo de un acceso rápido. */
	async alternarActivo(id: string, activo: boolean): Promise<void> {
		const { error } = await this.supabase
			.from('accesos_rapidos')
			.update({ activo })
			.eq('id', id);

		if (error) throw new Error(error.message);
	}
}