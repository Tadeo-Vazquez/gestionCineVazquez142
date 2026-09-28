import { DecimalPipe } from '@angular/common';
import { Component, OnInit, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { CandyProducto } from '../../../core/models/candy.interface';
import { CandyBarService } from '../../../core/services/candy-bar';
import { ConfirmModal } from '../../../shared/modals/confirm-modal/confirm-modal';

@Component({
  imports: [DecimalPipe, RouterLink, ConfirmModal],
  selector: 'app-productos',
  styleUrl: './productos.css',
  templateUrl: './productos.html',
})
export class Productos implements OnInit {
  readonly candyBar = inject(CandyBarService);
  readonly productos = this.candyBar.productos;
  readonly carrito = this.candyBar.carrito;

  ngOnInit(): void {
    void this.candyBar.cargarCatalogo();
  }

  agregar(producto: CandyProducto): void {
    this.candyBar.agregarProducto(producto);
  }

  actualizarCantidad(id: string, cantidad: number): void {
    this.candyBar.actualizarCantidad(id, cantidad);
  }

  quitar(id: string): void {
    this.candyBar.quitar(id);
  }
}
