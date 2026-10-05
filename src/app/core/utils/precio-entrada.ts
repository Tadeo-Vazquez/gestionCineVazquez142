import { Pelicula } from '../models/pelicula.interface';

type DatosPreventa = Pick<Pelicula, 'fecha_estreno' | 'preventa_habilitada' | 'precio_preventa'>;

/** Indica si la película tiene preventa activa y su estreno todavía es futuro. */
export function esPreventaVigente(pelicula: DatosPreventa | null): boolean {
  if (!pelicula?.preventa_habilitada) return false;

  // Compara fechas calendario en formato AAAA-MM-DD para no depender de la hora actual.
  const hoy = new Date();
  const fechaHoy = `${hoy.getFullYear()}-${String(hoy.getMonth() + 1).padStart(2, '0')}-${String(hoy.getDate()).padStart(2, '0')}`;
  return pelicula.fecha_estreno > fechaHoy;
}

/** Devuelve el precio de preventa vigente o, en su defecto, el precio de la función. */
export function obtenerPrecioBaseEntrada(precioFuncion: number, pelicula: DatosPreventa | null): number {
  return pelicula && esPreventaVigente(pelicula) && pelicula.precio_preventa !== null
    ? pelicula.precio_preventa
    : precioFuncion;
}
