import { Injectable, inject } from '@angular/core';
import { Funcion as FuncionModel } from '../models/funcion.interface';
import { HorarioSala, PAUSA_TECNICA_MINUTOS, SalaAsignable, seleccionarSalaDisponible } from '../utils/disponibilidad-salas';
import { Pelicula } from './pelicula';
import { Supabase } from './supabase';

export type FuncionDraft = Omit<FuncionModel, 'id' | 'created_at'>;

export interface FuncionAdmin extends FuncionModel {
	pelicula_titulo?: string;
	sala_nombre?: string;
}

export interface PatronAsignacion {
	pelicula_id: string;
	sala_id: number | null;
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

interface SalaDisponible extends SalaAsignable {
	nombre: string;
}

// CRUD de funciones (horarios de proyección). Se encarga de asignar sala
// automáticamente cuando no se elige una y de respetar la pausa técnica entre funciones.
@Injectable({ providedIn: 'root' })
export class Funcion {
	private readonly supabase = inject(Supabase);
	private readonly peliculaService = inject(Pelicula);

	// Las funciones se ordenan cronológicamente para mostrarlas en la selección de horario.
	/** Lista las funciones de una película ordenadas desde el horario más próximo. */
	async listarPorPelicula(peliculaId: string): Promise<FuncionModel[]> {
		const { data, error } = await this.supabase.client
			.from('funciones')
			.select('*')
			.eq('pelicula_id', peliculaId)
			.order('fecha_hora_inicio', { ascending: true });

		if (error) throw new Error(error.message);
		return (data ?? []) as FuncionModel[];
	}

	/** Obtiene una función por ID para consultar datos como sala y precio. */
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
	/** Lista las funciones del panel administrativo incluyendo los nombres de película y sala. */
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

	/** Asigna una sala si hace falta, valida la pausa técnica e inserta una función. */
	async crear(datos: FuncionDraft): Promise<FuncionModel> {
		// sala_id null significa "automática": elegir una sala activa antes de guardar.
		const datosAsignados = datos.sala_id === null
			? await this.asignarSalaAutomatica(datos)
			: datos;
		await this.validarPausaTecnica(datosAsignados.sala_id, datosAsignados.fecha_hora_inicio, datosAsignados.fecha_hora_fin);

		const { data, error } = await this.supabase.client
			.from('funciones')
			.insert(datosAsignados)
			.select()
			.single();

		if (error) throw new Error(error.message);
		return data as FuncionModel;
	}

	/** Valida la disponibilidad de la sala y actualiza los datos de la función indicada. */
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

	/** Elimina la función indicada. */
	async eliminar(id: string): Promise<void> {
		const { error } = await this.supabase.client.from('funciones').delete().eq('id', id);
		if (error) throw new Error(error.message);
	}

