import { describe, expect, it } from 'vitest';
import { calcularPuntosMaximos, calcularResumenCanjePuntos, limitarCreditoUsado, limitarPuntosCanjeados } from './canje-puntos';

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
			creditosMaximos: 0,
			creditosAplicados: 0,
			descuento: 30,
			totalFinal: 20,
			puntosASumar: 20,
		});
		expect(calcularResumenCanjePuntos(80, 50, 30, false, false).totalFinal).toBe(50);
	});

	it('limita créditos a dos decimales y reserva el saldo restante para puntos', () => {
		expect(limitarCreditoUsado(35.678, 40)).toBe(35.68);
		expect(calcularResumenCanjePuntos(80, 100, 80, true, true, 90, 70, true)).toMatchObject({
			creditosMaximos: 90,
			creditosAplicados: 70,
			puntosMaximos: 30,
			puntosAplicados: 30,
		descuento: 30,
			totalFinal: 0,
			puntosASumar: 0,
		});
	});
});