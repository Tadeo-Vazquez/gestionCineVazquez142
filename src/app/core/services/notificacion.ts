import { Injectable, inject } from '@angular/core';
import { Supabase } from './supabase';

export interface Notificacion {
  id: string;
  usuario_id: string;
  pelicula_id: string | null;
  tipo: string;
  titulo: string;
  mensaje: string;
  leida: boolean;
  creada_at: string;
}

@Injectable({ providedIn: 'root' })
export class NotificacionService {
  private readonly supabase = inject(Supabase).client;

  async sincronizarPreventas(): Promise<void> {
    const { error } = await this.supabase.rpc('generar_notificaciones_preventa');
    if (error) throw new Error(error.message);
  }

  async listar(usuarioId: string): Promise<Notificacion[]> {
    const { data, error } = await this.supabase
      .from('notificaciones')
      .select('*')
      .eq('usuario_id', usuarioId)
      .order('creada_at', { ascending: false });

    if (error) throw new Error(error.message);
    return (data ?? []) as Notificacion[];
  }

  async marcarComoLeida(usuarioId: string, notificacionId: string): Promise<void> {
    const { error } = await this.supabase
      .from('notificaciones')
      .update({ leida: true })
      .eq('id', notificacionId)
      .eq('usuario_id', usuarioId);

    if (error) throw new Error(error.message);
  }

  async eliminar(usuarioId: string, notificacionId: string): Promise<void> {
    const { error } = await this.supabase
      .from('notificaciones')
      .delete()
      .eq('id', notificacionId)
      .eq('usuario_id', usuarioId);

    if (error) throw new Error(error.message);
  }
}