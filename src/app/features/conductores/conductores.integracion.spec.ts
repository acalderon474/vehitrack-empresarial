import {
    ComponentFixture,
    TestBed
} from '@angular/core/testing';

import {
    provideHttpClient,
    withInterceptors
} from '@angular/common/http';

import {
    HttpTestingController,
    provideHttpClientTesting
} from '@angular/common/http/testing';

import { Conductores } from './conductores';

import {
    AuthService
} from '../../core/services/auth.service';

import {
    authInterceptor
} from '../../core/interceptors/auth.interceptor';

import {
    claveRecuperacion,
    recuperarPendiente,
    guardarPendiente,
    eliminarPendiente
} from '../../core/utils/recuperacion-conductor';

import {
    environment
} from '../../../environments/environment';

describe('Conductores - Integracion HTTP VT-008', () => {

    let fixture: ComponentFixture<Conductores>;
    let component: Conductores;
    let http: HttpTestingController;
    let auth: AuthService;

    const urlOriginal = environment.apiBaseUrl;

    const accesoOriginal =
        environment.accesoDemoAutomatico;

    const apiUrl = 'https://api.test.local/api/v2';

    const urlListado =
        `${apiUrl}/enterprise/drivers?pagina=1&limite=100`;

    const empresa = 'empresa-test';
    const token = 'token-ficticio-integracion';
    const tenantUserId = 'usuario-test-001';

    const correo = 'conductor@example.com';

    const datos = {
        nombreCompleto: 'Carlos Ramirez',
        numeroIdentificacion: '1094001234',
        telefono: '3105550100',
        numeroLicencia: 'LIC-TEST-001',
        categoriaLicencia: 'C2',
        vencimientoLicencia: '2029-02-28',
        viaticoDiario: 60000
    };

    const conductorDto = {
        id: 'conductor-test-001',
        nombre_completo: datos.nombreCompleto,
        numero_identificacion: datos.numeroIdentificacion,
        telefono: datos.telefono,
        numero_licencia: datos.numeroLicencia,
        categoria_licencia: datos.categoriaLicencia,
        vencimiento_licencia: datos.vencimientoLicencia,
        viatico_diario: datos.viaticoDiario,
        estado: 'disponible',
        licencia_vigente: true,
        usuario_vinculado: true
    };

    function limpiarAlmacenamiento(): void {

        Object.keys(sessionStorage)
            .filter(clave =>
                clave.startsWith(
                    '["vehitrack","conductor-pendiente",'
                )
            )
            .forEach(clave =>
                sessionStorage.removeItem(clave)
            );
    }

    function responderListado(
        elementos: object[] = []
    ): void {

        const peticion = http.expectOne(urlListado);

        expect(peticion.request.method).toBe('GET');

        expect(
            peticion.request.headers.get('Authorization')
        ).toBe(`Bearer ${token}`);

        peticion.flush({
            errors: [],
            data: {
                elementos,
                total: elementos.length,
                pagina: 1,
                limite: 100
            }
        });
    }

    function iniciarComponente(
        elementos: object[] = []
    ): string {

        fixture = TestBed.createComponent(Conductores);

        component = fixture.componentInstance;

        fixture.detectChanges();

        // Simular el inicio de sesion automatico.
        const login = http.expectOne(
            `${apiUrl}/auth/login`
        );

        expect(login.request.method).toBe('POST');

        const usuario = String(
            login.request.body.email
        ).trim().toLowerCase();

        login.flush({
            errors: [],
            data: {
                access_token: token,
                token_type: 'Bearer',
                expires_in: 3600,
                user: {
                    id: 'coordinador-test',
                    tenant_id: empresa
                }
            }
        });

        responderListado(elementos);

        fixture.detectChanges();

        expect(auth.obtenerContexto()).toEqual({
            tenantId: empresa,
            usuario
        });

        return usuario;
    }

    beforeEach(async () => {

        limpiarAlmacenamiento();

        environment.apiBaseUrl = apiUrl;
        environment.accesoDemoAutomatico = true;

        await TestBed.configureTestingModule({
            imports: [Conductores],
            providers: [
                provideHttpClient(
                    withInterceptors([authInterceptor])
                ),
                provideHttpClientTesting()
            ]
        }).compileComponents();

        http = TestBed.inject(HttpTestingController);

        auth = TestBed.inject(AuthService);
    });

    afterEach(() => {

        try {
            http.verify();
        } finally {

            environment.apiBaseUrl = urlOriginal;

            environment.accesoDemoAutomatico =
                accesoOriginal;

            limpiarAlmacenamiento();
        }
    });

    it('PR-07: debe recuperar la cuenta mediante HTTP tras recrear el componente', () => {

        const usuario = iniciarComponente();

        component.abrirRegistro();
        component.formulario.patchValue(datos);

        component.usuarioApp.patchValue({
            crear: true,
            email: correo,
            password: 'ClavePrueba-2026'
        });

        const clave = claveRecuperacion(
            apiUrl,
            empresa,
            usuario,
            datos.numeroIdentificacion
        );

        // Primer intento de registro.
        component.guardar();

        // Simular un segundo clic durante la solicitud.
        component.guardar();

        const crear = http.expectOne(
            `${apiUrl}/auth/users`
        );

        expect(crear.request.method).toBe('POST');

        expect(crear.request.body.email).toBe(correo);

        expect(crear.request.body.role_code).toBe('driver');

        expect(
            crear.request.headers.get('Authorization')
        ).toBe(`Bearer ${token}`);

        crear.flush({
            errors: [],
            data: {
                tenant_user_id: tenantUserId
            }
        }, {
            status: 201,
            statusText: 'Created'
        });

        const registro = http.expectOne(
            `${apiUrl}/enterprise/drivers`
        );

        expect(registro.request.method).toBe('POST');

        expect(
            registro.request.body.tenant_user_id
        ).toBe(tenantUserId);

        // El identificador debe estar almacenado
        // antes de recibir la respuesta del registro.
        expect(
            recuperarPendiente(clave)?.tenantUserId
        ).toBe(tenantUserId);

        // Simular un fallo del servidor.
        registro.flush({
            errors: [{
                message: 'Error de vinculacion simulado'
            }]
        }, {
            status: 500,
            statusText: 'Internal Server Error'
        });

        expect(component.guardando()).toBe(false);

        expect(
            component.estadoVinculacionPendiente()
        ).toBe('pendiente');

        // Recrear el componente y volver a autenticar.
        // sessionStorage permanece disponible.
        fixture.destroy();

        auth.limpiarSesion();

        iniciarComponente();

        component.abrirRegistro();
        component.formulario.patchValue(datos);

        component.usuarioApp.patchValue({
            crear: true,
            email: correo,
            password: ''
        });

        expect(
            component.estadoVinculacionPendiente()
        ).toBe('pendiente');

        component.guardar();

        // Consultar si el conductor ya fue registrado.
        responderListado();

        // No debe volver a crearse la cuenta.
        http.expectNone(`${apiUrl}/auth/users`);

        const reintento = http.expectOne(
            `${apiUrl}/enterprise/drivers`
        );

        expect(reintento.request.method).toBe('POST');

        expect(
            reintento.request.body.tenant_user_id
        ).toBe(tenantUserId);

        reintento.flush({
            errors: [],
            data: conductorDto
        }, {
            status: 201,
            statusText: 'Created'
        });

        // Recargar los conductores tras el exito.
        responderListado([conductorDto]);

        expect(
            component.seleccionado()?.usuarioVinculado
        ).toBe(true);

        expect(component.total()).toBe(1);

        expect(recuperarPendiente(clave)).toBeNull();

        http.expectNone(`${apiUrl}/auth/users`);

    });

    it('PR-08: debe recuperar mediante PUT la vinculacion de un conductor existente', () => {

        const conductorSinUsuario = {
            ...conductorDto,
            usuario_vinculado: false
        };

        const usuario = iniciarComponente([
            conductorSinUsuario
        ]);

        component.abrirEdicion(true);

        component.usuarioApp.patchValue({
            crear: true,
            email: correo,
            password: 'ClavePrueba-2026'
        });

        const clave = claveRecuperacion(
            apiUrl,
            empresa,
            usuario,
            datos.numeroIdentificacion
        );

        const urlActualizacion =
            `${apiUrl}/enterprise/drivers/${conductorDto.id}`;

        component.guardar();

        const crear = http.expectOne(
            `${apiUrl}/auth/users`
        );

        crear.flush({
            errors: [],
            data: {
                tenant_user_id: tenantUserId
            }
        }, {
            status: 201,
            statusText: 'Created'
        });

        const actualizar = http.expectOne(
            urlActualizacion
        );

        expect(actualizar.request.method).toBe('PUT');

        expect(
            actualizar.request.body.tenant_user_id
        ).toBe(tenantUserId);

        actualizar.flush({
            errors: [{
                message: 'Error simulado'
            }]
        }, {
            status: 500,
            statusText: 'Internal Server Error'
        });

        expect(
            recuperarPendiente(clave)?.tenantUserId
        ).toBe(tenantUserId);

        // Recuperar sin ingresar otra contrasena.
        component.usuarioApp.patchValue({
            password: ''
        });

        component.guardar();

        responderListado([conductorSinUsuario]);

        http.expectNone(`${apiUrl}/auth/users`);

        const reintento = http.expectOne(
            urlActualizacion
        );

        expect(reintento.request.method).toBe('PUT');

        expect(
            reintento.request.body.tenant_user_id
        ).toBe(tenantUserId);

        reintento.flush({
            errors: [],
            data: conductorDto
        });

        responderListado([conductorDto]);

        expect(
            component.seleccionado()?.usuarioVinculado
        ).toBe(true);

        expect(component.total()).toBe(1);

        expect(recuperarPendiente(clave)).toBeNull();

        http.expectNone(`${apiUrl}/enterprise/drivers`);

    });

    it('PR-09: debe aislar las operaciones pendientes entre empresas', () => {

        const usuario = iniciarComponente();

        const claveEmpresaA = claveRecuperacion(
            apiUrl,
            empresa,
            usuario,
            datos.numeroIdentificacion
        );

        const claveEmpresaB = claveRecuperacion(
            apiUrl,
            'otra-empresa-test',
            usuario,
            datos.numeroIdentificacion
        );

        guardarPendiente(claveEmpresaA, {
            email: correo,
            conductorId: null,
            tenantUserId
        });

        expect(claveEmpresaA).not.toBe(claveEmpresaB);

        expect(
            recuperarPendiente(claveEmpresaA)?.tenantUserId
        ).toBe(tenantUserId);

        expect(
            recuperarPendiente(claveEmpresaB)
        ).toBeNull();

        eliminarPendiente(claveEmpresaB);

        expect(
            recuperarPendiente(claveEmpresaA)?.tenantUserId
        ).toBe(tenantUserId);

        eliminarPendiente(claveEmpresaA);

        expect(
            recuperarPendiente(claveEmpresaA)
        ).toBeNull();

    });

});