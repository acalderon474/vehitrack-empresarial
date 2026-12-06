import { vehiculoARegistroDto, vehiculoDesdeDto } from './vehiculo.adapter';

import type { DatosVehiculo } from '../models/vehiculo';
import type { VehiculoDto } from '../dto/vehiculo.dto';

describe('Adaptador de Vehículos · registro y respuesta de la API v2', () => {

    const datos: DatosVehiculo = {
        placa: ' qaz-118 ',
        tipo: 'van',
        marca: ' Renault ',
        modelo: 'Master',
        anioModelo: 2022,
        capacidadPasajeros: 15,
        rendimientoKmGal: 32.5,
        costoOperativoPorKm: 850,
        costoDespacho: 45000,
        estado: 'disponible'
    };

    it('debe construir el cuerpo de POST/PUT /enterprise/vehicles', () => {

        expect(vehiculoARegistroDto(datos)).toEqual({
            placa: 'QAZ-118',
            tipo: 'van',
            marca: 'Renault',
            modelo: 'Master',
            anio_modelo: 2022,
            capacidad_pasajeros: 15,
            rendimiento_km_gal: 32.5,
            costo_por_km: 850,
            costo_despacho: 45000,
            estado: 'disponible'
        });

    });

    it('no debe enviar marca, modelo ni año si están vacíos', () => {

        const cuerpo = vehiculoARegistroDto({ ...datos, marca: '  ', modelo: '', anioModelo: null });

        expect(cuerpo).not.toHaveProperty('marca');
        expect(cuerpo).not.toHaveProperty('modelo');
        expect(cuerpo).not.toHaveProperty('anio_modelo');
        expect(cuerpo.costo_por_km).toBe(850);
        expect(cuerpo.costo_despacho).toBe(45000);

    });

    it('debe leer la respuesta real de la API v2', () => {

        const dto: VehiculoDto = {
            id: 'eb1b6c28',
            placa: 'QAZ-118',
            tipo: 'van',
            marca: 'Renault',
            modelo: 'Master',
            anio_modelo: 2022,
            capacidad_pasajeros: 15,
            rendimiento_km_gal: 32.5,
            costo_por_km: 850,
            costo_despacho: 45000,
            estado: 'disponible',
            fecha_creacion: '2026-11-23T22:12:08.314257-05:00'
        };

        expect(vehiculoDesdeDto(dto)).toEqual({
            id: 'eb1b6c28',
            placa: 'QAZ-118',
            tipo: 'van',
            marca: 'Renault',
            modelo: 'Master',
            anioModelo: 2022,
            capacidadPasajeros: 15,
            rendimientoKmGal: 32.5,
            costoOperativoPorKm: 850,
            costoDespacho: 45000,
            estado: 'disponible',
            fechaCreacion: '2026-11-23T22:12:08.314257-05:00'
        });

    });

it('no debe enviar ubicación cuando no se proporciona', () => {

    const cuerpo = vehiculoARegistroDto(datos);

    expect(cuerpo).not.toHaveProperty('ubicacion');
});

it('debe enviar las coordenadas manuales en el contrato POST/PUT', () => {

    const cuerpo = vehiculoARegistroDto({
        ...datos,
        ubicacion: {
            latitud: 10.9878,
            longitud: -74.7889
        }
    });

    expect(cuerpo.ubicacion).toEqual({
        lat: 10.9878,
        lon: -74.7889
    });
});

it('debe enviar metadatos opcionales sin incluir la fuente', () => {

    const ubicacion = {
        latitud: 10.95,
        longitud: -74.81,
        precisionMetros: 25,
        fechaRegistro: '2026-12-06T11:54:37-05:00',
        fuente: 'manual'
    };

    const cuerpo = vehiculoARegistroDto({
        ...datos,
        ubicacion
    });

    expect(cuerpo.ubicacion).toEqual({
        lat: 10.95,
        lon: -74.81,
        accuracy_m: 25,
        recorded_at: '2026-12-06T11:54:37-05:00'
    });

    expect(cuerpo.ubicacion)
        .not.toHaveProperty('fuente');
});

it('debe rechazar coordenadas fuera de rango o no finitas', () => {

    const ubicacionesInvalidas = [
        { latitud: 91, longitud: -74.7889 },
        { latitud: -91, longitud: -74.7889 },
        { latitud: 10.9878, longitud: 181 },
        { latitud: 10.9878, longitud: -181 },
        { latitud: NaN, longitud: -74.7889 },
        { latitud: 10.9878, longitud: Infinity }
    ];

    for (const ubicacion of ubicacionesInvalidas) {

        expect(() => vehiculoARegistroDto({
            ...datos,
            ubicacion
        })).toThrow(RangeError);
    }
});

});
