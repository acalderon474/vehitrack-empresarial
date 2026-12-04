import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { FormsModule, NonNullableFormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { switchMap, tap, defer, catchError, throwError } from 'rxjs';
import { AuthService } from '../../core/services/auth.service';

import { environment } from '../../../environments/environment';

import { claveRecuperacion, guardarPendiente, recuperarPendiente, eliminarPendiente } from '../../core/utils/recuperacion-conductor';

import { CopPipe } from '../../core/pipes/cop.pipe';
import { ConductorService } from '../../core/services/conductor.service';
import { apiConfigurada } from '../../core/utils/respuesta-api';
import { mensajeErrorFlota } from '../../core/utils/mensaje-error-flota';
import { ESTADOS_MANUALES_CONDUCTOR } from '../../core/mocks/flota-prueba.store';

import type { Conductor, DatosConductor, EstadoConductor } from '../../core/models/conductor';

type Modo = 'ninguno' | 'registrar' | 'editar';

/** Días de anticipación para alertar el vencimiento de la licencia. */
export const DIAS_ALERTA_LICENCIA = 30;

/** Filas por página en la tabla. */
export const TAMANO_PAGINA = 10;

/** Longitud mínima de la contraseña del usuario de la app. */
export const LONGITUD_MINIMA_CLAVE = 12;

export const MENSAJE_ASIGNACION_ACTIVA =
  'El conductor tiene una asignación activa. Podrá editarlo cuando se registre el cierre del recorrido.';

export const CATEGORIAS_LICENCIA = ['A1', 'A2', 'B1', 'B2', 'B3', 'C1', 'C2', 'C3'];

const ETIQUETAS_ESTADO: Record<string, string> = {
  disponible: 'Disponible',
  asignado: 'Asignado',
  descanso: 'Descanso',
  inactivo: 'Inactivo',
};

export interface AlertaLicencia {
  conductor: Conductor;
  dias: number;
}

export function etiquetaEstadoConductor(estado: string): string {
  return ETIQUETAS_ESTADO[estado] ?? estado;
}

function fechaIso(fecha: Date): string {
  const mes = String(fecha.getMonth() + 1).padStart(2, '0');
  const dia = String(fecha.getDate()).padStart(2, '0');
  return `${fecha.getFullYear()}-${mes}-${dia}`;
}

/** 2028-05-10 → 10/05/2028 */
export function formatearFecha(iso?: string): string {
  if (!iso) {
    return '—';
  }
  const [anio, mes, dia] = iso.slice(0, 10).split('-');
  return `${dia}/${mes}/${anio}`;
}

/** Días calendario desde hoy hasta la fecha (negativo si ya pasó). */
export function diasHasta(iso: string, hoy: Date): number {
  const [a, m, d] = iso.slice(0, 10).split('-').map(Number);
  const destino = Date.UTC(a, m - 1, d);
  const origen = Date.UTC(hoy.getFullYear(), hoy.getMonth(), hoy.getDate());
  return Math.round((destino - origen) / 86_400_000);
}

@Component({
  imports: [ReactiveFormsModule, FormsModule, CopPipe],
  selector: 'app-conductores',
  styleUrl: './conductores.scss',
  templateUrl: './conductores.html',
})
export class Conductores implements OnInit {

  private readonly servicio = inject(ConductorService);
  private readonly fb = inject(NonNullableFormBuilder);
  private readonly auth = inject(AuthService);

  /** Fecha de referencia para las alertas (se puede fijar en pruebas). */
  hoy = new Date();

  readonly datosDePrueba = !apiConfigurada();
  readonly categorias = CATEGORIAS_LICENCIA;
  readonly estadosManuales = ESTADOS_MANUALES_CONDUCTOR;
  readonly etiquetaEstado = etiquetaEstadoConductor;
  readonly formatearFecha = formatearFecha;

  readonly conductores = signal<Conductor[]>([]);
  readonly seleccionadoId = signal<string | null>(null);
  readonly modo = signal<Modo>('ninguno');
  readonly cargando = signal(true);
  readonly guardando = signal(false);
  readonly error = signal<string | null>(null);
  readonly aviso = signal<string | null>(null);

  readonly busqueda = signal('');
  readonly filtroEstado = signal('');
  readonly pagina = signal(1);

  nuevoEstado: EstadoConductor = 'disponible';
  observaciones = '';

  readonly filtrados = computed(() => {
    const texto = this.busqueda().trim().toLowerCase();
    const estado = this.filtroEstado();

    return this.conductores().filter(c =>
      (!estado || c.estado === estado) &&
      (!texto || [c.nombreCompleto, c.numeroIdentificacion ?? '', c.numeroLicencia ?? '']
        .some(campo => campo.toLowerCase().includes(texto)))
    );
  });

  readonly totalPaginas = computed(() =>
    Math.max(1, Math.ceil(this.filtrados().length / TAMANO_PAGINA))
  );

  /** Conductores de la página visible de la tabla. */
  readonly visibles = computed(() => {
    const pagina = Math.min(this.pagina(), this.totalPaginas());
    const inicio = (pagina - 1) * TAMANO_PAGINA;
    return this.filtrados().slice(inicio, inicio + TAMANO_PAGINA);
  });

  /** "11–20 de 34" */
  readonly rangoVisible = computed(() => {
    const total = this.filtrados().length;
    if (total === 0) {
      return '0 de 0';
    }
    const pagina = Math.min(this.pagina(), this.totalPaginas());
    const inicio = (pagina - 1) * TAMANO_PAGINA + 1;
    return `${inicio}–${inicio + this.visibles().length - 1} de ${total}`;
  });

  readonly total = computed(() => this.conductores().length);
  readonly disponibles = computed(() => this.contar('disponible'));
  readonly asignados = computed(() => this.contar('asignado'));
  readonly enDescanso = computed(() => this.contar('descanso'));

  readonly seleccionado = computed(() =>
    this.conductores().find(c => c.id === this.seleccionadoId()) ?? null
  );

  /** Licencias vencidas o que vencen dentro de DIAS_ALERTA_LICENCIA días. */
  readonly alertas = computed<AlertaLicencia[]>(() =>
    this.conductores()
      .filter(c => c.estado !== 'inactivo' && !!c.vencimientoLicencia)
      .map(c => ({ conductor: c, dias: diasHasta(c.vencimientoLicencia!, this.hoy) }))
      .filter(a => a.dias <= DIAS_ALERTA_LICENCIA)
      .sort((a, b) => a.dias - b.dias)
  );

  readonly formulario = this.fb.group({
    nombreCompleto: ['', [Validators.required, Validators.minLength(3), Validators.maxLength(80)]],
    numeroIdentificacion: ['', [Validators.required, Validators.pattern(/^\d{5,12}$/)]],
    telefono: ['', [Validators.required, Validators.pattern(/^\d{7,10}$/)]],
    numeroLicencia: ['', [Validators.required, Validators.maxLength(30)]],
    categoriaLicencia: ['C2', Validators.required],
    vencimientoLicencia: ['', Validators.required],
    viaticoDiario: [60000, [Validators.required, Validators.min(0)]],
    estado: ['disponible' as EstadoConductor, Validators.required],
  });

  /** Usuario de la app que se crea y vincula al guardar (opcional). */
  readonly usuarioApp = this.fb.group({
    crear: [false],
    email: [''],
    password: [''],
  });

  ngOnInit(): void {
    // Las validaciones del usuario de la app aplican solo si se va a crear.
    this.usuarioApp.controls.crear.valueChanges.subscribe(crear => {
      const { email, password } = this.usuarioApp.controls;
      email.setValidators(crear ? [Validators.required, Validators.email] : []);
      password.setValidators(crear ? [Validators.required, Validators.minLength(LONGITUD_MINIMA_CLAVE)] : []);
      email.updateValueAndValidity();
      password.updateValueAndValidity();
    });


    this.cargar();
  }

  cargar(idASeleccionar?: string): void {
    this.cargando.set(true);

    this.servicio.listar().subscribe({
      next: lista => {
        this.conductores.set(lista);
        const conservar = idASeleccionar ?? this.seleccionadoId();
        const existe = lista.some(c => c.id === conservar);
        this.seleccionadoId.set(existe ? conservar : lista[0]?.id ?? null);
        this.prepararCambioEstado();
        this.cargando.set(false);
      },
      error: fallo => {
        this.error.set(mensajeErrorFlota(fallo, 'consultar los conductores'));
        this.cargando.set(false);
      },
    });
  }

  seleccionar(conductor: Conductor): void {
    if (this.guardando()) {
  return;
}
    this.seleccionadoId.set(conductor.id);
    this.modo.set('ninguno');
    this.limpiarMensajes();
    this.prepararCambioEstado();
  }

  abrirRegistro(): void {
    if (this.guardando()) {
  return;
}
    this.limpiarMensajes();
    this.formulario.reset();
    this.usuarioApp.reset();
    this.modo.set('registrar');
  }

  /** Abre la edición; con vincular=true marca de una vez la creación del usuario de la app. */
  abrirEdicion(vincular = false): void {
    if (this.guardando()) {
  return;
}
    const c = this.seleccionado();
    if (!c) {
      return;
    }

    if (this.tieneAsignacionActiva(c)) {
      this.error.set(MENSAJE_ASIGNACION_ACTIVA);
      return;
    }

    this.limpiarMensajes();
    this.usuarioApp.reset({ crear: vincular, email: '', password: '' });
    this.formulario.reset({
      nombreCompleto: c.nombreCompleto,
      numeroIdentificacion: c.numeroIdentificacion ?? '',
      telefono: c.telefono ?? '',
      numeroLicencia: c.numeroLicencia ?? '',
      categoriaLicencia: c.categoriaLicencia,
      vencimientoLicencia: c.vencimientoLicencia?.slice(0, 10) ?? '',
      viaticoDiario: c.viaticoDiario ?? 0,
      estado: c.estado,
    });
    this.modo.set('editar');
  }

  cancelarFormulario(): void {
    if (this.guardando()) {
  return;
}
    this.modo.set('ninguno');
    this.formulario.reset();
  }

  guardar(): void {

    // Evitar solicitudes simultáneas.
    if (
      this.guardando() ||
      this.cargando() ||
      this.modo() === 'ninguno'
    ) {
      return;
    }

    if (this.formulario.invalid) {
      this.formulario.markAllAsTouched();
      return;
    }

    const datos: DatosConductor =
      this.formulario.getRawValue();

    const usuario = this.usuarioApp.getRawValue();
    const email = usuario.email.trim().toLowerCase();

    const editando = this.modo() === 'editar';
    const actual = this.seleccionado();

    if (editando && !actual) {
      return;
    }

    if (
      editando &&
      actual &&
      this.tieneAsignacionActiva(actual)
    ) {
      this.error.set(MENSAJE_ASIGNACION_ACTIVA);
      return;
    }

    // Identificar el contexto de la sesión.
    const contexto = this.datosDePrueba
      ? {
          tenantId: 'demo',
          usuario: 'demo'
        }
      : this.auth.obtenerContexto();

    if (!contexto) {
      this.error.set(
        'No se pudo identificar la sesión autenticada.'
      );
      return;
    }

    const conductorId = editando
      ? actual!.id
      : null;

    const identificacion =
      datos.numeroIdentificacion.trim();

    const clave = claveRecuperacion(
      environment.apiBaseUrl,
      contexto.tenantId,
      contexto.usuario,
      editando && actual?.numeroIdentificacion
        ? actual.numeroIdentificacion
        : identificacion
    );

    this.limpiarMensajes();

    // Recuperar la operación pendiente.
    let pendiente: ReturnType<typeof recuperarPendiente>;

    try {
      pendiente = recuperarPendiente(clave);
    } catch {
      this.error.set(
        'No se pudo consultar el registro de recuperación.'
      );
      return;
    }

    // Impedir cambios de identificación durante
    // la creación o recuperación de una cuenta.
    if (
      editando &&
      (usuario.crear || pendiente) &&
      actual?.numeroIdentificacion !== identificacion
    ) {
      this.error.set(
        'Conserve la identificación original del conductor ' +
        'durante la vinculación de la cuenta.'
      );
      return;
    }

    // Comprobar que la cuenta pendiente corresponde
    // al mismo conductor y correo electrónico.
    if (
      pendiente &&
      (
        !usuario.crear ||
        pendiente.email !== email ||
        pendiente.conductorId !== conductorId
      )
    ) {
      this.error.set(
        'Existe una operación pendiente. ' +
        'Utilice el mismo conductor y correo electrónico.'
      );
      return;
    }

    // Bloquear reintentos si no sabemos si la cuenta
    // fue creada correctamente en el servidor.
    if (pendiente && !pendiente.tenantUserId) {
      this.error.set(
        'No se pudo confirmar la creación de la cuenta. ' +
        'Verifique su estado antes de crear otra.'
      );
      return;
    }

    // No exigir contraseña para recuperar una
    // cuenta que ya fue creada.
    const controlPassword =
      this.usuarioApp.controls.password;

    controlPassword.setValidators(
      usuario.crear && !pendiente?.tenantUserId
        ? [
            Validators.required,
            Validators.minLength(LONGITUD_MINIMA_CLAVE)
          ]
        : []
    );

    controlPassword.updateValueAndValidity({
      emitEvent: false
    });

    if (this.usuarioApp.invalid) {
      this.usuarioApp.markAllAsTouched();
      return;
    }

    // Conservar la operación original de Diego.
    const guardarConductor = (
      tenantUserId?: string,
      estadoActual?: EstadoConductor
    ) => {

      const conVinculo = tenantUserId
        ? { ...datos, tenantUserId }
        : datos;

      return editando && actual
        ? this.servicio.actualizar(actual.id, {
            ...conVinculo,
            estado: estadoActual ?? actual.estado
          })
        : this.servicio.registrar(conVinculo);
    };

    this.guardando.set(true);

    const operacion$ = defer(() => {

      // CASO 1: recuperar una cuenta existente.
      if (pendiente?.tenantUserId) {

        const tenantUserId = pendiente.tenantUserId;

        return this.servicio.listar().pipe(

          switchMap(lista => {

            const encontrados = lista.filter(c =>
              c.numeroIdentificacion === identificacion
            );

            if (
              encontrados.length > 1 ||
              (
                !editando &&
                lista.some(c => !c.numeroIdentificacion)
              )
            ) {
              throw new Error(
                'No se pudo verificar de forma segura ' +
                'el estado del conductor.'
              );
            }

            const existente = editando
              ? lista.find(c => c.id === conductorId)
              : encontrados[0];

            // No sobrescribir una vinculación existente.
            if (existente?.usuarioVinculado === true) {
              throw new Error(
                'El conductor ya aparece vinculado. ' +
                'Verifique la cuenta asociada.'
              );
            }

            // Recuperar la vinculación de un
            // conductor previamente registrado.
            if (editando) {

              if (
                !existente ||
                existente.numeroIdentificacion !== identificacion ||
                this.tieneAsignacionActiva(existente) ||
                existente.usuarioVinculado !== false
              ) {
                throw new Error(
                  'No se puede recuperar la vinculación ' +
                  'del conductor en su estado actual.'
                );
              }

              return guardarConductor(
                tenantUserId,
                existente.estado
              );
            }

            // Evitar duplicar registros de conductores.
            if (existente) {
              throw new Error(
                'El conductor ya existe. ' +
                'Verifique su registro antes de continuar.'
              );
            }

            // Reintentar utilizando la cuenta existente.
            return guardarConductor(tenantUserId);
          })
        );
      }

      // CASO 2: guardar sin crear una cuenta.
      if (!usuario.crear) {
        return guardarConductor();
      }

      if (editando && actual?.usuarioVinculado !== false) {
        throw new Error(
          'No se pudo confirmar que el conductor ' +
          'esté disponible para una nueva vinculación.'
        );
      }

      // CASO 3: crear una cuenta nueva.
      // Registrar el inicio antes de enviar la solicitud.
      guardarPendiente(clave, {
        email,
        conductorId,
        tenantUserId: null
      });

      return this.servicio.crearUsuarioApp({
        email,
        nombreCompleto: datos.nombreCompleto,
        password: usuario.password
      }).pipe(

        catchError(fallo => {

          const status = fallo?.status;

          // Limpiar ante rechazos explícitos de la API.
          // Conservar ante resultados inciertos.
          if (
            [400, 401, 403, 409, 422].includes(status)
          ) {
            eliminarPendiente(clave);
          }

          return throwError(() => fallo);
        }),

        // Almacenar el identificador inmediatamente
        // después de crear la cuenta.
        tap(tenantUserId => {

          guardarPendiente(clave, {
            email,
            conductorId,
            tenantUserId
          });
        }),

        // Ejecutar el registro y la vinculación.
        switchMap(tenantUserId =>
          guardarConductor(tenantUserId)
        )
      );

    }).pipe(

      tap(conductor => {

        // Eliminar el registro temporal únicamente
        // cuando se confirme la vinculación.
        if (usuario.crear || pendiente) {

          if (conductor.usuarioVinculado !== true) {
            throw new Error(
              'No se pudo confirmar la vinculación.'
            );
          }

          eliminarPendiente(clave);
        }
      })
    );

    operacion$.subscribe({

      next: conductor => {

        this.guardando.set(false);
        this.modo.set('ninguno');
        this.usuarioApp.reset();

        this.aviso.set(
          editando
            ? `Conductor ${conductor.nombreCompleto} actualizado.`
            : `Conductor ${conductor.nombreCompleto} registrado.`
        );

        this.cargar(conductor.id);
      },

      error: fallo => {

        this.guardando.set(false);

        let recuperable;

        try {
          recuperable = recuperarPendiente(clave);
        } catch {
          this.error.set(
            'No se pudo consultar la operación pendiente. ' +
            'No vuelva a crear la cuenta sin verificar su estado.'
          );
          return;
        }

        if (recuperable?.tenantUserId) {

          controlPassword.clearValidators();
          controlPassword.reset('');

          this.error.set(
            fallo instanceof Error && !('status' in fallo)
              ? fallo.message +
                ' La cuenta creada se conserva para su recuperación.'
              : 'La cuenta fue creada, pero la vinculación ' +
                'no pudo confirmarse. Reintente con el mismo ' +
                'conductor y correo electrónico.'
          );

        } else if (recuperable) {

          this.error.set(
            'El resultado de la creación de la cuenta es incierto. ' +
            'Verifique su estado antes de repetir la operación.'
          );

        } else {

          this.error.set(
            mensajeErrorFlota(
              fallo,
              editando
                ? 'actualizar conductores'
                : 'registrar conductores',
              usuario.crear
                ? 'Ya existe un usuario con ese correo o un conductor con esa identificación.'
                : 'Ya existe un conductor con esa identificación o licencia.'
            )
          );
        }
      }
    });
  }

  cambiarDisponibilidad(): void {
    if (this.guardando()) {
  return;
}
    const c = this.seleccionado();
    if (!c || this.nuevoEstado === c.estado) {
      return;
    }

    this.guardando.set(true);
    this.limpiarMensajes();

    this.servicio.cambiarDisponibilidad(c.id, this.nuevoEstado, this.observaciones).subscribe({
      next: actualizado => {
        this.guardando.set(false);
        this.conductores.update(lista =>
          lista.map(x => x.id === actualizado.id ? { ...x, estado: actualizado.estado } : x)
        );
        this.aviso.set(`${actualizado.nombreCompleto} quedó en estado ${etiquetaEstadoConductor(actualizado.estado).toLowerCase()}.`);
        this.observaciones = '';
      },
      error: fallo => {
        this.guardando.set(false);
        this.error.set(mensajeErrorFlota(fallo, 'cambiar la disponibilidad de los conductores'));
      },
    });
  }

  /** Un conductor asignado tiene un servicio en curso y no se puede editar. */
  tieneAsignacionActiva(c: Conductor): boolean {
    return c.estado === 'asignado';
  }

  buscar(texto: string): void {
    this.busqueda.set(texto);
    this.pagina.set(1);
  }

  filtrar(estado: string): void {
    this.filtroEstado.set(estado);
    this.pagina.set(1);
  }

  irAPagina(pagina: number): void {
    this.pagina.set(Math.min(Math.max(1, pagina), this.totalPaginas()));
  }

  estadoVinculacionPendiente():
  'ninguna' | 'pendiente' | 'incierta' | 'conflicto' {

    const contexto = this.datosDePrueba
      ? {
          tenantId: 'demo',
          usuario: 'demo'
        }
      : this.auth.obtenerContexto();

    if (!contexto) {
      return 'ninguna';
    }

    const datos = this.formulario.getRawValue();
    const usuario = this.usuarioApp.getRawValue();

    const editando = this.modo() === 'editar';
    const actual = this.seleccionado();

    const identificacion = editando &&
      actual?.numeroIdentificacion
        ? actual.numeroIdentificacion
        : datos.numeroIdentificacion.trim();

    if (!identificacion) {
      return 'ninguna';
    }

    const clave = claveRecuperacion(
      environment.apiBaseUrl,
      contexto.tenantId,
      contexto.usuario,
      identificacion
    );

    try {

      const pendiente = recuperarPendiente(clave);

      if (!pendiente) {
        return 'ninguna';
      }

      if (
        pendiente.email !==
          usuario.email.trim().toLowerCase() ||
        pendiente.conductorId !==
          (editando ? actual?.id : null) ||
        (
          editando &&
          actual?.numeroIdentificacion !==
            datos.numeroIdentificacion.trim()
        )
      ) {
        return 'conflicto';
      }

      return pendiente.tenantUserId
        ? 'pendiente'
        : 'incierta';

    } catch {
      return 'conflicto';
    }
  }

  usuarioInvalido(campo: 'email' | 'password'): boolean {
    const control = this.usuarioApp.controls[campo];
    return control.invalid && (control.touched || control.dirty);
  }

  /** Usa el dato del backend y, si no viene, lo calcula con la fecha. */
  licenciaVigente(c: Conductor): boolean {
    if (c.licenciaVigente !== undefined) {
      return c.licenciaVigente;
    }
    return !!c.vencimientoLicencia && diasHasta(c.vencimientoLicencia, this.hoy) >= 0;
  }

  /** Motivo por el que no puede recibir una asignación, o null si es elegible. */
  motivoNoElegible(c: Conductor): string | null {
    if (!this.licenciaVigente(c)) {
      return 'Licencia vencida';
    }
    if (c.estado !== 'disponible') {
      return `Estado ${etiquetaEstadoConductor(c.estado).toLowerCase()}`;
    }
    return null;
  }

  textoVigencia(c: Conductor): string {
    if (!c.vencimientoLicencia) {
      return 'Sin fecha';
    }
    const dias = diasHasta(c.vencimientoLicencia, this.hoy);
    if (dias < 0) {
      return 'Vencida';
    }
    if (dias <= DIAS_ALERTA_LICENCIA) {
      return dias === 0 ? 'Vence hoy' : `Vence en ${dias} ${dias === 1 ? 'día' : 'días'}`;
    }
    return 'Vigente';
  }

  claseVigencia(c: Conductor): string {
    const texto = this.textoVigencia(c);
    if (texto === 'Vigente') {
      return 'disponible';
    }
    return texto === 'Vencida' || texto === 'Sin fecha' ? 'inactivo' : 'mantenimiento';
  }

  /** Aviso en el formulario si la fecha ingresada ya pasó. */
  vencimientoIngresadoPasado(): boolean {
    const fecha = this.formulario.controls.vencimientoLicencia.value;
    return !!fecha && fecha < fechaIso(this.hoy);
  }

  campoInvalido(campo: keyof typeof this.formulario.controls): boolean {
    const control = this.formulario.controls[campo];
    return control.invalid && (control.touched || control.dirty);
  }

  private prepararCambioEstado(): void {
    const c = this.seleccionado();
    this.nuevoEstado = c && (this.estadosManuales as readonly string[]).includes(c.estado)
      ? c.estado
      : 'disponible';
    this.observaciones = '';
  }

  private contar(estado: EstadoConductor): number {
    return this.conductores().filter(c => c.estado === estado).length;
  }

  private limpiarMensajes(): void {
    this.error.set(null);
    this.aviso.set(null);
  }
}
