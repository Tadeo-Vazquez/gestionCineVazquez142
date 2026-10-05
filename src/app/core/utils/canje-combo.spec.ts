import { describe, expect, it } from 'vitest';
import { CandyCombo } from '../models/candy.interface';
import { EquivalenciaPuntos } from '../services/puntos-config';
import { crearProductoComboCanje } from './canje-combo';

describe('crearProductoComboCanje', () => {
	it('agrega el combo al pedido sin cargo y conserva los datos del canje', () => {
		const combo: CandyCombo = {
			id: 12,
			nombre: 'Combo clásico',
			descripcion: 'Porción de pochoclos y gaseosa',
			precio_combo: 4500,
			destacado: false,
		};
		const equivalencia: EquivalenciaPuntos = {
			id: 'canje-combo',
			nombre: 'Combo clásico gratis',
			tipo: 'combo',
			puntos_requeridos: 300,
			activo: true,
			combo_id: combo.id,
			formato_entrada: null,
		};

		expect(crearProductoComboCanje(combo, equivalencia)).toEqual({
			id: 'canje-combo-canje-combo',
			nombre: combo.nombre,
			descripcion: combo.descripcion,
			precio: 0,
			cantidad: 1,
			tipoCandy: 'combo',
			referenciaCandy: combo.id,
			puntosCanje: equivalencia.puntos_requeridos,
			equivalenciaPuntosId: equivalencia.id,
		});
	});
});
