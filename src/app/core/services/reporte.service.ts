
import { Injectable, inject } from '@angular/core';
import { Observable, defer, forkJoin, map, of, switchMap } from 'rxjs';

import { ApiService } from './api.service';
import { RecorridosPruebaStore } from '../mocks/recorridos-prueba.store';
import { apiConfigurada, extraerDatos } from '../utils/respuesta-api';
import { LIMITE_POR_PAGINA } from '../utils/paginacion';

import type {
    FiltrosReporteDto,
    ReporteRentabilidadDto
} from '../dto/reporte.dto';

/**
 * VEHITRACK EMPRESARIAL
 *
 * Servicio de reportes de rentabilidad.
 * Contrato VT-015 de la matriz aprobada.
 *
 * Los cálculos económicos son
 * responsabilidad del backend Go.
 */
@Injectable({
    providedIn: 'root'
})
export class ReporteService {

    private readonly api = inject(ApiService);
    private readonly datosPrueba = inject(RecorridosPruebaStore);

    /**
     * Consulta la rentabilidad de los recorridos
     * dentro de un período determinado.
     *
     * Los filtros de vehículo y conductor
     * son opcionales.
     */
    obtenerRentabilidad(
        filtros: FiltrosReporteDto
    ): Observable<ReporteRentabilidadDto> {

        const parametros = new URLSearchParams({
            desde: filtros.desde,
            hasta: filtros.hasta
        });

        if (filtros.vehiculo_id !== undefined) {
            parametros.set(
                'vehiculo_id',
                filtros.vehiculo_id
            );
        }

        if (filtros.conductor_id !== undefined) {
            parametros.set(
                'conductor_id',
                filtros.conductor_id
            );
        }

        if (!apiConfigurada()) {
            return defer(() => of(this.datosPrueba.reporte(filtros)));
        }

        const pagina = (numero: number) => {
            const consulta = new URLSearchParams(parametros);
            consulta.set('pagina', String(numero));
            consulta.set('limite', String(LIMITE_POR_PAGINA));

            return this.api.get<unknown>(
                `enterprise/reports/profitability?${consulta.toString()}`
            ).pipe(
                map(respuesta => extraerDatos<ReporteRentabilidadDto>(respuesta))
            );
        };

        // El resumen cubre todo el período; los recorridos llegan paginados.
        return pagina(1).pipe(
            switchMap(primera => {
                const recibidos = primera.recorridos?.length ?? 0;
                const total = primera.total ?? recibidos;
                const paginas = Math.ceil(total / LIMITE_POR_PAGINA);

                if (paginas <= 1 || recibidos === 0) {
                    return of(primera);
                }

                const restantes = Array.from({ length: paginas - 1 }, (_, i) => pagina(i + 2));

                return forkJoin(restantes).pipe(
                    map(siguientes => ({
                        ...primera,
                        recorridos: primera.recorridos.concat(
                            ...siguientes.map(s => s.recorridos ?? [])
                        ),
                    }))
                );
            })
        );
    }
}
