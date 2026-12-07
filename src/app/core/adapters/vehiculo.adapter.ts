import type { DatosVehiculo, Vehiculo, DatosUbicacionVehiculo, UbicacionVehiculo } from '../models/vehiculo';
import type { RegistroVehiculoDto, VehiculoDto, RegistroUbicacionVehiculoDto, UbicacionVehiculoDto } from '../dto/vehiculo.dto';

/** Convierte la ubicación recibida al modelo Angular. */
function ubicacionDesdeDto(
    dto: UbicacionVehiculoDto
): UbicacionVehiculo {

    const ubicacion: UbicacionVehiculo = {
        latitud: dto.lat,
        longitud: dto.lon,
        fuente: dto.fuente
    };

    if (dto.accuracy_m != null) {
        ubicacion.precisionMetros = dto.accuracy_m;
    }

    if (dto.recorded_at != null) {
        ubicacion.fechaRegistro = dto.recorded_at;
    }

    return ubicacion;
}

/** Convierte la ubicación al contrato JSON de escritura. */
function ubicacionARegistroDto(
    ubicacion: DatosUbicacionVehiculo
): RegistroUbicacionVehiculoDto {

    const dto: RegistroUbicacionVehiculoDto = {
        lat: ubicacion.latitud,
        lon: ubicacion.longitud
    };

    if (ubicacion.precisionMetros != null) {
        dto.accuracy_m = ubicacion.precisionMetros;
    }

    if (ubicacion.fechaRegistro != null) {
        dto.recorded_at = ubicacion.fechaRegistro;
    }

    return dto;
}

/** Valida las coordenadas antes de enviarlas al backend. */
function validarCoordenadas(
    ubicacion: DatosUbicacionVehiculo
): void {

    const { latitud, longitud } = ubicacion;

    if (
        !Number.isFinite(latitud) ||
        latitud < -90 ||
        latitud > 90
    ) {
        throw new RangeError(
            'La latitud debe estar entre -90 y 90 grados.'
        );
    }

    if (
        !Number.isFinite(longitud) ||
        longitud < -180 ||
        longitud > 180
    ) {
        throw new RangeError(
            'La longitud debe estar entre -180 y 180 grados.'
        );
    }
}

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

    if (dto.ubicacion != null) {
        vehiculo.ubicacion = ubicacionDesdeDto(dto.ubicacion);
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

    if (datos.ubicacion != null) {
        validarCoordenadas(datos.ubicacion);

        dto.ubicacion = ubicacionARegistroDto(datos.ubicacion);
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

    if (vehiculo.ubicacion != null) {
        dto.ubicacion = {
        ...ubicacionARegistroDto(vehiculo.ubicacion),
        fuente: vehiculo.ubicacion.fuente
    };
    }

    return dto;
}
