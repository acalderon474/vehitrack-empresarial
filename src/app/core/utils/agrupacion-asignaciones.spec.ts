
import type {
    AlternativaAsignacion
} from '../models/asignacion-flujo';

import {

    agruparAlternativasPorVehiculo,
    seleccionarAlternativasVisibles,
    tieneCombinacionesPorConductor

} from './agrupacion-asignaciones';

describe('Agrupacion de alternativas de asignacion', () => {

    /**
     * Construye una combinación de prueba.
     */
    function crearAlternativa(

        vehiculoId: string,
        placa: string,
        conductorId: string,
        costo: number,
        recomendado = false

    ): AlternativaAsignacion {

        return {

            vehiculoId,
            placa,
            conductorId,

            kmVacios: 5,
            kmServicio: 3.306,
            kmTotalesEstimados: 8.306,

            costoEstimado: costo,

            margenProyectado: 300000 - costo,

            porcentajeMargen:
                ((300000 - costo) / 300000) * 100,

            recomendado,
            elegible: true,
            costosDisponibles: true,

            explicacionCriterios:
                'Evaluacion economica de prueba',

            capacidadPasajeros: 15
        };
    }

    /**
     * Dos vehículos y tres conductores:
     * seis combinaciones diferentes.
     */
    const alternativas: AlternativaAsignacion[] = [

        crearAlternativa(
            'veh-1', 'QAZ-118', 'con-1', 180000
        ),

        crearAlternativa(
            'veh-1', 'QAZ-118', 'con-2', 180000
        ),

        crearAlternativa(
            'veh-1', 'QAZ-118', 'con-3', 190000
        ),

        crearAlternativa(
            'veh-2', 'KLA-452', 'con-1', 174000, true
        ),

        crearAlternativa(
            'veh-2', 'KLA-452', 'con-2', 174000
        ),

        crearAlternativa(
            'veh-2', 'KLA-452', 'con-3', 184000
        )
    ];

    it('PR-ASG-14: debe agrupar seis combinaciones en dos vehiculos', () => {

        const grupos =
            agruparAlternativasPorVehiculo(alternativas);

        expect(grupos).toHaveLength(2);

        expect(grupos[0]?.vehiculoId).toBe('veh-1');

        expect(grupos[1]?.vehiculoId).toBe('veh-2');

        expect(grupos[0]?.combinaciones)
            .toHaveLength(3);

        expect(grupos[1]?.combinaciones)
            .toHaveLength(3);

        expect(alternativas).toHaveLength(6);

        expect(
            grupos.flatMap(grupo => grupo.combinaciones)
        ).toEqual(alternativas);
    });

    it('PR-ASG-15: debe conservar la recomendacion original del backend', () => {

        const visibles =
            seleccionarAlternativasVisibles(alternativas);

        expect(visibles).toHaveLength(2);

        const recomendadas = visibles.filter(
            alternativa => alternativa.recomendado
        );

        expect(recomendadas).toHaveLength(1);

        expect(recomendadas[0]?.vehiculoId)
            .toBe('veh-2');

        expect(recomendadas[0]?.conductorId)
            .toBe('con-1');

        expect(recomendadas[0]?.margenProyectado)
            .toBe(126000);
    });

    it('PR-ASG-16: debe recuperar los costos del conductor seleccionado', () => {

        const visibles =
            seleccionarAlternativasVisibles(
                alternativas,
                'con-3'
            );

        expect(visibles).toHaveLength(2);

        expect(
            visibles.every(
                alternativa =>
                    alternativa.conductorId === 'con-3'
            )
        ).toBe(true);

        expect(visibles[0]?.costoEstimado)
            .toBe(190000);

        expect(visibles[1]?.costoEstimado)
            .toBe(184000);

        expect(visibles[0]?.margenProyectado)
            .toBe(110000);

        expect(visibles[1]?.margenProyectado)
            .toBe(116000);

        expect(
            visibles.some(alternativa => alternativa.recomendado)
        ).toBe(false);
    });

    it('PR-ASG-17: no debe sustituir un conductor por otro', () => {

        const datos = alternativas.filter(
            alternativa =>
                alternativa.vehiculoId !== 'veh-2' ||
                alternativa.conductorId !== 'con-3'
        );

        const visibles =
            seleccionarAlternativasVisibles(
                datos,
                'con-3'
            );

        expect(visibles).toHaveLength(1);

        expect(visibles[0]?.vehiculoId)
            .toBe('veh-1');

        expect(visibles[0]?.conductorId)
            .toBe('con-3');

        expect(
            seleccionarAlternativasVisibles(
                alternativas,
                'con-inexistente'
            )
        ).toEqual([]);
    });

    it('PR-ASG-18: debe conservar compatibilidad con el contrato anterior', () => {

        const datosAnteriores = [

            alternativas[0]!,
            alternativas[3]!

        ].map(alternativa => {

            const {
                conductorId: _conductorId,
                ...datos
            } = alternativa;

            return datos;
        });

        expect(
            tieneCombinacionesPorConductor(datosAnteriores)
        ).toBe(false);

        const visibles =
            seleccionarAlternativasVisibles(
                datosAnteriores,
                'con-1'
            );

        expect(visibles).toHaveLength(2);

        expect(visibles).toEqual(datosAnteriores);
    });

    it('PR-ASG-19: debe conservar valores nulos y la falta de elegibilidad', () => {

        const incompleta: AlternativaAsignacion = {

            ...alternativas[0]!,

            elegible: false,
            recomendado: false,

            kmVacios: null,
            kmTotalesEstimados: null,

            costoEstimado: null,
            margenProyectado: null,
            porcentajeMargen: null,

            costosDisponibles: false,
            estadoRuta: 'incomplete'
        };

        const visibles =
            seleccionarAlternativasVisibles(
                [incompleta],
                'con-1'
            );

        expect(visibles).toHaveLength(1);

        expect(visibles[0]?.costoEstimado)
            .toBeNull();

        expect(visibles[0]?.margenProyectado)
            .toBeNull();

        expect(visibles[0]?.elegible)
            .toBe(false);

        expect(visibles[0]?.costosDisponibles)
            .toBe(false);
    });

    it('PR-ASG-20: no debe seleccionar combinaciones ambiguas', () => {

        const datos = [

            ...alternativas,

            {
                ...alternativas[0]!,

                costoEstimado: 200000,
                margenProyectado: 100000
            }
        ];

        const grupos =
            agruparAlternativasPorVehiculo(datos);

        expect(grupos[0]?.combinaciones)
            .toHaveLength(4);

        const visibles =
            seleccionarAlternativasVisibles(
                datos,
                'con-1'
            );

        expect(visibles).toHaveLength(1);

        expect(visibles[0]?.vehiculoId)
            .toBe('veh-2');
    });
});