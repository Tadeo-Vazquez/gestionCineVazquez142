export function calcularPuntosMaximos(saldoDisponible: number, totalCompra: number): number {
	return Math.max(0, Math.min(Math.floor(saldoDisponible), Math.floor(totalCompra)));
}

export function limitarPuntosCanjeados(puntosSolicitados: number, maximo: number): number {
	return Math.max(0, Math.min(Math.floor(puntosSolicitados), maximo));
}

export interface ResumenCanjePuntos {
	puntosMaximos: number;
	puntosAplicados: number;
	descuento: number;
	totalFinal: number;
	puntosASumar: number;
}

export function calcularResumenCanjePuntos(
	saldoDisponible: number,
	totalCompra: number,
	puntosSolicitados: number,
	canjear: boolean,
	usuarioRegistrado: boolean,
): ResumenCanjePuntos {
	const puntosMaximos = calcularPuntosMaximos(saldoDisponible, totalCompra);
	const puntosAplicados = canjear ? limitarPuntosCanjeados(puntosSolicitados, puntosMaximos) : 0;
	const descuento = puntosAplicados;
	const totalFinal = Math.max(0, totalCompra - descuento);

	return {
		puntosMaximos,
		puntosAplicados,
		descuento,
		totalFinal,
		puntosASumar: usuarioRegistrado ? Math.floor(totalFinal) : 0,
	};
}