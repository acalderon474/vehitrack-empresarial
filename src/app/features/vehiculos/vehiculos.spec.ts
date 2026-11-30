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
    const v = component.vehiculos().find(x => x.placa === 'HGT-762')!;
    component.seleccionar(v);
    component.nuevoEstado = 'mantenimiento';
    component.motivo = 'Revisión';
    component.cambiarEstado();
    component.abrirEdicion();

    expect(component.formulario.controls.placa.value).toBe('HGT-762');

    component.formulario.patchValue({ capacidadPasajeros: 9 });
    component.guardar();

    const editado = component.vehiculos().find(x => x.placa === 'HGT-762')!;
    expect(editado.capacidadPasajeros).toBe(9);
    expect(editado.estado).toBe('mantenimiento');
  });

  it('no debe permitir editar un vehículo con asignación activa', () => {
    const enServicio = component.vehiculos().find(v => v.placa === 'JTR-441')!;
    component.seleccionar(enServicio);
    fixture.detectChanges();

    const botonEditar = [...pantalla.querySelectorAll('button')]
      .find(b => b.textContent?.trim() === 'Editar') as HTMLButtonElement;
    expect(botonEditar.disabled).toBe(true);
    expect(texto()).toContain('Tiene una asignación activa');

    component.abrirEdicion();
    expect(component.modo()).toBe('ninguno');
    expect(component.error()).toContain('asignación activa');
  });

  it('debe paginar la tabla de diez en diez sin cambiar los indicadores', () => {
    for (let i = 0; i < 9; i++) {
      component.abrirRegistro();
      component.formulario.patchValue({ placa: `PAG-${100 + i}` });
      component.guardar();
    }
    fixture.detectChanges();

    expect(component.total()).toBe(15);
    expect(component.visibles().length).toBe(10);
    expect(component.rangoVisible()).toBe('1–10 de 15');

    component.irAPagina(2);
    fixture.detectChanges();

    expect(component.visibles().length).toBe(5);
    expect(texto()).toContain('Mostrando 11–15 de 15');
    expect(pantalla.querySelector('.indicador strong')?.textContent?.trim()).toBe('15');

    component.buscar('KLA');
    expect(component.pagina()).toBe(1);
    expect(component.visibles().map(v => v.placa)).toEqual(['KLA-452']);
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
