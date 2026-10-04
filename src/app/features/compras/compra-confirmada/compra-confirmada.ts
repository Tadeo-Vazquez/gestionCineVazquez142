import { DatePipe, DecimalPipe } from '@angular/common';
import { Component, OnInit, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { jsPDF } from 'jspdf';
import * as QRCode from 'qrcode';
import { Compra as CompraModel } from '../../../core/models/compra.interface';
import { formatearNombreButaca } from '../../../core/utils/butaca';
import { CompraService } from '../../../core/services/compra';
import { TraducirFechaPipe } from '../../../shared/pipes/traducir-fecha.pipe';

@Component({
  imports: [DatePipe, DecimalPipe, RouterLink, TraducirFechaPipe],
  selector: 'app-compra-confirmada',
  styleUrl: './compra-confirmada.css',
  templateUrl: './compra-confirmada.html',
})
export class CompraConfirmada implements OnInit {
  readonly compra = signal<CompraModel | null>(null);
  readonly qrDataUrl = signal('');
  readonly error = signal('');


  constructor(private readonly compraService: CompraService) {}

  async ngOnInit(): Promise<void> {
    const compra = this.compraService.obtener();
    if (!compra) {
      this.error.set('No encontramos una compra confirmada en esta sesión.');
      return;
    }
    this.compra.set(compra);
    this.qrDataUrl.set(await QRCode.toDataURL(this.contenidoQr(compra), { width: 240, margin: 2, errorCorrectionLevel: 'M' }));
  }

  private contenidoQr(compra: CompraModel): string {
    return [
      `ORDEN: ${compra.id}`,
      `TOKEN: ${compra.qr}`,
      `COMPRA: ${compra.peliculaTitulo}`,
      ...(compra.funcion ? [`FUNCION: ${new Date(compra.funcion.fecha_hora_inicio).toLocaleString('es-AR', { timeZone: 'America/Argentina/Buenos_Aires' })}`] : ['MODALIDAD: Candy Bar independiente']),
      ...(compra.butacas.length ? [`BUTACAS: ${this.butacasFormateadas(compra).join(', ')}`] : []),
      `PRODUCTOS: ${compra.productos.map((producto) => `${producto.cantidad} x ${producto.nombre}`).join(', ')}`,
      `TOTAL: ${compra.total} $`,
    ].join('\n');
  }

  butacasFormateadas(compra: CompraModel): string[] {
    return compra.butacas.map((butaca) => formatearNombreButaca(butaca, compra.butacasVip?.includes(butaca) ?? false));
  }

  descargarPdf(): void {
    const compra = this.compra();
    if (!compra) return;
    const pdf = new jsPDF();
    let y = 22;
    pdf.setTextColor(18, 110, 112);
    pdf.setFontSize(22);
    pdf.text('Compra confirmada', 20, y);
    pdf.setTextColor(23, 33, 43);
    pdf.setFontSize(11);
    y += 14;
    pdf.text(`Código: ${compra.id}`, 20, y);
    pdf.text(compra.funcion ? `Película: ${compra.peliculaTitulo}${compra.esPreventa ? ' (Preventa)' : ''}` : 'Compra independiente de Candy Bar', 20, y += 8);
    if (compra.funcion) {
      pdf.text(`Función: ${new Date(compra.funcion.fecha_hora_inicio).toLocaleString('es-AR', { timeZone: 'America/Argentina/Buenos_Aires' })}`, 20, y += 8);
      pdf.text(`Formato: ${compra.funcion.formato} | Audio: ${compra.funcion.audio}`, 20, y += 8);
      const textoButacas = pdf.splitTextToSize(`Butacas: ${this.butacasFormateadas(compra).join(', ')}`, 170);
      pdf.text(textoButacas, 20, y += 8);
      y += (textoButacas.length - 1) * 5;
    }
    pdf.text(`Comprador: ${compra.comprador.nombre} ${compra.comprador.apellido}`, 20, y += 8);
    pdf.text(`Email: ${compra.comprador.email}`, 20, y += 8);
    y += 10;
    pdf.setFontSize(14);
    pdf.text('Candy-bar', 20, y);
    pdf.setFontSize(11);
    if (compra.productos.length) {
      for (const producto of compra.productos) pdf.text(`${producto.cantidad} x ${producto.nombre} - ${producto.precio * producto.cantidad} $`, 24, y += 8);
    } else {
      pdf.text('Sin productos', 24, y += 8);
    }
    pdf.setFontSize(11);
    pdf.text(`${compra.puntosCanjeados ?? 0} puntos canjeados`, 20, y += 8);
    pdf.text(`${(compra.creditosUsados ?? 0).toFixed(2)} créditos usados`, 20, y += 8);
    pdf.setFontSize(14);
    pdf.text(`Total: ${compra.total} $`, 20, y += 14);
    if (this.qrDataUrl()) pdf.addImage(this.qrDataUrl(), 'PNG', 130, 55, 55, 55);
    pdf.save(`entrada-${compra.id.slice(0, 8)}.pdf`);
  }
}
