export function calcularTotalPaginas(cantidad: number, elementosPorPagina: number): number {
  return Math.max(1, Math.ceil(cantidad / elementosPorPagina));
}

export function crearNumerosPagina(totalPaginas: number): number[] {
  return Array.from({ length: totalPaginas }, (_, indice) => indice + 1);
}

export function obtenerElementosPagina<T>(
  elementos: readonly T[],
  pagina: number,
  elementosPorPagina: number,
): T[] {
  const inicio = (pagina - 1) * elementosPorPagina;
  return elementos.slice(inicio, inicio + elementosPorPagina);
}

export function limitarPagina(pagina: number, totalPaginas: number): number {
  return Math.min(Math.max(1, pagina), totalPaginas);
}