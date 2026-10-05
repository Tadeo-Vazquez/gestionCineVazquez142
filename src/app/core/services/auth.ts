import { inject, Service, signal } from '@angular/core';
import { Supabase } from './supabase';
import { Session, User } from '@supabase/supabase-js';

export interface DatosPerfil {
    nombre: string;
    apellido: string;
    fecha_nacimiento: string;
    tipo_sangre: string;
    color_ojos: string;
    dias_vacaciones: number;
}

// Envuelve el cliente de autenticación de Supabase y expone la sesión actual
// como signals para que el resto de la app reaccione a login/logout.
@Service()
export class Auth {
    private supabase = inject(Supabase).client;
    currentUser = signal<User | null>(null);
    currentSession = signal<Session | null>(null);

    constructor(){
        // Al crear el servicio se recupera la sesión persistida y se escucha cualquier cambio.
        this.initAuthSession();
    }
    /** Inicializa los signals de usuario y sesión desde Supabase y escucha cambios posteriores. */
    initAuthSession() {
        // Primera lectura: permite reconstruir el estado después de recargar la página.
        this.supabase.auth.getSession().then(({ data : { session }}) => {
            this.currentSession.set(session);
            this.currentUser.set(session?.user ?? null);
        });
        this.supabase.auth.onAuthStateChange((_event, session) => {
            // Mantiene los signals sincronizados al iniciar o cerrar sesión.
            this.currentSession.set(session);
            this.currentUser.set(session?.user ?? null);
        });
    }

    /** Inicia sesión con email y contraseña usando el proveedor de autenticación. */
    async signIn(email: string, password: string) {
        // Supabase verifica las credenciales y devuelve la sesión o el error.
        return this.supabase.auth.signInWithPassword({ email, password });
         
    }

    /** Registra una cuenta nueva y asocia los datos del perfil como metadata del usuario. */
    async signUp(email: string, password: string, perfil: DatosPerfil) {
        // El perfil viaja como metadata asociada al usuario recién creado.
        const response = await this.supabase.auth.signUp({ email, password , options: { data: { perfil } } });
        return response;
    }

    /** Cierra la sesión actual en Supabase. */
    async signOut() {
        return this.supabase.auth.signOut();
    }

    /** Obtiene el usuario autenticado desde Supabase; devuelve null si no hay sesión válida. */
    async getUser() {
        // Consulta al proveedor para confirmar el usuario actual, sin confiar solo en el signal local.
        const { data, error } = await this.supabase.auth.getUser();
        if (error) return null;
        return data.user;
    }

    /** Comprueba si el usuario tiene uno de los roles permitidos, usando metadata o el perfil. */
    async hasRole(roles: string[]): Promise<boolean> {
        const user = await this.getUser();
        if (!user) return false;

        // Primero se busca el rol en app_metadata (lo asigna un admin desde Supabase).
        const appRole = user.app_metadata?.['role'];
        if (typeof appRole === 'string') {
            const normalizedAppRole = appRole.trim().toLowerCase();
            return roles.some((role) => role.trim().toLowerCase() === normalizedAppRole);
        }

        // Si no tiene app_metadata, se usa el rol guardado en la tabla perfiles como respaldo.
        const { data: perfil, error } = await this.supabase
            .from('perfiles')
            .select('rol')
            .eq('id', user.id)
            .maybeSingle();
        if (error || !perfil) return false;

        const rol = perfil.rol;

        if (typeof rol !== 'string') return false;

        const rolNormalizado = rol.trim().toLowerCase();
        return roles.some((rolPermitido) => rolPermitido.trim().toLowerCase() === rolNormalizado);
    }


}
