import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';

import { Vehiculos, normalizarPlaca } from './vehiculos';
import { environment } from '../../../environments/environment';

describe('Vehiculos', () => {
  let component: Vehiculos;
  let fixture: ComponentFixture<Vehiculos>;
  let pantalla: HTMLElement;

  const urlOriginal = environment.apiBaseUrl;

  const texto = () => pantalla.textContent?.replace(/\s+/g, ' ') ?? '';

  beforeEach(async () => {
    environment.apiBaseUrl = '';

    await TestBed.configureTestingModule({
      imports: [Vehiculos],
      providers: [provideHttpClient()],
    }).compileComponents();

    fixture = TestBed.createComponent(Vehiculos);
    component = fixture.componentInstance;
    pantalla = fixture.nativeElement;
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
  });

  afterEach(() => {
    environment.apiBaseUrl = urlOriginal;
  });

  it('debe crear el componente', () => {
    expect(component).toBeTruthy();
  });

  it('debe mostrar los indicadores de la flota como en el diseño', () => {
    const indicadores = [...pantalla.querySelectorAll('.indicador strong')]
      .map(e => e.textContent?.trim());

    expect(indicadores).toEqual(['6', '4', '2', '0']);
    expect(pantalla.querySelectorAll('tbody tr').length).toBe(6);
  });

  it('debe mostrar tipo, rendimiento y costos con formato', () => {
    const fila = [...pantalla.querySelectorAll('tbody tr')]
      .find(tr => tr.textContent?.includes('KLA-452'));
    const celdas = [...(fila?.querySelectorAll('td') ?? [])].map(td => td.textContent?.trim());

    expect(celdas[1]).toBe('Van');
    expect(celdas[4]).toBe('32,5');
    expect(celdas[5]).toBe('$850');
    expect(celdas[6]).toBe('$45.000');
  });

  it('debe buscar por placa o tipo y filtrar por estado', () => {
    component.busqueda.set('qaz');
    expect(component.filtrados().map(v => v.placa)).toEqual(['QAZ-118']);

    component.busqueda.set('microbús');
    expect(component.filtrados().map(v => v.placa)).toEqual(['JTR-441']);

    component.busqueda.set('');
    component.filtroEstado.set('en_servicio');
    expect(component.filtrados().map(v => v.placa)).toEqual(['JTR-441', 'MNB-554']);
  });

  it('debe registrar un vehículo nuevo', () => {
    component.abrirRegistro();
    component.formulario.patchValue({
      placa: 'xyz 987',
      tipo: 'bus',
      capacidadPasajeros: 30,
      rendimientoKmGal: 18,
      costoOperativoPorKm: 1300,
      costoDespacho: 60000,
    });
    component.guardar();
    fixture.detectChanges();

    expect(component.total()).toBe(7);
    expect(component.seleccionado()?.placa).toBe('XYZ-987');
    expect(texto()).toContain('Vehículo XYZ-987 registrado.');
  });

  it('no debe registrar una placa con formato inválido', () => {
    component.abrirRegistro();
    component.formulario.patchValue({ placa: '12-ABC' });
    component.guardar();

    expect(component.total()).toBe(6);
    expect(component.formulario.controls.placa.invalid).toBe(true);
  });

  it('debe avisar si la placa ya existe', () => {
    component.abrirRegistro();
    component.formulario.patchValue({ placa: 'klm203' });
    component.guardar();
    fixture.detectChanges();

    expect(component.total()).toBe(6);
    expect(component.error()).toBe('Ya existe un vehículo con la placa KLM-203.');
  });

  it('debe editar el vehículo seleccionado conservando su estado', () => {
    const enServicio = component.vehiculos().find(v => v.placa === 'JTR-441')!;
    component.seleccionar(enServicio);
    component.abrirEdicion();

    expect(component.formulario.controls.placa.value).toBe('JTR-441');

    component.formulario.patchValue({ capacidadPasajeros: 18 });
    component.guardar();

    const editado = component.vehiculos().find(v => v.placa === 'JTR-441')!;
    expect(editado.capacidadPasajeros).toBe(18);
    expect(editado.estado).toBe('en_servicio');
  });

  it('debe cambiar la disponibilidad con un motivo', () => {
    const v = component.vehiculos().find(x => x.placa === 'KLM-203')!;
    component.seleccionar(v);

    component.nuevoEstado = 'mantenimiento';
    component.cambiarEstado();
    expect(component.seleccionado()?.estado).toBe('disponible');

    component.motivo = 'Cambio de aceite';
    component.cambiarEstado();
    fixture.detectChanges();

    expect(component.seleccionado()?.estado).toBe('mantenimiento');
    expect(component.enMantenimiento()).toBe(1);
    expect(texto()).toContain('KLM-203 quedó en estado mantenimiento.');
  });

  it('no debe ofrecer cambio manual para un vehículo en servicio', () => {
    const v = component.vehiculos().find(x => x.placa === 'MNB-554')!;
    component.seleccionar(v);
    fixture.detectChanges();

    expect(pantalla.querySelector('.cambio-estado')).toBeNull();
    expect(texto()).toContain('Vuelve a quedar disponible cuando se registre el cierre del recorrido');
  });
});

describe('Placas', () => {
  it('debe normalizar la placa a mayúsculas con guion', () => {
    expect(normalizarPlaca(' abc123 ')).toBe('ABC-123');
    expect(normalizarPlaca('abc-12d')).toBe('ABC-12D');
  });
});
