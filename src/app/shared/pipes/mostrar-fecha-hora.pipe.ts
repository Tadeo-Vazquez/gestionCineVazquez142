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
    const [fecha, hora = ''] = value.replace('T', ' ').split(' ');
    const [year, month, day] = fecha.split('-');
    return year && month && day
      ? `${day} / ${month} / ${year}${hora ? ` ${hora.slice(0, 5)}` : ''}`
      : value;
  }
}
