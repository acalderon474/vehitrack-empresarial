import { HttpErrorResponse } from '@angular/common/http';

import { FlotaPruebaStore } from './flota-prueba.store';

import type { RegistroVehiculoDto } from '../dto/vehiculo.dto';

describe('Flota de prueba', () => {

    let store: FlotaPruebaStore;

    const nuevo: RegistroVehiculoDto = {
        placa: 'ABC-123',
        tipo: 'van',
        capacidad_pasajeros: 12,
        rendimiento_km_gal: 30,
        costo_por_km: 800,
        costo_despacho: 40000,
        estado: 'disponible'
    };

    function statusDe(operacion: () => unknown): number | undefined {
        try {
            operacion();
        } catch (e) {
            return e instanceof HttpErrorResponse ? e.status : -1;
        }
        return undefined;
    }

    beforeEach(() => {
        store = new FlotaPruebaStore();
    });

    it('debe tener la flota de seis vehículos de los diseños', () => {
        const flota = store.listarVehiculos();

        expect(flota.length).toBe(6);
        expect(flota.filter(v => v.estado === 'disponible').length).toBe(4);
        expect(flota.filter(v => v.estado === 'en_servicio').length).toBe(2);
    });

    it('debe tener seis conductores: 3 disponibles, 2 asignados y 1 en descanso', () => {
        const conductores = store.listarConductores();

        expect(conductores.length).toBe(6);
        expect(conductores.filter(c => c.estado === 'disponible').length).toBe(3);
        expect(conductores.filter(c => c.estado === 'asignado').length).toBe(2);
        expect(conductores.filter(c => c.estado === 'descanso').length).toBe(1);
    });

    it('debe registrar un vehículo y rechazar una placa repetida con 409', () => {
        const creado = store.registrarVehiculo(nuevo);

        expect(creado.id).toBeTruthy();
        expect(store.listarVehiculos().length).toBe(7);
        expect(statusDe(() => store.registrarVehiculo({ ...nuevo, placa: 'abc-123' }))).toBe(409);
    });

    it('debe permitir editar un vehículo conservando su propia placa', () => {
        const editado = store.actualizarVehiculo('veh-103', { ...nuevo, placa: 'QAZ-118', capacidad_pasajeros: 5 });

        expect(editado.capacidad_pasajeros).toBe(5);
        expect(statusDe(() => store.actualizarVehiculo('veh-103', { ...nuevo, placa: 'KLM-203' }))).toBe(409);
    });

    it('debe aceptar solo los estados manuales de la API v2', () => {
        expect(store.cambiarEstadoVehiculo('veh-101', { estado: 'mantenimiento', motivo: 'Aceite' }).estado)
            .toBe('mantenimiento');
        expect(statusDe(() => store.cambiarEstadoVehiculo('veh-101', { estado: 'en_servicio', motivo: 'x' })))
            .toBe(400);
        expect(statusDe(() => store.cambiarDisponibilidad('con-001', { estado: 'asignado', observaciones: '' })))
            .toBe(400);
        expect(statusDe(() => store.cambiarEstadoVehiculo('no-existe', { estado: 'disponible', motivo: 'x' })))
            .toBe(404);
    });

    it('debe calcular si la licencia está vigente', () => {
        const ricardo = store.listarConductores().find(c => c.id === 'con-006');
        const carlos = store.listarConductores().find(c => c.id === 'con-001');

        expect(ricardo?.licencia_vigente).toBe(false);
        expect(carlos?.licencia_vigente).toBe(true);
    });

    it('no debe exponer su estado interno', () => {
        store.listarVehiculos()[0].placa = 'modificada';
        expect(store.listarVehiculos()[0].placa).not.toBe('modificada');
    });

    it('debe registrar un vehículo con ubicación manual', () => {

        const creado = store.registrarVehiculo({
            ...nuevo,
            ubicacion: {
                lat: 10.9878,
                lon: -74.7889
            }
        });

        expect(creado.ubicacion).toEqual({
            lat: 10.9878,
            lon: -74.7889,
            recorded_at: expect.any(String),
            fuente: 'manual'
        });

        const almacenado = store.listarVehiculos()
            .find(v => v.id === creado.id);

        expect(almacenado?.ubicacion)
            .toEqual(creado.ubicacion);
    });

    it('debe registrar vehículos sin ubicación', () => {

        const creado = store.registrarVehiculo(nuevo);

        expect(creado).not.toHaveProperty('ubicacion');
    });

    it('debe actualizar la ubicación manual de un vehículo', () => {

        const creado = store.registrarVehiculo(nuevo);

        const actualizado = store.actualizarVehiculo(
            creado.id,
            {
                ...nuevo,
                ubicacion: {
                    lat: 10.95,
                    lon: -74.81,
                    accuracy_m: 25,
                    recorded_at: '2026-12-06T15:00:00-05:00'
                }
            }
        );

        expect(actualizado.ubicacion).toEqual({
            lat: 10.95,
            lon: -74.81,
            accuracy_m: 25,
            recorded_at: '2026-12-06T15:00:00-05:00',
            fuente: 'manual'
        });

        expect(
            store.listarVehiculos()
                .find(v => v.id === creado.id)?.ubicacion
        ).toEqual(actualizado.ubicacion);
    });

    it('debe conservar la ubicación si no se proporciona en la edición', () => {

        const creado = store.registrarVehiculo({
            ...nuevo,
            ubicacion: {
                lat: 10.9878,
                lon: -74.7889
            }
        });

        const actualizado = store.actualizarVehiculo(
            creado.id,
            {
                ...nuevo,
                capacidad_pasajeros: 15
            }
        );

        expect(actualizado.capacidad_pasajeros).toBe(15);

        expect(actualizado.ubicacion)
            .toEqual(creado.ubicacion);
    });

});
