import { ComponentFixture, TestBed } from '@angular/core/testing';
import { GestionCupones } from './gestion-cupones';

describe('GestionCupones', () => {
  let component: GestionCupones;
  let fixture: ComponentFixture<GestionCupones>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [GestionCupones],
    }).compileComponents();

    fixture = TestBed.createComponent(GestionCupones);
    component = fixture.componentInstance;
    await fixture.whenStable();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
