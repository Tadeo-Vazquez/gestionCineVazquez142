import { Injectable, inject } from '@angular/core';
import { Supabase } from './supabase';

export type TipoEquivalencia = 'entrada' | 'combo';
export type FormatoEntrada = '2D' | '3D' | '4D' | '5D';

export interface EquivalenciaPuntos {
	id: string;
	nombre: string;
	tipo: TipoEquivalencia;
	puntos_requeridos: number;
	activo: boolean;
	combo_id: number | null;
	formato_entrada: FormatoEntrada | null;
}

export type EquivalenciaDraft = Omit<EquivalenciaPuntos, 'id'>;

@Injectable({ providedIn: 'root' })
export class PuntosConfig {
	private readonly supabase = inject(Supabase).client;

	// Regla fija del negocio: cada $1 gastado equivale a 1 punto acumulado, personal e intransferible.
	readonly puntosPorPeso = 1;

	async listar(): Promise<EquivalenciaPuntos[]> {
		const { data, error } = await this.supabase
			.from('equivalencias_puntos')
			.select('*')
			.order('puntos_requeridos');

		if (error) throw new Error(error.message);
		return (data ?? []) as EquivalenciaPuntos[];
	}

	async crear(datos: EquivalenciaDraft): Promise<EquivalenciaPuntos> {
		const { data, error } = await this.supabase
			.from('equivalencias_puntos')
			.insert(datos)
			.select()
			.single();

		if (error) throw new Error(error.message);
		return data as EquivalenciaPuntos;
	}

	async actualizar(id: string, datos: Partial<EquivalenciaDraft>): Promise<EquivalenciaPuntos> {
		const { data, error } = await this.supabase
			.from('equivalencias_puntos')
			.update(datos)
			.eq('id', id)
			.select()
			.single();

		if (error) throw new Error(error.message);
		return data as EquivalenciaPuntos;
	}

	async eliminar(id: string): Promise<void> {
		const { error } = await this.supabase.from('equivalencias_puntos').delete().eq('id', id);
		if (error) throw new Error(error.message);
	}
}

export { PuntosConfig as PuntosConfigService };
