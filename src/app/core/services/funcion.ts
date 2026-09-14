import { Injectable, inject } from '@angular/core';
import { Funcion as FuncionModel } from '../models/funcion.interface';
import { Supabase } from './supabase';

@Injectable({ providedIn: 'root' })
export class Funcion {
	private readonly supabase = inject(Supabase);

	// Las funciones se ordenan cronológicamente para mostrarlas en la selección de horario.
	async listarPorPelicula(peliculaId: string): Promise<FuncionModel[]> {
		const { data, error } = await this.supabase.client
			.from('funciones')
			.select('*')
			.eq('pelicula_id', peliculaId)
			.order('fecha_hora_inicio', { ascending: true });

		if (error) throw new Error(error.message);
		return (data ?? []) as FuncionModel[];
	}

	async obtenerPorId(funcionId: string): Promise<FuncionModel> {
		// Se usa al pasar de horario a butacas para conocer sala y precio base.
		const { data, error } = await this.supabase.client
			.from('funciones')
			.select('*')
			.eq('id', funcionId)
			.single();

		if (error) throw new Error(error.message);
		return data as FuncionModel;
	}
}

export { Funcion as FuncionService };
