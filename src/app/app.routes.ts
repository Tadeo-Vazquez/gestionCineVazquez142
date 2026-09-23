import { Routes } from '@angular/router';
import { authGuard } from './core/guards/auth-guard';
import { authAdminGuard } from './core/guards/auth-admin-guard';
import { roleGuard } from './core/guards/role-guard';
import { PeliculasHome } from './features/peliculas/peliculas-home/peliculas-home';
import { PeliculasDetalle } from './features/peliculas/peliculas-detalle/peliculas-detalle';
import { Cartelera } from './features/cartelera/cartelera/cartelera';
import { Proximamente } from './features/peliculas/proximamente/proximamente';
import { Login } from './features/auth/login/login';
import { Register } from './features/auth/register/register';
import { SeleccionButacas } from './features/compras/seleccion-butacas/seleccion-butacas';
import { Checkout } from './features/compras/checkout/checkout';
import { CompraConfirmada } from './features/compras/compra-confirmada/compra-confirmada';
import { PerfilHome } from './features/perfil/perfil-home/perfil-home';
import { MisPeliculas } from './features/perfil/mis-peliculas/mis-peliculas';
import { Puntos } from './features/perfil/puntos/puntos';
import { Credito } from './features/perfil/credito/credito';
import { Productos } from './features/candy-bar/productos/productos';
import { Combos } from './features/candy-bar/combos/combos';
import { CandyCheckout } from './features/candy-bar/checkout/checkout';
import { Dashboard } from './features/admin/dashboard/dashboard';
import { GestionPeliculas } from './features/admin/gestion-peliculas/gestion-peliculas';
import { GestionFunciones } from './features/admin/gestion-funciones/gestion-funciones';
import { GestionSalas } from './features/admin/gestion-salas/gestion-salas';
import { GestionProductos } from './features/admin/gestion-productos/gestion-productos';
import { GestionCupones } from './features/admin/gestion-cupones/gestion-cupones';
import { GestionPuntos } from './features/admin/gestion-puntos/gestion-puntos';
import { Reportes } from './features/admin/reportes/reportes';
import { Auditoria } from './features/admin/auditoria/auditoria';
import { ValidarQr } from './features/empleado/validar-qr/validar-qr';
import { SeleccionHorario } from './features/compras/seleccion-horario/seleccion-horario';

export const routes: Routes = [
	// La pantalla inicial de la aplicación es la cartelera de películas.
	{ path: '', pathMatch: 'full', redirectTo: 'peliculas' },
	// Rutas públicas: cualquier visitante puede consultar películas y autenticarse.
	{ path: 'peliculas', component: PeliculasHome },
	{ path: 'peliculas/:id', component : PeliculasDetalle },
	{ path: 'cartelera', component : Cartelera },
	{ path: 'proximamente', component : Proximamente },
	{ path: 'login', component : Login  },
	{ path: 'registro', component : Register },
	{
		// El id identifica la película durante todo el proceso de compra.
		path: 'compras/:id', children: [
			{ path: 'seleccion-horario', component : SeleccionHorario },
			{ path: 'butacas', component : SeleccionButacas },
			{ path: 'checkout', component : Checkout },
			{ path: 'confirmada', component : CompraConfirmada },
		],
	},
	{
		// Todas las vistas de perfil requieren una sesión iniciada.
		path: 'perfil', canActivate: [authGuard], children: [
			{ path: '', component: PerfilHome },
			{ path: 'mis-peliculas', component: MisPeliculas },
			{ path: 'puntos', component: Puntos },
			{ path: 'credito', component: Credito },
		],
	},
	{
		// El candy bar se separa en productos individuales y combos.
		path: 'candy-bar', children: [
			{ path: 'productos', component: Productos },
			{ path: 'combos', component: Combos },
			{ path: 'checkout', component: CandyCheckout },
			{ path: 'confirmada', component: CompraConfirmada },
		],
	},
	{
		// El área administrativa exige autenticación y el rol admin.
		path: 'admin', canActivate: [authAdminGuard], children: [
			{ path: '', component: Dashboard },
			{ path: 'peliculas', component: GestionPeliculas },
			{ path: 'funciones', component: GestionFunciones },
			{ path: 'salas', component: GestionSalas },
			{ path: 'productos', component: GestionProductos },
			{ path: 'cupones', component: GestionCupones },
			{ path: 'puntos', component: GestionPuntos },
			{ path: 'reportes', component: Reportes },
			{ path: 'auditoria', component: Auditoria },
		],
	},
	// Admin y empleado pueden validar tickets mediante QR.
	{ path: 'empleado/validar-qr', canActivate: [authGuard, roleGuard], data: { roles: ['admin', 'empleado'] }, component: ValidarQr },
	// Cualquier URL desconocida vuelve a una pantalla válida.
	{ path: '**', redirectTo: 'peliculas' },
];
