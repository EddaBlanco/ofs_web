import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideZonelessChangeDetection } from '@angular/core';

import { Footer } from './footer';

describe('Footer', () => {
  let component: Footer;
  let fixture: ComponentFixture<Footer>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      providers: [provideZonelessChangeDetection()],
      imports: [Footer]
    })
    .compileComponents();

    fixture = TestBed.createComponent(Footer);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  it('should link ETSIINF and ACM UPM logos to their external URLs', () => {
    const compiled = fixture.nativeElement as HTMLElement;
    const logoLinks = Array.from(compiled.querySelectorAll<HTMLAnchorElement>('.footer-logos a.footer-logo-link'));

    expect(logoLinks.length).toBe(2);
    expect(logoLinks[0].getAttribute('href')).toBe('https://www.etsiinf.upm.es/');
    expect(logoLinks[0].getAttribute('target')).toBe('_blank');
    expect(logoLinks[0].getAttribute('rel')).toBe('noopener noreferrer');

    expect(logoLinks[1].getAttribute('href')).toBe('https://upm.acm.org/wp/');
    expect(logoLinks[1].getAttribute('target')).toBe('_blank');
    expect(logoLinks[1].getAttribute('rel')).toBe('noopener noreferrer');
  });

  it('should keep OFS logo without an external link', () => {
    const compiled = fixture.nativeElement as HTMLElement;
    const directImgs = compiled.querySelectorAll('.footer-logos > img.footer-logo');
    expect(directImgs.length).toBe(1);
    expect(directImgs[0].getAttribute('alt')).toBe('Observatorio Francisco Sánchez');
  });
});
