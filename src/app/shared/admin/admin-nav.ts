import { Component } from '@angular/core';
import { RouterLink, RouterLinkActive } from '@angular/router';

interface EnlaceAdmin {
	ruta: string;
	etiqueta: string;
}

@Component({
	selector: 'app-admin-nav',
	standalone: true,
	imports: [RouterLink, RouterLinkActive],
	template: `
		<nav class="admin-tabs">
			@for (enlace of enlaces; track enlace.ruta) {
				<a [routerLink]="enlace.ruta" routerLinkActive="activo" [routerLinkActiveOptions]="{ exact: enlace.ruta === '/admin' }">
					{{ enlace.etiqueta }}
				</a>
			}
		</nav>
	`,
	styleUrl: './admin-nav.css',
})
export class AdminNav {
	readonly enlaces: EnlaceAdmin[] = [
		{ ruta: '/admin', etiqueta: 'Dashboard' },
		{ ruta: '/admin/peliculas', etiqueta: 'Películas' },
		{ ruta: '/admin/funciones', etiqueta: 'Funciones' },
		{ ruta: '/admin/salas', etiqueta: 'Salas' },
		{ ruta: '/admin/productos', etiqueta: 'Candy Bar' },
		{ ruta: '/admin/cupones', etiqueta: 'Cupones' },
		{ ruta: '/admin/puntos', etiqueta: 'Puntos' },
		{ ruta: '/admin/reportes', etiqueta: 'Reportes' },
		{ ruta: '/admin/auditoria', etiqueta: 'Auditoría' },
	];
}
