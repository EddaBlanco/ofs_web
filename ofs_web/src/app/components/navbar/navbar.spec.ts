import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideZonelessChangeDetection } from '@angular/core';
import { provideRouter } from '@angular/router';

import { Navbar } from './navbar';

describe('Navbar', () => {
  let component: Navbar;
  let fixture: ComponentFixture<Navbar>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [Navbar],
      providers: [provideZonelessChangeDetection(), provideRouter([])]
    }).compileComponents();

    fixture = TestBed.createComponent(Navbar);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  it('should expose an accessible navigation landmark', () => {
    const compiled = fixture.nativeElement as HTMLElement;
    expect(compiled.querySelector('nav')?.getAttribute('aria-label')).toBe('Navegación principal');
  });

  it('should render top-level items in their original order', () => {
    const compiled = fixture.nativeElement as HTMLElement;
    const topLabels = Array.from(compiled.querySelectorAll('.navbar-nav > .nav-item > .nav-link'))
      .map((el) => el.textContent?.trim());

    expect(topLabels).toEqual(['Proyectos', 'Monitorización', 'Equipamiento']);
  });

  it('should preserve all navigation routes', () => {
    const compiled = fixture.nativeElement as HTMLElement;
    const routerLinks = Array.from(compiled.querySelectorAll('a[routerLink]'))
      .map((el) => el.getAttribute('routerLink'));

    expect(routerLinks).toContain('/');
    expect(routerLinks).toContain('/pages/equipamiento');
    expect(routerLinks).toContain('/pages/monitorizacion/camaras');
    expect(routerLinks).toContain('/pages/monitorizacion/estacion-meteorologica');
    expect(routerLinks).toContain('/pages/proyectos');
    expect(routerLinks).toContain('/pages/proyectos/radiotelescopio');
  });
});
