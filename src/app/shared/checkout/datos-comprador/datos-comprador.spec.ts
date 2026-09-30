import { describe, expect, it } from 'vitest';
import { User } from '@supabase/supabase-js';
import { DatosComprador } from '../../../core/models/compra.interface';
import { autocompletarDatosComprador } from './datos-comprador';

const usuario = {
	email: 'ana@example.com',
	user_metadata: { perfil: { nombre: 'Ana', apellido: 'Pérez' } },
} as unknown as User;

describe('autocompletar comprador desde Auth', () => {
	it('completa nombre, apellido y email desde el usuario registrado', () => {
		const vacio: DatosComprador = { nombre: '', apellido: '', email: '', telefono: '' };

		expect(autocompletarDatosComprador(vacio, usuario)).toEqual({
			nombre: 'Ana',
			apellido: 'Pérez',
			email: 'ana@example.com',
			telefono: '',
		});
	});

	it('conserva los valores que ya estaban ingresados', () => {
		const actual: DatosComprador = { nombre: 'Otro', apellido: '', email: 'otro@example.com', telefono: '123' };

		expect(autocompletarDatosComprador(actual, usuario)).toEqual({
			nombre: 'Otro',
			apellido: 'Pérez',
			email: 'otro@example.com',
			telefono: '123',
		});
	});
});