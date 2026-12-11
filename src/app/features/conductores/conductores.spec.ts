import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';

import { Conductores, diasHasta, formatearFecha } from './conductores';
import { environment } from '../../../environments/environment';
import { vi } from 'vitest';
import { throwError, tap } from 'rxjs';

import { ConductorService } from '../../core/services/conductor.service';

import { claveRecuperacion, recuperarPendiente } from '../../core/utils/recuperacion-conductor';

describe('Conductores', () => {
  let component: Conductores;
  let fixture: ComponentFixture<Conductores>;
  let pantalla: HTMLElement;

  const urlOriginal = environment.apiBaseUrl;

  const texto = () => pantalla.textContent?.replace(/\s+/g, ' ') ?? '';

  const nuevo = {
    nombreCompleto: 'Paula Díaz',
    numeroIdentificacion: '1020304050',
    telefono: '3001234567',
    numeroLicencia: 'LIC-1020304050',
    categoriaLicencia: 'C2',
    vencimientoLicencia: '2029-02-28',
    viaticoDiario: 60000,
  };

  beforeEach(async () => {
    // El componente y los datos de prueba deben evaluar la vigencia en la misma fecha.
    vi.setSystemTime(new Date(2026, 10, 20, 12));
    Object.keys(sessionStorage)
  .filter(clave =>
    clave.startsWith(
      '["vehitrack","conductor-pendiente",'
    )
  )
  .forEach(clave =>
    sessionStorage.removeItem(clave)
  );
    environment.apiBaseUrl = '';

    await TestBed.configureTestingModule({
      imports: [Conductores],
      providers: [provideHttpClient()],
    }).compileComponents();

    fixture = TestBed.createComponent(Conductores);
    component = fixture.componentInstance;
    pantalla = fixture.nativeElement;
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
  });

  afterEach(() => {
    vi.useRealTimers();
    environment.apiBaseUrl = urlOriginal;
  vi.restoreAllMocks();

  Object.keys(sessionStorage)
    .filter(clave =>
      clave.startsWith(
        '["vehitrack","conductor-pendiente",'
      )
    )
    .forEach(clave =>
      sessionStorage.removeItem(clave)
    );

});

  it('debe crear el componente', () => {
    expect(component).toBeTruthy();
  });

  it('debe mostrar los indicadores como en el diseño', () => {
    const indicadores = [...pantalla.querySelectorAll('.indicador strong')]
      .map(e => e.textContent?.trim());

    expect(indicadores).toEqual(['6', '3', '2', '1']);
    expect(pantalla.querySelectorAll('tbody tr').length).toBe(6);
  });

  it('debe alertar las licencias vencidas y las próximas a vencer', () => {
    expect(component.alertas().map(a => [a.conductor.nombreCompleto, a.dias])).toEqual([
      ['Ricardo Mejía', -5],
      ['Andrea Villalba', 10],
      ['Jorge Castañeda', 20],
    ]);

    const alertas = [...pantalla.querySelectorAll('.alerta-licencia')];
    expect(alertas.length).toBe(3);
    expect(alertas[0].classList).toContain('vencida');
    expect(alertas[1].textContent).toContain('10 días');
  });

  it('no debe considerar elegible a un conductor con licencia vencida', () => {
    const ricardo = component.conductores().find(c => c.nombreCompleto === 'Ricardo Mejía')!;
    const carlos = component.conductores().find(c => c.nombreCompleto === 'Carlos Pérez')!;
    const jorge = component.conductores().find(c => c.nombreCompleto === 'Jorge Castañeda')!;

    expect(component.motivoNoElegible(ricardo)).toBe('Licencia vencida');
    expect(component.motivoNoElegible(carlos)).toBeNull();
    expect(component.motivoNoElegible(jorge)).toBe('Estado descanso');
  });

  it('debe buscar por nombre o documento y filtrar por disponibilidad', () => {
    component.busqueda.set('marta');
    expect(component.filtrados().map(c => c.nombreCompleto)).toEqual(['Marta Ospina']);

    component.busqueda.set('79451236');
    expect(component.filtrados().map(c => c.nombreCompleto)).toEqual(['Carlos Pérez']);

    component.busqueda.set('');
    component.filtroEstado.set('asignado');
    expect(component.filtrados().length).toBe(2);
  });

  it('debe registrar un conductor nuevo', () => {
    component.abrirRegistro();
    component.formulario.patchValue(nuevo);
    component.guardar();
    fixture.detectChanges();

    expect(component.total()).toBe(7);
    expect(component.seleccionado()?.nombreCompleto).toBe('Paula Díaz');
    expect(texto()).toContain('Conductor Paula Díaz registrado.');
  });

  it('no debe registrar un conductor con datos inválidos', () => {
    component.abrirRegistro();
    component.formulario.patchValue({ ...nuevo, numeroIdentificacion: 'ABC', telefono: '12' });
    component.guardar();

    expect(component.total()).toBe(6);
    expect(component.campoInvalido('numeroIdentificacion')).toBe(true);
    expect(component.campoInvalido('telefono')).toBe(true);
  });

  it('debe advertir en el formulario si la licencia ingresada ya venció', () => {
    component.abrirRegistro();
    component.formulario.patchValue({ vencimientoLicencia: '2026-11-01' });
    fixture.detectChanges();

    expect(texto()).toContain('La licencia ingresada ya está vencida');
  });

  it('debe editar el conductor seleccionado conservando su disponibilidad', () => {
    const jorge = component.conductores().find(c => c.nombreCompleto === 'Jorge Castañeda')!;
    component.seleccionar(jorge);
    component.abrirEdicion();

    expect(component.formulario.controls.vencimientoLicencia.value).toBe('2026-12-10');

    component.formulario.patchValue({ categoriaLicencia: 'C3' });
    component.guardar();

    const editado = component.conductores().find(c => c.nombreCompleto === 'Jorge Castañeda')!;
    expect(editado.categoriaLicencia).toBe('C3');
    expect(editado.estado).toBe('descanso');
  });

  it('no debe permitir editar un conductor con asignación activa', () => {
    const luis = component.conductores().find(c => c.nombreCompleto === 'Luis Herrera')!;
    component.seleccionar(luis);
    fixture.detectChanges();

    const botonEditar = [...pantalla.querySelectorAll('button')]
      .find(b => b.textContent?.trim() === 'Editar') as HTMLButtonElement;
    expect(botonEditar.disabled).toBe(true);

    component.abrirEdicion();
    expect(component.modo()).toBe('ninguno');
    expect(component.error()).toContain('asignación activa');
  });

  it('debe crear el usuario de la app y vincularlo al registrar un conductor', () => {
    component.abrirRegistro();
    component.formulario.patchValue(nuevo);
    component.usuarioApp.patchValue({ crear: true, email: 'paula.diaz@empresa.com', password: 'ClaveSegura-2026' });
    component.guardar();

    expect(component.seleccionado()?.nombreCompleto).toBe('Paula Díaz');
    expect(component.seleccionado()?.usuarioVinculado).toBe(true);
  });

  it('debe vincular el usuario de la app a un conductor existente', () => {
    const marta = component.conductores().find(c => c.nombreCompleto === 'Marta Ospina')!;
    component.seleccionar(marta);
    fixture.detectChanges();

    const vincular = [...pantalla.querySelectorAll('button')]
      .find(b => b.textContent?.trim() === 'Vincular') as HTMLButtonElement;
    vincular.click();

    expect(component.modo()).toBe('editar');
    expect(component.usuarioApp.controls.crear.value).toBe(true);

    component.usuarioApp.patchValue({ email: 'marta.ospina@empresa.com', password: 'ClaveSegura-2026' });
    component.guardar();

    expect(component.conductores().find(c => c.id === marta.id)?.usuarioVinculado).toBe(true);
  });

  it('no debe crear el usuario de la app con correo o contraseña inválidos', () => {
    component.abrirRegistro();
    component.formulario.patchValue(nuevo);
    component.usuarioApp.patchValue({ crear: true, email: 'no-es-correo', password: 'corta' });
    component.guardar();

    expect(component.total()).toBe(6);
    expect(component.usuarioInvalido('email')).toBe(true);
    expect(component.usuarioInvalido('password')).toBe(true);
  });

  it('debe avisar si el correo del usuario de la app ya existe', () => {
    const datosUsuario = { crear: true, email: 'repetido@empresa.com', password: 'ClaveSegura-2026' };

    component.abrirRegistro();
    component.formulario.patchValue(nuevo);
    component.usuarioApp.patchValue(datosUsuario);
    component.guardar();

    component.abrirRegistro();
    component.formulario.patchValue({ ...nuevo, nombreCompleto: 'Otra Persona', numeroIdentificacion: '99887766' });
    component.usuarioApp.patchValue(datosUsuario);
    component.guardar();

    expect(component.total()).toBe(7);
    expect(component.error()).toBe('Ya existe un usuario con ese correo o un conductor con esa identificación.');
  });

it('PR-01: debe recuperar la vinculacion sin duplicar usuarios', () => {

  const servicio = TestBed.inject(ConductorService);

  const crearUsuario = vi.spyOn(
    servicio,
    'crearUsuarioApp'
  );

  const registrar = vi.spyOn(
    servicio,
    'registrar'
  ).mockImplementationOnce(() =>
    throwError(() => ({
      status: 500,
      message: 'Fallo de vinculacion simulado'
    }))
  );

  component.abrirRegistro();
  component.formulario.patchValue(nuevo);

  component.usuarioApp.patchValue({
    crear: true,
    email: 'recuperacion@example.com',
    password: 'ClaveSegura-2026'
  });

  const clave = claveRecuperacion(
    '',
    'demo',
    'demo',
    nuevo.numeroIdentificacion
  );

  // Primer intento: se crea la cuenta,
  // pero falla el registro del conductor.
  component.guardar();

  expect(crearUsuario).toHaveBeenCalledTimes(1);
  expect(registrar).toHaveBeenCalledTimes(1);

  const pendiente = recuperarPendiente(clave);

  expect(pendiente).not.toBeNull();
  expect(pendiente?.tenantUserId).toBeTruthy();

  expect(component.guardando()).toBe(false);
  expect(component.error()).toContain('cuenta');

  expect(
    component.estadoVinculacionPendiente()
  ).toBe('pendiente');

  // Comprobar el comportamiento de la interfaz.
  fixture.detectChanges();

  expect(texto()).toContain(
    'Reintentar vinculación'
  );

  expect(
    pantalla.querySelector('input[type="password"]')
  ).toBeNull();

  // Segundo intento, sin contraseña.
  component.usuarioApp.patchValue({
    password: ''
  });

  component.guardar();

  // La cuenta solamente debe crearse una vez.
  expect(crearUsuario).toHaveBeenCalledTimes(1);

  // Dos intentos de registro del conductor.
  expect(registrar).toHaveBeenCalledTimes(2);

  expect(registrar).toHaveBeenLastCalledWith(
    expect.objectContaining({
      tenantUserId: pendiente?.tenantUserId
    })
  );

  expect(
    component.seleccionado()?.usuarioVinculado
  ).toBe(true);

  expect(recuperarPendiente(clave)).toBeNull();

  expect(component.total()).toBe(7);

});

it('PR-02: debe recuperar la operacion al reabrir el formulario', () => {

  const servicio = TestBed.inject(ConductorService);

  const crearUsuario = vi.spyOn(
    servicio,
    'crearUsuarioApp'
  );

  vi.spyOn(
    servicio,
    'registrar'
  ).mockImplementationOnce(() =>
    throwError(() => ({
      status: 500
    }))
  );

  component.abrirRegistro();
  component.formulario.patchValue(nuevo);

  component.usuarioApp.patchValue({
    crear: true,
    email: 'recuperar@example.com',
    password: 'ClaveSegura-2026'
  });

  component.guardar();

  const clave = claveRecuperacion(
    '',
    'demo',
    'demo',
    nuevo.numeroIdentificacion
  );

  const pendiente = recuperarPendiente(clave);

  expect(pendiente?.tenantUserId).toBeTruthy();

  // Cerrar el formulario.
  component.cancelarFormulario();

  // Abrir nuevamente el registro.
  component.abrirRegistro();
  component.formulario.patchValue(nuevo);

  component.usuarioApp.patchValue({
    crear: true,
    email: 'recuperar@example.com',
    password: ''
  });

  expect(
    component.estadoVinculacionPendiente()
  ).toBe('pendiente');

  component.guardar();

  expect(crearUsuario).toHaveBeenCalledTimes(1);

  expect(
    component.seleccionado()?.usuarioVinculado
  ).toBe(true);

  expect(recuperarPendiente(clave)).toBeNull();

});

it('PR-03: debe recuperar la vinculacion de un conductor existente', () => {

  const servicio = TestBed.inject(ConductorService);

  const crearUsuario = vi.spyOn(
    servicio,
    'crearUsuarioApp'
  );

  const actualizar = vi.spyOn(
    servicio,
    'actualizar'
  ).mockImplementationOnce(() =>
    throwError(() => ({
      status: 500
    }))
  );

  const conductor = component.conductores()
    .find(c =>
      c.nombreCompleto === 'Marta Ospina'
    )!;

  component.seleccionar(conductor);
  component.abrirEdicion(true);

  component.usuarioApp.patchValue({
    crear: true,
    email: 'marta.recuperacion@example.com',
    password: 'ClaveSegura-2026'
  });

  component.guardar();

  const clave = claveRecuperacion(
    '',
    'demo',
    'demo',
    conductor.numeroIdentificacion!
  );

  const pendiente = recuperarPendiente(clave);

  expect(pendiente?.conductorId).toBe(conductor.id);
  expect(pendiente?.tenantUserId).toBeTruthy();

  component.usuarioApp.patchValue({
    password: ''
  });

  component.guardar();

  expect(crearUsuario).toHaveBeenCalledTimes(1);
  expect(actualizar).toHaveBeenCalledTimes(2);

  expect(actualizar).toHaveBeenLastCalledWith(
    conductor.id,
    expect.objectContaining({
      tenantUserId: pendiente?.tenantUserId
    })
  );

  expect(
    component.conductores()
      .find(c => c.id === conductor.id)
      ?.usuarioVinculado
  ).toBe(true);

  // No debe crearse otro conductor.
  expect(component.total()).toBe(6);

  expect(recuperarPendiente(clave)).toBeNull();

});

it('PR-04: debe bloquear la creacion cuando el resultado es incierto', () => {

  const servicio = TestBed.inject(ConductorService);

  const crearUsuario = vi.spyOn(
    servicio,
    'crearUsuarioApp'
  ).mockImplementationOnce(() =>
    throwError(() => ({
      status: 0,
      message: 'Conexion interrumpida'
    }))
  );

  const registrar = vi.spyOn(
    servicio,
    'registrar'
  );

  component.abrirRegistro();
  component.formulario.patchValue(nuevo);

  component.usuarioApp.patchValue({
    crear: true,
    email: 'incierto@example.com',
    password: 'ClaveSegura-2026'
  });

  component.guardar();

  const clave = claveRecuperacion(
    '',
    'demo',
    'demo',
    nuevo.numeroIdentificacion
  );

  const pendiente = recuperarPendiente(clave);

  expect(pendiente).not.toBeNull();

  expect(pendiente?.tenantUserId).toBeNull();

  expect(
    component.estadoVinculacionPendiente()
  ).toBe('incierta');

  fixture.detectChanges();

  const boton = pantalla.querySelector(
    'button[type="submit"]'
  ) as HTMLButtonElement;

  expect(boton.disabled).toBe(true);

  // Intentar ejecutar nuevamente el guardado.
  component.guardar();

  expect(crearUsuario).toHaveBeenCalledTimes(1);

  expect(registrar).not.toHaveBeenCalled();

  expect(component.total()).toBe(6);

});

it('PR-05: debe impedir recuperar una cuenta con un correo diferente', () => {

  const servicio = TestBed.inject(ConductorService);

  const crearUsuario = vi.spyOn(
    servicio,
    'crearUsuarioApp'
  );

  const registrar = vi.spyOn(
    servicio,
    'registrar'
  ).mockImplementationOnce(() =>
    throwError(() => ({
      status: 500
    }))
  );

  component.abrirRegistro();
  component.formulario.patchValue(nuevo);

  component.usuarioApp.patchValue({
    crear: true,
    email: 'original@example.com',
    password: 'ClaveSegura-2026'
  });

  component.guardar();

  // Alterar el correo durante la recuperacion.
  component.usuarioApp.patchValue({
    email: 'diferente@example.com'
  });

  expect(
    component.estadoVinculacionPendiente()
  ).toBe('conflicto');

  fixture.detectChanges();

  const boton = pantalla.querySelector(
    'button[type="submit"]'
  ) as HTMLButtonElement;

  expect(boton.disabled).toBe(true);

  component.guardar();

  expect(crearUsuario).toHaveBeenCalledTimes(1);
  expect(registrar).toHaveBeenCalledTimes(1);

  expect(component.error()).toContain(
    'operación pendiente'
  );

  expect(component.total()).toBe(6);

});

it('PR-06: debe evitar duplicar un conductor ya registrado', () => {

  const servicio = TestBed.inject(ConductorService);

  const crearUsuario = vi.spyOn(
    servicio,
    'crearUsuarioApp'
  );

  const registroOriginal =
    servicio.registrar.bind(servicio);

  const registrar = vi.spyOn(
    servicio,
    'registrar'
  ).mockImplementationOnce(datos =>

    registroOriginal(datos).pipe(

      tap(() => {
        throw new Error(
          'Respuesta del servidor perdida'
        );
      })

    )
  );

  component.abrirRegistro();
  component.formulario.patchValue(nuevo);

  component.usuarioApp.patchValue({
    crear: true,
    email: 'respuesta.perdida@example.com',
    password: 'ClaveSegura-2026'
  });

  component.guardar();

  const clave = claveRecuperacion(
    '',
    'demo',
    'demo',
    nuevo.numeroIdentificacion
  );

  expect(
    recuperarPendiente(clave)?.tenantUserId
  ).toBeTruthy();

  // Intentar recuperar la operacion.
  component.usuarioApp.patchValue({
    password: ''
  });

  component.guardar();

  // El sistema debe detectar que el
  // conductor ya aparece vinculado.
  expect(crearUsuario).toHaveBeenCalledTimes(1);

  expect(registrar).toHaveBeenCalledTimes(1);

  expect(component.error()).toContain(
    'ya aparece vinculado'
  );

  // Conservar el registro hasta verificar
  // a que cuenta corresponde la vinculacion.
  expect(recuperarPendiente(clave)).not.toBeNull();

});

  it('debe paginar la tabla de conductores', () => {
    for (let i = 0; i < 5; i++) {
      component.abrirRegistro();
      component.formulario.patchValue({ ...nuevo, nombreCompleto: `Conductor ${i}`, numeroIdentificacion: `5000000${i}` });
      component.guardar();
    }

    expect(component.total()).toBe(11);
    expect(component.visibles().length).toBe(10);
    component.irAPagina(2);
    expect(component.visibles().length).toBe(1);
    component.filtrar('asignado');
    expect(component.pagina()).toBe(1);
    expect(component.rangoVisible()).toBe('1–2 de 2');
  });

  it('debe cambiar la disponibilidad de un conductor', () => {
    const carlos = component.conductores().find(c => c.nombreCompleto === 'Carlos Pérez')!;
    component.seleccionar(carlos);

    component.nuevoEstado = 'descanso';
    component.observaciones = 'Turno libre';
    component.cambiarDisponibilidad();
    fixture.detectChanges();

    expect(component.seleccionado()?.estado).toBe('descanso');
    expect(component.enDescanso()).toBe(2);
    expect(texto()).toContain('Carlos Pérez quedó en estado descanso.');
  });

  it('no debe ofrecer cambio manual para un conductor asignado', () => {
    const andrea = component.conductores().find(c => c.nombreCompleto === 'Andrea Villalba')!;
    component.seleccionar(andrea);
    fixture.detectChanges();

    expect(pantalla.querySelector('.cambio-estado')).toBeNull();
  });
});

describe('Fechas de licencias', () => {
  it('debe calcular los días hasta el vencimiento', () => {
    const hoy = new Date(2026, 10, 20);

    expect(diasHasta('2026-11-30', hoy)).toBe(10);
    expect(diasHasta('2026-11-20', hoy)).toBe(0);
    expect(diasHasta('2026-11-15', hoy)).toBe(-5);
  });

  it('debe formatear la fecha como día/mes/año', () => {
    expect(formatearFecha('2028-05-10')).toBe('10/05/2028');
    expect(formatearFecha(undefined)).toBe('—');
  });
});
