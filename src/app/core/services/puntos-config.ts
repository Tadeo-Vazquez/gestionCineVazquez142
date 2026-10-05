import { Injectable, inject } from '@angular/core';
import { Supabase } from './supabase';

export type TipoEquivalencia = 'entrada' | 'combo';
export type FormatoEntrada = '2D' | '3D' | '4D' | '5D';

// Una equivalencia define qué recompensa se obtiene y cuántos puntos cuesta.
// Solo una de estas referencias se usa según el tipo: formato_entrada o combo_id.
export interface EquivalenciaPuntos {
	id: string;
	nombre: string;
	tipo: TipoEquivalencia;
	puntos_requeridos: number;
	// Si es false, la opción se conserva en configuración pero no se ofrece al usuario.
	activo: boolean;
	combo_id: number | null;
	formato_entrada: FormatoEntrada | null;
}

// Datos para crear equivalencias; el id lo genera la base de datos.
export type EquivalenciaDraft = Omit<EquivalenciaPuntos, 'id'>;

@Injectable({ providedIn: 'root' })
export class PuntosConfig {
	private readonly supabase = inject(Supabase).client;

	// Regla fija del negocio: cada $1 gastado equivale a 1 punto acumulado, personal e intransferible.
	readonly puntosPorPeso = 1;

	// Incluye equivalencias activas e inactivas; se usa para administrar la configuración.
	/** Lista las equivalencias de canje, ordenadas por costo en puntos. */
	async listar(): Promise<EquivalenciaPuntos[]> {
		const { data, error } = await this.supabase
			.from('equivalencias_puntos')
			.select('*')
			.order('puntos_requeridos');

		if (error) throw new Error(error.message);
		return (data ?? []) as EquivalenciaPuntos[];
	}

	// El checkout solo debe ofrecer canjes activos. El tipo y el formato se filtran
	// después en el modal según el contenido del carrito y la función elegida.
	/** Lista únicamente las equivalencias activas que pueden ofrecerse al usuario. */
	async listarActivas(): Promise<EquivalenciaPuntos[]> {
		const { data, error } = await this.supabase
			.from('equivalencias_puntos')
			.select('*')
			.eq('activo', true)
			.order('puntos_requeridos');

		if (error) throw new Error(`No se pudieron cargar los canjes: ${error.message}`);
		return (data ?? []) as EquivalenciaPuntos[];
	}

	// Operaciones de mantenimiento de equivalencias desde la administración.
	/** Crea una equivalencia de puntos y devuelve el registro generado. */
	async crear(datos: EquivalenciaDraft): Promise<EquivalenciaPuntos> {
		const { data, error } = await this.supabase
			.from('equivalencias_puntos')
			.insert(datos)
			.select()
			.single();

		if (error) throw new Error(error.message);
		return data as EquivalenciaPuntos;
	}

	/** Actualiza una equivalencia existente con los campos recibidos. */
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

	/** Elimina la equivalencia identificada. */
	async eliminar(id: string): Promise<void> {
		const { error } = await this.supabase.from('equivalencias_puntos').delete().eq('id', id);
		if (error) throw new Error(error.message);
	}
}

export { PuntosConfig as PuntosConfigService };
