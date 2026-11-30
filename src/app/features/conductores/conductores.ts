import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { FormsModule, NonNullableFormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';

import { CopPipe } from '../../core/pipes/cop.pipe';
import { ConductorService } from '../../core/services/conductor.service';
import { apiConfigurada } from '../../core/utils/respuesta-api';
import { mensajeErrorFlota } from '../../core/utils/mensaje-error-flota';
import { ESTADOS_MANUALES_CONDUCTOR } from '../../core/mocks/flota-prueba.store';

import type {
  Conductor,
  DatosConductor,
  EstadoConductor,
} from '../../core/models/conductor';

type Modo = 'ninguno' | 'registrar' | 'editar';

/** Días de anticipación para alertar el vencimiento de la licencia. */
export const DIAS_ALERTA_LICENCIA = 30;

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

  ngOnInit(): void {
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
    this.seleccionadoId.set(conductor.id);
    this.modo.set('ninguno');
    this.limpiarMensajes();
    this.prepararCambioEstado();
  }

  abrirRegistro(): void {
    this.limpiarMensajes();
    this.formulario.reset();
    this.modo.set('registrar');
  }

  abrirEdicion(): void {
    const c = this.seleccionado();
    if (!c) {
      return;
    }

    this.limpiarMensajes();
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
    this.modo.set('ninguno');
    this.formulario.reset();
  }

  guardar(): void {
    if (this.formulario.invalid) {
      this.formulario.markAllAsTouched();
      return;
    }

    const datos: DatosConductor = this.formulario.getRawValue();
    const editando = this.modo() === 'editar';
    const actual = this.seleccionado();

    const operacion$ = editando && actual
      // Al editar se conserva la disponibilidad: se cambia desde el perfil.
      ? this.servicio.actualizar(actual.id, { ...datos, estado: actual.estado })
      : this.servicio.registrar(datos);

    this.guardando.set(true);
    this.limpiarMensajes();

    operacion$.subscribe({
      next: conductor => {
        this.guardando.set(false);
        this.modo.set('ninguno');
        this.aviso.set(editando
          ? `Conductor ${conductor.nombreCompleto} actualizado.`
          : `Conductor ${conductor.nombreCompleto} registrado.`);
        this.cargar(conductor.id);
      },
      error: fallo => {
        this.guardando.set(false);
        this.error.set(mensajeErrorFlota(
          fallo,
          editando ? 'actualizar conductores' : 'registrar conductores',
          'Ya existe un conductor con esa identificación o licencia.',
        ));
      },
    });
  }

  cambiarDisponibilidad(): void {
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
