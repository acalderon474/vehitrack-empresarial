
import type { Conductor } from './conductor';


/**
 * Combinación vehículo-conductor evaluada
 * para una solicitud de servicio (VT-012).
 */
export interface AlternativaAsignacion {

    vehiculoId: string;
    placa: string;

    // Conductor asociado a la evaluación.
    conductorId?: string;
    nombreConductor?: string;
    viaticoDiario?: number;

    // Distancias.
kmVacios: number | null;
kmServicio?: number | null;
kmTotalesEstimados: number | null;

// Evaluación económica.
costoEstimado: number | null;
margenProyectado: number | null;
porcentajeMargen: number | null;

    // Resultado de la recomendación.
    recomendado: boolean;
    elegible?: boolean;
    explicacionCriterios: string;

    // Estado del cálculo de la ruta.
    estadoRuta?: string;
    detalleRuta?: string | null;

    // Disponibilidad del cálculo económico.
    costosDisponibles?: boolean;
    motivoCostosNoDisponibles?: string | null;

    // Información adicional del vehículo.
    capacidadPasajeros?: number;
    codigoVehiculo?: string;
}

export interface RecomendacionesAsignacion {
    solicitudId: string;
    tarifaPactada: number;
    alternativas: AlternativaAsignacion[];
}

/** Conductor que se puede elegir al confirmar. */
export interface ConductorDisponible extends Conductor {
    /** Código interno, por ejemplo "C-003" (campo opcional). */
    codigo?: string;
}

/** Datos que escribe el coordinador para confirmar (VT-013). */
export interface DatosConfirmacionAsignacion {
    solicitudId: string;
    vehiculoId: string;
    conductorId: string;
    motivoSeleccion: string;
}

export interface ConfirmacionAsignacion {
    asignacionId: string;
    estado: 'confirmada';
    costoEstimado: number;
    estadoVehiculo: string;
    estadoConductor: string;
}

/**
 * Asignación ya registrada, con las alternativas que se compararon
 * (vista de historial del diseño). Contrato PROPUESTO.
 */
export interface HistorialAsignacion {
    asignacionId: string;
    solicitudId: string;

    vehiculoElegidoId: string;
    conductorId: string;
    conductorNombre: string;
    conductorCodigo?: string;

    motivoSeleccion: string;
    esRecomendada: boolean;

    costoEstimado: number;
    margenPrevisto: number;
    margenRegistrado?: number;

    codigoRecorrido?: string;
    estadoServicio: string;

    alternativas: AlternativaAsignacion[];
}
