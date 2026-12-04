import { firstValueFrom, of } from 'rxjs';

import { consultarTodasLasPaginas, extraerTotal } from './paginacion';

describe('Paginación de la API v2', () => {

    /** Simula GET ...?pagina=N&limite=L sobre una lista de n registros. */
    function api(n: number) {
        const registros = Array.from({ length: n }, (_, i) => i + 1);
        const pedidas: number[] = [];

        const obtener = (pagina: number, limite: number) => {
            pedidas.push(pagina);
            const elementos = registros.slice((pagina - 1) * limite, pagina * limite);
            return of({ errors: [], data: { elementos, total: n, pagina, limite } });
        };

        return { obtener, pedidas };
    }

    it('debe leer el total de una respuesta paginada', () => {
        expect(extraerTotal({ errors: [], data: { elementos: [], total: 34 } })).toBe(34);
        expect(extraerTotal({ elementos: [], total: 3 })).toBe(3);
        expect(extraerTotal([1, 2])).toBeNull();
    });

    it('debe pedir una sola página cuando todo cabe en ella', async () => {
        const { obtener, pedidas } = api(7);

        const todos = await firstValueFrom(consultarTodasLasPaginas<number>(obtener, 100));

        expect(todos.length).toBe(7);
        expect(pedidas).toEqual([1]);
    });

    it('debe recorrer todas las páginas y unirlas en orden', async () => {
        const { obtener, pedidas } = api(250);

        const todos = await firstValueFrom(consultarTodasLasPaginas<number>(obtener, 100));

        expect(todos.length).toBe(250);
        expect(todos[0]).toBe(1);
        expect(todos[249]).toBe(250);
        expect(pedidas).toEqual([1, 2, 3]);
    });

    it('debe funcionar con una lista vacía', async () => {
        const { obtener, pedidas } = api(0);

        expect(await firstValueFrom(consultarTodasLasPaginas<number>(obtener, 100))).toEqual([]);
        expect(pedidas).toEqual([1]);
    });

});
