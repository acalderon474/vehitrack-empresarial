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

});
