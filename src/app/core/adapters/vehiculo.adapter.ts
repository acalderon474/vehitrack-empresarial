import type { DatosVehiculo, Vehiculo } from '../models/vehiculo';
import type { RegistroVehiculoDto, VehiculoDto } from '../dto/vehiculo.dto';

/**
 * Convierte la respuesta JSON de Go
 * al modelo utilizado por Angular.
 */
export function vehiculoDesdeDto(dto: VehiculoDto): Vehiculo {
    const vehiculo: Vehiculo = {
        id: dto.id,
        placa: dto.placa,
        tipo: dto.tipo,
        capacidadPasajeros: dto.capacidad_pasajeros,
        estado: dto.estado,
    };

    if (dto.costo_por_km !== undefined) {
        vehiculo.costoOperativoPorKm = dto.costo_por_km;
    }

    if (dto.rendimiento_km_gal !== undefined) {
        vehiculo.rendimientoKmGal = dto.rendimiento_km_gal;
    }

    if (dto.costo_despacho !== undefined) {
        vehiculo.costoDespacho = dto.costo_despacho;
    }

    if (dto.marca !== undefined) {
        vehiculo.marca = dto.marca;
    }

    if (dto.modelo !== undefined) {
        vehiculo.modelo = dto.modelo;
    }

    if (dto.anio_modelo !== undefined) {
        vehiculo.anioModelo = dto.anio_modelo;
    }

    if (dto.fecha_creacion !== undefined) {
        vehiculo.fechaCreacion = dto.fecha_creacion;
    }

    return vehiculo;
}

/**
 * Convierte el formulario de registro o edición
 * al cuerpo que esperan POST y PUT /enterprise/vehicles.
 * La placa se envía en mayúsculas y sin espacios.
 */
export function vehiculoARegistroDto(datos: DatosVehiculo): RegistroVehiculoDto {
    const dto: RegistroVehiculoDto = {
        placa: datos.placa.trim().toUpperCase(),
        tipo: datos.tipo,
        capacidad_pasajeros: datos.capacidadPasajeros,
        rendimiento_km_gal: datos.rendimientoKmGal,
        costo_por_km: datos.costoOperativoPorKm,
        costo_despacho: datos.costoDespacho,
        estado: datos.estado,
    };

    if (datos.marca.trim()) {
        dto.marca = datos.marca.trim();
    }

    if (datos.modelo.trim()) {
        dto.modelo = datos.modelo.trim();
    }

    if (datos.anioModelo !== null) {
        dto.anio_modelo = datos.anioModelo;
    }

    return dto;
}

/**
 * Convierte un vehículo de Angular
 * al contrato JSON propuesto para Go.
 */
export function vehiculoADto(vehiculo: Vehiculo): VehiculoDto {
    const dto: VehiculoDto = {
        id: vehiculo.id,
        placa: vehiculo.placa,
        tipo: vehiculo.tipo,
        capacidad_pasajeros: vehiculo.capacidadPasajeros,
        estado: vehiculo.estado,
    };

    if (vehiculo.costoOperativoPorKm !== undefined) {
        dto.costo_por_km = vehiculo.costoOperativoPorKm;
    }

    if (vehiculo.rendimientoKmGal !== undefined) {
        dto.rendimiento_km_gal = vehiculo.rendimientoKmGal;
    }

    if (vehiculo.costoDespacho !== undefined) {
        dto.costo_despacho = vehiculo.costoDespacho;
    }

    return dto;
}
