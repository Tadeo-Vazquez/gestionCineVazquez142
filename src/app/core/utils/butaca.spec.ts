import { describe, expect, it } from 'vitest';
import { Butaca } from '../models/butaca.interface';
import {
  calcularPrecioButaca,
  construirMapaButacas,
  esButacaAdaptada,
  esButacaVip,
  formatearNombreButaca,
} from './butaca';

function crearButaca(fila: string, columna: number, numero: number, tipo: Butaca['tipo'] = 'estandar'): Butaca {
  return {
    id: numero,
    sala_id: 1,
    fila,
    columna,
    numero_asiento: numero,
    tipo,
  };
}

describe('utilidades de butacas', () => {
  it('reconoce asientos VIP y adaptados por fila o tipo', () => {
    expect(esButacaVip(crearButaca('R', 1, 1))).toBe(true);
    expect(esButacaVip(crearButaca('A', 1, 1, 'VIP'))).toBe(true);
    expect(esButacaAdaptada(crearButaca('J', 1, 1))).toBe(true);
    expect(esButacaAdaptada(crearButaca('A', 1, 1, 'adaptada'))).toBe(true);
  });

  it('agrega la marca VIP solo a los nombres de butaca VIP', () => {
    expect(formatearNombreButaca('R3', true)).toBe('R3 (VIP)');
    expect(formatearNombreButaca('Q3', false)).toBe('Q3');
  });

  it('aplica un recargo del 50 por ciento solo a butacas VIP', () => {
    expect(calcularPrecioButaca(100, crearButaca('R', 1, 1))).toBe(150);
    expect(calcularPrecioButaca(100, crearButaca('A', 1, 1))).toBe(100);
  });

  it('agrupa J-K, ordena filas y ordena asientos dentro de cada columna', () => {
    const mapa = construirMapaButacas([
      crearButaca('R', 1, 1, 'vip'),
      crearButaca('J', 1, 2, 'adaptada'),
      crearButaca('A', 1, 2),
      crearButaca('K', 2, 1, 'adaptada'),
      crearButaca('A', 1, 1),
    ]);

    expect(mapa.map((fila) => fila.clave)).toEqual(['A', 'JK', 'R']);
    expect(mapa[0].columnas[0].map((butaca) => butaca.numero_asiento)).toEqual([1, 2]);
    expect(mapa[1]).toMatchObject({ etiqueta: 'J-K', tipo: 'adaptada' });
    expect(mapa[2].tipo).toBe('vip');
  });
});