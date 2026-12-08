
import { Injectable } from '@angular/core';

import type {
    UbicacionGeocodificada
} from '../models/geocodificacion';

interface ResultadoGeoapify {

    formatted: string;
    lat: number;
    lon: number;
}

interface RespuestaGeoapify {

    results?: ResultadoGeoapify[];
}

@Injectable({
    providedIn: 'root'
})
export class GeocodificacionService {

    private readonly endpoint =
        'https://api.geoapify.com/v1/geocode/autocomplete';

    private apiKey: string | null = null;

    private async obtenerApiKey(
        signal?: AbortSignal
    ): Promise<string> {

        if (this.apiKey) {
            return this.apiKey;
        }

        const url = new URL(
            'geocodificacion.json',
            document.baseURI
        );

        const respuesta = await fetch(url, {
            signal,
            credentials: 'same-origin'
        });

        if (!respuesta.ok) {
            throw new Error(
                'El servicio de geocodificación no está configurado.'
            );
        }

        const configuracion = await respuesta.json();

        const clave = configuracion.apiKey;

        if (
            typeof clave !== 'string' ||
            clave.trim() === '' ||
            clave === 'REEMPLAZAR_CON_TU_API_KEY'
        ) {
            throw new Error(
                'La clave de geocodificación no es válida.'
            );
        }

        this.apiKey = clave.trim();

        return this.apiKey;
    }

    async buscar(
        direccion: string,
        signal?: AbortSignal
    ): Promise<UbicacionGeocodificada[]> {

        const texto = direccion.trim();

        if (texto.length < 4) {
            return [];
        }

        const apiKey =
            await this.obtenerApiKey(signal);

        const parametros = new URLSearchParams({

            text: texto,

            format: 'json',

            lang: 'es',

            limit: '5',

            filter: 'countrycode:co',

            apiKey
        });

        const respuesta = await fetch(
            `${this.endpoint}?${parametros.toString()}`,
            {
                signal,
                credentials: 'omit'
            }
        );

        if (!respuesta.ok) {

            if (respuesta.status === 429) {
                throw new Error(
                    'Se alcanzó el límite de consultas geográficas.'
                );
            }

            throw new Error(
                'No fue posible consultar las ubicaciones.'
            );
        }

        const datos: RespuestaGeoapify =
            await respuesta.json();

        return (datos.results ?? [])

            .filter(resultado =>

                typeof resultado.formatted === 'string' &&

                resultado.formatted.trim().length > 0 &&

                resultado.formatted.length <= 200 &&

                Number.isFinite(resultado.lat) &&

                Number.isFinite(resultado.lon) &&

                resultado.lat >= -90 &&

                resultado.lat <= 90 &&

                resultado.lon >= -180 &&

                resultado.lon <= 180
            )

            .map(resultado => ({

                direccion: resultado.formatted,

                lat: resultado.lat,

                lng: resultado.lon

            }));
    }
}
