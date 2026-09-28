import { describe, expect, it } from 'vitest';
import { formatearFecha, formatearFechaNacimiento } from './fecha-format';

describe('formateadores de fecha', () => {
  it('mantiene el mismo formato de fecha para nacimiento y otros campos', () => {
    for (const valor of ['01022000', '01/02/2000', '0102']) {
      expect(formatearFechaNacimiento(valor)).toBe(formatearFecha(valor));
    }
  });
});