	// Verifica que exista una pausa técnica mínima de 30 minutos entre funciones de la misma sala.
	/** Rechaza horarios que se solapen o no respeten la pausa técnica mínima en la sala. */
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
					`del ${new Date(funcion.fecha_hora_inicio).toLocaleString('es-AR', { timeZone: 'America/Argentina/Buenos_Aires' })}.`,
				);
			}
		}
	}

	// Valida el patrón completo en memoria antes de insertarlo; un solo conflicto cancela todo el lote.
	/** Genera las fechas del patrón, asigna salas disponibles y crea las funciones si no hay conflictos. */
	async crearDesdePatron(patron: PatronAsignacion): Promise<ResultadoAsignacion> {
		const pelicula = await this.peliculaService.obtenerPorId(patron.pelicula_id).catch(() => null);

		const duracion = pelicula?.duracion_minutos ?? 120;
		const fechas = this.generarFechas(patron.fecha_desde, patron.fecha_hasta, patron.diasSemana);
		if (!fechas.length) throw new Error('El patrón no genera fechas con los días seleccionados.');

		const salas = await this.obtenerSalasActivas();
		if (!salas.length) throw new Error('No se pudieron crear las funciones: no hay salas activas para asignar.');
		if (patron.sala_id !== null && !salas.some((sala) => sala.id === patron.sala_id)) {
			throw new Error('No se pudieron crear las funciones: la sala seleccionada no existe o está inactiva.');
		}

		const horarios = await this.obtenerHorariosSalas(salas.map((sala) => sala.id));
		const asignaciones: FuncionDraft[] = [];
		const conflictos: string[] = [];

		for (const fecha of fechas) {
			const [hora, minuto] = patron.hora.split(':').map(Number);
			const inicio = new Date(Date.UTC(fecha.getFullYear(), fecha.getMonth(), fecha.getDate(), hora + 3, minuto));
			const fin = new Date(inicio.getTime() + duracion * 60_000);
			const sala = seleccionarSalaDisponible(salas, inicio, fin, horarios, patron.sala_id);

			if (!sala) {
				const motivo = patron.sala_id === null
					? 'no hay una sala activa disponible respetando la pausa técnica de 30 minutos'
					: `la sala ${patron.sala_id} está ocupada o no respeta la pausa técnica de 30 minutos`;
				conflictos.push(`${inicio.toLocaleDateString('es-AR', { timeZone: 'America/Argentina/Buenos_Aires' })} ${patron.hora}: ${motivo}`);
				continue;
			}

			const horarioAsignado: HorarioSala = {
				sala_id: sala.id,
				fecha_hora_inicio: inicio.toISOString(),
				fecha_hora_fin: fin.toISOString(),
			};
			// Reserva en memoria para que las siguientes fechas del lote vean esta asignación.
			horarios.push(horarioAsignado);
			asignaciones.push({
				pelicula_id: patron.pelicula_id,
				sala_id: sala.id,
				fecha_hora_inicio: horarioAsignado.fecha_hora_inicio,
				fecha_hora_fin: horarioAsignado.fecha_hora_fin,
				formato: patron.formato,
				audio: patron.audio,
				precio_base: patron.precio_base,
			});
		}

		if (conflictos.length) {
			throw new Error(`No se crearon funciones porque no fue posible asignar sala a todas las fechas:\n${conflictos.join('\n')}`);
		}

		// El insert único evita crear solo una parte del patrón si falla una fecha.
		const { data, error } = await this.supabase.client.from('funciones').insert(asignaciones).select();
		if (error) throw new Error(`No se pudieron crear las funciones del patrón: ${error.message}`);
		return { creadas: (data ?? []) as FuncionModel[], conflictos: [] };
	}

	// Cuando el admin no elige sala, se busca automáticamente la primera sala activa
	// que esté libre en ese horario (respetando la pausa técnica).
	/** Selecciona automáticamente una sala activa disponible para el intervalo recibido. */
	private async asignarSalaAutomatica(datos: FuncionDraft): Promise<FuncionDraft> {
		const salas = await this.obtenerSalasActivas();
		if (!salas.length) throw new Error('No se pudo crear la función: no hay salas activas para asignar.');

		const horarios = await this.obtenerHorariosSalas(salas.map((sala) => sala.id));
		const inicio = new Date(datos.fecha_hora_inicio);
		const fin = new Date(datos.fecha_hora_fin);
		const sala = seleccionarSalaDisponible(salas, inicio, fin, horarios);
		if (!sala) throw new Error('No se pudo crear la función: no hay una sala activa disponible en ese horario respetando la pausa técnica de 30 minutos.');

		return { ...datos, sala_id: sala.id };
	}

	/** Lista las salas activas que pueden asignarse a funciones. */
	private async obtenerSalasActivas(): Promise<SalaDisponible[]> {
		const { data, error } = await this.supabase.client
			.from('salas')
			.select('id, nombre')
			.eq('activa', true)
			.order('nombre');

		if (error) throw new Error(`No se pudieron consultar las salas activas: ${error.message}`);
		return (data ?? []) as SalaDisponible[];
	}

	/** Consulta los intervalos ya programados para las salas indicadas. */
	private async obtenerHorariosSalas(salaIds: number[]): Promise<HorarioSala[]> {
		const { data, error } = await this.supabase.client
			.from('funciones')
			.select('sala_id, fecha_hora_inicio, fecha_hora_fin')
			.in('sala_id', salaIds);

		if (error) throw new Error(`No se pudo consultar la disponibilidad de las salas: ${error.message}`);
		return (data ?? []) as HorarioSala[];
	}

	// Recorre día por día entre 'desde' y 'hasta', quedando solo con los días de la
	// semana incluidos en diasSemana (0=domingo ... 6=sábado).
	/** Genera las fechas del rango cuyos días de semana están seleccionados. */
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
