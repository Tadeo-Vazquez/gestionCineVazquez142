import { Injectable, inject } from '@angular/core';
import { Cupon as CuponModel } from '../models/cupon.interface';
import { Supabase } from './supabase';

export type CuponDraft = Omit<CuponModel, 'id' | 'usos_actuales' | 'created_at'>;

@Injectable({ providedIn: 'root' })
export class Cupon {
	private readonly supabase = inject(Supabase).client;

	async listar(): Promise<CuponModel[]> {
		const { data, error } = await this.supabase
			.from('cupones')
			.select('*')
			.order('created_at', { ascending: false });

		if (error) throw new Error(error.message);
		return (data ?? []) as CuponModel[];
	}

	async crear(datos: CuponDraft): Promise<CuponModel> {
		const { data, error } = await this.supabase
			.from('cupones')
			.insert({ ...datos, usos_actuales: 0 })
			.select()
			.single();

		if (error) throw new Error(error.message);
		return data as CuponModel;
	}

	async actualizar(id: string, datos: Partial<CuponDraft>): Promise<CuponModel> {
		const { data, error } = await this.supabase
			.from('cupones')
			.update(datos)
			.eq('id', id)
			.select()
			.single();

		if (error) throw new Error(error.message);
		return data as CuponModel;
	}

	async alternarActivo(id: string, activo: boolean): Promise<void> {
		const { error } = await this.supabase.from('cupones').update({ activo }).eq('id', id);
		if (error) throw new Error(error.message);
	}

	async eliminar(id: string): Promise<void> {
		const { error } = await this.supabase.from('cupones').delete().eq('id', id);
		if (error) throw new Error(error.message);
	}
}

export { Cupon as CuponService };
