import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { FormsModule, FormControl, NonNullableFormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import type { AbstractControl, ValidationErrors } from '@angular/forms';

import { CopPipe } from '../../core/pipes/cop.pipe';
import { VehiculoService } from '../../core/services/vehiculo.service';
import { apiConfigurada } from '../../core/utils/respuesta-api';
import { mensajeErrorFlota } from '../../core/utils/mensaje-error-flota';
import { formatoNumero } from '../../core/utils/formato';
import { ESTADOS_MANUALES_VEHICULO } from '../../core/mocks/flota-prueba.store';

import type {
  DatosVehiculo,
  EstadoVehiculo,
  TipoVehiculo,
  Vehiculo,
} from '../../core/models/vehiculo';

type Modo = 'ninguno' | 'registrar' | 'editar';

export const TIPOS_VEHICULO: { valor: TipoVehiculo; etiqueta: string }[] = [
  { valor: 'van', etiqueta: 'Van' },
  { valor: 'minibus', etiqueta: 'Microbús' },
  { valor: 'bus', etiqueta: 'Bus' },
  { valor: 'sedan', etiqueta: 'Automóvil' },
  { valor: 'suv', etiqueta: 'Camioneta' },
  { valor: 'other', etiqueta: 'Otro' },
];

const ETIQUETAS_ESTADO: Record<string, string> = {
  disponible: 'Disponible',
  en_servicio: 'En servicio',
  ocupado: 'En servicio',
  mantenimiento: 'Mantenimiento',
  inactivo: 'Inactivo',
};

/** Filas por página en la tabla. */
export const TAMANO_PAGINA = 10;

export const MENSAJE_ASIGNACION_ACTIVA =
  'El vehículo tiene una asignación activa. Podrá editarlo cuando se registre el cierre del recorrido.';

/** Placa colombiana: ABC-123 (o ABC-12D). Se acepta escribirla con guion, espacio o junta. */
export const PATRON_PLACA = /^\s*[A-Za-z]{3}[\s-]?\d{2}[0-9A-Za-z]\s*$/;

export function etiquetaTipoVehiculo(tipo: string): string {
  return TIPOS_VEHICULO.find(t => t.valor === tipo)?.etiqueta ?? tipo;
}

export function etiquetaEstadoVehiculo(estado: string): string {
  return ETIQUETAS_ESTADO[estado] ?? estado;
}

/** Placa en mayúsculas y con guion: abc123 → ABC-123. */
export function normalizarPlaca(placa: string): string {
  const limpia = placa.trim().toUpperCase().replace(/[\s-]/g, '');
  return limpia.length === 6 ? `${limpia.slice(0, 3)}-${limpia.slice(3)}` : limpia;
}

function enServicio(estado: string): boolean {
  return estado === 'en_servicio' || estado === 'ocupado';
}

/** Valida que las coordenadas sean opcionales, completas y válidas. */
export function validarUbicacionVehiculo(
  control: AbstractControl
): ValidationErrors | null {

  const latitud = control.get('latitud')?.value;
  const longitud = control.get('longitud')?.value;

  // La ubicación es opcional.
  if (latitud == null && longitud == null) {
    return null;
  }

  // Las coordenadas deben proporcionarse juntas.
  if (latitud == null || longitud == null) {
    return { ubicacionIncompleta: true };
  }

  if (
    !Number.isFinite(latitud) ||
    !Number.isFinite(longitud) ||
    latitud < -90 ||
    latitud > 90 ||
    longitud < -180 ||
    longitud > 180
  ) {
    return { coordenadasInvalidas: true };
  }

  return null;
}

@Component({
  imports: [ReactiveFormsModule, FormsModule, CopPipe],
  selector: 'app-vehiculos',
  styleUrl: './vehiculos.scss',
  templateUrl: './vehiculos.html',
})
export class Vehiculos implements OnInit {

  private readonly servicio = inject(VehiculoService);
  private readonly fb = inject(NonNullableFormBuilder);

  readonly datosDePrueba = !apiConfigurada();
  readonly tipos = TIPOS_VEHICULO;
  readonly estadosManuales = ESTADOS_MANUALES_VEHICULO;
  readonly etiquetaTipo = etiquetaTipoVehiculo;
  readonly etiquetaEstado = etiquetaEstadoVehiculo;
  readonly anioMaximo = new Date().getFullYear() + 1;

  readonly vehiculos = signal<Vehiculo[]>([]);
  readonly seleccionadoId = signal<string | null>(null);
  readonly modo = signal<Modo>('ninguno');
  readonly cargando = signal(true);
  readonly guardando = signal(false);
  readonly error = signal<string | null>(null);
  readonly aviso = signal<string | null>(null);

  readonly busqueda = signal('');
  readonly filtroEstado = signal('');
  readonly pagina = signal(1);

  nuevoEstado: EstadoVehiculo = 'disponible';
  motivo = '';

  readonly filtrados = computed(() => {
    const texto = this.busqueda().trim().toLowerCase();
    const estado = this.filtroEstado();

    return this.vehiculos().filter(v => {
      const coincideEstado = !estado
        || v.estado === estado
        || (estado === 'en_servicio' && enServicio(v.estado));

      const coincideTexto = !texto || [
        v.placa, v.tipo, etiquetaTipoVehiculo(v.tipo), v.marca ?? '', v.modelo ?? '',
      ].some(campo => campo.toLowerCase().includes(texto));

      return coincideEstado && coincideTexto;
    });
  });

  readonly totalPaginas = computed(() =>
    Math.max(1, Math.ceil(this.filtrados().length / TAMANO_PAGINA))
  );

  /** Vehículos de la página visible de la tabla. */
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

  readonly total = computed(() => this.vehiculos().length);
  readonly disponibles = computed(() => this.contar(v => v.estado === 'disponible'));
  readonly enServicio = computed(() => this.contar(v => enServicio(v.estado)));
  readonly enMantenimiento = computed(() => this.contar(v => v.estado === 'mantenimiento'));
  readonly inactivos = computed(() => this.contar(v => v.estado === 'inactivo'));

  readonly placasEnServicio = computed(() => this.placas(v => enServicio(v.estado)));
  readonly placasDisponibles = computed(() => this.placas(v => v.estado === 'disponible'));

  readonly seleccionado = computed(() =>
    this.vehiculos().find(v => v.id === this.seleccionadoId()) ?? null
  );

  readonly formulario = this.fb.group({
    placa: ['', [Validators.required, Validators.pattern(PATRON_PLACA)]],
    tipo: ['van' as TipoVehiculo, Validators.required],
    marca: [''],
    modelo: [''],
    anioModelo: [null as number | null, [
      Validators.min(1990),
      Validators.max(this.anioMaximo)
    ]],
    capacidadPasajeros: [15, [
      Validators.required,
      Validators.min(1),
      Validators.max(80)
    ]],
    rendimientoKmGal: [30, [
      Validators.required,
      Validators.min(1)
    ]],
    costoOperativoPorKm: [850, [
      Validators.required,
      Validators.min(0)
    ]],
    costoDespacho: [45000, [
      Validators.required,
      Validators.min(0)
    ]],
    estado: ['disponible' as EstadoVehiculo, Validators.required],

    latitud: new FormControl<number | null>(null, [
      Validators.min(-90),
      Validators.max(90)
    ]),

    longitud: new FormControl<number | null>(null, [
      Validators.min(-180),
      Validators.max(180)
    ])

  }, {
    validators: validarUbicacionVehiculo
  });

  ngOnInit(): void {
    this.cargar();
  }

  cargar(idASeleccionar?: string): void {
    this.cargando.set(true);

    this.servicio.listar().subscribe({
      next: lista => {
        this.vehiculos.set(lista);
        const conservar = idASeleccionar ?? this.seleccionadoId();
        const existe = lista.some(v => v.id === conservar);
        this.seleccionadoId.set(existe ? conservar : lista[0]?.id ?? null);
        this.prepararCambioEstado();
        this.cargando.set(false);
      },
      error: fallo => {
        this.error.set(mensajeErrorFlota(fallo, 'consultar la flota'));
        this.cargando.set(false);
      },
    });
  }

  seleccionar(vehiculo: Vehiculo): void {
    this.seleccionadoId.set(vehiculo.id);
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
    const v = this.seleccionado();
    if (!v) {
      return;
    }

    if (this.tieneAsignacionActiva(v)) {
      this.error.set(MENSAJE_ASIGNACION_ACTIVA);
      return;
    }

    this.limpiarMensajes();
    this.formulario.reset({
      placa: v.placa,
      tipo: (this.tipos.some(t => t.valor === v.tipo) ? v.tipo : 'other') as TipoVehiculo,
      marca: v.marca ?? '',
      modelo: v.modelo ?? '',
      anioModelo: v.anioModelo ?? null,
      capacidadPasajeros: v.capacidadPasajeros,
      rendimientoKmGal: v.rendimientoKmGal ?? 0,
      costoOperativoPorKm: v.costoOperativoPorKm ?? 0,
      costoDespacho: v.costoDespacho ?? 0,
      estado: v.estado,
      latitud: v.ubicacion?.latitud ?? null,
      longitud: v.ubicacion?.longitud ?? null,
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

    const {
      latitud,
      longitud,
      ...valores
    } = this.formulario.getRawValue();

    const datos: DatosVehiculo = {
      ...valores,
      placa: normalizarPlaca(valores.placa)
    };

    const editando = this.modo() === 'editar';
    const actual = this.seleccionado();

    const ubicacionAnterior = editando
      ? actual?.ubicacion
      : undefined;

    // Solo enviar la ubicación si es nueva o ha cambiado.
    if (
      latitud != null &&
      longitud != null &&
      (
        !ubicacionAnterior ||
        latitud !== ubicacionAnterior.latitud ||
        longitud !== ubicacionAnterior.longitud
      )
    ) {
      datos.ubicacion = {
        latitud,
        longitud
      };
    }

    if (editando && actual && this.tieneAsignacionActiva(actual)) {
      this.error.set(MENSAJE_ASIGNACION_ACTIVA);
      return;
    }

    if (!editando && this.placaRepetida(datos.placa)) {
      this.error.set(`Ya existe un vehículo con la placa ${datos.placa}.`);
      return;
    }

    const operacion$ = editando && actual
      // Al editar se conserva el estado: se cambia desde "Cambiar disponibilidad".
      ? this.servicio.actualizar(actual.id, { ...datos, estado: actual.estado })
      : this.servicio.registrar(datos);

    this.guardando.set(true);
    this.limpiarMensajes();

    operacion$.subscribe({
      next: vehiculo => {
        this.guardando.set(false);
        this.modo.set('ninguno');
        this.aviso.set(editando
          ? `Vehículo ${vehiculo.placa} actualizado.`
          : `Vehículo ${vehiculo.placa} registrado.`);
        this.cargar(vehiculo.id);
      },
      error: fallo => {
        this.guardando.set(false);
        this.error.set(mensajeErrorFlota(
          fallo,
          editando ? 'actualizar vehículos' : 'registrar vehículos',
          `Ya existe un vehículo con la placa ${datos.placa}.`,
        ));
      },
    });
  }

  cambiarEstado(): void {
    const v = this.seleccionado();
    if (!v || !this.motivo.trim() || this.nuevoEstado === v.estado) {
      return;
    }

    this.guardando.set(true);
    this.limpiarMensajes();

    this.servicio.cambiarEstado(v.id, this.nuevoEstado, this.motivo).subscribe({
      next: actualizado => {
        this.guardando.set(false);
        this.vehiculos.update(lista =>
          lista.map(x => x.id === actualizado.id ? { ...x, estado: actualizado.estado } : x)
        );
        this.aviso.set(`${actualizado.placa} quedó en estado ${etiquetaEstadoVehiculo(actualizado.estado).toLowerCase()}.`);
        this.motivo = '';
      },
      error: fallo => {
        this.guardando.set(false);
        this.error.set(mensajeErrorFlota(fallo, 'cambiar el estado de los vehículos'));
      },
    });
  }

  campoInvalido(campo: keyof typeof this.formulario.controls): boolean {
    const control = this.formulario.controls[campo];
    return control.invalid && (control.touched || control.dirty);
  }

  claseEstado(estado: string): string {
    return enServicio(estado) ? 'en-servicio' : estado;
  }

  /** 32.5 → "32,5"; sin dato → "—". */
  numero(valor?: number): string {
    return valor === undefined ? '—' : formatoNumero(valor);
  }

  estaEnServicio(estado: string): boolean {
    return enServicio(estado);
  }

  /** Un vehículo en servicio tiene una asignación activa y no se puede editar. */
  tieneAsignacionActiva(v: Vehiculo): boolean {
    return enServicio(v.estado);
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

  private prepararCambioEstado(): void {
    const v = this.seleccionado();
    this.nuevoEstado = v && (this.estadosManuales as readonly string[]).includes(v.estado)
      ? v.estado
      : 'disponible';
    this.motivo = '';
  }

  private placaRepetida(placa: string): boolean {
    return this.vehiculos().some(v => normalizarPlaca(v.placa) === placa);
  }

  private contar(condicion: (v: Vehiculo) => boolean): number {
    return this.vehiculos().filter(condicion).length;
  }

  private placas(condicion: (v: Vehiculo) => boolean): string {
    return this.vehiculos().filter(condicion).map(v => v.placa).join(' · ') || '—';
  }

  private limpiarMensajes(): void {
    this.error.set(null);
    this.aviso.set(null);
  }
}
