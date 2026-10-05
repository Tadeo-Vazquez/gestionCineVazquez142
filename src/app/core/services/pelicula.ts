import { Injectable, inject } from '@angular/core';
import { EstadoPelicula, Genero, Pelicula as PeliculaModel } from '../models/pelicula.interface';
import { Resena } from '../models/resena.interface';
import { Supabase } from './supabase';

@Injectable({ providedIn: 'root' })
export class Pelicula {
	private readonly supabase = inject(Supabase);

	// Consulta películas visibles y permite filtrar por estado para reutilizar la misma operación.
	/** Lista películas con filtros opcionales y agrega los géneros asociados a cada una. */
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

	/** Enriquece cada película con sus géneros usando consultas agrupadas para toda la lista. */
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

	/** Obtiene una película visible por ID junto con sus géneros relacionados. */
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

	/** Lista las reseñas de una película desde las más recientes. */
	async listarResenas(peliculaId: string): Promise<Resena[]> {
		const { data, error } = await this.supabase.client
			.from('reviews')
			.select('calificacion, comentario, created_at')
			.eq('pelicula_id', peliculaId)
			.order('created_at', { ascending: false });

		if (error) throw new Error(`No se pudieron cargar las reseñas: ${error.message}`);
		return (data ?? []) as Resena[];
	}

	/** Inserta una película y devuelve el registro creado para actualizar la pantalla. */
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

	/** Sube el póster al almacenamiento y devuelve su URL pública. */
	async subirPoster(archivo: File): Promise<string> {
		const extension = archivo.name.split('.').pop()?.toLowerCase() || 'jpg';
		const ruta = `posters/${crypto.randomUUID()}.${extension}`;
		const { error } = await this.supabase.client.storage
			.from('peliculas_imagenes')
			.upload(ruta, archivo, { contentType: archivo.type, upsert: false });

		if (error) throw new Error(`No se pudo subir el póster: ${error.message}`);
		return this.supabase.client.storage.from('peliculas_imagenes').getPublicUrl(ruta).data.publicUrl;
	}

	/** Actualiza solo la película indicada y devuelve su nuevo estado. */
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

	/** Cambia si la película se marca como destacada en la portada. */
	async actualizarDestacada(id: string, destacada: boolean): Promise<void> {
		const { error } = await this.supabase.client
			.from('peliculas')
			.update({ destacada })
			.eq('id', id);

		if (error) throw new Error(error.message);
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

	// Reemplaza por completo la relación pelicula_generos para el título indicado.
	async asignarGeneros(peliculaId: string, generoIds: string[]): Promise<void> {
		const { error: borrarError } = await this.supabase.client
			.from('pelicula_generos')
			.delete()
			.eq('pelicula_id', peliculaId);
		if (borrarError) throw new Error(`No se pudieron actualizar los géneros: ${borrarError.message}`);

		if (!generoIds.length) return;

		const { error } = await this.supabase.client
			.from('pelicula_generos')
			.insert(generoIds.map((generoId) => ({ pelicula_id: peliculaId, genero_id: generoId })));
		if (error) throw new Error(`No se pudieron guardar los géneros: ${error.message}`);
	}

	async eliminar(id: string): Promise<void> {
		const { error } = await this.supabase.client.from('peliculas').delete().eq('id', id);
		if (error) throw new Error(error.message);
	}

	// Combina el ranking de ventas con las películas en cartelera para mostrar
	// las más vendidas primero (usado en el carrusel de la página principal).
	async obtenerTopVendidasEnCartelera(peliculas: PeliculaModel[], limite = 3): Promise<PeliculaModel[]> {
		const ranking = await this.obtenerRankingVentas().catch(() => []);
		const entradasPorPelicula = new Map(ranking.map(({ pelicula_id, entradas }) => [pelicula_id, entradas]));

		return peliculas
			.filter((pelicula) => pelicula.estado === 'cartelera')
			.sort((a, b) => (entradasPorPelicula.get(b.id) ?? 0) - (entradasPorPelicula.get(a.id) ?? 0))
			.slice(0, limite);
	}

	// Actualiza la marca de "destacada" (usada en portada) para exactamente las películas indicadas.
	// Marcar "destacadas" reemplaza la selección completa: primero desmarca todas
	// (update masivo con una condición siempre verdadera) y luego marca solo las indicadas.
	async marcarDestacadas(idsDestacados: string[]): Promise<void> {
		const { error: limpiarError } = await this.supabase.client
			.from('peliculas')
			.update({ destacada: false })
			.neq('id', '00000000-0000-0000-0000-000000000000');
		if (limpiarError) throw new Error(limpiarError.message);

		if (!idsDestacados.length) return;

		const { error } = await this.supabase.client
			.from('peliculas')
			.update({ destacada: true })
			.in('id', idsDestacados);
		if (error) throw new Error(error.message);
	}

	// Ranking de películas por entradas vendidas, usado en el dashboard y para sugerir destacadas.
	async obtenerRankingVentas(desde?: string): Promise<{ pelicula_id: string; titulo: string; entradas: number }[]> {
		let query = this.supabase.client.from('ventas').select('pelicula_id, entradas_vendidas, vendida_en');
		if (desde) query = query.gte('vendida_en', desde);

		const { data, error } = await query;
		if (error) throw new Error(error.message);

		const acumulado = new Map<string, number>();
		for (const fila of (data ?? []) as { pelicula_id: string; entradas_vendidas: number | null }[]) {
			if (!fila.pelicula_id) continue;
			acumulado.set(fila.pelicula_id, (acumulado.get(fila.pelicula_id) ?? 0) + Number(fila.entradas_vendidas ?? 0));
		}

		const ids = [...acumulado.keys()];
		if (!ids.length) return [];

		const { data: peliculas, error: peliculasError } = await this.supabase.client
			.from('peliculas')
			.select('id, titulo')
			.in('id', ids);
		if (peliculasError) throw new Error(peliculasError.message);

		return ids
			.map((id) => ({
				pelicula_id: id,
				titulo: peliculas?.find((pelicula) => pelicula.id === id)?.titulo ?? 'Desconocida',
				entradas: acumulado.get(id) ?? 0,
			}))
			.sort((a, b) => b.entradas - a.entradas);
	}
}

export { Pelicula as PeliculaService };

export type PeliculaDraft = Omit<PeliculaModel, 'id' | 'created_at' | 'updated_at'>;
