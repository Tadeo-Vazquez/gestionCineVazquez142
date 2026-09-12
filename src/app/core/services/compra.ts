import { Injectable } from '@angular/core';
import { Compra as CompraModel } from '../models/compra.interface';

@Injectable({ providedIn: 'root' })
export class CompraService {
	private readonly clave = 'gestion-cine-compra-confirmada';

	guardar(compra: CompraModel): void {
		sessionStorage.setItem(this.clave, JSON.stringify(compra));
	}

	obtener(): CompraModel | null {
		const compra = sessionStorage.getItem(this.clave);
		if (!compra) return null;

		try {
			return JSON.parse(compra) as CompraModel;
		} catch {
			return null;
		}
	}

	limpiar(): void {
		sessionStorage.removeItem(this.clave);
	}
}
