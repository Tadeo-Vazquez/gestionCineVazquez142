import { ComponentFixture, TestBed } from '@angular/core/testing';
import { PerfilHome } from './perfil-home';

describe('PerfilHome', () => {
  let component: PerfilHome;
  let fixture: ComponentFixture<PerfilHome>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [PerfilHome],
    }).compileComponents();

    fixture = TestBed.createComponent(PerfilHome);
    component = fixture.componentInstance;
    await fixture.whenStable();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
