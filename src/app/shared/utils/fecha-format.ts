/**
 * Da formato de entrada a una fecha de nacimiento usando el formato DD / MM / AAAA.
 * Se usa para mostrar la fecha mientras se escribe en el formulario.
 */
export function formatearFechaNacimiento(value: string): string {
  return formatearFecha(value)
}

/**
 * Valida una fecha de nacimiento escrita como DD / MM / AAAA y la convierte a AAAA-MM-DD.
 * Devuelve null si está vacía, no existe en el calendario o es posterior a hoy.
 */
export function convertirFechaNacimiento(value: string | null | undefined): string | null {
  if (!value || !/^\d{2} \/ \d{2} \/ \d{4}$/.test(value)) {
    return null
  }

  const [dayText, monthText, yearText] = value.split(' / ')
  const day = Number(dayText)
  const month = Number(monthText)
  const year = Number(yearText)
  const date = new Date(Date.UTC(year, month - 1, day))
  const today = new Date()
  const todayUtc = new Date(Date.UTC(today.getFullYear(), today.getMonth(), today.getDate()))

  if (
    date.getUTCFullYear() !== year ||
    date.getUTCMonth() !== month - 1 ||
    date.getUTCDate() !== day ||
    date > todayUtc
  ) {
    return null
  }

  return `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`
}

/**
 * Inserta separadores en los dígitos de una fecha, hasta completar DD / MM / AAAA.
 * Sirve para dar formato progresivo al valor de un campo mientras se escribe.
 */
export function formatearFecha(value: string): string {
  const digits = value.replace(/\D/g, '').slice(0, 8);
  const parts = [digits.slice(0, 2), digits.slice(2, 4), digits.slice(4, 8)].filter(Boolean);
  return parts.join(' / ');
}

/**
 * Valida una fecha con formato DD / MM / AAAA y la convierte a AAAA-MM-DD.
 * Devuelve null si el formato no coincide o si la fecha no existe.
 */
export function convertirFecha(value: string | null | undefined): string | null {
  if (!value || !/^\d{2} \/ \d{2} \/ \d{4}$/.test(value)) return null;
  const [day, month, year] = value.split(' / ').map(Number);
  const date = new Date(Date.UTC(year, month - 1, day));
  if (date.getUTCFullYear() !== year || date.getUTCMonth() !== month - 1 || date.getUTCDate() !== day) return null;
  return `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
}

/**
 * Da formato a los primeros ocho dígitos como fecha y a los siguientes como hora HH:mm.
 * Se usa para presentar una fecha y hora en un único campo de entrada.
 */
export function formatearFechaHora(value: string): string {
  const digits = value.replace(/\D/g, '').slice(0, 12);
  const fecha = formatearFecha(digits.slice(0, 8));
  const hora = digits.slice(8);
  return hora ? `${fecha} ${hora.slice(0, 2)}${hora.length > 2 ? `:${hora.slice(2, 4)}` : ''}` : fecha;
}

/**
 * Valida una fecha y hora en formato DD / MM / AAAA HH:mm .
 * Devuelve null ante un formato, fecha u hora inválidos.
 */
export function convertirFechaHora(value: string | null | undefined): string | null {
  const match = value?.match(/^(\d{2}) \/ (\d{2}) \/ (\d{4}) (\d{2}):(\d{2})$/);
  if (!match) return null;
  const [, day, month, year, hour, minute] = match;
  const fecha = convertirFecha(`${day} / ${month} / ${year}`);
  if (!fecha || Number(hour) >= 24 || Number(minute) >= 60) return null;

  return new Date(Date.UTC(Number(year), Number(month) - 1, Number(day), Number(hour) + 3, Number(minute))).toISOString();
}
