import { describe, expect, it } from 'vitest';
import { HorarioSala, seleccionarSalaDisponible, tieneDisponibilidadSala } from './disponibilidad-salas';

const horarioExistente: HorarioSala = {
	sala_id: 1,
	fecha_hora_inicio: '2026-09-29T18:00:00.000Z',
	fecha_hora_fin: '2026-09-29T20:00:00.000Z',
};

describe('disponibilidad de salas', () => {
	it('rechaza solapamientos y horarios que no respetan los 30 minutos', () => {
		expect(tieneDisponibilidadSala(1, new Date('2026-09-29T19:00:00.000Z'), new Date('2026-09-29T21:00:00.000Z'), [horarioExistente])).toBe(false);
		expect(tieneDisponibilidadSala(1, new Date('2026-09-29T20:29:00.000Z'), new Date('2026-09-29T22:00:00.000Z'), [horarioExistente])).toBe(false);
	});

	it('permite iniciar exactamente cuando termina la pausa técnica', () => {
		expect(tieneDisponibilidadSala(1, new Date('2026-09-29T20:30:00.000Z'), new Date('2026-09-29T22:00:00.000Z'), [horarioExistente])).toBe(true);
	});

	it('elige la primera sala libre y respeta la sala preferida', () => {
		const salas = [{ id: 1 }, { id: 2 }];
		const inicio = new Date('2026-09-29T20:00:00.000Z');
		const fin = new Date('2026-09-29T22:00:00.000Z');

		expect(seleccionarSalaDisponible(salas, inicio, fin, [horarioExistente])).toEqual({ id: 2 });
		expect(seleccionarSalaDisponible(salas, inicio, fin, [horarioExistente], 1)).toBeUndefined();
	});
});