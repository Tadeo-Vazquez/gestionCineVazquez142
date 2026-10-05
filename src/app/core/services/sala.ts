import { Injectable, inject } from '@angular/core';
import { Sala as SalaModel, SalaConCapacidad } from '../models/sala.interface';
import { Butaca } from '../models/butaca.interface';
import { FILAS_VIP } from '../utils/butaca';
import { Supabase } from './supabase';

export type SalaDraft = Omit<SalaModel, 'id' | 'capacidad_total'>;

// Estructura fija: A-I, L-Q y R-T son filas de 28 asientos; J y K forman una fila adaptada.
const FILAS_ESTANDAR = ['A', 'B', 'C', 'D', 'E', 'F', 'G', 'H', 'I', 'L', 'M', 'N', 'O', 'P', 'Q'];
// En la base se almacena como J; la interfaz la presenta como J-K porque representa ambas filas unificadas.
const FILA_ADAPTADA = 'J';
const CAPACIDAD_COLUMNAS = [4, 20, 4];
const CAPACIDAD_COLUMNAS_ADAPTADA = [2, 10, 2];

// CRUD de salas de cine. Al crear una sala se generan automáticamente todas sus
// butacas (filas estándar, la fila adaptada J-K y las filas VIP) según un layout fijo.
@Injectable({ providedIn: 'root' })
export class Sala {
	private readonly supabase = inject(Supabase).client;

	/** Lista las salas con su capacidad, usando el conteo de butacas como respaldo. */
	async listar(): Promise<SalaConCapacidad[]> {
		// capacidad_total es el dato oficial de la sala; el conteo de butacas queda
		// como respaldo para detectar salas antiguas o datos incompletos.
		const { data, error } = await this.supabase
			.from('salas')
			.select('*, butacas(count)')
			.order('nombre');

		if (error) throw new Error(error.message);
		return (data ?? []).map((sala: any) => ({
			...sala,
			capacidad: sala.capacidad_total ?? sala.butacas?.[0]?.count ?? 0,
		})) as SalaConCapacidad[];
	}

	/** Obtiene las butacas de una sala ordenadas para construir su mapa visual. */
	async obtenerLayout(salaId: number): Promise<Butaca[]> {
		const { data, error } = await this.supabase
			.from('butacas')
			.select('id, sala_id, fila, columna, numero_asiento, tipo')
			.eq('sala_id', salaId)
			.order('fila')
			.order('columna')
			.order('numero_asiento');

		if (error) throw new Error(error.message);
		return (data ?? []) as Butaca[];
	}

	/** Crea una sala y genera las butacas de su distribución fija. */
	async crear(datos: SalaDraft): Promise<SalaModel> {
		// La sala se inserta primero para obtener su id. Ese id relaciona las 518
		// butacas generadas después con la sala correcta.
		const { data, error } = await this.supabase
			.from('salas')
			.insert({ ...datos, capacidad_total: this.capacidadTotal })
			.select()
			.single();

		if (error) throw new Error(error.message);
		const sala = data as SalaModel;

		const butacas = this.generarButacas(sala.id);
		const { error: butacasError } = await this.supabase.from('butacas').insert(butacas);
		if (butacasError) throw new Error(butacasError.message);

		return sala;
	}

	/** Actualiza los datos de una sala existente y devuelve el registro actualizado. */
	async actualizar(id: number, datos: Partial<SalaDraft>): Promise<SalaModel> {
		const { data, error } = await this.supabase
			.from('salas')
			.update(datos)
			.eq('id', id)
			.select()
			.single();

		if (error) throw new Error(error.message);
		return data as SalaModel;
	}

	/** Elimina primero las butacas asociadas y luego el registro de la sala. */
	async eliminar(id: number): Promise<void> {
		// Se eliminan primero las butacas para no dejar registros huérfanos.
		const { error: butacasError } = await this.supabase.from('butacas').delete().eq('sala_id', id);
		if (butacasError) throw new Error(butacasError.message);

		const { error } = await this.supabase.from('salas').delete().eq('id', id);
		if (error) throw new Error(error.message);
	}

	/** Genera todos los asientos según las filas estándar, adaptadas y VIP definidas. */
	private generarButacas(salaId: number): Omit<Butaca, 'id'>[] {
		const butacas: Omit<Butaca, 'id'>[] = [];

		// La misma función genera los tres bloques de cada fila y asigna el tipo
		// que luego usa la interfaz para color y precio.
		const agregarFila = (fila: string, tipo: Butaca['tipo'], capacidades: number[]) => {
			capacidades.forEach((capacidad, columnaIndex) => {
				for (let asiento = 1; asiento <= capacidad; asiento++) {
					butacas.push({
						sala_id: salaId,
						fila,
						columna: columnaIndex + 1,
						numero_asiento: asiento,
						tipo,
					});
				}
			});
		};

		FILAS_ESTANDAR.forEach((fila) => agregarFila(fila, 'estandar', CAPACIDAD_COLUMNAS));
		agregarFila(FILA_ADAPTADA, 'adaptada', CAPACIDAD_COLUMNAS_ADAPTADA);
		FILAS_VIP.forEach((fila) => agregarFila(fila, 'vip', CAPACIDAD_COLUMNAS));

		return butacas;
	}

	/** Devuelve las letras de las filas estándar del diseño de sala. */
	get filasEstandar(): string[] {
		return FILAS_ESTANDAR;
	}

	/** Devuelve la fila almacenada para representar la sección adaptada J-K. */
	get filaAdaptada(): string {
		return FILA_ADAPTADA;
	}

	/** Devuelve las letras de las filas VIP del diseño de sala. */
	get filasVip(): string[] {
		return FILAS_VIP;
	}

	/** Calcula la capacidad total sumando asientos estándar, adaptados y VIP. */
	get capacidadTotal(): number {
		const capacidadPorFila = CAPACIDAD_COLUMNAS.reduce((total, valor) => total + valor, 0);
		const capacidadAdaptada = CAPACIDAD_COLUMNAS_ADAPTADA.reduce((total, valor) => total + valor, 0);
		return capacidadPorFila * (FILAS_ESTANDAR.length + FILAS_VIP.length) + capacidadAdaptada;
	}
}

export { Sala as SalaService };
