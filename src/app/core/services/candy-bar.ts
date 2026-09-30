import { computed, Injectable, signal } from '@angular/core';
import { CandyCombo, CandyProducto, TipoItemCandy } from '../models/candy.interface';
import { ProductoCompra } from '../models/compra.interface';
import { Supabase } from './supabase';

// Catálogo de Candy Bar (productos y combos) y carrito de compra, persistido
// en sessionStorage para sobrevivir a recargas de página dentro de la misma pestaña.
@Injectable({ providedIn: 'root' })
export class CandyBarService {
	readonly productos = signal<CandyProducto[]>([]);
	readonly combos = signal<CandyCombo[]>([]);
	readonly carrito = signal<ProductoCompra[]>(this.leerCarrito());
	readonly cantidadEnCarrito = computed(() => this.carrito().reduce((total, item) => total + item.cantidad, 0));
	readonly totalCarrito = computed(() => this.carrito().reduce((total, item) => total + item.precio * item.cantidad, 0));
	readonly cargando = signal(false);
	readonly error = signal('');

	private readonly supabase: Supabase['client'];
	private readonly claveCarrito = 'gestion-cine-candy-carrito';

	constructor(supabase: Supabase) {
		this.supabase = supabase.client;
	}

	async cargarCatalogo(forzar = false): Promise<void> {
		if (!forzar && (this.productos().length || this.combos().length)) return;

		this.cargando.set(true);
		this.error.set('');
		try {
			const [productos, combos] = await Promise.all([
				this.supabase.from('candy_productos').select('id, nombre, categoria, precio, imagen_url').order('nombre'),
				this.supabase.from('candy_combos').select('id, nombre, descripcion, precio_combo, destacado').order('destacado', { ascending: false }).order('nombre'),
			]);
			if (productos.error) throw new Error(`No se pudieron cargar los productos: ${productos.error.message}`);
			if (combos.error) throw new Error(`No se pudieron cargar los combos: ${combos.error.message}`);

			this.productos.set((productos.data ?? []).map((producto) => ({
				...producto,
				id: Number(producto.id),
				precio: Number(producto.precio),
			})) as CandyProducto[]);
			this.combos.set((combos.data ?? []).map((combo) => ({
				...combo,
				id: Number(combo.id),
				precio_combo: Number(combo.precio_combo),
				destacado: Boolean(combo.destacado),
			})) as CandyCombo[]);
		} catch (error) {
			this.error.set(error instanceof Error ? error.message : 'No pudimos cargar el catálogo del Candy Bar.');
		} finally {
			this.cargando.set(false);
		}
	}

	// --- Administración de Candy Bar ---

	// Suma cuántas unidades de cada producto aparecen en el historial de ventas,
	// para el ranking "más vendidos" del dashboard de administración.
	async obtenerMasVendidos(desde?: string): Promise<{ nombre: string; cantidad: number }[]> {
		let query = this.supabase.from('ventas').select('productos, vendida_en');
		if (desde) query = query.gte('vendida_en', desde);

		const { data, error } = await query;
		if (error) throw new Error(error.message);

		const acumulado = new Map<string, number>();
		for (const fila of (data ?? []) as { productos: ProductoCompra[] | null }[]) {
			for (const item of fila.productos ?? []) {
				acumulado.set(item.nombre, (acumulado.get(item.nombre) ?? 0) + item.cantidad);
			}
		}

		return [...acumulado.entries()]
			.map(([nombre, cantidad]) => ({ nombre, cantidad }))
			.sort((a, b) => b.cantidad - a.cantidad);
	}

	async crearProducto(datos: Omit<CandyProducto, 'id'>): Promise<CandyProducto> {
		const { data, error } = await this.supabase.from('candy_productos').insert(datos).select().single();
		if (error) throw new Error(error.message);
		await this.cargarCatalogo(true);
		return data as CandyProducto;
	}

	async actualizarProducto(id: number, datos: Omit<CandyProducto, 'id'>): Promise<CandyProducto> {
		const { data, error } = await this.supabase.from('candy_productos').update(datos).eq('id', id).select().single();
		if (error) throw new Error(error.message);
		await this.cargarCatalogo(true);
		return data as CandyProducto;
	}

	async eliminarProducto(id: number): Promise<void> {
		const { error } = await this.supabase.from('candy_productos').delete().eq('id', id);
		if (error) throw new Error(error.message);
		await this.cargarCatalogo(true);
	}

	async crearCombo(datos: Omit<CandyCombo, 'id'>): Promise<CandyCombo> {
		const { data, error } = await this.supabase.from('candy_combos').insert(datos).select().single();
		if (error) throw new Error(error.message);
		await this.cargarCatalogo(true);
		return data as CandyCombo;
	}

	async actualizarCombo(id: number, datos: Omit<CandyCombo, 'id'>): Promise<CandyCombo> {
		const { data, error } = await this.supabase.from('candy_combos').update(datos).eq('id', id).select().single();
		if (error) throw new Error(error.message);
		await this.cargarCatalogo(true);
		return data as CandyCombo;
	}

	async eliminarCombo(id: number): Promise<void> {
		const { error } = await this.supabase.from('candy_combos').delete().eq('id', id);
		if (error) throw new Error(error.message);
		await this.cargarCatalogo(true);
	}

	agregarProducto(producto: CandyProducto): void {
		this.agregar({
			id: `producto-${producto.id}`,
			nombre: producto.nombre,
			descripcion: producto.categoria,
			precio: producto.precio,
			cantidad: 1,
			tipoCandy: 'producto',
			referenciaCandy: producto.id,
		});
	}

	agregarCombo(combo: CandyCombo): void {
		this.agregar({
			id: `combo-${combo.id}`,
			nombre: combo.nombre,
			descripcion: combo.descripcion ?? 'Combo Candy Bar',
			precio: combo.precio_combo,
			cantidad: 1,
			tipoCandy: 'combo',
			referenciaCandy: combo.id,
		});
	}

	actualizarCantidad(id: string, cantidad: number): void {
		const nuevaCantidad = Math.max(0, Math.min(10, cantidad));
		this.carrito.update((items) => nuevaCantidad === 0
			? items.filter((item) => item.id !== id)
			: items.map((item) => item.id === id ? { ...item, cantidad: nuevaCantidad } : item));
		this.persistirCarrito();
	}

	quitar(id: string): void {
		this.carrito.update((items) => items.filter((item) => item.id !== id));
		this.persistirCarrito();
	}

	limpiarCarrito(): void {
		this.carrito.set([]);
		this.persistirCarrito();
	}

	private agregar(item: ProductoCompra): void {
		this.carrito.update((items) => {
			const existente = items.find((actual) => actual.id === item.id);
			if (existente) return items.map((actual) => actual.id === item.id ? { ...actual, cantidad: Math.min(10, actual.cantidad + 1) } : actual);
			return [...items, item];
		});
		this.persistirCarrito();
	}

	private persistirCarrito(): void {
		sessionStorage.setItem(this.claveCarrito, JSON.stringify(this.carrito()));
	}

	private leerCarrito(): ProductoCompra[] {
		const guardado = sessionStorage.getItem(this.claveCarrito);
		if (!guardado) return [];
		try {
			return JSON.parse(guardado) as ProductoCompra[];
		} catch {
			return [];
		}
	}
}