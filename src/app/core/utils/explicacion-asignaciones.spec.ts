
import { describe, it, expect } from 'vitest';

import type {
    AlternativaAsignacion
} from '../models/asignacion-flujo';

import {
    generarExplicacionAsignacion
} from './explicacion-asignaciones';

describe('Recomendaciones explicables de asignación', () => {

    const alternativaA: AlternativaAsignacion = {
        vehiculoId: 'veh-A',
        placa: 'HGT-762',
        conductorId: 'con-A',
        nombreConductor: 'Carlos Toro',
        capacidadPasajeros: 8,
        kmVacios: 6.2,
        kmTotalesEstimados: 30,
        costoEstimado: 110515,
        margenProyectado: 289485,
        porcentajeMargen: 72.37,
        recomendado: true,
        elegible: true,
        costosDisponibles: true,
        estadoRuta: 'ready',
        explicacionCriterios: 'Mayor margen estimado.'
    };

    const alternativaB: AlternativaAsignacion = {
        ...alternativaA,
        vehiculoId: 'veh-B',
        placa: 'GQQ-924',
        conductorId: 'con-B',
        nombreConductor: 'Conductor B',
        capacidadPasajeros: 15,
        kmVacios: 10.8,
        costoEstimado: 112978,
        margenProyectado: 287022,
        porcentajeMargen: 71.76,
        recomendado: false
    };

    function explicar(
        alternativas: AlternativaAsignacion[],
        elegida: AlternativaAsignacion | null = null
    ): string {
        return generarExplicacionAsignacion(
            alternativas,
            8,
            elegida
        ).join(' ');
    }

    it('PR-EXP-01: explica la ventaja de estar más cerca', () => {

        const resultado = explicar([
            alternativaA,
            alternativaB
        ]);

        expect(resultado).toContain(
            '8 puestos, suficientes para los 8 pasajeros'
        );

        expect(resultado).toContain(
            'cumple los criterios de elegibilidad'
        );

        expect(resultado).toContain('Carlos Toro');

        expect(resultado).toContain(
            '4,6 km vacíos menos'
        );

        expect(resultado).toContain(
            'un ahorro estimado de $2.463'
        );

        expect(resultado).toContain(
            'un margen adicional estimado de $2.463'
        );
    });

    it('PR-EXP-02: justifica estar más lejos y ser más rentable', () => {

        const resultado = explicar([
            {
                ...alternativaA,
                kmVacios: 15
            },
            alternativaB
        ]);

        expect(resultado).toContain(
            'Aunque debe recorrer 4,2 km vacíos adicionales'
        );

        expect(resultado).toContain(
            'presenta una ventaja económica'
        );

        expect(resultado).toContain(
            'un margen adicional estimado de $2.463'
        );
    });

    it('PR-EXP-03: reconoce distancias equivalentes', () => {

        const resultado = explicar([
            alternativaA,
            {
                ...alternativaB,
                kmVacios: 6.2
            }
        ]);

        expect(resultado).toContain(
            'la misma distancia estimada de recogida'
        );

        expect(resultado).not.toContain(
            'km vacíos adicionales'
        );

        expect(resultado).not.toContain(
            'km vacíos menos'
        );
    });

    it('PR-EXP-04: reconoce márgenes y costos equivalentes', () => {

        const resultado = explicar([
            alternativaA,
            {
                ...alternativaB,
                costoEstimado: 110515,
                margenProyectado: 289485,
                porcentajeMargen: 72.37
            }
        ]);

        expect(resultado).toContain(
            'Ambos costos son equivalentes al peso'
        );

        expect(resultado).toContain(
            'margen equivalente al peso'
        );

        expect(resultado).not.toContain(
            'un margen adicional estimado'
        );
    });

    it('PR-EXP-05: explica una única alternativa', () => {

        const resultado = explicar([
            alternativaA
        ]);

        expect(resultado).toContain(
            'Se recomienda el vehículo HGT-762'
        );

        expect(resultado).toContain('$110.515');

        expect(resultado).toContain('$289.485');

        expect(resultado).toContain(
            'No existe otro vehículo con una evaluación completa y comparable'
        );

        expect(resultado).not.toContain('GQQ-924');
    });

    it('PR-EXP-06: compara con el segundo mejor margen', () => {

        const alternativaC: AlternativaAsignacion = {
            ...alternativaB,
            vehiculoId: 'veh-C',
            placa: 'QAZ-118',
            costoEstimado: 120610,
            margenProyectado: 279390,
            porcentajeMargen: 69.85
        };

        const resultado = explicar([
            alternativaA,
            alternativaC,
            alternativaB
        ]);

        expect(resultado).toContain('GQQ-924');

        expect(resultado).not.toContain('QAZ-118');

        expect(resultado).toContain('$2.463');
    });

    it('PR-EXP-07: excluye evaluaciones económicas incompletas', () => {

        const resultado = explicar([
            alternativaA,
            {
                ...alternativaB,
                costoEstimado: null,
                margenProyectado: null,
                costosDisponibles: false
            }
        ]);

        expect(resultado).toContain(
            'No existe otro vehículo con una evaluación completa y comparable'
        );

        expect(resultado).toContain(
            'se excluyeron de la comparación económica'
        );

        expect(resultado).not.toContain('NaN');

        expect(resultado).not.toContain('$0');
    });

    it('PR-EXP-08: excluye alternativas no elegibles', () => {

        const resultado = explicar([
            alternativaA,
            {
                ...alternativaB,
                elegible: false
            }
        ]);

        expect(resultado).not.toContain('GQQ-924');

        expect(resultado).toContain(
            'Las evaluaciones no elegibles o incompletas'
        );
    });

    it('PR-EXP-09: explica una elección diferente del recomendado', () => {

        const resultado = explicar(
            [alternativaA, alternativaB],
            alternativaB
        );

        expect(resultado).toContain(
            'Se recomienda el vehículo HGT-762'
        );

        expect(resultado).toContain(
            'El coordinador ha seleccionado el vehículo GQQ-924'
        );

        expect(resultado).toContain(
            'Esta elección reduce el margen estimado en $2.463'
        );

        expect(resultado).toContain(
            'el coordinador conserva la decisión final'
        );
    });

    it('PR-EXP-10: conserva los márgenes negativos', () => {

        const resultado = explicar([
            {
                ...alternativaA,
                costoEstimado: 405000,
                margenProyectado: -5000,
                porcentajeMargen: -1.25
            },
            {
                ...alternativaB,
                costoEstimado: 410000,
                margenProyectado: -10000,
                porcentajeMargen: -2.5
            }
        ]);

        expect(resultado).toContain('−$5.000');

        expect(resultado).toContain('−$10.000');

        expect(resultado).toContain(
            'un margen adicional estimado de $5.000'
        );
    });

    it('PR-EXP-11: informa cuando no existe una recomendación válida', () => {

        const resultado = explicar([
            {
                ...alternativaA,
                recomendado: false
            },
            alternativaB
        ]);

        expect(resultado).toContain(
            'No existe una recomendación con una evaluación económica completa'
        );

        expect(resultado).not.toContain(
            'Se recomienda el vehículo'
        );
    });

    it('PR-EXP-12: advierte sobre una recomendación económica inconsistente', () => {

        const resultado = explicar([
            alternativaA,
            {
                ...alternativaB,
                costoEstimado: 100000,
                margenProyectado: 300000,
                porcentajeMargen: 75
            }
        ]);

        expect(resultado).toContain(
            'La recomendación recibida no coincide con la alternativa de mayor margen comparable'
        );

        expect(resultado).toContain(
            'Se requiere revisar esta diferencia'
        );
    });

});
