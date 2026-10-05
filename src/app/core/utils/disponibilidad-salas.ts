export const PAUSA_TECNICA_MINUTOS = 30;

export interface SalaAsignable {
	id: number;
}

export interface HorarioSala {
	sala_id: number;
	fecha_hora_inicio: string;
	fecha_hora_fin: string;
}

/**
 * Verifica que la sala no tenga horarios que se solapen con el intervalo solicitado.
 * Además del tiempo de función, exige la pausa técnica configurada entre proyecciones.
 */
export function tieneDisponibilidadSala(
	salaId: number,
	inicio: Date,
	fin: Date,
	horarios: readonly HorarioSala[],
): boolean {
	const margenMs = PAUSA_TECNICA_MINUTOS * 60_000;
	// Todos los horarios existentes de esa sala deben quedar antes o después del nuevo intervalo con margen.
	return horarios
		.filter((horario) => horario.sala_id === salaId)
		.every((horario) => {
			const inicioExistente = new Date(horario.fecha_hora_inicio).getTime();
			const finExistente = new Date(horario.fecha_hora_fin).getTime();
			return fin.getTime() + margenMs <= inicioExistente || finExistente + margenMs <= inicio.getTime();
		});
}

/**
 * Busca la primera sala que puede alojar el horario solicitado.
 * Si se especifica una sala preferida, solo considera esa sala; si ninguna está libre,
 * devuelve undefined.
 */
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