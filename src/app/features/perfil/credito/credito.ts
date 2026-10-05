import { DatePipe, DecimalPipe } from '@angular/common';
import { Component, OnInit, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { PerfilService } from '../../../core/services/perfil';
import { ConfirmModal } from '../../../shared/modals/confirm-modal/confirm-modal';

@Component({
  imports: [DatePipe, DecimalPipe, RouterLink, ConfirmModal],
  selector: 'app-credito',
  styleUrl: './credito.css',
  templateUrl: './credito.html',
})
export class Credito implements OnInit {
  readonly perfil = inject(PerfilService);

  /** Carga los datos del perfil al entrar a la sección de crédito. */
  ngOnInit(): void { void this.perfil.cargar(); }
}
