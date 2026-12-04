import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { firstValueFrom } from 'rxjs';

import {
    HttpTestingController,
    provideHttpClientTesting
} from '@angular/common/http/testing';

import { ConductorService } from './conductor.service';
import { environment } from '../../../environments/environment';

import type { DatosConductor } from '../models/conductor';

describe('ConductorService', () => {

    let service: ConductorService;
    let httpMock: HttpTestingController;

    const urlOriginal = environment.apiBaseUrl;
    const apiUrl = 'https://api.test.local/api/v2';

    const datos: DatosConductor = {
        nombreCompleto: 'Marta Ospina',
        numeroIdentificacion: '52487123',
        telefono: '3104567812',
        numeroLicencia: 'LIC-52487123',
        categoriaLicencia: 'C2',
        vencimientoLicencia: '2028-05-10',
        viaticoDiario: 60000,
        estado: 'disponible'
    };

    const respuestaConductor = {
        errors: [],
        data: {
            id: '40b739d6', nombre_completo: 'Marta Ospina', categoria_licencia: 'C2',
            vencimiento_licencia: '2028-05-10', viatico_diario: 60000, estado: 'disponible',
            licencia_vigente: true, usuario_vinculado: false
        }
    };

    function configurar(url: string): void {
        environment.apiBaseUrl = url;

        TestBed.configureTestingModule({
            providers: [provideHttpClient(), provideHttpClientTesting()]
        });

        service = TestBed.inject(ConductorService);
        httpMock = TestBed.inject(HttpTestingController);
    }

    afterEach(() => {
        httpMock.verify();
        environment.apiBaseUrl = urlOriginal;
    });

    describe('con la API v2 configurada', () => {

        beforeEach(() => configurar(apiUrl));

        it('debe consultar los conductores (VT-009)', async () => {
            const lista = firstValueFrom(service.listar());

            const req = httpMock.expectOne(`${apiUrl}/enterprise/drivers?pagina=1&limite=100`);
            expect(req.request.method).toBe('GET');
            req.flush({ errors: [], data: { elementos: [respuestaConductor.data], total: 1, pagina: 1, limite: 100 } });

            const conductores = await lista;
            expect(conductores[0].nombreCompleto).toBe('Marta Ospina');
            expect(conductores[0].licenciaVigente).toBe(true);
        });

        it('debe registrar con POST /enterprise/drivers (VT-008)', async () => {
            const creado = firstValueFrom(service.registrar(datos));

            const req = httpMock.expectOne(`${apiUrl}/enterprise/drivers`);
            expect(req.request.method).toBe('POST');
            expect(req.request.body.numero_licencia).toBe('LIC-52487123');
            expect(req.request.body.viatico_diario).toBe(60000);
            req.flush(respuestaConductor, { status: 201, statusText: 'Created' });

            expect((await creado).id).toBe('40b739d6');
        });

        it('debe actualizar con PUT /enterprise/drivers/{id} (VT-008)', async () => {
            const editado = firstValueFrom(service.actualizar('40b739d6', datos));

            const req = httpMock.expectOne(`${apiUrl}/enterprise/drivers/40b739d6`);
            expect(req.request.method).toBe('PUT');
            req.flush(respuestaConductor);

            expect((await editado).nombreCompleto).toBe('Marta Ospina');
        });

        it('debe crear el usuario de la app con rol driver y devolver su tenant_user_id', async () => {
            const creado = firstValueFrom(service.crearUsuarioApp({
                email: ' Marta.Ospina@Empresa.com ',
                nombreCompleto: 'Marta Ospina',
                password: 'ClaveSegura-2026'
            }));

            const req = httpMock.expectOne(`${apiUrl}/auth/users`);
            expect(req.request.method).toBe('POST');
            expect(req.request.body).toEqual({
                email: 'marta.ospina@empresa.com',
                full_name: 'Marta Ospina',
                password: 'ClaveSegura-2026',
                role_code: 'driver'
            });
            req.flush({ errors: [], data: { tenant_user_id: 'tu-123' } }, { status: 201, statusText: 'Created' });

            expect(await creado).toBe('tu-123');
        });

        it('debe enviar tenant_user_id para vincular el conductor', async () => {
            const editado = firstValueFrom(service.actualizar('40b739d6', { ...datos, tenantUserId: 'tu-123' }));

            const req = httpMock.expectOne(`${apiUrl}/enterprise/drivers/40b739d6`);
            expect(req.request.body.tenant_user_id).toBe('tu-123');
            req.flush({ errors: [], data: { ...respuestaConductor.data, usuario_vinculado: true } });

            expect((await editado).usuarioVinculado).toBe(true);
        });

        it('debe cambiar la disponibilidad con PATCH .../availability (VT-009)', async () => {
            const cambio = firstValueFrom(service.cambiarDisponibilidad('40b739d6', 'descanso', 'Turno libre'));

            const req = httpMock.expectOne(`${apiUrl}/enterprise/drivers/40b739d6/availability`);
            expect(req.request.method).toBe('PATCH');
            expect(req.request.body).toEqual({ estado: 'descanso', observaciones: 'Turno libre' });
            req.flush({ errors: [], data: { ...respuestaConductor.data, estado: 'descanso' } });

            expect((await cambio).estado).toBe('descanso');
        });
    });

    describe('sin API configurada', () => {

        beforeEach(() => configurar(''));

        it('debe usar los conductores de prueba sin llamar al servidor', async () => {
            const conductores = await firstValueFrom(service.listar());

            expect(conductores.length).toBe(6);
            httpMock.expectNone(() => true);
        });
    });

});
