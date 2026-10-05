import { Injectable, inject } from '@angular/core';
import { Supabase } from './supabase';

@Injectable({ providedIn: 'root' })
export class AlertaPeliculaService {
  private readonly supabase = inject(Supabase).client;

  /** Devuelve los IDs de películas a las que el usuario ya está suscrito. */
  async listarSuscripciones(usuarioId: string, peliculaIds: string[]): Promise<string[]> {
    if (!peliculaIds.length) return [];

    const { data, error } = await this.supabase
      .from('alertas_peliculas')
      .select('pelicula_id')
      .eq('usuario_id', usuarioId)
      .in('pelicula_id', peliculaIds);

    if (error) throw new Error(error.message);
    return (data ?? []).map((alerta) => alerta.pelicula_id as string);
  }

  /** Crea una suscripción del usuario a las notificaciones de una película. */
  async suscribirse(usuarioId: string, peliculaId: string): Promise<void> {
    const { error } = await this.supabase
      .from('alertas_peliculas')
      .insert({ usuario_id: usuarioId, pelicula_id: peliculaId });

    if (error) throw new Error(error.message);
  }

  /** Elimina la suscripción del usuario a las notificaciones de una película. */
  async cancelar(usuarioId: string, peliculaId: string): Promise<void> {
    const { error } = await this.supabase
      .from('alertas_peliculas')
      .delete()
      .eq('usuario_id', usuarioId)
      .eq('pelicula_id', peliculaId);

    if (error) throw new Error(error.message);
  }
}