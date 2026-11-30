import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideZonelessChangeDetection } from '@angular/core';
import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';

import { Radiotelescopio } from './radiotelescopio';

describe('Radiotelescopio', () => {
  let component: Radiotelescopio;
  let fixture: ComponentFixture<Radiotelescopio>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [Radiotelescopio],
      providers: [provideZonelessChangeDetection(), provideHttpClient(), provideHttpClientTesting()]
    }).compileComponents();

    fixture = TestBed.createComponent(Radiotelescopio);
    component = fixture.componentInstance;
  });

  it('should create', () => {
    fixture.detectChanges();
    expect(component).toBeTruthy();
  });

  it('should enable CSV download button when csv_url is available without hovering', () => {
    component.cargandoCsv = false;
    component.csvDisponible = false;
    component.observacionSeleccionada = {
      id: '1',
      fecha: '2026-06-01',
      hora: '00:39:33',
      localizacion: 'Villaviciosa de Odón',
      azimut: 61,
      elevacion: 36,
      frecuencia_centro: 1420.4,
      archivo_nombre: 'test.csv',
      csv_url: 'assets/observaciones/test.csv'
    };
    fixture.detectChanges();

    const btn = fixture.nativeElement.querySelector('.btn-descargar') as HTMLButtonElement;
    expect(btn).toBeTruthy();
    expect(btn.disabled).toBeFalse();
  });

  it('should disable CSV download button when neither csv_data nor csv_url is present', () => {
    component.cargandoCsv = false;
    component.csvDisponible = false;
    component.observacionSeleccionada = {
      id: '1',
      fecha: '2026-06-01',
      hora: '00:39:33',
      localizacion: 'Villaviciosa de Odón',
      azimut: 61,
      elevacion: 36,
      frecuencia_centro: 1420.4,
      archivo_nombre: 'test.csv'
    };
    fixture.detectChanges();

    const btn = fixture.nativeElement.querySelector('.btn-descargar') as HTMLButtonElement;
    expect(btn).toBeTruthy();
    expect(btn.disabled).toBeTrue();
  });

  it('should download directly via csv_url when csv_data is not loaded yet', () => {
    const clickSpy = jasmine.createSpy('click');
    const anchorMock = { href: '', download: '', click: clickSpy } as unknown as HTMLAnchorElement;
    spyOn(document, 'createElement').and.returnValue(anchorMock);

    component.descargarCSV({
      id: '1',
      fecha: '2026-06-01',
      hora: '00:39:33',
      localizacion: 'Madrid',
      azimut: 60,
      elevacion: 35,
      frecuencia_centro: 1420.4,
      archivo_nombre: 'obs.csv',
      csv_url: 'assets/observaciones/obs.csv'
    });

    expect(anchorMock.href).toBe('assets/observaciones/obs.csv');
    expect(anchorMock.download).toBe('2026-06-01_Madrid.csv');
    expect(clickSpy).toHaveBeenCalled();
  });

  it('should parse CSV and find spectrum peak', () => {
    component.procesarCSV('1420.1,10.5\n1420.4,55.2\n1420.7,12.0');

    expect(component.datosEspectro.length).toBe(3);
    expect(component.picoInfo).toEqual({ frecuencia: 1420.4, intensidad: 55.2 });
  });
});
