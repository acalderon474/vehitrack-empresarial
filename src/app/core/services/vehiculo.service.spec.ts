import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { firstValueFrom } from 'rxjs';

import {
    HttpTestingController,
    provideHttpClientTesting
} from '@angular/common/http/testing';

import { VehiculoService } from './vehiculo.service';
import { environment } from '../../../environments/environment';

import type { DatosVehiculo } from '../models/vehiculo';

describe('VehiculoService', () => {

    let service: VehiculoService;
    let httpMock: HttpTestingController;

    const urlOriginal = environment.apiBaseUrl;
    const apiUrl = 'https://api.test.local/api/v2';

    const datos: DatosVehiculo = {
        placa: 'qaz-118',
        tipo: 'van',
        marca: 'Renault',
        modelo: 'Master',
        anioModelo: 2022,
        capacidadPasajeros: 15,
        rendimientoKmGal: 32.5,
        costoOperativoPorKm: 850,
        costoDespacho: 45000,
        estado: 'disponible'
    };

    const respuestaVehiculo = {
        errors: [],
        data: {
            id: 'eb1b6c28', placa: 'QAZ-118', tipo: 'van', capacidad_pasajeros: 15,
            rendimiento_km_gal: 32.5, costo_por_km: 850, costo_despacho: 45000, estado: 'disponible'
        }
    };

    function configurar(url: string): void {
        environment.apiBaseUrl = url;

        TestBed.configureTestingModule({
            providers: [provideHttpClient(), provideHttpClientTesting()]
        });

        service = TestBed.inject(VehiculoService);
        httpMock = TestBed.inject(HttpTestingController);
    }

    afterEach(() => {
        httpMock.verify();
        environment.apiBaseUrl = urlOriginal;
    });

    describe('con la API v2 configurada', () => {

        beforeEach(() => configurar(apiUrl));

        it('debe consultar la flota con el máximo de la página (VT-007)', async () => {
            const lista = firstValueFrom(service.listar());

            const req = httpMock.expectOne(`${apiUrl}/enterprise/vehicles?pagina=1&limite=100`);
            expect(req.request.method).toBe('GET');
            req.flush({ errors: [], data: { elementos: [respuestaVehiculo.data], total: 1, pagina: 1, limite: 100 } });

            const vehiculos = await lista;
            expect(vehiculos.length).toBe(1);
            expect(vehiculos[0].placa).toBe('QAZ-118');
            expect(vehiculos[0].costoOperativoPorKm).toBe(850);
        });

        it('debe pedir todas las páginas cuando hay más de 100 vehículos', async () => {
            const lista = firstValueFrom(service.listar());
            const pagina = (desde: number, cuantos: number) =>
                Array.from({ length: cuantos }, (_, i) => ({ ...respuestaVehiculo.data, id: `v-${desde + i}`, placa: `AAA-${100 + desde + i}` }));

            httpMock.expectOne(`${apiUrl}/enterprise/vehicles?pagina=1&limite=100`)
                .flush({ errors: [], data: { elementos: pagina(0, 100), total: 130, pagina: 1, limite: 100 } });
            httpMock.expectOne(`${apiUrl}/enterprise/vehicles?pagina=2&limite=100`)
                .flush({ errors: [], data: { elementos: pagina(100, 30), total: 130, pagina: 2, limite: 100 } });

            const vehiculos = await lista;
            expect(vehiculos.length).toBe(130);
            expect(vehiculos[129].id).toBe('v-129');
        });

        it('debe registrar con POST /enterprise/vehicles (VT-006)', async () => {
            const creado = firstValueFrom(service.registrar(datos));

            const req = httpMock.expectOne(`${apiUrl}/enterprise/vehicles`);
            expect(req.request.method).toBe('POST');
            expect(req.request.body.placa).toBe('QAZ-118');
            expect(req.request.body.costo_por_km).toBe(850);
            req.flush(respuestaVehiculo, { status: 201, statusText: 'Created' });

            expect((await creado).id).toBe('eb1b6c28');
        });

        it('debe actualizar con PUT /enterprise/vehicles/{id} (VT-006)', async () => {
            const editado = firstValueFrom(service.actualizar('eb1b6c28', datos));

            const req = httpMock.expectOne(`${apiUrl}/enterprise/vehicles/eb1b6c28`);
            expect(req.request.method).toBe('PUT');
            req.flush(respuestaVehiculo);

            expect((await editado).placa).toBe('QAZ-118');
        });

        it('debe cambiar el estado con PATCH .../status y motivo (VT-007)', async () => {
            const cambio = firstValueFrom(service.cambiarEstado('eb1b6c28', 'mantenimiento', ' Cambio de aceite '));

            const req = httpMock.expectOne(`${apiUrl}/enterprise/vehicles/eb1b6c28/status`);
            expect(req.request.method).toBe('PATCH');
            expect(req.request.body).toEqual({ estado: 'mantenimiento', motivo: 'Cambio de aceite' });
            req.flush({ errors: [], data: { ...respuestaVehiculo.data, estado: 'mantenimiento' } });

            expect((await cambio).estado).toBe('mantenimiento');
        });

        it('debe propagar el 403 cuando el usuario no tiene fleet.write', async () => {
            const intento = firstValueFrom(service.registrar(datos));

            httpMock.expectOne(`${apiUrl}/enterprise/vehicles`).flush(
                { errors: [{ code: 'FORBIDDEN', message: 'enterprise permission denied: fleet.write' }] },
                { status: 403, statusText: 'Forbidden' }
            );

            await expect(intento).rejects.toMatchObject({ status: 403 });
        });

        it('debe recuperar vehículos con ubicación desde la API', async () => {

            const consulta = firstValueFrom(service.listar());

            const req = httpMock.expectOne(
                `${apiUrl}/enterprise/vehicles?pagina=1&limite=100`
            );

            req.flush({
                errors: [],
                data: {
                    elementos: [
                        {
                            ...respuestaVehiculo.data,
                            ubicacion: {
                                lat: 10.9878,
                                lon: -74.7889,
                                fuente: 'manual'
                            }
                        },
                        {
                            ...respuestaVehiculo.data,
                            id: 'vehiculo-sin-ubicacion',
                            ubicacion: null
                        }
                    ],
                    total: 2,
                    pagina: 1,
                    limite: 100
                }
            });

            const vehiculos = await consulta;

            expect(vehiculos[0].ubicacion).toEqual({
                latitud: 10.9878,
                longitud: -74.7889,
                fuente: 'manual'
            });

            expect(vehiculos[1]).not.toHaveProperty('ubicacion');
        });

        it('debe registrar un vehículo con coordenadas mediante POST', async () => {

            const creado = firstValueFrom(service.registrar({
                ...datos,
                ubicacion: {
                    latitud: 10.9878,
                    longitud: -74.7889
                }
            }));

            const req = httpMock.expectOne(
                `${apiUrl}/enterprise/vehicles`
            );

            expect(req.request.method).toBe('POST');

            expect(req.request.body.ubicacion).toEqual({
                lat: 10.9878,
                lon: -74.7889
            });

            req.flush({
                errors: [],
                data: {
                    ...respuestaVehiculo.data,
                    ubicacion: {
                        lat: 10.9878,
                        lon: -74.7889,
                        fuente: 'manual'
                    }
                }
            }, { status: 201, statusText: 'Created' });

            expect((await creado).ubicacion?.fuente).toBe('manual');
        });

        it('debe actualizar las coordenadas mediante PUT', async () => {

            const actualizado = firstValueFrom(service.actualizar(
                'eb1b6c28',
                {
                    ...datos,
                    ubicacion: {
                        latitud: 10.95,
                        longitud: -74.81
                    }
                }
            ));

            const req = httpMock.expectOne(
                `${apiUrl}/enterprise/vehicles/eb1b6c28`
            );

            expect(req.request.method).toBe('PUT');

            expect(req.request.body.ubicacion).toEqual({
                lat: 10.95,
                lon: -74.81
            });

            req.flush({
                errors: [],
                data: {
                    ...respuestaVehiculo.data,
                    ubicacion: {
                        lat: 10.95,
                        lon: -74.81,
                        fuente: 'manual'
                    }
                }
            });

            expect((await actualizado).ubicacion?.latitud).toBe(10.95);
        });

        it('debe omitir la ubicación en PUT cuando no se modifica', async () => {

            const actualizado = firstValueFrom(
                service.actualizar('eb1b6c28', datos)
            );

            const req = httpMock.expectOne(
                `${apiUrl}/enterprise/vehicles/eb1b6c28`
            );

            expect(req.request.method).toBe('PUT');
            expect(req.request.body).not.toHaveProperty('ubicacion');

            req.flush({
                errors: [],
                data: {
                    ...respuestaVehiculo.data,
                    ubicacion: {
                        lat: 10.9878,
                        lon: -74.7889,
                        fuente: 'telemetria'
                    }
                }
            });

            expect((await actualizado).ubicacion?.fuente)
                .toBe('telemetria');
        });
    });

    describe('sin API configurada', () => {

        beforeEach(() => configurar(''));

        it('debe usar la flota de prueba sin llamar al servidor', async () => {
            const vehiculos = await firstValueFrom(service.listar());

            expect(vehiculos.length).toBe(6);
            httpMock.expectNone(() => true);
        });

        it('debe rechazar una placa repetida con 409', async () => {
            await expect(firstValueFrom(service.registrar({ ...datos, placa: 'KLM-203' })))
                .rejects.toMatchObject({ status: 409 });
        });
    });

});
