
import type {
    EstadoConductor
} from '../models/conductor';

/**
 * Contrato JSON empresarial de Conductores (API v2).
 * Convención: español, minúsculas y snake_case.
 * Validado contra GET/POST/PUT /enterprise/drivers
 * y PATCH /enterprise/drivers/{id}/availability.
 */
export interface ConductorDto {
    id: string;
    nombre_completo: string;
    categoria_licencia: string;
    estado: EstadoConductor;

    vehiculo_asignado_id?: string;
    vencimiento_licencia?: string;

    numero_identificacion?: string;
    telefono?: string;
    numero_licencia?: string;
    viatico_diario?: number;
    licencia_vigente?: boolean;
    usuario_vinculado?: boolean;
    fecha_creacion?: string;
}

/** Cuerpo de POST /enterprise/drivers y PUT /enterprise/drivers/{id}. */
export interface RegistroConductorDto {
    nombre_completo: string;
    numero_identificacion: string;
    telefono: string;
    numero_licencia: string;
    categoria_licencia: string;
    vencimiento_licencia: string;
    viatico_diario: number;
    estado: EstadoConductor;

    /** Vincula el conductor con su usuario de la app. */
    tenant_user_id?: string;
}

/** Cuerpo de POST /auth/users para el usuario de la app del conductor. */
export interface NuevoUsuarioAppDto {
    email: string;
    full_name: string;
    password: string;
    role_code: string;
}

/** Respuesta de POST /auth/users: se usa tenant_user_id para vincular. */
export interface UsuarioCreadoDto {
    tenant_user_id: string;
}

/** Cuerpo de PATCH /enterprise/drivers/{id}/availability (VT-009). */
export interface CambioDisponibilidadDto {
    estado: EstadoConductor;
    observaciones: string;
}
