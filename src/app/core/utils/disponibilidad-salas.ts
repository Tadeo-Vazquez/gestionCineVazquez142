export const PAUSA_TECNICA_MINUTOS = 30;

export interface SalaAsignable {
	id: number;
}

export interface HorarioSala {
	sala_id: number;
	fecha_hora_inicio: string;
	fecha_hora_fin: string;
}

/** Una sala queda libre solo si mantiene 30 minutos entre ambos horarios. */
export function tieneDisponibilidadSala(
	salaId: number,
	inicio: Date,
	fin: Date,
	horarios: readonly HorarioSala[],
): boolean {
	const margenMs = PAUSA_TECNICA_MINUTOS * 60_000;
	return horarios
		.filter((horario) => horario.sala_id === salaId)
		.every((horario) => {
			const inicioExistente = new Date(horario.fecha_hora_inicio).getTime();
			const finExistente = new Date(horario.fecha_hora_fin).getTime();
			return fin.getTime() + margenMs <= inicioExistente || finExistente + margenMs <= inicio.getTime();
		});
}

/** Devuelve la primera sala libre; si se indica un ID, limita la búsqueda a esa sala. */
export function seleccionarSalaDisponible<T extends SalaAsignable>(
	salas: readonly T[],
	inicio: Date,
	fin: Date,
	horarios: readonly HorarioSala[],
	salaPreferidaId: number | null = null,
): T | undefined {
	const candidatas = salaPreferidaId === null
		? salas
		: salas.filter((sala) => sala.id === salaPreferidaId);

	return candidatas.find((sala) => tieneDisponibilidadSala(sala.id, inicio, fin, horarios));
}