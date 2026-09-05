import { Routes } from '@angular/router';
import { authGuard } from './core/guards/auth-guard';
import { roleGuard } from './core/guards/role-guard';

export const routes: Routes = [
	{ path: '', pathMatch: 'full', redirectTo: 'peliculas' },
	{ path: 'peliculas', loadComponent: () => import('./features/peliculas/peliculas-home/peliculas-home').then((m) => m.PeliculasHome) },
	{ path: 'peliculas/:id', loadComponent: () => import('./features/peliculas/peliculas-detalle/peliculas-detalle').then((m) => m.PeliculasDetalle) },
	{ path: 'cartelera', loadComponent: () => import('./features/cartelera/cartelera/cartelera').then((m) => m.Cartelera) },
	{ path: 'proximamente', loadComponent: () => import('./features/peliculas/proximamente/proximamente').then((m) => m.Proximamente) },
	{ path: 'login', loadComponent: () => import('./features/auth/login/login').then((m) => m.Login) },
	{ path: 'registro', loadComponent: () => import('./features/auth/register/register').then((m) => m.Register) },
	{
		path: 'compras', canActivate: [authGuard], children: [
			{ path: 'butacas', loadComponent: () => import('./features/compras/seleccion-butacas/seleccion-butacas').then((m) => m.SeleccionButacas) },
			{ path: 'checkout', loadComponent: () => import('./features/compras/checkout/checkout').then((m) => m.Checkout) },
			{ path: 'confirmada', loadComponent: () => import('./features/compras/compra-confirmada/compra-confirmada').then((m) => m.CompraConfirmada) },
		],
	},
	{
		path: 'perfil', canActivate: [authGuard], children: [
			{ path: '', loadComponent: () => import('./features/perfil/perfil-home/perfil-home').then((m) => m.PerfilHome) },
			{ path: 'mis-peliculas', loadComponent: () => import('./features/perfil/mis-peliculas/mis-peliculas').then((m) => m.MisPeliculas) },
			{ path: 'puntos', loadComponent: () => import('./features/perfil/puntos/puntos').then((m) => m.Puntos) },
			{ path: 'credito', loadComponent: () => import('./features/perfil/credito/credito').then((m) => m.Credito) },
		],
	},
	{
		path: 'candy-bar', children: [
			{ path: 'productos', loadComponent: () => import('./features/candy-bar/productos/productos').then((m) => m.Productos) },
			{ path: 'combos', loadComponent: () => import('./features/candy-bar/combos/combos').then((m) => m.Combos) },
		],
	},
	{
		path: 'admin', canActivate: [authGuard, roleGuard], data: { roles: ['admin'] }, children: [
			{ path: '', loadComponent: () => import('./features/admin/dashboard/dashboard').then((m) => m.Dashboard) },
			{ path: 'peliculas', loadComponent: () => import('./features/admin/gestion-peliculas/gestion-peliculas').then((m) => m.GestionPeliculas) },
			{ path: 'funciones', loadComponent: () => import('./features/admin/gestion-funciones/gestion-funciones').then((m) => m.GestionFunciones) },
			{ path: 'salas', loadComponent: () => import('./features/admin/gestion-salas/gestion-salas').then((m) => m.GestionSalas) },
			{ path: 'productos', loadComponent: () => import('./features/admin/gestion-productos/gestion-productos').then((m) => m.GestionProductos) },
			{ path: 'cupones', loadComponent: () => import('./features/admin/gestion-cupones/gestion-cupones').then((m) => m.GestionCupones) },
			{ path: 'reportes', loadComponent: () => import('./features/admin/reportes/reportes').then((m) => m.Reportes) },
			{ path: 'auditoria', loadComponent: () => import('./features/admin/auditoria/auditoria').then((m) => m.Auditoria) },
		],
	},
	{ path: 'empleado/validar-qr', canActivate: [authGuard, roleGuard], data: { roles: ['admin', 'empleado'] }, loadComponent: () => import('./features/empleado/validar-qr/validar-qr').then((m) => m.ValidarQr) },
	{ path: '**', redirectTo: 'peliculas' },
];
