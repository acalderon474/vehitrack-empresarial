
import type { Conductor, DatosConductor } from '../models/conductor';
import type { ConductorDto, RegistroConductorDto } from '../dto/conductor.dto';

/**
 * Convierte los datos JSON de Go
 * al modelo utilizado por Angular.
 */
export function conductorDesdeDto(
    dto: ConductorDto
): Conductor {

    const conductor: Conductor = {
        id: dto.id,
        nombreCompleto: dto.nombre_completo,
        categoriaLicencia: dto.categoria_licencia,
        estado: dto.estado
    };

    if (dto.vehiculo_asignado_id !== undefined) {
        conductor.vehiculoId = dto.vehiculo_asignado_id;
    }

    if (dto.vencimiento_licencia !== undefined) {
        conductor.vencimientoLicencia = dto.vencimiento_licencia;
    }

    if (dto.numero_identificacion !== undefined) {
        conductor.numeroIdentificacion = dto.numero_identificacion;
    }

    if (dto.telefono !== undefined) {
        conductor.telefono = dto.telefono;
    }

    if (dto.numero_licencia !== undefined) {
        conductor.numeroLicencia = dto.numero_licencia;
    }

    if (dto.viatico_diario !== undefined) {
        conductor.viaticoDiario = dto.viatico_diario;
    }

    if (dto.licencia_vigente !== undefined) {
        conductor.licenciaVigente = dto.licencia_vigente;
    }

    if (dto.usuario_vinculado !== undefined) {
        conductor.usuarioVinculado = dto.usuario_vinculado;
    }

    if (dto.fecha_creacion !== undefined) {
        conductor.fechaCreacion = dto.fecha_creacion;
    }

    return conductor;
}

/**
 * Convierte el formulario de registro o edición
 * al cuerpo que esperan POST y PUT /enterprise/drivers.
 */
export function conductorARegistroDto(
    datos: DatosConductor
): RegistroConductorDto {

    const dto: RegistroConductorDto = {
        nombre_completo: datos.nombreCompleto.trim(),
        numero_identificacion: datos.numeroIdentificacion.trim(),
        telefono: datos.telefono.trim(),
        numero_licencia: datos.numeroLicencia.trim(),
        categoria_licencia: datos.categoriaLicencia,
        vencimiento_licencia: datos.vencimientoLicencia,
        viatico_diario: datos.viaticoDiario,
        estado: datos.estado
    };

    if (datos.tenantUserId) {
        dto.tenant_user_id = datos.tenantUserId;
    }

    return dto;
}

/**
 * Convierte el modelo Angular
 * al contrato JSON de Go.
 */
export function conductorADto(
    conductor: Conductor
): ConductorDto {

    const dto: ConductorDto = {
        id: conductor.id,
        nombre_completo: conductor.nombreCompleto,
        categoria_licencia: conductor.categoriaLicencia,
        estado: conductor.estado
    };

    if (conductor.vehiculoId !== undefined) {
        dto.vehiculo_asignado_id = conductor.vehiculoId;
    }

    if (conductor.vencimientoLicencia !== undefined) {
        dto.vencimiento_licencia = conductor.vencimientoLicencia;
    }

    return dto;
}
