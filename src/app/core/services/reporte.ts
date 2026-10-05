import { Injectable, inject } from '@angular/core';
import { jsPDF } from 'jspdf';
import * as XLSX from 'xlsx';
import { Supabase } from './supabase';

export interface ReporteDiario {
	fecha: string;
	entradasVendidas: number;
	facturacionEntradas: number;
	facturacionCandy: number;
	facturacionTotal: number;
}

interface VentaFila {
	vendida_en: string;
	entradas_vendidas: number | null;
	monto_entradas: number | null;
	monto_candy: number | null;
	monto_total: number | null;
}

@Injectable({ providedIn: 'root' })
export class Reporte {
	private readonly supabase = inject(Supabase).client;

	// Agrupa las ventas confirmadas por día dentro del rango solicitado.
	async obtenerFacturacionDiaria(desde: string, hasta: string): Promise<ReporteDiario[]> {
		const { data, error } = await this.supabase
			.from('ventas')
			.select('vendida_en, entradas_vendidas, monto_entradas, monto_candy, monto_total')
			.gte('vendida_en', desde)
			.lte('vendida_en', `${hasta}T23:59:59`)
			.order('vendida_en');

		if (error) throw new Error(error.message);

		const filas = (data ?? []) as VentaFila[];
		const porDia = new Map<string, ReporteDiario>();

		for (const fila of filas) {
			const dia = fila.vendida_en.slice(0, 10);
			const acumulado = porDia.get(dia) ?? {
				fecha: dia,
				entradasVendidas: 0,
				facturacionEntradas: 0,
				facturacionCandy: 0,
				facturacionTotal: 0,
			};
			acumulado.entradasVendidas += Number(fila.entradas_vendidas ?? 0);
			acumulado.facturacionEntradas += Number(fila.monto_entradas ?? 0);
			acumulado.facturacionCandy += Number(fila.monto_candy ?? 0);
			acumulado.facturacionTotal += Number(fila.monto_total ?? 0);
			porDia.set(dia, acumulado);
		}

		return [...porDia.values()].sort((a, b) => a.fecha.localeCompare(b.fecha));
	}

	/** Genera un PDF con los valores diarios del período y un resumen de los totales. */
	exportarPdf(reportes: ReporteDiario[], desde: string, hasta: string): void {
		const pdf = new jsPDF();
		let y = 20;
		pdf.setFontSize(18);
		pdf.text('Reporte de facturación y entradas', 14, y);
		pdf.setFontSize(11);
		y += 8;
		pdf.text(`Período: ${desde} a ${hasta}`, 14, y);
		y += 10;
		pdf.setFontSize(9);
		pdf.text('Fecha', 14, y);
		pdf.text('Entradas', 60, y);
		pdf.text('Fact. entradas', 95, y);
		pdf.text('Fact. candy', 140, y);
		pdf.text('Fact. total', 175, y);
		y += 4;
		pdf.line(14, y, 196, y);

		for (const fila of reportes) {
			y += 7;
			if (y > 280) {
				pdf.addPage();
				y = 20;
			}
			pdf.text(fila.fecha, 14, y);
			pdf.text(String(fila.entradasVendidas), 60, y);
			pdf.text(`$${fila.facturacionEntradas.toFixed(2)}`, 95, y);
			pdf.text(`$${fila.facturacionCandy.toFixed(2)}`, 140, y);
			pdf.text(`$${fila.facturacionTotal.toFixed(2)}`, 175, y);
		}

		const totales = this.totalizar(reportes);
		y += 10;
		pdf.setFontSize(11);
		pdf.text(`Total entradas: ${totales.entradasVendidas} | Total facturado: $${totales.facturacionTotal.toFixed(2)}`, 14, y);

		pdf.save(`reporte-${desde}-a-${hasta}.pdf`);
	}

	/** Crea y descarga un archivo Excel con las filas del reporte diario. */
	exportarExcel(reportes: ReporteDiario[], desde: string, hasta: string): void {
		const filas = reportes.map((fila) => ({
			Fecha: fila.fecha,
			'Entradas vendidas': fila.entradasVendidas,
			'Facturación entradas': fila.facturacionEntradas,
			'Facturación candy bar': fila.facturacionCandy,
			'Facturación total': fila.facturacionTotal,
		}));

		const hoja = XLSX.utils.json_to_sheet(filas);
		const libro = XLSX.utils.book_new();
		XLSX.utils.book_append_sheet(libro, hoja, 'Facturación diaria');
		XLSX.writeFile(libro, `reporte-${desde}-a-${hasta}.xlsx`);
	}

	/** Suma las entradas vendidas y los importes de todas las filas del reporte. */
	private totalizar(reportes: ReporteDiario[]) {
		return reportes.reduce((total, fila) => ({
			entradasVendidas: total.entradasVendidas + fila.entradasVendidas,
			facturacionEntradas: total.facturacionEntradas + fila.facturacionEntradas,
			facturacionCandy: total.facturacionCandy + fila.facturacionCandy,
			facturacionTotal: total.facturacionTotal + fila.facturacionTotal,
		}), { entradasVendidas: 0, facturacionEntradas: 0, facturacionCandy: 0, facturacionTotal: 0 });
	}
}

export { Reporte as ReporteService };
