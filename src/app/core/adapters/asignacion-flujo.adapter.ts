
import type { ConfirmarAsignacionDto } from '../dto/asignacion.dto';

import type {
    AlternativaDetalladaDto,
    ConductorDisponibleDto,
    ConfirmacionAsignacionDto,
    HistorialAsignacionDto,
    ListadoConductoresDto,
    RecomendacionesDetalladasDto
} from '../dto/asignacion-flujo.dto';

import type {
    AlternativaAsignacion,
    ConductorDisponible,
    ConfirmacionAsignacion,
    DatosConfirmacionAsignacion,
    HistorialAsignacion,
    RecomendacionesAsignacion
} from '../models/asignacion-flujo';

import { conductorDesdeDto } from './conductor.adapter';

/**
 * Conserva los valores numéricos válidos.
 * Los valores ausentes o inválidos se representan
 * como null, nunca como cero.
 */
function numeroDisponible(
    valor: number | null | undefined
): number | null {

    return typeof valor === 'number' &&
        Number.isFinite(valor)
        ? valor
        : null;
}
export function alternativaDesdeDto(
    dto: AlternativaDetalladaDto
): AlternativaAsignacion {

    // 1. Resolver el identificador del vehículo.
    const idReal = dto.vehicle_id;
    const idAnterior = dto.vehiculo_id;

    if (
        idReal !== undefined &&
        idAnterior !== undefined &&
        idReal !== idAnterior
    ) {
        throw new Error(
            'La alternativa contiene identificadores de vehículo incompatibles.'
        );
    }

    const vehiculoId = idReal ?? idAnterior;

    if (
        typeof vehiculoId !== 'string' ||
        vehiculoId.trim() === ''
    ) {
        throw new Error(
            'La alternativa no contiene un identificador de vehículo válido.'
        );
    }

    // 2. Construir el modelo base.
    const alternativa: AlternativaAsignacion = {
        vehiculoId,
        placa: dto.placa,

        kmVacios: numeroDisponible(dto.km_vacios),

kmTotalesEstimados:
    numeroDisponible(dto.km_totales_estimados),

costoEstimado:
    numeroDisponible(dto.costo_estimado),

margenProyectado:
    numeroDisponible(dto.margen_proyectado),

porcentajeMargen:
    numeroDisponible(dto.porcentaje_margen),

        recomendado: dto.recomendado,
        explicacionCriterios: dto.explicacion_criterios
    };

    // 3. Incorporar la capacidad del vehículo.
    const capacidad =
        dto.vehiculo?.passenger_capacity ??
        dto.capacidad_pasajeros;

    if (capacidad !== undefined) {
        alternativa.capacidadPasajeros = capacidad;
    }

    if (dto.codigo !== undefined) {
        alternativa.codigoVehiculo = dto.codigo;
    }

    // 4. Conservar el conductor evaluado.
    if (dto.conductor != null) {

        const conductorId = dto.conductor.id;

        if (
            typeof conductorId !== 'string' ||
            conductorId.trim() === ''
        ) {
            throw new Error(
                'La alternativa no contiene un identificador de conductor válido.'
            );
        }

        alternativa.conductorId = conductorId;

        if (dto.conductor.full_name !== undefined) {
            alternativa.nombreConductor =
                dto.conductor.full_name;
        }

        if (
            dto.conductor.daily_allowance_cop !== undefined
        ) {
            alternativa.viaticoDiario =
                dto.conductor.daily_allowance_cop;
        }
    }

    // 5. Conservar el resultado de elegibilidad.
    if (dto.elegible !== undefined) {
        alternativa.elegible = dto.elegible;
    }

    // 6. Conservar los datos del recorrido.
    if (dto.km_servicio !== undefined) {
    alternativa.kmServicio =
        numeroDisponible(dto.km_servicio);
}

    if (dto.estado_ruta !== undefined) {
        alternativa.estadoRuta = dto.estado_ruta;
    }

    if (dto.detalle_ruta !== undefined) {
        alternativa.detalleRuta = dto.detalle_ruta;
    }

    // 7. Conservar la disponibilidad económica.
    if (dto.detalle_costos != null) {

        alternativa.costosDisponibles =
            dto.detalle_costos.available;

        if (dto.detalle_costos.reason !== undefined) {
            alternativa.motivoCostosNoDisponibles =
                dto.detalle_costos.reason;
        }
    }

    return alternativa;
}

export function recomendacionesDesdeDto(
    dto: RecomendacionesDetalladasDto
): RecomendacionesAsignacion {

    return {
        solicitudId: dto.solicitud_id,
        tarifaPactada: dto.tarifa_pactada,
        alternativas: dto.alternativas.map(alternativaDesdeDto)
    };
}

export function conductorDisponibleDesdeDto(
    dto: ConductorDisponibleDto
): ConductorDisponible {

    const conductor: ConductorDisponible = conductorDesdeDto(dto);

    if (dto.codigo !== undefined) {
        conductor.codigo = dto.codigo;
    }

    return conductor;
}

export function conductoresDesdeDto(
    dto: ListadoConductoresDto
): ConductorDisponible[] {
    return dto.elementos.map(conductorDisponibleDesdeDto);
}

/** Cuerpo de POST enterprise/assignments. */
export function confirmarADto(
    datos: DatosConfirmacionAsignacion
): ConfirmarAsignacionDto {

    return {
        solicitud_id: datos.solicitudId,
        vehiculo_id: datos.vehiculoId,
        conductor_id: datos.conductorId,
        motivo_seleccion: datos.motivoSeleccion
    };
}

export function confirmacionDesdeDto(
    dto: ConfirmacionAsignacionDto
): ConfirmacionAsignacion {

    return {
        asignacionId: dto.asignacion_id,
        estado: dto.estado,
        costoEstimado: dto.costo_estimado,
        estadoVehiculo: dto.estado_vehiculo,
        estadoConductor: dto.estado_conductor
    };
}

export function historialDesdeDto(
    dto: HistorialAsignacionDto
): HistorialAsignacion {

    const historial: HistorialAsignacion = {
        asignacionId: dto.asignacion_id,
        solicitudId: dto.solicitud_id,

        vehiculoElegidoId: dto.vehiculo_elegido_id,
        conductorId: dto.conductor_id,
        conductorNombre: dto.conductor_nombre,

        motivoSeleccion: dto.motivo_seleccion,
        esRecomendada: dto.recomendada,

        costoEstimado: dto.costo_estimado,
        margenPrevisto: dto.margen_proyectado,

        estadoServicio: dto.estado_servicio,

        alternativas: dto.alternativas.map(alternativaDesdeDto)
    };

    if (dto.conductor_codigo !== undefined) {
        historial.conductorCodigo = dto.conductor_codigo;
    }
    if (dto.margen_registrado !== undefined) {
        historial.margenRegistrado = dto.margen_registrado;
    }
    if (dto.recorrido_codigo !== undefined) {
        historial.codigoRecorrido = dto.recorrido_codigo;
    }

    return historial;
}
