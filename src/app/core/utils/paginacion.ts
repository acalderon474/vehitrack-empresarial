import { Observable, forkJoin, map, of, switchMap } from 'rxjs';

import { extraerDatos, extraerLista } from './respuesta-api';

/** Máximo de registros por página que acepta la API v2. */
export const LIMITE_POR_PAGINA = 100;

/** Tope de seguridad para no hacer peticiones sin fin. */
const MAXIMO_PAGINAS = 50;

/**
 * Lee el total de registros de una respuesta paginada
 * {"elementos": [...], "total": n, "pagina": 1, "limite": 100}.
 */
export function extraerTotal(respuesta: unknown): number | null {
    const datos = extraerDatos<unknown>(respuesta);

    if (
        datos !== null &&
        typeof datos === 'object' &&
        'total' in datos &&
        typeof (datos as { total: unknown }).total === 'number'
    ) {
        return (datos as { total: number }).total;
    }

    return null;
}

/**
 * Consulta la primera página y, si el total indica que hay más,
 * pide las demás en paralelo y une los resultados en orden.
 * Así los listados e indicadores reflejan todos los registros
 * de la base de datos y no solo los de la primera página.
 */
export function consultarTodasLasPaginas<T>(
    obtenerPagina: (pagina: number, limite: number) => Observable<unknown>,
    limite = LIMITE_POR_PAGINA
): Observable<T[]> {

    return obtenerPagina(1, limite).pipe(
        switchMap(primera => {
            const elementos = extraerLista<T>(primera);
            const total = extraerTotal(primera) ?? elementos.length;
            const paginas = Math.min(Math.ceil(total / limite), MAXIMO_PAGINAS);

            if (paginas <= 1 || elementos.length === 0) {
                return of(elementos);
            }

            const restantes = Array.from({ length: paginas - 1 }, (_, i) =>
                obtenerPagina(i + 2, limite).pipe(
                    map(respuesta => extraerLista<T>(respuesta))
                )
            );

            return forkJoin(restantes).pipe(
                map(listas => elementos.concat(...listas))
            );
        })
    );
}
