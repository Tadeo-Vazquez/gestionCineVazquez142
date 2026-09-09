import { Injectable, inject } from '@angular/core';
import { EstadoPelicula, Genero, Pelicula as PeliculaModel } from '../models/pelicula.interface';
import { Supabase } from './supabase';

@Injectable({ providedIn: 'root' })
export class Pelicula {
	private readonly supabase = inject(Supabase);

	async listar(estado?: EstadoPelicula, soloVisibles = true): Promise<PeliculaModel[]> {
		let query = this.supabase.client
			.from('peliculas')
			.select('*')
			.order('fecha_estreno', { ascending: false });

		if (soloVisibles) {
			query = query.eq('visible', true);
		}
		if (estado) {
			query = query.eq('estado', estado);
		}

		const { data, error } = await query;
		if (error) throw new Error(error.message);
		return (data ?? []) as PeliculaModel[];
	}

	async obtenerPorId(id: string): Promise<PeliculaModel> {
		const { data, error } = await this.supabase.client
			.from('peliculas')
			.select('*')
			.eq('id', id)
			.eq('visible', true)
			.single();

		if (error) throw new Error(error.message);

		const { data: relaciones, error: relacionesError } = await this.supabase.client
			.from('pelicula_generos')
			.select('genero_id')
			.eq('pelicula_id', id);

		if (relacionesError) throw new Error(relacionesError.message);

		const generoIds = (relaciones).map((relacion) => relacion.genero_id);
		let generos: Genero[] = [];

		if (generoIds.length) {
			const { data: generosData, error: generosError } = await this.supabase.client
				.from('generos')
				.select('id, nombre')
				.in('id', generoIds);

			if (generosError) throw new Error(generosError.message);
			generos = (generosData ?? []) as Genero[];
		}

		return { ...data, generos } as PeliculaModel;
	}

	async crear(datos: PeliculaDraft): Promise<PeliculaModel> {
		const { data, error } = await this.supabase.client
			.from('peliculas')
			.insert(datos)
			.select()
			.single();

		if (error) throw new Error(error.message);
		return data as PeliculaModel;
	}

	async actualizar(id: string, datos: PeliculaDraft): Promise<PeliculaModel> {
		const { data, error } = await this.supabase.client
			.from('peliculas')
			.update(datos)
			.eq('id', id)
			.select()
			.single();

		if (error) throw new Error(error.message);
		return data as PeliculaModel;
	}
}

export { Pelicula as PeliculaService };

export type PeliculaDraft = Omit<PeliculaModel, 'id' | 'created_at' | 'updated_at'>;
