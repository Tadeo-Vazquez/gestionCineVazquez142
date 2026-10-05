import { CandyCombo } from '../models/candy.interface';
import { ProductoCompra } from '../models/compra.interface';
import { EquivalenciaPuntos } from '../services/puntos-config';

/**
 * Convierte un combo canjeado en un producto compatible con el modelo de compra.
 * Se asigna precio cero porque el costo se cubre con puntos y se conservan las referencias
 * del combo y de la equivalencia para registrar correctamente el canje.
 */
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
