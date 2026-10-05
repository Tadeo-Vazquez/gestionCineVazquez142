import { Injectable, inject } from '@angular/core';
import { Cupon as CuponModel } from '../models/cupon.interface';
import { Supabase } from './supabase';

export type CuponDraft = Omit<CuponModel, 'id' | 'usos_actuales' | 'created_at'>;

// CRUD de cupones y validaciones de canje: vigencia por fecha, límite de usos
// (contra historial_cupones) y restricción de "primera compra" (contra ventas).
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

	// Busca un cupón por el código que escribe el usuario en el checkout.
	async obtenerPorCodigo(codigo: string): Promise<CuponModel | null> {
		const { data, error } = await this.supabase
			.from('cupones')
			.select('*')
			.eq('codigo', codigo)
			.maybeSingle();

		if (error) throw new Error(error.message);
		return data as CuponModel | null;
	}

	// Cuenta cuántas veces se canjeó el cupón para compararlo contra su usos_maximos.
	async contarCanjes(cuponId: string): Promise<number> {
		const { count, error } = await this.supabase
			.from('historial_cupones')
			.select('id', { count: 'exact', head: true })
			.eq('cupon_id', cuponId);

		if (error) throw new Error(error.message);
		return count ?? 0;
	}

	// Verifica si el usuario ya compró antes, para los cupones tipo 'primera_compra'.
	async tieneComprasPrevias(usuarioId: string): Promise<boolean> {
		const { count, error } = await this.supabase
			.from('ventas')
			.select('orden_id', { count: 'exact', head: true })
			.eq('user_id', usuarioId);

		if (error) throw new Error(error.message);
		return (count ?? 0) > 0;
	}

	// Deja constancia del canje para el historial y para el conteo de usos_maximos.
	async registrarCanje(cuponId: string, usuarioId: string): Promise<void> {
		const { error } = await this.supabase.from('historial_cupones').insert({
			cupon_id: cuponId,
			usuario_id: usuarioId,
		});

		if (error) throw new Error(error.message);
	}

	/** Crea un cupón e inicializa su contador de usos en cero. */
	async crear(datos: CuponDraft): Promise<CuponModel> {
		const { data, error } = await this.supabase
			.from('cupones')
			.insert({ ...datos, usos_actuales: 0 })
			.select()
			.single();

		if (error) throw new Error(error.message);
		return data as CuponModel;
	}

	/** Actualiza los campos indicados del cupón y devuelve el registro resultante. */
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

	/** Cambia el estado activo del cupón para habilitarlo o dejar de ofrecerlo. */
	async alternarActivo(id: string, activo: boolean): Promise<void> {
		const { error } = await this.supabase.from('cupones').update({ activo }).eq('id', id);
		if (error) throw new Error(error.message);
	}

	/** Elimina el cupón identificado. */
	async eliminar(id: string): Promise<void> {
		const { error } = await this.supabase.from('cupones').delete().eq('id', id);
		if (error) throw new Error(error.message);
	}
}

export { Cupon as CuponService };
