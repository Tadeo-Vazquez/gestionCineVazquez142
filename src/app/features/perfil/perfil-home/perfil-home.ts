import { DecimalPipe } from '@angular/common';
import { Component, OnInit, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { PerfilService } from '../../../core/services/perfil';
import { ConfirmModal } from '../../../shared/modals/confirm-modal/confirm-modal';

@Component({
  imports: [DecimalPipe, RouterLink, ConfirmModal],
  selector: 'app-perfil-home',
  styleUrl: './perfil-home.css',
  templateUrl: './perfil-home.html',
})
export class PerfilHome implements OnInit {
  readonly perfil = inject(PerfilService);

  /** Carga los datos del perfil al iniciar la pantalla principal. */
  ngOnInit(): void { void this.perfil.cargar(); }
}
