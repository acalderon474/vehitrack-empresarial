
/**
 * Estados de un vehículo.
 * La API v2 permite cambiar manualmente a disponible,
 * mantenimiento e inactivo; los estados de servicio
 * los asigna el backend al confirmar una asignación.
 */
export type EstadoVehiculo =
    | 'disponible'
    | 'ocupado'
    | 'en_servicio'
    | 'mantenimiento'
    | 'inactivo';

/** Tipos de vehículo aceptados por la API v2. */
export type TipoVehiculo =
    | 'van'
    | 'bus'
    | 'minibus'
    | 'sedan'
    | 'suv'
    | 'other';

export interface Vehiculo {
    id: string;
    placa: string;
    tipo: string;
    capacidadPasajeros: number;
    estado: EstadoVehiculo;
    costoOperativoPorKm?: number;
    rendimientoKmGal?: number;
    costoDespacho?: number;

    marca?: string;
    modelo?: string;
    anioModelo?: number;
    fechaCreacion?: string;
}

/** Datos del formulario de registro y edición (VT-006). */
export interface DatosVehiculo {
    placa: string;
    tipo: TipoVehiculo;
    marca: string;
    modelo: string;
    anioModelo: number | null;
    capacidadPasajeros: number;
    rendimientoKmGal: number;
    costoOperativoPorKm: number;
    costoDespacho: number;
    estado: EstadoVehiculo;
}
