import { describe, expect, it } from 'vitest';
import { calcularPuntosMaximos, calcularResumenCanjePuntos, limitarPuntosCanjeados } from './canje-puntos';

describe('canje de puntos en checkout', () => {
	it('limita el canje al saldo y al subtotal en pesos', () => {
		expect(calcularPuntosMaximos(800, 125.9)).toBe(125);
		expect(calcularPuntosMaximos(50, 125)).toBe(50);
	});

	it('mantiene los puntos solicitados dentro del rango permitido', () => {
		expect(limitarPuntosCanjeados(26.8, 20)).toBe(20);
		expect(limitarPuntosCanjeados(-3, 20)).toBe(0);
		expect(limitarPuntosCanjeados(13, 20)).toBe(13);
	});

	it('calcula descuento, total y puntos a sumar en un único resumen', () => {
		expect(calcularResumenCanjePuntos(80, 50, 30, true, true)).toEqual({
			puntosMaximos: 50,
			puntosAplicados: 30,
			descuento: 30,
			totalFinal: 20,
			puntosASumar: 20,
		});
		expect(calcularResumenCanjePuntos(80, 50, 30, false, false).totalFinal).toBe(50);
	});
});