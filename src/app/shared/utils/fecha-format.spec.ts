import { describe, expect, it } from 'vitest';
import { convertirFechaHora, formatearFecha, formatearFechaNacimiento } from './fecha-format';
import { MostrarFechaHoraPipe } from '../pipes/mostrar-fecha-hora.pipe';

describe('formateadores de fecha', () => {
  it('mantiene el mismo formato de fecha para nacimiento y otros campos', () => {
    for (const valor of ['01022000', '01/02/2000', '0102']) {
      expect(formatearFechaNacimiento(valor)).toBe(formatearFecha(valor));
    }
  });

  it('convierte la hora argentina a UTC al guardar y vuelve a mostrarla en UTC-3', () => {
    const fecha = convertirFechaHora('28 / 09 / 2026 15:00');

    expect(fecha).not.toBeNull();
    expect(fecha).toBe('2026-09-28T18:00:00.000Z');
    expect(MostrarFechaHoraPipe.formatear(fecha)).toBe('28 / 09 / 2026 15:00');
  });
});