import { DecimalPipe } from '@angular/common';
import { Component, OnInit, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { CandyCombo } from '../../../core/models/candy.interface';
import { CandyBarService } from '../../../core/services/candy-bar';
import { ConfirmModal } from '../../../shared/modals/confirm-modal/confirm-modal';

@Component({
  imports: [DecimalPipe, RouterLink, ConfirmModal],
  selector: 'app-combos',
  styleUrl: './combos.css',
  templateUrl: './combos.html',
})
export class Combos implements OnInit {
  readonly candyBar = inject(CandyBarService);
  readonly combos = this.candyBar.combos;
  readonly carrito = this.candyBar.carrito;

  ngOnInit(): void {
    void this.candyBar.cargarCatalogo();
  }

  agregar(combo: CandyCombo): void {
    this.candyBar.agregarCombo(combo);
  }

  actualizarCantidad(id: string, cantidad: number): void {
    this.candyBar.actualizarCantidad(id, cantidad);
  }

  quitar(id: string): void {
    this.candyBar.quitar(id);
  }
}
