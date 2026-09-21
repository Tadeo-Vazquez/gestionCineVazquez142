import { DecimalPipe } from '@angular/common';
import { Component, OnInit, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { PerfilService } from '../../../core/services/perfil';

@Component({
  imports: [DecimalPipe, RouterLink],
  selector: 'app-perfil-home',
  styleUrl: './perfil-home.css',
  templateUrl: './perfil-home.html',
})
export class PerfilHome implements OnInit {
  readonly perfil = inject(PerfilService);

  ngOnInit(): void { void this.perfil.cargar(); }
}
