/** Calcula cuántas páginas se necesitan para mostrar todos los elementos. */
export function calcularTotalPaginas(cantidad: number, elementosPorPagina: number): number {
  return Math.max(1, Math.ceil(cantidad / elementosPorPagina));
}

/** Genera una lista consecutiva de números de página desde 1 hasta el total. */
export function crearNumerosPagina(totalPaginas: number): number[] {
  return Array.from({ length: totalPaginas }, (_, indice) => indice + 1);
}

/** Devuelve el segmento de elementos correspondiente a la página solicitada. */
export function obtenerElementosPagina<T>(
  elementos: readonly T[],
  pagina: number,
  elementosPorPagina: number,
): T[] {
  // El índice de inicio convierte la página, que empieza en 1, al índice del arreglo, que empieza en 0.
  const inicio = (pagina - 1) * elementosPorPagina;
  return elementos.slice(inicio, inicio + elementosPorPagina);
}

/** Ajusta el número de página para que quede entre la primera y la última página. */
export function limitarPagina(pagina: number, totalPaginas: number): number {
  return Math.min(Math.max(1, pagina), totalPaginas);
}