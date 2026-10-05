import { CandyCombo } from '../models/candy.interface';
import { ProductoCompra } from '../models/compra.interface';
import { EquivalenciaPuntos } from '../services/puntos-config';

// Representa el combo canjeado dentro de la compra: tiene precio cero porque
// su costo se descuenta del saldo de puntos, y conserva el id para identificar el canje.
export function crearProductoComboCanje(combo: CandyCombo, equivalencia: EquivalenciaPuntos): ProductoCompra {
	return {
		id: `canje-combo-${equivalencia.id}`,
		nombre: combo.nombre,
		descripcion: combo.descripcion ?? 'Combo Candy Bar',
		precio: 0,
		cantidad: 1,
		tipoCandy: 'combo',
		referenciaCandy: combo.id,
		puntosCanje: equivalencia.puntos_requeridos,
		equivalenciaPuntosId: equivalencia.id,
	};
}
