import { DatePipe } from '@angular/common';
import { Component, OnInit, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { PerfilService } from '../../../core/services/perfil';

@Component({
  imports: [DatePipe, RouterLink],
  selector: 'app-puntos',
  styleUrl: './puntos.css',
  templateUrl: './puntos.html',
})
export class Puntos implements OnInit {
  readonly perfil = inject(PerfilService);

  ngOnInit(): void { void this.perfil.cargar(); }
}
