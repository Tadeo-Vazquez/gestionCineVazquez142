import { Butaca } from '../models/butaca.interface';

export const FILAS_VIP = ['R', 'S', 'T'];

export interface FilaMapa {
  clave: string;
  etiqueta: string;
  columnas: Butaca[][];
  tipo: 'estandar' | 'adaptada' | 'vip';
}

export function esButacaVip(butaca: Pick<Butaca, 'fila' | 'tipo'>): boolean {
  return butaca.tipo?.toLowerCase() === 'vip' || FILAS_VIP.includes(butaca.fila);
}

export function esButacaAdaptada(butaca: Pick<Butaca, 'fila' | 'tipo'>): boolean {
  return ['J', 'K'].includes(butaca.fila) || butaca.tipo?.toLowerCase() === 'adaptada';
}

export function formatearNombreButaca(nombre: string, vip: boolean): string {
  return vip ? `${nombre} (VIP)` : nombre;
}

export function calcularPrecioButaca(precioBase: number, butaca: Pick<Butaca, 'fila' | 'tipo'>): number {
  return precioBase * (esButacaVip(butaca) ? 1.5 : 1);
}

export function construirMapaButacas(butacas: Butaca[]): FilaMapa[] {
  const filas = new Map<string, Butaca[]>();
  for (const butaca of butacas) {
    const clave = ['J', 'K'].includes(butaca.fila) ? 'JK' : butaca.fila;
    filas.set(clave, [...(filas.get(clave) ?? []), butaca]);
  }

  return [...filas.entries()]
    .sort(([a], [b]) => ordenarFila(a) - ordenarFila(b))
    .map(([clave, asientos]) => ({
      clave,
      etiqueta: clave === 'JK' ? 'J-K' : clave,
      columnas: [1, 2, 3].map((columna) => asientos
        .filter((butaca) => butaca.columna === columna)
        .sort((a, b) => a.numero_asiento - b.numero_asiento)),
      tipo: (clave === 'JK' ? 'adaptada' : FILAS_VIP.includes(clave) ? 'vip' : 'estandar') as FilaMapa['tipo'],
    }));
}

function ordenarFila(fila: string): number {
  return fila === 'JK' ? 9 : fila.charCodeAt(0) - 65;
}