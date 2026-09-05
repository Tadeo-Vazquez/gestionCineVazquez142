import { ComponentFixture, TestBed } from '@angular/core/testing';
import { PeliculasHome } from './peliculas-home';

describe('PeliculasHome', () => {
  let component: PeliculasHome;
  let fixture: ComponentFixture<PeliculasHome>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [PeliculasHome],
    }).compileComponents();

    fixture = TestBed.createComponent(PeliculasHome);
    component = fixture.componentInstance;
    await fixture.whenStable();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
