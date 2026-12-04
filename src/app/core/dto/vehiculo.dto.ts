/**
 * Contrato JSON de vehículos empresariales (API v2).
 *
 * Convención: español, minúsculas y snake_case.
 * Validado contra GET/POST/PUT /enterprise/vehicles
 * y PATCH /enterprise/vehicles/{id}/status.
 */
import type {
    EstadoVehiculo
} from '../models/vehiculo';

export interface VehiculoDto {

    id: string;

    placa: string;

    tipo: string;

    capacidad_pasajeros: number;

    estado: EstadoVehiculo;

    costo_por_km?: number;

    rendimiento_km_gal?: number;

    costo_despacho?: number;

    marca?: string;

    modelo?: string;

    anio_modelo?: number;

    fecha_creacion?: string;

}

/**
 * Cuerpo de POST /enterprise/vehicles y PUT /enterprise/vehicles/{id}.
 * costo_por_km y costo_despacho son obligatorios en la API.
 */
export interface RegistroVehiculoDto {
    placa: string;
    tipo: string;
    marca?: string;
    modelo?: string;
    anio_modelo?: number;
    capacidad_pasajeros: number;
    rendimiento_km_gal: number;
    costo_por_km: number;
    costo_despacho: number;
    estado: EstadoVehiculo;
}

/** Cuerpo de PATCH /enterprise/vehicles/{id}/status (VT-007). */
export interface CambioEstadoVehiculoDto {
    estado: EstadoVehiculo;
    motivo: string;
}
