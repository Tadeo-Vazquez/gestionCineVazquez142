import { Injectable, inject } from '@angular/core';
import { Sala as SalaModel, SalaConCapacidad } from '../models/sala.interface';
import { Butaca } from '../models/butaca.interface';
import { Supabase } from './supabase';

export type SalaDraft = Omit<SalaModel, 'id' | 'created_at'>;

// Estructura fija de la sala: 19 filas (A-T) con J y K unificadas en una fila adaptada.
const FILAS_ESTANDAR = ['A', 'B', 'C', 'D', 'E', 'F', 'G', 'H', 'I', 'L', 'M', 'N', 'O', 'P', 'Q'];
const FILA_ADAPTADA = 'J-K';
const FILAS_VIP = ['R', 'S', 'T'];
// 3 columnas por fila: pasillo izquierdo (2), bloque central (10) y pasillo derecho (2).
const CAPACIDAD_COLUMNAS = [2, 10, 2];

@Injectable({ providedIn: 'root' })
export class Sala {
	private readonly supabase = inject(Supabase).client;

	async listar(): Promise<SalaConCapacidad[]> {
		const { data, error } = await this.supabase
			.from('salas')
			.select('*, butacas(count)')
			.order('nombre');

		if (error) throw new Error(error.message);
		return (data ?? []).map((sala: any) => ({
			...sala,
			capacidad: sala.butacas?.[0]?.count ?? 0,
		})) as SalaConCapacidad[];
	}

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

	async crear(datos: SalaDraft): Promise<SalaModel> {
		// Se crea la sala y luego se generan sus butacas siguiendo el patrón fijo de 19 filas.
		const { data, error } = await this.supabase
			.from('salas')
			.insert(datos)
			.select()
			.single();

		if (error) throw new Error(error.message);
		const sala = data as SalaModel;

		const butacas = this.generarButacas(sala.id);
		const { error: butacasError } = await this.supabase.from('butacas').insert(butacas);
		if (butacasError) throw new Error(butacasError.message);

		return sala;
	}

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

	async eliminar(id: number): Promise<void> {
		// Se eliminan primero las butacas para no dejar registros huérfanos.
		const { error: butacasError } = await this.supabase.from('butacas').delete().eq('sala_id', id);
		if (butacasError) throw new Error(butacasError.message);

		const { error } = await this.supabase.from('salas').delete().eq('id', id);
		if (error) throw new Error(error.message);
	}

	private generarButacas(salaId: number): Omit<Butaca, 'id'>[] {
		const butacas: Omit<Butaca, 'id'>[] = [];

		const agregarFila = (fila: string, tipo: Butaca['tipo']) => {
			CAPACIDAD_COLUMNAS.forEach((capacidad, columnaIndex) => {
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

		FILAS_ESTANDAR.forEach((fila) => agregarFila(fila, 'estandar'));
		agregarFila(FILA_ADAPTADA, 'adaptada');
		FILAS_VIP.forEach((fila) => agregarFila(fila, 'vip'));

		return butacas;
	}

	get filasEstandar(): string[] {
		return FILAS_ESTANDAR;
	}

	get filaAdaptada(): string {
		return FILA_ADAPTADA;
	}

	get filasVip(): string[] {
		return FILAS_VIP;
	}

	get capacidadTotal(): number {
		const capacidadPorFila = CAPACIDAD_COLUMNAS.reduce((total, valor) => total + valor, 0);
		return capacidadPorFila * (FILAS_ESTANDAR.length + 1 + FILAS_VIP.length);
	}
}

export { Sala as SalaService };
