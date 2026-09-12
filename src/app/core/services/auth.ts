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

@Service()
export class Auth {
    private supabase = inject(Supabase).client;
    currentUser = signal<User | null>(null);
    currentSession = signal<Session | null>(null);

    constructor(){
        this.initAuthSession();
    }
    initAuthSession() {
        this.supabase.auth.getSession().then(({ data : { session }}) => {
            this.currentSession.set(session);
            this.currentUser.set(session?.user ?? null);
        });
        this.supabase.auth.onAuthStateChange((_event, session) => {
            this.currentSession.set(session);
            this.currentUser.set(session?.user ?? null);
        });
    }

    async signIn(email: string, password: string) {
        return this.supabase.auth.signInWithPassword({ email, password });
         
    }

    async signUp(email: string, password: string, perfil: DatosPerfil) {
        const response = await this.supabase.auth.signUp({ email, password , options: { data: { perfil } } });
        return response;
    }

    async signOut() {
        return this.supabase.auth.signOut();
    }

    async getUser() {
        const { data, error } = await this.supabase.auth.getUser();
        if (error) return null;
        return data.user;
    }


}
