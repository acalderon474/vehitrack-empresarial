import { Injectable, inject } from '@angular/core';
import { Observable, defer, map, of } from 'rxjs';

import { ApiService } from './api.service';
import { FlotaPruebaStore } from '../mocks/flota-prueba.store';

import {
    vehiculoARegistroDto,
    vehiculoDesdeDto
} from '../adapters/vehiculo.adapter';

import {
    apiConfigurada,
    extraerDatos,
    extraerLista
} from '../utils/respuesta-api';

import type {
    DatosVehiculo,
    EstadoVehiculo,
    Vehiculo
} from '../models/vehiculo';

import type { VehiculoDto } from '../dto/vehiculo.dto';

/** Máximo de registros por página que acepta la API v2. */
export const LIMITE_LISTADO = 100;

/**
 * VEHITRACK EMPRESARIAL
 *
 * Servicio de gestión de flota.
 * Contratos VT-006 (registro y edición) y VT-007 (consulta y estado).
 *
 * Mientras no haya API configurada,
 * utiliza la flota de prueba del caso académico.
 */
@Injectable({
    providedIn: 'root'
})
export class VehiculoService {

    private readonly api = inject(ApiService);
    private readonly datosPrueba = inject(FlotaPruebaStore);

    /**
     * VT-007. Consulta la flota registrada.
     * GET /enterprise/vehicles?pagina=1&limite=100
     */
    listar(): Observable<Vehiculo[]> {

        const fuente$: Observable<VehiculoDto[]> =
            apiConfigurada()
                ? this.api.get<unknown>(
                    `enterprise/vehicles?pagina=1&limite=${LIMITE_LISTADO}`
                ).pipe(
                    map(respuesta => extraerLista<VehiculoDto>(respuesta))
                )
                : defer(() => of(this.datosPrueba.listarVehiculos()));

        return fuente$.pipe(
            map(lista => lista.map(vehiculoDesdeDto))
        );
    }

    /**
     * VT-006. Registra un vehículo.
     * POST /enterprise/vehicles
     */
    registrar(datos: DatosVehiculo): Observable<Vehiculo> {

        const cuerpo = vehiculoARegistroDto(datos);

        return this.respuesta(
            apiConfigurada()
                ? this.api.post<unknown>('enterprise/vehicles', cuerpo)
                : defer(() => of(this.datosPrueba.registrarVehiculo(cuerpo)))
        );
    }

    /**
     * VT-006. Actualiza los datos de un vehículo.
     * PUT /enterprise/vehicles/{id}
     */
    actualizar(id: string, datos: DatosVehiculo): Observable<Vehiculo> {

        const cuerpo = vehiculoARegistroDto(datos);

        return this.respuesta(
            apiConfigurada()
                ? this.api.put<unknown>(
                    `enterprise/vehicles/${encodeURIComponent(id)}`,
                    cuerpo
                )
                : defer(() => of(this.datosPrueba.actualizarVehiculo(id, cuerpo)))
        );
    }

    /**
     * VT-007. Cambia la disponibilidad operativa.
     * PATCH /enterprise/vehicles/{id}/status
     */
    cambiarEstado(
        id: string,
        estado: EstadoVehiculo,
        motivo: string
    ): Observable<Vehiculo> {

        const cuerpo = { estado, motivo: motivo.trim() };

        return this.respuesta(
            apiConfigurada()
                ? this.api.patch<unknown>(
                    `enterprise/vehicles/${encodeURIComponent(id)}/status`,
                    cuerpo
                )
                : defer(() => of(this.datosPrueba.cambiarEstadoVehiculo(id, cuerpo)))
        );
    }

    private respuesta(fuente$: Observable<unknown>): Observable<Vehiculo> {
        return fuente$.pipe(
            map(r => vehiculoDesdeDto(extraerDatos<VehiculoDto>(r)))
        );
    }
}
