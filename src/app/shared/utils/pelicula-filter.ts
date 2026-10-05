import { Genero, Pelicula } from '../../core/models/pelicula.interface';

/** Filtra películas por coincidencia de título y, opcionalmente, por género. */
export function filtrarPeliculas(
  peliculas: Pelicula[],
  // Texto escrito por el usuario en la barra de búsqueda.
  termino: string,
  // ID del género elegido en el select. Una cadena vacía significa que no se seleccionó ningún género.
  generoId: string,
): Pelicula[] {
  const textoNormalizado = normalizarTexto(termino);

  return peliculas.filter((pelicula) => {
    // Si hay texto, el título debe contener la secuencia buscada.
    const coincideTitulo = !textoNormalizado || normalizarTexto(pelicula.titulo).includes(textoNormalizado);

    // Si hay género, alguna categoría de la película debe tener ese ID.
    const coincideGenero = !generoId || pelicula.generos?.some((genero) => genero.id === generoId);

    return coincideTitulo && coincideGenero;
  });
}

/** Obtiene los géneros presentes en las películas sin duplicados y ordenados por nombre. */
export function obtenerGenerosUnicos(peliculas: Pelicula[]): Genero[] {
  // Una película puede tener varios géneros y varias películas pueden
  // compartir el mismo género, por eso primero juntamos todos en una lista.
  const generos = peliculas.flatMap((pelicula) => pelicula.generos ?? []);

  // Map usa el ID como clave. Si el mismo género aparece varias veces,
  // la clave se repite y queda una sola entrada.
  const generosUnicos = new Map(generos.map((genero) => [genero.id, genero]));

  // values() devuelve los géneros sin repetir. Luego se convierten en array
  // y se ordenan por nombre para mostrarlos correctamente en el select.
  return [...generosUnicos.values()].sort((a, b) => a.nombre.localeCompare(b.nombre));
}

/** Normaliza texto para comparar sin distinguir mayúsculas, minúsculas ni acentos. */
function normalizarTexto(texto: string): string {
  // NFD separa las letras de sus acentos y luego los elimina usando un regex. Y por ultimo se pasa todo a minúsculas y sin espacios.
  return texto.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim();
}
