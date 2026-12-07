
import type {
    AlternativaDetalladaDto,
    HistorialAsignacionDto
} from '../dto/asignacion-flujo.dto';

import {
    alternativaDesdeDto,
    conductoresDesdeDto,
    confirmacionDesdeDto,
    confirmarADto,
    historialDesdeDto,
    recomendacionesDesdeDto
} from './asignacion-flujo.adapter';

describe('Adaptador del flujo de asignación', () => {

    const alternativa: AlternativaDetalladaDto = {
        vehiculo_id: 'veh-1',
        placa: 'KLA-452',
        km_vacios: 7,
        km_totales_estimados: 129.5,
        costo_estimado: 278032,
        margen_proyectado: 371968,
        porcentaje_margen: 57.23,
        recomendado: true,
        explicacion_criterios: 'Mayor margen entre alternativas elegibles'
    };

    it('debe convertir una alternativa del contrato base', () => {

        expect(alternativaDesdeDto(alternativa)).toEqual({
            vehiculoId: 'veh-1',
            placa: 'KLA-452',
            kmVacios: 7,
            kmTotalesEstimados: 129.5,
            costoEstimado: 278032,
            margenProyectado: 371968,
            porcentajeMargen: 57.23,
            recomendado: true,
            explicacionCriterios: 'Mayor margen entre alternativas elegibles'
        });
    });

    it('PR-ASG-01: debe reconocer vehicle_id del contrato real', () => {

    const { vehiculo_id, ...datos } = alternativa;

    const resultado = alternativaDesdeDto({
        ...datos,
        vehicle_id: vehiculo_id
    });

    expect(resultado.vehiculoId).toBe('veh-1');
});

it('PR-ASG-02: debe aceptar ambos identificadores cuando coinciden', () => {

    const resultado = alternativaDesdeDto({
        ...alternativa,
        vehicle_id: 'veh-1',
        vehiculo_id: 'veh-1'
    });

    expect(resultado.vehiculoId).toBe('veh-1');
});

it('PR-ASG-03: debe rechazar alternativas sin identificador', () => {

    const { vehiculo_id, ...datos } = alternativa;

    expect(() =>
        alternativaDesdeDto(datos)
    ).toThrow(
        'La alternativa no contiene un identificador de vehículo válido.'
    );
});

it('PR-ASG-04: debe rechazar identificadores contradictorios', () => {

    expect(() =>
        alternativaDesdeDto({
            ...alternativa,
            vehicle_id: 'veh-2',
            vehiculo_id: 'veh-1'
        })
    ).toThrow(
        'La alternativa contiene identificadores de vehículo incompatibles.'
    );
});


it('PR-ASG-05: debe conservar los datos de la combinacion vehiculo-conductor', () => {

    const { vehiculo_id, ...datos } = alternativa;

    const resultado = alternativaDesdeDto({
        ...datos,

        vehicle_id: 'veh-1',

        vehiculo: {
            id: 'veh-1',
            passenger_capacity: 15
        },

        conductor: {
            id: 'con-3',
            full_name: 'Pepito Pérez',
            daily_allowance_cop: 70000
        },

        elegible: true,
        km_servicio: 3.306,
        estado_ruta: 'incomplete',
        detalle_ruta: 'vehicle_location_not_available',

        detalle_costos: {
            available: false,
            reason: 'vehicle_location_not_available'
        }
    });

    expect(resultado.vehiculoId).toBe('veh-1');
    expect(resultado.conductorId).toBe('con-3');
    expect(resultado.nombreConductor).toBe('Pepito Pérez');
    expect(resultado.viaticoDiario).toBe(70000);
    expect(resultado.capacidadPasajeros).toBe(15);
    expect(resultado.elegible).toBe(true);
    expect(resultado.kmServicio).toBe(3.306);
    expect(resultado.estadoRuta).toBe('incomplete');

    expect(resultado.detalleRuta)
        .toBe('vehicle_location_not_available');

    expect(resultado.costosDisponibles).toBe(false);

    expect(resultado.motivoCostosNoDisponibles)
        .toBe('vehicle_location_not_available');
});


it('PR-ASG-06: debe conservar diferentes conductores para un mismo vehiculo', () => {

    const { vehiculo_id, ...datos } = alternativa;

    const resultado = recomendacionesDesdeDto({
        solicitud_id: 'sol-1',
        tarifa_pactada: 300000,

        alternativas: [
            {
                ...datos,
                vehicle_id: 'veh-1',
                conductor: {
                    id: 'con-1',
                    full_name: 'Carlos Pérez',
                    daily_allowance_cop: 60000
                }
            },
            {
                ...datos,
                vehicle_id: 'veh-1',
                conductor: {
                    id: 'con-3',
                    full_name: 'Pepito Pérez',
                    daily_allowance_cop: 70000
                }
            }
        ]
    });

    expect(resultado.alternativas).toHaveLength(2);

    expect(resultado.alternativas[0]?.vehiculoId)
        .toBe('veh-1');

    expect(resultado.alternativas[1]?.vehiculoId)
        .toBe('veh-1');

    expect(resultado.alternativas[0]?.conductorId)
        .toBe('con-1');

    expect(resultado.alternativas[1]?.conductorId)
        .toBe('con-3');

    expect(resultado.alternativas[0]?.viaticoDiario)
        .toBe(60000);

    expect(resultado.alternativas[1]?.viaticoDiario)
        .toBe(70000);
});


it('PR-ASG-07: debe conservar false y cero como valores validos', () => {

    const resultado = alternativaDesdeDto({
        ...alternativa,

        conductor: {
            id: 'con-1',
            daily_allowance_cop: 0
        },

        elegible: false,
        km_servicio: 0,

        detalle_costos: {
            available: false
        }
    });

    expect(resultado.viaticoDiario).toBe(0);
    expect(resultado.elegible).toBe(false);
    expect(resultado.kmServicio).toBe(0);
    expect(resultado.costosDisponibles).toBe(false);
});


it('PR-ASG-08: debe rechazar un identificador de conductor invalido', () => {

    expect(() =>
        alternativaDesdeDto({
            ...alternativa,

            conductor: {
                id: '',
                full_name: 'Conductor de prueba'
            }
        })
    ).toThrow(
        'La alternativa no contiene un identificador de conductor válido.'
    );
});


it('PR-ASG-09: debe conservar los valores economicos no disponibles', () => {

    const resultado = alternativaDesdeDto({
        ...alternativa,

        km_vacios: null,
        km_servicio: 3.306,
        km_totales_estimados: null,

        costo_estimado: null,
        margen_proyectado: null,
        porcentaje_margen: null,

        recomendado: false,
        elegible: true,

        estado_ruta: 'incomplete',

        detalle_costos: {
            available: false,
            reason: 'vehicle_location_not_available'
        }
    });

    expect(resultado.kmVacios).toBeNull();
    expect(resultado.kmServicio).toBe(3.306);
    expect(resultado.kmTotalesEstimados).toBeNull();

    expect(resultado.costoEstimado).toBeNull();
    expect(resultado.margenProyectado).toBeNull();
    expect(resultado.porcentajeMargen).toBeNull();

    expect(resultado.recomendado).toBe(false);
    expect(resultado.elegible).toBe(true);
    expect(resultado.costosDisponibles).toBe(false);
});


it('PR-ASG-10: debe conservar cero y margenes negativos validos', () => {

    const resultado = alternativaDesdeDto({
        ...alternativa,

        km_vacios: 0,
        km_totales_estimados: 10,

        costo_estimado: 0,
        margen_proyectado: -6000,
        porcentaje_margen: 0
    });

    expect(resultado.kmVacios).toBe(0);
    expect(resultado.kmTotalesEstimados).toBe(10);
    expect(resultado.costoEstimado).toBe(0);
    expect(resultado.margenProyectado).toBe(-6000);
    expect(resultado.porcentajeMargen).toBe(0);
});

    it('no debe inventar los puestos ni el código si el backend no los envía', () => {

        const resultado = alternativaDesdeDto(alternativa);

        expect('capacidadPasajeros' in resultado).toBe(false);
        expect('codigoVehiculo' in resultado).toBe(false);
    });

    it('debe conservar los puestos y el código cuando existen', () => {

        const resultado = alternativaDesdeDto({
            ...alternativa,
            capacidad_pasajeros: 15,
            codigo: 'V-101'
        });

        expect(resultado.capacidadPasajeros).toBe(15);
        expect(resultado.codigoVehiculo).toBe('V-101');
    });

    it('debe convertir las recomendaciones completas', () => {

        const resultado = recomendacionesDesdeDto({
            solicitud_id: 'sol-1',
            tarifa_pactada: 650000,
            alternativas: [alternativa, { ...alternativa, vehiculo_id: 'veh-2', recomendado: false }]
        });

        expect(resultado.solicitudId).toBe('sol-1');
        expect(resultado.tarifaPactada).toBe(650000);
        expect(resultado.alternativas).toHaveLength(2);
        expect(resultado.alternativas[1]?.recomendado).toBe(false);
    });

    it('debe aceptar una lista de alternativas vacía', () => {

        const resultado = recomendacionesDesdeDto({
            solicitud_id: 'sol-1',
            tarifa_pactada: 100000,
            alternativas: []
        });

        expect(resultado.alternativas).toEqual([]);
    });

    it('debe convertir los conductores y conservar su código', () => {

        const resultado = conductoresDesdeDto({
            total: 2,
            elementos: [
                {
                    id: 'c1', codigo: 'C-001', nombre_completo: 'Carlos Pérez',
                    categoria_licencia: 'C2', estado: 'disponible',
                    vencimiento_licencia: '2028-05-10'
                },
                {
                    id: 'c2', nombre_completo: 'Luis Herrera',
                    categoria_licencia: 'C2', estado: 'disponible'
                }
            ]
        });

        expect(resultado[0]).toEqual({
            id: 'c1', codigo: 'C-001', nombreCompleto: 'Carlos Pérez',
            categoriaLicencia: 'C2', estado: 'disponible',
            vencimientoLicencia: '2028-05-10'
        });
        expect('codigo' in (resultado[1] ?? {})).toBe(false);
        expect('vencimientoLicencia' in (resultado[1] ?? {})).toBe(false);
    });

    it('debe armar el cuerpo de la confirmación con el contrato de la matriz', () => {

        expect(confirmarADto({
            solicitudId: 'sol-1',
            vehiculoId: 'veh-1',
            conductorId: 'con-1',
            motivoSeleccion: 'Mayor margen estimado entre opciones elegibles'
        })).toEqual({
            solicitud_id: 'sol-1',
            vehiculo_id: 'veh-1',
            conductor_id: 'con-1',
            motivo_seleccion: 'Mayor margen estimado entre opciones elegibles'
        });
    });

    it('debe convertir la respuesta de la confirmación', () => {

        expect(confirmacionDesdeDto({
            asignacion_id: 'asg-1',
            estado: 'confirmada',
            costo_estimado: 278032,
            estado_vehiculo: 'en_servicio',
            estado_conductor: 'asignado'
        })).toEqual({
            asignacionId: 'asg-1',
            estado: 'confirmada',
            costoEstimado: 278032,
            estadoVehiculo: 'en_servicio',
            estadoConductor: 'asignado'
        });
    });

    describe('historial', () => {

        const base: HistorialAsignacionDto = {
            asignacion_id: 'asg-1',
            solicitud_id: 'sol-1',
            vehiculo_elegido_id: 'veh-1',
            conductor_id: 'con-1',
            conductor_nombre: 'Carlos Pérez',
            motivo_seleccion: 'Recomendación óptima del sistema',
            recomendada: true,
            costo_estimado: 51000,
            margen_proyectado: 69000,
            estado_servicio: 'finalizado',
            alternativas: [alternativa]
        };

        it('debe convertir los datos obligatorios', () => {

            const h = historialDesdeDto(base);

            expect(h.asignacionId).toBe('asg-1');
            expect(h.vehiculoElegidoId).toBe('veh-1');
            expect(h.conductorNombre).toBe('Carlos Pérez');
            expect(h.esRecomendada).toBe(true);
            expect(h.margenPrevisto).toBe(69000);
            expect(h.alternativas).toHaveLength(1);
        });

        it('no debe inventar el margen registrado, el recorrido ni el código', () => {

            const h = historialDesdeDto(base);

            expect('margenRegistrado' in h).toBe(false);
            expect('codigoRecorrido' in h).toBe(false);
            expect('conductorCodigo' in h).toBe(false);
        });

        it('debe conservar los datos opcionales, incluido un margen registrado negativo o cero', () => {

            const h = historialDesdeDto({
                ...base,
                margen_registrado: 0,
                recorrido_codigo: 'R-7825',
                conductor_codigo: 'C-003'
            });

            expect(h.margenRegistrado).toBe(0);
            expect(h.codigoRecorrido).toBe('R-7825');
            expect(h.conductorCodigo).toBe('C-003');
        });
    });
});
