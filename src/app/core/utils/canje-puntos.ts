export function calcularPuntosMaximos(saldoDisponible: number, totalCompra: number): number {
	return Math.max(0, Math.min(Math.floor(saldoDisponible), Math.floor(totalCompra)));
}

export function limitarPuntosCanjeados(puntosSolicitados: number, maximo: number): number {
	return Math.max(0, Math.min(Math.floor(puntosSolicitados), maximo));
}

export interface ResumenCanjePuntos {
	puntosMaximos: number;
	puntosAplicados: number;
	creditosMaximos: number;
	creditosAplicados: number;
	descuento: number;
	totalFinal: number;
	puntosASumar: number;
}

export function limitarCreditoUsado(creditoSolicitado: number, maximo: number): number {
	return Math.max(0, Math.min(Math.round(creditoSolicitado * 100) / 100, maximo));
}

export function calcularResumenCanjePuntos(
	saldoDisponible: number,
	totalCompra: number,
	puntosSolicitados: number,
	canjear: boolean,
	usuarioRegistrado: boolean,
	saldoCredito = 0,
	creditoSolicitado = 0,
	usarCredito = false,
): ResumenCanjePuntos {
	const creditosMaximos = Math.max(0, Math.min(saldoCredito, totalCompra));
	const creditosAplicados = usarCredito ? limitarCreditoUsado(creditoSolicitado, creditosMaximos) : 0;
	const totalDisponibleParaPuntos = Math.max(0, totalCompra - creditosAplicados);
	const puntosMaximos = calcularPuntosMaximos(saldoDisponible, totalDisponibleParaPuntos);
	const puntosAplicados = canjear ? limitarPuntosCanjeados(puntosSolicitados, puntosMaximos) : 0;
	const descuento = puntosAplicados;
	const totalFinal = Math.max(0, totalCompra - descuento - creditosAplicados);

	return {
		puntosMaximos,
		puntosAplicados,
		creditosMaximos,
		creditosAplicados,
		descuento,
		totalFinal,
		puntosASumar: usuarioRegistrado ? Math.floor(totalFinal) : 0,
	};
}