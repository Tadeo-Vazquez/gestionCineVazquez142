import { describe, expect, it } from 'vitest';
import { Pelicula } from '../models/pelicula.interface';
import { esPreventaVigente, obtenerPrecioBaseEntrada } from './precio-entrada';

function crearPelicula(fecha_estreno: string, preventa_habilitada = true, precio_preventa: number | null = 2500): Pick<Pelicula, 'fecha_estreno' | 'preventa_habilitada' | 'precio_preventa'> {
  return { fecha_estreno, preventa_habilitada, precio_preventa };
}

function fechaLocal(offsetDias: number): string {
  const fecha = new Date();
  fecha.setDate(fecha.getDate() + offsetDias);
  return `${fecha.getFullYear()}-${String(fecha.getMonth() + 1).padStart(2, '0')}-${String(fecha.getDate()).padStart(2, '0')}`;
}

describe('precio de entradas en preventa', () => {
  it('usa precio_preventa si está habilitada y el estreno es futuro', () => {
    const pelicula = crearPelicula(fechaLocal(1));

    expect(esPreventaVigente(pelicula)).toBe(true);
    expect(obtenerPrecioBaseEntrada(4000, pelicula)).toBe(2500);
  });

  it('usa el precio de la función si la preventa está deshabilitada o el estreno ya llegó', () => {
    expect(esPreventaVigente(crearPelicula(fechaLocal(1), false))).toBe(false);
    expect(esPreventaVigente(crearPelicula(fechaLocal(0)))).toBe(false);
    expect(obtenerPrecioBaseEntrada(4000, crearPelicula(fechaLocal(0)))).toBe(4000);
  });

  it('usa el precio de la función si falta el precio de preventa', () => {
    expect(obtenerPrecioBaseEntrada(4000, crearPelicula(fechaLocal(1), true, null))).toBe(4000);
  });
});
