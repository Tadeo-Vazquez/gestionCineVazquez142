import { Injectable } from '@angular/core';
import { createClient, SupabaseClient } from '@supabase/supabase-js';
import { environment } from '../../../environments/environment';

@Injectable({ providedIn: 'root' })
export class Supabase {
	readonly client: SupabaseClient;

	constructor() {
		// Un único cliente centraliza las consultas a la base y la autenticación.
		this.client = createClient(
			environment.supabaseUrl,
			environment.supabaseAnonKey,
			{
				global: {
					headers: {
						// La clave publishable debe viajar explícitamente en cada petición REST.
						apikey: environment.supabaseAnonKey,
					},
				},
				auth: {
					persistSession: true,
					storage: sessionStorage,
					storageKey: `gestion-cine-auth-${this.obtenerIdDePestana()}`,
					autoRefreshToken: true,
					detectSessionInUrl: true,
				},
			},
		);
	}

	private obtenerIdDePestana(): string {
		const clave = 'gestion-cine-tab-id';
		const existente = sessionStorage.getItem(clave);
		if (existente) return existente;

		// Cada pestaña obtiene una identidad propia para no mezclar sus sesiones.
		const nuevo = crypto.randomUUID();
		sessionStorage.setItem(clave, nuevo);
		return nuevo;
	}

	getClient(): SupabaseClient {
		return this.client;
	}
}
