import { describe, expect, it } from 'vitest';
import {
  calcularTotalPaginas,
  crearNumerosPagina,
  limitarPagina,
  obtenerElementosPagina,
} from './paginacion';

describe('utilidades de paginación', () => {
  it('mantiene una página para una lista vacía', () => {
    expect(calcularTotalPaginas(0, 8)).toBe(1);
    expect(crearNumerosPagina(1)).toEqual([1]);
  });

  it('corta elementos según la página solicitada', () => {
    expect(obtenerElementosPagina(['a', 'b', 'c', 'd', 'e'], 2, 2)).toEqual(['c', 'd']);
  });

  it('limita la página al rango disponible', () => {
    expect(limitarPagina(0, 3)).toBe(1);
    expect(limitarPagina(5, 3)).toBe(3);
  });
});