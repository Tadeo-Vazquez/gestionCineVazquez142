import { Injectable } from '@angular/core';
import { createClient, SupabaseClient } from '@supabase/supabase-js';
import { environment } from '../../../environments/environment';

// Crea el cliente único de Supabase para toda la app. Además resuelve un problema
// de navegadores que duplican pestañas (Ctrl+clic, "duplicar pestaña"): cada pestaña
// termina usando un storageKey distinto para que no compartan la misma sesión.
@Injectable({ providedIn: 'root' })
export class Supabase {
	readonly client: SupabaseClient;
	private readonly tabOwnerId = crypto.randomUUID();

	constructor() {
		const tabId = this.obtenerIdDePestana();
		this.mantenerMarcaDePestana(tabId);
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
					storageKey: `gestion-cine-auth-${tabId}`,
					autoRefreshToken: true,
					detectSessionInUrl: true,
				},
			},
		);
	}

	// Reutiliza el ID guardado en sessionStorage salvo que otra pestaña viva lo esté
	// usando en simultáneo (pestaña duplicada); en ese caso genera uno nuevo.
	private obtenerIdDePestana(): string {
		const clave = 'gestion-cine-tab-id';
		const existente = sessionStorage.getItem(clave);
		const id = existente && !this.hayOtraPestanaActiva(existente) ? existente : crypto.randomUUID();
		sessionStorage.setItem(clave, id);
		return id;
	}

	// Un ID de pestaña se considera "en uso" si otra instancia escribió su marca
	// hace menos de 15 segundos (still-alive heartbeat).
	private hayOtraPestanaActiva(tabId: string): boolean {
		try {
			const marca = localStorage.getItem(`gestion-cine-tab-owner-${tabId}`);
			if (!marca) return false;
			const { ownerId, actualizado } = JSON.parse(marca) as { ownerId: string; actualizado: number };
			return ownerId !== this.tabOwnerId && Date.now() - actualizado < 15000;
		} catch {
			return false;
		}
	}

	// Publica en localStorage (compartido entre pestañas) que este ID sigue vivo,
	// refrescando la marca cada 5s, y la libera al cerrar la pestaña.
	private mantenerMarcaDePestana(tabId: string): void {
		const clave = `gestion-cine-tab-owner-${tabId}`;
		const actualizar = () => {
			try {
				localStorage.setItem(clave, JSON.stringify({ ownerId: this.tabOwnerId, actualizado: Date.now() }));
			} catch {
				return;
			}
		};
		const liberar = () => {
			try {
				const marca = JSON.parse(localStorage.getItem(clave) ?? 'null') as { ownerId?: string } | null;
				if (marca?.ownerId === this.tabOwnerId) localStorage.removeItem(clave);
			} catch {
				return;
			}
		};

		actualizar();
		setInterval(actualizar, 5000);
		window.addEventListener('pagehide', liberar, { once: true });
	}

	/** Devuelve la instancia única del cliente Supabase configurada por el servicio. */
	getClient(): SupabaseClient {
		return this.client;
	}
}
