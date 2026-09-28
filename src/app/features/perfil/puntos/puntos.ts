import { DatePipe } from '@angular/common';
import { Component, OnInit, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { PerfilService } from '../../../core/services/perfil';
import { ConfirmModal } from '../../../shared/modals/confirm-modal/confirm-modal';

@Component({
  imports: [DatePipe, RouterLink, ConfirmModal],
  selector: 'app-puntos',
  styleUrl: './puntos.css',
  templateUrl: './puntos.html',
})
export class Puntos implements OnInit {
  readonly perfil = inject(PerfilService);

  ngOnInit(): void { void this.perfil.cargar(); }
}
