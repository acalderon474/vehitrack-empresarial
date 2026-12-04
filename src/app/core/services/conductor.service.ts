import { Injectable, inject } from '@angular/core';
import { Observable, defer, map, of } from 'rxjs';

import { ApiService } from './api.service';
import { FlotaPruebaStore } from '../mocks/flota-prueba.store';

import {
    conductorARegistroDto,
    conductorDesdeDto
} from '../adapters/conductor.adapter';

import {
    apiConfigurada,
    extraerDatos
} from '../utils/respuesta-api';

import { consultarTodasLasPaginas } from '../utils/paginacion';

import type {
    Conductor,
    DatosConductor,
    DatosUsuarioApp,
    EstadoConductor
} from '../models/conductor';

import type {
    ConductorDto,
    UsuarioCreadoDto
} from '../dto/conductor.dto';

/** Rol que la API v2 asigna a los usuarios de la app del conductor. */
export const ROL_CONDUCTOR = 'driver';

/**
 * VEHITRACK EMPRESARIAL
 *
 * Servicio de conductores empresariales.
 * Contratos VT-008 (registro y edición) y VT-009 (consulta y disponibilidad).
 *
 * Mientras no haya API configurada,
 * utiliza los conductores de prueba del caso académico.
 */
@Injectable({
    providedIn: 'root'
})
export class ConductorService {

    private readonly api = inject(ApiService);
    private readonly datosPrueba = inject(FlotaPruebaStore);

    /**
     * VT-009. Consulta todos los conductores registrados,
     * recorriendo todas las páginas que indique el total.
     * GET /enterprise/drivers?pagina=N&limite=100
     */
    listar(): Observable<Conductor[]> {

        const fuente$: Observable<ConductorDto[]> =
            apiConfigurada()
                ? consultarTodasLasPaginas<ConductorDto>((pagina, limite) =>
                    this.api.get<unknown>(
                        `enterprise/drivers?pagina=${pagina}&limite=${limite}`
                    )
                )
                : defer(() => of(this.datosPrueba.listarConductores()));

        return fuente$.pipe(
            map(lista => lista.map(conductorDesdeDto))
        );
    }

    /**
     * VT-008. Registra un conductor.
     * POST /enterprise/drivers
     */
    registrar(datos: DatosConductor): Observable<Conductor> {

        const cuerpo = conductorARegistroDto(datos);

        return this.respuesta(
            apiConfigurada()
                ? this.api.post<unknown>('enterprise/drivers', cuerpo)
                : defer(() => of(this.datosPrueba.registrarConductor(cuerpo)))
        );
    }

    /**
     * VT-008. Actualiza los datos de un conductor.
     * PUT /enterprise/drivers/{id}
     */
    actualizar(id: string, datos: DatosConductor): Observable<Conductor> {

        const cuerpo = conductorARegistroDto(datos);

        return this.respuesta(
            apiConfigurada()
                ? this.api.put<unknown>(
                    `enterprise/drivers/${encodeURIComponent(id)}`,
                    cuerpo
                )
                : defer(() => of(this.datosPrueba.actualizarConductor(id, cuerpo)))
        );
    }

    /**
     * VT-009. Cambia la disponibilidad del conductor.
     * PATCH /enterprise/drivers/{id}/availability
     */
    cambiarDisponibilidad(
        id: string,
        estado: EstadoConductor,
        observaciones: string
    ): Observable<Conductor> {

        const cuerpo = { estado, observaciones: observaciones.trim() };

        return this.respuesta(
            apiConfigurada()
                ? this.api.patch<unknown>(
                    `enterprise/drivers/${encodeURIComponent(id)}/availability`,
                    cuerpo
                )
                : defer(() => of(this.datosPrueba.cambiarDisponibilidad(id, cuerpo)))
        );
    }

    /**
     * Crea el usuario de la app del conductor y devuelve su tenant_user_id,
     * que se envía al registrar o editar el conductor para vincularlos.
     * POST /auth/users  (role_code: driver)
     */
    crearUsuarioApp(datos: DatosUsuarioApp): Observable<string> {

        const cuerpo = {
            email: datos.email.trim().toLowerCase(),
            full_name: datos.nombreCompleto.trim(),
            password: datos.password,
            role_code: ROL_CONDUCTOR,
        };

        const fuente$: Observable<unknown> = apiConfigurada()
            ? this.api.post<unknown>('auth/users', cuerpo)
            : defer(() => of(this.datosPrueba.crearUsuarioApp(cuerpo)));

        return fuente$.pipe(
            map(respuesta => {
                const id = extraerDatos<UsuarioCreadoDto>(respuesta)?.tenant_user_id;

                if (!id) {
                    throw new Error('La API no devolvió el identificador del usuario creado.');
                }

                return id;
            })
        );
    }

    private respuesta(fuente$: Observable<unknown>): Observable<Conductor> {
        return fuente$.pipe(
            map(r => conductorDesdeDto(extraerDatos<ConductorDto>(r)))
        );
    }
}
