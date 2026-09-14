import { Injectable, inject } from '@angular/core';
import { EstadoPelicula, Genero, Pelicula as PeliculaModel } from '../models/pelicula.interface';
import { Supabase } from './supabase';

@Injectable({ providedIn: 'root' })
export class Pelicula {
	private readonly supabase = inject(Supabase);

	// Consulta películas visibles y permite filtrar por estado para reutilizar la misma operación.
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

		const peliculas = (data ?? []) as PeliculaModel[];
		return this.agregarGeneros(peliculas);
	}

	private async agregarGeneros(peliculas: PeliculaModel[]): Promise<PeliculaModel[]> {
		if (!peliculas.length) return peliculas;

		// Primero obtenemos qué géneros tiene cada película.
		const { data: relaciones, error: relacionesError } = await this.supabase.client
			.from('pelicula_generos')
			.select('pelicula_id, genero_id')
			.in('pelicula_id', peliculas.map((pelicula) => pelicula.id));

		if (relacionesError) throw new Error(relacionesError.message);

		const generoIds = [...new Set((relaciones ?? []).map((relacion) => relacion.genero_id))];
		if (!generoIds.length) return peliculas;

		// Luego buscamos los nombres de esos géneros en una sola consulta.
		const { data: generos, error: generosError } = await this.supabase.client
			.from('generos')
			.select('id, nombre')
			.in('id', generoIds);

		if (generosError) throw new Error(generosError.message);

		return peliculas.map((pelicula) => ({
			...pelicula,
			generos: (relaciones ?? [])
				.filter((relacion) => relacion.pelicula_id === pelicula.id)
				.map((relacion) => generos?.find((genero) => genero.id === relacion.genero_id))
				.filter((genero): genero is Genero => Boolean(genero)),
		}));
	}

	async obtenerPorId(id: string): Promise<PeliculaModel> {
		// Primero se obtiene la película y luego sus géneros relacionados.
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
		// Inserta una película y devuelve el registro creado para actualizar la pantalla.
		const { data, error } = await this.supabase.client
			.from('peliculas')
			.insert(datos)
			.select()
			.single();

		if (error) throw new Error(error.message);
		return data as PeliculaModel;
	}

	async actualizar(id: string, datos: PeliculaDraft): Promise<PeliculaModel> {
		// Actualiza solo la película indicada y devuelve su nuevo estado.
		const { data, error } = await this.supabase.client
			.from('peliculas')
			.update(datos)
			.eq('id', id)
			.select()
			.single();

		if (error) throw new Error(error.message);
		return data as PeliculaModel;
	}

	async obtenerGeneros(): Promise<Genero[]> {
		const { data, error } = await this.supabase.client
			.from('generos')
			.select('id, nombre')
			.order('nombre', { ascending: true });

		if (error) {
			console.error('Error al obtener géneros:', error);
			return [];
		}

		return (data ?? []) as Genero[];
	}
}

export { Pelicula as PeliculaService };

export type PeliculaDraft = Omit<PeliculaModel, 'id' | 'created_at' | 'updated_at'>;
