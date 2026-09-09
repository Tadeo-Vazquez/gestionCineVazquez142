import { Component, CUSTOM_ELEMENTS_SCHEMA, inject, NO_ERRORS_SCHEMA } from '@angular/core';
import { Router, RouterLink, RouterLinkActive } from '@angular/router';
import { Auth } from '../../core/services/auth';

@Component({
  imports: [RouterLink, RouterLinkActive],
  selector: 'app-header',
  styleUrl: './header.css',
  templateUrl: './header.html',
  schemas: [CUSTOM_ELEMENTS_SCHEMA],
})
export class Header {
  authService = inject(Auth);
  private Router = inject(Router);

  logout() {
    this.authService.signOut();
    this.Router.navigate(['/login']);
  }
}
