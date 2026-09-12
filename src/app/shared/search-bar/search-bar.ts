import { Component, input, model } from '@angular/core';
import { Genero } from '../../core/models/pelicula.interface';

@Component({
  imports: [],
  selector: 'app-search-bar',
  styleUrl: './search-bar.css',
  templateUrl: './search-bar.html',
})
export class SearchBar {
  palabra = model<string>('');
  genero = model<string>('');
  generos = input<Genero[]>([]);
}
