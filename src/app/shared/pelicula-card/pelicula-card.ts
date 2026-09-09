import { Component, input } from '@angular/core';
import { RouterLink } from '@angular/router';
import { Pelicula } from '../../core/models/pelicula.interface';

@Component({
  imports: [RouterLink],
  selector: 'app-pelicula-card',
  styleUrl: './pelicula-card.css',
  templateUrl: './pelicula-card.html',
})
export class PeliculaCard {
  readonly pelicula = input.required<Pelicula>();
}
