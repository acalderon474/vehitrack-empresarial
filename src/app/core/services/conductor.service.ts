import { Injectable, inject } from '@angular/core';
import { Observable, defer, map, of } from 'rxjs';

import { ApiService } from './api.service';
import { LIMITE_LISTADO } from './vehiculo.service';
import { FlotaPruebaStore } from '../mocks/flota-prueba.store';

import {
    conductorARegistroDto,
    conductorDesdeDto
} from '../adapters/conductor.adapter';

import {
    apiConfigurada,
    extraerDatos,
    extraerLista
} from '../utils/respuesta-api';

import type {
    Conductor,
    DatosConductor,
    EstadoConductor
} from '../models/conductor';

import type { ConductorDto } from '../dto/conductor.dto';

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
     * VT-009. Consulta los conductores registrados.
     * GET /enterprise/drivers?pagina=1&limite=100
     */
    listar(): Observable<Conductor[]> {

        const fuente$: Observable<ConductorDto[]> =
            apiConfigurada()
                ? this.api.get<unknown>(
                    `enterprise/drivers?pagina=1&limite=${LIMITE_LISTADO}`
                ).pipe(
                    map(respuesta => extraerLista<ConductorDto>(respuesta))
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

    private respuesta(fuente$: Observable<unknown>): Observable<Conductor> {
        return fuente$.pipe(
            map(r => conductorDesdeDto(extraerDatos<ConductorDto>(r)))
        );
    }
}
