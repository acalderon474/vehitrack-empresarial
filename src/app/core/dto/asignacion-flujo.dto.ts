
import type { AlternativaAsignacionDto } from './asignacion.dto';
import type { ConductorDto } from './conductor.dto';

/**
 * Alternativa económica recibida desde el backend.
 *
 * vehicle_id: contrato real de la API VT-012.
 * vehiculo_id: compatibilidad con el contrato anterior
 * y los datos simulados del proyecto.
 */

/**
 * Datos del conductor asociados a una alternativa.
 * Contrato real del backend VT-012.
 */
export interface ConductorAlternativaDto {
    id: string;
    full_name?: string;
    daily_allowance_cop?: number;
}

/**
 * Datos del vehículo asociados a una alternativa.
 */
export interface VehiculoAlternativaDto {
    id?: string;
    passenger_capacity?: number;
}

/**
 * Disponibilidad del cálculo económico.
 */
export interface DetalleCostosAlternativaDto {
    available: boolean;
    reason?: string | null;
}

/**
 * Alternativa económica recibida desde el backend.
 *
 * Compatible con el contrato real de la API
 * y los datos simulados existentes.
 */
export interface AlternativaDetalladaDto
    extends Omit<
        AlternativaAsignacionDto,
        | 'vehiculo_id'
        | 'km_vacios'
        | 'km_totales_estimados'
        | 'costo_estimado'
        | 'margen_proyectado'
        | 'porcentaje_margen'
    > {

    vehicle_id?: string;
    vehiculo_id?: string;

    // Valores económicos pendientes de cálculo.
km_vacios: number | null;
km_totales_estimados: number | null;
costo_estimado: number | null;
margen_proyectado: number | null;
porcentaje_margen: number | null;

    capacidad_pasajeros?: number;
    codigo?: string;

    // Información de la combinación.
    vehiculo?: VehiculoAlternativaDto | null;
    conductor?: ConductorAlternativaDto | null;

    // Evaluación operativa y económica.
    elegible?: boolean;
    km_servicio?: number | null;
    estado_ruta?: string;
    detalle_ruta?: string | null;

    detalle_costos?: DetalleCostosAlternativaDto | null;
}

/** Respuesta de GET enterprise/requests/{id}/recommendations (VT-012). */
export interface RecomendacionesDetalladasDto {
    solicitud_id: string;
    tarifa_pactada: number;
    alternativas: AlternativaDetalladaDto[];
}

/** Respuesta de POST enterprise/assignments (VT-013). */
export interface ConfirmacionAsignacionDto {
    asignacion_id: string;
    estado: 'confirmada';
    costo_estimado: number;
    estado_vehiculo: string;
    estado_conductor: string;
}

export interface ConductorDisponibleDto extends ConductorDto {
    codigo?: string;
}

/**
 * Respuesta de GET enterprise/drivers?estado=disponible.
 * El formato del listado (elementos y total) se asume igual al de
 * solicitudes: confirmar con Luis.
 */
export interface ListadoConductoresDto {
    elementos: ConductorDisponibleDto[];
    total: number;
}

/**
 * Respuesta de GET enterprise/requests/{id}/assignment.
 * PROPUESTO: la matriz no define cómo consultar una asignación existente.
 */
export interface HistorialAsignacionDto {
    asignacion_id: string;
    solicitud_id: string;

    vehiculo_elegido_id: string;
    conductor_id: string;
    conductor_nombre: string;
    conductor_codigo?: string;

    motivo_seleccion: string;
    recomendada: boolean;

    costo_estimado: number;
    margen_proyectado: number;
    margen_registrado?: number;

    recorrido_codigo?: string;
    estado_servicio: string;

    alternativas: AlternativaDetalladaDto[];
}
