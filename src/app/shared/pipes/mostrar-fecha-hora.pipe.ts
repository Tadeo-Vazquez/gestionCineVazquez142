import { Pipe, PipeTransform } from '@angular/core';

@Pipe({
  name: 'mostrarFechaHora',
  standalone: true,
  pure: true,
})
export class MostrarFechaHoraPipe implements PipeTransform {
  transform(value: string | null | undefined): string {
    return MostrarFechaHoraPipe.formatear(value);
  }

  static formatear(value: string | null | undefined): string {
    if (!value) return '';
    const date = new Date(new Date(value).getTime() - 3 * 60 * 60_000);
    if (Number.isNaN(date.getTime())) return value;

    const dosDigitos = (numero: number) => String(numero).padStart(2, '0');
    return `${dosDigitos(date.getUTCDate())} / ${dosDigitos(date.getUTCMonth() + 1)} / ${date.getUTCFullYear()} ${dosDigitos(date.getUTCHours())}:${dosDigitos(date.getUTCMinutes())}`;
  }
}
