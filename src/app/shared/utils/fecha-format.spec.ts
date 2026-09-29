import { describe, expect, it } from 'vitest';
import { convertirFechaHora, formatearFecha, formatearFechaNacimiento } from './fecha-format';
import { MostrarFechaHoraPipe } from '../pipes/mostrar-fecha-hora.pipe';

describe('formateadores de fecha', () => {
  it('mantiene el mismo formato de fecha para nacimiento y otros campos', () => {
    for (const valor of ['01022000', '01/02/2000', '0102']) {
      expect(formatearFechaNacimiento(valor)).toBe(formatearFecha(valor));
    }
  });

  it('conserva la hora local al convertir una fecha para guardarla', () => {
    const fecha = convertirFechaHora('28 / 09 / 2026 15:00');

    expect(fecha).not.toBeNull();
    expect(fecha).toBe('2026-09-28T15:00:00.000Z');
    expect(MostrarFechaHoraPipe.formatear(fecha)).toBe('28 / 09 / 2026 15:00');
  });
});