export function formatearFechaNacimiento(value: string): string {
  const digits = value.replace(/\D/g, '').slice(0, 8)
  const parts = [digits.slice(0, 2), digits.slice(2, 4), digits.slice(4, 8)]
    .filter(Boolean)

  return parts.join(' / ')
}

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

export function traducirFecha(fecha: string | Date, incluirDia: boolean = true): string {
  const date = new Date(fecha);

  const meses = [
    'enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio',
    'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'
  ];

  const dias = [
    'domingo', 'lunes', 'martes', 'miércoles',
    'jueves', 'viernes', 'sábado'
  ];

  const resultado = `${date.getDate()} de ${meses[date.getMonth()]}`;

  return incluirDia
    ? `${dias[date.getDay()]} ${resultado}`
    : resultado;
}