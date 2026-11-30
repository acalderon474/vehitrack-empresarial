
/**
 * Estados de un conductor.
 * La API v2 permite cambiar manualmente a disponible,
 * descanso e inactivo; "asignado" lo pone el backend
 * al confirmar una asignación.
 */
export type EstadoConductor =
    | 'disponible'
    | 'asignado'
    | 'descanso'
    | 'inactivo';

export interface Conductor {
    id: string;
    nombreCompleto: string;
    categoriaLicencia: string;
    estado: EstadoConductor;

    vehiculoId?: string;
    vencimientoLicencia?: string;

    numeroIdentificacion?: string;
    telefono?: string;
    numeroLicencia?: string;
    viaticoDiario?: number;
    licenciaVigente?: boolean;
    usuarioVinculado?: boolean;
    fechaCreacion?: string;
}

/** Datos del formulario de registro y edición (VT-008). */
export interface DatosConductor {
    nombreCompleto: string;
    numeroIdentificacion: string;
    telefono: string;
    numeroLicencia: string;
    categoriaLicencia: string;
    vencimientoLicencia: string;
    viaticoDiario: number;
    estado: EstadoConductor;

    /** Usuario de la app al que se vincula el conductor. */
    tenantUserId?: string;
}

/** Datos para crear el usuario de la app del conductor. */
export interface DatosUsuarioApp {
    email: string;
    nombreCompleto: string;
    password: string;
}
