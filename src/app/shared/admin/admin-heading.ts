import { Component, input } from '@angular/core';
import { AdminNav } from './admin-nav';

@Component({
  selector: 'app-admin-heading',
  standalone: true,
  imports: [AdminNav],
  styleUrl: './admin-heading.css',
  templateUrl: './admin-heading.html',
})
export class AdminHeading {
  readonly eyebrow = input('Administración');
  readonly title = input('');
  readonly description = input('');
}
