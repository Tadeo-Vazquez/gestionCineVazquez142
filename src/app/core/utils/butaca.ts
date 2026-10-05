import { Butaca } from '../models/butaca.interface';

// Filas R, S y T son siempre VIP sin importar el campo `tipo` que traiga la butaca.
export const FILAS_VIP = ['R', 'S', 'T'];

// Estructura que arma la grilla visual: cada fila con sus 3 columnas de asientos.
export interface FilaMapa {
  clave: string;
  etiqueta: string;
  columnas: Butaca[][];
  tipo: 'estandar' | 'adaptada' | 'vip';
}

// VIP = butaca marcada como 'vip' en la base o ubicada en una fila VIP fija.
export function esButacaVip(butaca: Pick<Butaca, 'fila' | 'tipo'>): boolean {
  return butaca.tipo?.toLowerCase() === 'vip' || FILAS_VIP.includes(butaca.fila);
}

// Las filas J y K son las adaptadas (accesibilidad) por convención de la sala.
export function esButacaAdaptada(butaca: Pick<Butaca, 'fila' | 'tipo'>): boolean {
  return ['J', 'K'].includes(butaca.fila) || butaca.tipo?.toLowerCase() === 'adaptada';
}

/** Agrega la marca VIP al nombre del asiento cuando corresponde. */
export function formatearNombreButaca(nombre: string, vip: boolean): string {
  return vip ? `${nombre} (VIP)` : nombre;
}

// Las butacas VIP cuestan 50% más que el precio base de la función.
export function calcularPrecioButaca(precioBase: number, butaca: Pick<Butaca, 'fila' | 'tipo'>): number {
  return precioBase * (esButacaVip(butaca) ? 1.5 : 1);
}

// Agrupa las butacas planas (lista de Supabase) en filas ordenadas con sus 3 columnas,
// uniendo J y K en una sola fila "JK" porque se muestran juntas en el mapa de asientos.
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

// Convierte la letra de fila en un número para poder ordenarlas (A=0, B=1, ...);
// 'JK' se fuerza al puesto 9 para que aparezca entre las filas J y K originales.
function ordenarFila(fila: string): number {
  return fila === 'JK' ? 9 : fila.charCodeAt(0) - 65;
}