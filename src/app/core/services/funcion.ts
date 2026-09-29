import { Injectable, inject } from '@angular/core';
import { Funcion as FuncionModel } from '../models/funcion.interface';
import { Pelicula } from './pelicula';
import { Sala } from './sala';
import { Supabase } from './supabase';

export type FuncionDraft = Omit<FuncionModel, 'id' | 'created_at'>;

export interface FuncionAdmin extends FuncionModel {
	pelicula_titulo?: string;
	sala_nombre?: string;
}

export interface PatronAsignacion {
	pelicula_id: string;
	diasSemana: number[]; // 0 = domingo ... 6 = sábado
	hora: string; // 'HH:mm'
	formato: FuncionModel['formato'];
	audio: FuncionModel['audio'];
	precio_base: number;
	fecha_desde: string;
	fecha_hasta: string;
}

export interface ResultadoAsignacion {
	creadas: FuncionModel[];
	conflictos: string[];
}

// Margen obligatorio entre el fin de una función y el inicio de la siguiente en la misma sala.
const PAUSA_TECNICA_MINUTOS = 30;

@Injectable({ providedIn: 'root' })
export class Funcion {
	private readonly supabase = inject(Supabase);
	private readonly peliculaService = inject(Pelicula);
	private readonly salaService = inject(Sala);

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

	// Listado enriquecido para el panel de administración, con nombre de película y sala.
	async listarTodas(): Promise<FuncionAdmin[]> {
		const { data, error } = await this.supabase.client
			.from('funciones')
			.select('*, peliculas(titulo), salas(nombre)')
			.order('fecha_hora_inicio', { ascending: true });

		if (error) throw new Error(error.message);
		return (data ?? []).map((fila: any) => ({
			...fila,
			pelicula_titulo: fila.peliculas?.titulo,
			sala_nombre: fila.salas?.nombre,
		})) as FuncionAdmin[];
	}

	async crear(datos: FuncionDraft): Promise<FuncionModel> {
		await this.validarPausaTecnica(datos.sala_id, datos.fecha_hora_inicio, datos.fecha_hora_fin);

		const { data, error } = await this.supabase.client
			.from('funciones')
			.insert(datos)
			.select()
			.single();

		if (error) throw new Error(error.message);
		return data as FuncionModel;
	}

	async actualizar(id: string, datos: FuncionDraft): Promise<FuncionModel> {
		await this.validarPausaTecnica(datos.sala_id, datos.fecha_hora_inicio, datos.fecha_hora_fin, id);

		const { data, error } = await this.supabase.client
			.from('funciones')
			.update(datos)
			.eq('id', id)
			.select()
			.single();

		if (error) throw new Error(error.message);
		return data as FuncionModel;
	}

	async eliminar(id: string): Promise<void> {
		const { error } = await this.supabase.client.from('funciones').delete().eq('id', id);
		if (error) throw new Error(error.message);
	}

	// Verifica que exista una pausa técnica mínima de 30 minutos entre funciones de la misma sala.
	async validarPausaTecnica(
		salaId: number | null,
		inicio: string,
		fin: string,
		excluirFuncionId?: string,
	): Promise<void> {
		if (!salaId) return;

		let query = this.supabase.client.from('funciones').select('id, fecha_hora_inicio, fecha_hora_fin').eq('sala_id', salaId);
		if (excluirFuncionId) query = query.neq('id', excluirFuncionId);

		const { data, error } = await query;
		if (error) throw new Error(error.message);

		const nuevoInicio = new Date(inicio).getTime();
		const nuevoFin = new Date(fin).getTime();
		const margenMs = PAUSA_TECNICA_MINUTOS * 60_000;

		for (const funcion of (data ?? []) as FuncionModel[]) {
			const existenteInicio = new Date(funcion.fecha_hora_inicio).getTime();
			const existenteFin = new Date(funcion.fecha_hora_fin).getTime();

			const hayEspacioAntes = nuevoFin + margenMs <= existenteInicio;
			const hayEspacioDespues = existenteFin + margenMs <= nuevoInicio;

			if (!hayEspacioAntes && !hayEspacioDespues) {
				throw new Error(
					`La sala no respeta la pausa técnica de ${PAUSA_TECNICA_MINUTOS} minutos con la función ` +
					`del ${new Date(funcion.fecha_hora_inicio).toLocaleString('es-AR', { timeZone: 'UTC' })}.`,
				);
			}
		}
	}

	// Genera funciones para un patrón recurrente y asigna automáticamente la primera sala libre.
	async asignacionAutomatica(patron: PatronAsignacion): Promise<ResultadoAsignacion> {
		const [pelicula, salas] = await Promise.all([
			this.peliculaService.obtenerPorId(patron.pelicula_id).catch(() => null),
			this.salaService.listar(),
		]);

		const duracion = pelicula?.duracion_minutos ?? 120;
		const fechas = this.generarFechas(patron.fecha_desde, patron.fecha_hasta, patron.diasSemana);

		const creadas: FuncionModel[] = [];
		const conflictos: string[] = [];

		for (const fecha of fechas) {
			const [hora, minuto] = patron.hora.split(':').map(Number);
			const inicio = new Date(Date.UTC(fecha.getFullYear(), fecha.getMonth(), fecha.getDate(), hora, minuto));
			const fin = new Date(inicio.getTime() + duracion * 60_000);

			let salaAsignada: number | null = null;
			for (const sala of salas) {
				try {
					await this.validarPausaTecnica(sala.id, inicio.toISOString(), fin.toISOString());
					salaAsignada = sala.id;
					break;
				} catch {
					continue;
				}
			}

			if (!salaAsignada) {
				conflictos.push(`${inicio.toLocaleDateString('es-AR', { timeZone: 'UTC' })} ${patron.hora}: sin salas disponibles`);
				continue;
			}

			const nuevaFuncion = await this.crear({
				pelicula_id: patron.pelicula_id,
				sala_id: salaAsignada,
				fecha_hora_inicio: inicio.toISOString(),
				fecha_hora_fin: fin.toISOString(),
				formato: patron.formato,
				audio: patron.audio,
				precio_base: patron.precio_base,
			});
			creadas.push(nuevaFuncion);
		}

		return { creadas, conflictos };
	}

	private generarFechas(desde: string, hasta: string, diasSemana: number[]): Date[] {
		const fechas: Date[] = [];
		const actual = new Date(`${desde}T00:00:00`);
		const limite = new Date(`${hasta}T00:00:00`);

		while (actual <= limite) {
			if (diasSemana.includes(actual.getDay())) fechas.push(new Date(actual));
			actual.setDate(actual.getDate() + 1);
		}

		return fechas;
	}
}

export { Funcion as FuncionService };
