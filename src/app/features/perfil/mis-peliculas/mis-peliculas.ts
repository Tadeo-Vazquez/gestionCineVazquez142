import { DatePipe } from '@angular/common';
import { Component, OnInit, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { PerfilService } from '../../../core/services/perfil';
import { ConfirmModal } from '../../../shared/modals/confirm-modal/confirm-modal';

@Component({
  imports: [DatePipe, RouterLink, ConfirmModal],
  selector: 'app-mis-peliculas',
  styleUrl: './mis-peliculas.css',
  templateUrl: './mis-peliculas.html',
})
export class MisPeliculas implements OnInit {
  readonly perfil = inject(PerfilService);

  ngOnInit(): void { void this.perfil.cargar(); }
}
