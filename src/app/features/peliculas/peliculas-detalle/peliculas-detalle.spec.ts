import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { PeliculasDetalle } from './peliculas-detalle';

describe('PeliculasDetalle', () => {
  let component: PeliculasDetalle;
  let fixture: ComponentFixture<PeliculasDetalle>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [PeliculasDetalle],
      providers: [provideRouter([])],
    }).compileComponents();

    fixture = TestBed.createComponent(PeliculasDetalle);
    component = fixture.componentInstance;
    await fixture.whenStable();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
