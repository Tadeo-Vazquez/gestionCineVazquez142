import { Component, signal } from '@angular/core';
import { RouterOutlet } from '@angular/router';
import { Footer } from './layout/footer/footer';
import { Header } from './layout/header/header';

@Component({
  // El componente raíz conserva la estructura común y cambia solo el contenido del router-outlet.
  imports: [Footer, Header, RouterOutlet],
  selector: 'app-root',
  styleUrl: './app.css',
  templateUrl: './app.html',
})
export class App {
  // Signal de ejemplo que puede ser consumida reactivamente por la plantilla.
  protected readonly title = signal('CineVerse');
}
