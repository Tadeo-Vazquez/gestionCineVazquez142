// 1 punto = 1 peso de descuento, así que el máximo canjeable es el menor entre
// los puntos que tiene el usuario y el total de la compra (no se puede descontar de más).
export function calcularPuntosMaximos(saldoDisponible: number, totalCompra: number): number {
	return Math.max(0, Math.min(Math.floor(saldoDisponible), Math.floor(totalCompra)));
}

// Recorta lo que pide el usuario para que nunca sea negativo ni supere el máximo permitido.
export function limitarPuntosCanjeados(puntosSolicitados: number, maximo: number): number {
	return Math.max(0, Math.min(Math.floor(puntosSolicitados), maximo));
}

// Resultado final que necesita el checkout para mostrar el desglose de la compra.
export interface ResumenCanjePuntos {
	puntosMaximos: number;
	puntosAplicados: number;
	creditosMaximos: number;
	creditosAplicados: number;
	descuento: number;
	totalFinal: number;
	puntosASumar: number;
}

// Igual que limitarPuntosCanjeados pero para crédito en pesos (admite centavos).
export function limitarCreditoUsado(creditoSolicitado: number, maximo: number): number {
	return Math.max(0, Math.min(Math.round(creditoSolicitado * 100) / 100, maximo));
}

// Calcula cuánto se descuenta por crédito y por puntos, en ese orden: primero se
// aplica el crédito sobre el total, y los puntos solo pueden cubrir lo que queda.
// Así se evita descontar dos veces sobre el mismo monto.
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
	// Paso 1: crédito, limitado al saldo del usuario y al total de la compra.
	const creditosMaximos = Math.max(0, Math.min(saldoCredito, totalCompra));
	const creditosAplicados = usarCredito ? limitarCreditoUsado(creditoSolicitado, creditosMaximos) : 0;

	// Paso 2: puntos, calculados sobre lo que queda del total después del crédito.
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
		// Solo los usuarios registrados acumulan puntos nuevos; 1 peso pagado = 1 punto ganado.
		puntosASumar: usuarioRegistrado ? Math.floor(totalFinal) : 0,
	};
}