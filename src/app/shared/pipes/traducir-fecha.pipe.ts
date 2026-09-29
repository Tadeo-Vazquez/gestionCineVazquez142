import { Pipe, PipeTransform } from '@angular/core';

@Pipe({
  name: 'traducirFecha',
  standalone: true,
  pure: true,
})
export class TraducirFechaPipe implements PipeTransform {
  transform(fecha: string | Date | null | undefined, incluirDia = true): string {
    if (!fecha) return '';

    const date = new Date(fecha);
    const meses = [
      'enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio',
      'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre',
    ];
    const dias = [
      'domingo', 'lunes', 'martes', 'miércoles',
      'jueves', 'viernes', 'sábado',
    ];
    const resultado = `${date.getUTCDate()} de ${meses[date.getUTCMonth()]}`;

    return incluirDia ? `${dias[date.getUTCDay()]} ${resultado}` : resultado;
  }
}
