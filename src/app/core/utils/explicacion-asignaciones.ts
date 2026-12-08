
import type {
    AlternativaAsignacion
} from '../models/asignacion-flujo';

import {
    formatoCop,
    formatoNumero
} from './formato';

type AlternativaComparable = AlternativaAsignacion & {
    kmVacios: number;
    costoEstimado: number;
    margenProyectado: number;
    porcentajeMargen: number;
};

function esNumero(
    valor: unknown
): valor is number {
    return typeof valor === 'number' &&
        Number.isFinite(valor);
}

/**
 * Verifica que existan datos suficientes
 * para realizar una comparación confiable.
 */
function esComparable(
    alternativa: AlternativaAsignacion
): alternativa is AlternativaComparable {

    return alternativa.elegible !== false &&
        alternativa.costosDisponibles !== false &&
        alternativa.estadoRuta !== 'incomplete' &&
        esNumero(alternativa.kmVacios) &&
        alternativa.kmVacios >= 0 &&
        esNumero(alternativa.kmTotalesEstimados) &&
        esNumero(alternativa.costoEstimado) &&
        esNumero(alternativa.margenProyectado) &&
        esNumero(alternativa.porcentajeMargen);
}

function mismoPar(
    a: AlternativaAsignacion,
    b: AlternativaAsignacion
): boolean {
    return a.vehiculoId === b.vehiculoId &&
        a.conductorId === b.conductorId;
}

/**
 * Genera argumentos explicables utilizando
 * las evaluaciones recibidas desde el backend.
 *
 * No modifica la recomendación original.
 */
export function generarExplicacionAsignacion(
    alternativas: readonly AlternativaAsignacion[],
    pasajeros: number,
    elegida: AlternativaAsignacion | null = null
): string[] {

    const argumentos: string[] = [];

    if (alternativas.length === 0) {
        return [
            'No hay alternativas disponibles para comparar.'
        ];
    }

    const comparables = alternativas.filter(esComparable);

    const recomendada = comparables.find(
        alternativa => alternativa.recomendado
    );

    if (!recomendada) {
        return [
            'No existe una recomendación con una evaluación '
            + 'económica completa. Verifica la disponibilidad '
            + 'de los datos antes de tomar una decisión.'
        ];
    }

    const capacidad = recomendada.capacidadPasajeros;

    const cantidadPasajeros =
        `${pasajeros} ${pasajeros === 1 ? 'pasajero' : 'pasajeros'}`;

    // 1. Explicar capacidad y elegibilidad.

    let argumentoInicial =
        `Se recomienda el vehículo ${recomendada.placa}`;

    if (
        esNumero(capacidad) &&
        esNumero(pasajeros) &&
        pasajeros > 0 &&
        capacidad >= pasajeros
    ) {
        argumentoInicial +=
            ` porque dispone de ${capacidad} puestos, ` +
            `suficientes para los ${cantidadPasajeros} solicitados.`;
    } else {
        argumentoInicial += '.';
    }

    if (recomendada.elegible === true) {
    argumentoInicial +=
        ' El sistema ha determinado que esta combinación ' +
        'de vehículo y conductor cumple los criterios ' +
        'de elegibilidad para prestar el servicio solicitado.';
}

    if (recomendada.nombreConductor) {
        argumentoInicial +=
            ` El conductor evaluado es ` +
            `${recomendada.nombreConductor}.`;
    }

    argumentos.push(argumentoInicial);

    // 2. Identificar la mejor alternativa de comparación.
    // Se excluye el mismo vehículo y se ordena por margen.

    const referencia = comparables
        .filter(alternativa =>
            alternativa.vehiculoId !== recomendada.vehiculoId
        )
        .sort((a, b) =>
            b.margenProyectado - a.margenProyectado
        )[0];

    // 3. Evaluar distancia, costos y márgenes.

    if (referencia) {

        const diferenciaKm = Math.round(
            (
                Math.round(recomendada.kmVacios * 10) -
                Math.round(referencia.kmVacios * 10)
            )
        ) / 10;

        const diferenciaCosto =
            Math.round(referencia.costoEstimado) -
            Math.round(recomendada.costoEstimado);

        const diferenciaMargen =
            Math.round(recomendada.margenProyectado) -
            Math.round(referencia.margenProyectado);

        const nombreReferencia = referencia.placa;

        const distancia =
            formatoNumero(Math.abs(diferenciaKm));

        let argumentoDistancia: string;

        if (diferenciaKm > 0) {

            argumentoDistancia =
                diferenciaCosto > 0 && diferenciaMargen > 0
                    ? `Aunque debe recorrer ${distancia} km `
                        + `vacíos adicionales frente al vehículo `
                        + `${nombreReferencia}, presenta una `
                        + `ventaja económica.`
                    : `Debe recorrer ${distancia} km vacíos `
                        + `adicionales frente al vehículo `
                        + `${nombreReferencia}.`;

        } else if (diferenciaKm < 0) {

            argumentoDistancia =
                `Debe recorrer ${distancia} km vacíos menos `
                + `que el vehículo ${nombreReferencia}, `
                + `lo que representa una ventaja operativa.`;

        } else {

            argumentoDistancia =
                `Ambos vehículos presentan la misma distancia `
                + `estimada de recogida al comparar a un decimal.`;
        }

        argumentos.push(argumentoDistancia);

        let argumentoCosto =
            `El costo total estimado es de ` +
            `${formatoCop(recomendada.costoEstimado)}, ` +
            `frente a los ` +
            `${formatoCop(referencia.costoEstimado)} ` +
            `del vehículo ${nombreReferencia}.`;

        if (diferenciaCosto > 0) {

            argumentoCosto +=
                ` Esto representa un ahorro estimado de ` +
                `${formatoCop(diferenciaCosto)} por servicio.`;

        } else if (diferenciaCosto < 0) {

            argumentoCosto +=
                ` Su costo es superior en ` +
                `${formatoCop(Math.abs(diferenciaCosto))}.`;

        } else {

            argumentoCosto +=
                ' Ambos costos son equivalentes al peso.';
        }

        argumentos.push(argumentoCosto);

        let argumentoMargen =
            `El margen previsto es de ` +
            `${formatoCop(recomendada.margenProyectado)} ` +
            `(${formatoNumero(recomendada.porcentajeMargen, 2)} %), ` +
            `frente a los ` +
            `${formatoCop(referencia.margenProyectado)} ` +
            `(${formatoNumero(referencia.porcentajeMargen, 2)} %) ` +
            `del vehículo ${nombreReferencia}.`;

        if (diferenciaMargen > 0) {

            argumentoMargen +=
                ` Esto representa un margen adicional estimado ` +
                `de ${formatoCop(diferenciaMargen)} por servicio.`;

        } else if (diferenciaMargen < 0) {

            argumentoMargen +=
                ' La recomendación recibida no coincide con ' +
                'la alternativa de mayor margen comparable. ' +
                'Se requiere revisar esta diferencia.';

        } else {

            argumentoMargen +=
                ' Ambas alternativas generan un margen ' +
                'equivalente al peso.';
        }

        argumentos.push(argumentoMargen);

    } else {

        argumentos.push(
            `Su costo total estimado es de ` +
            `${formatoCop(recomendada.costoEstimado)} ` +
            `y su margen previsto es de ` +
            `${formatoCop(recomendada.margenProyectado)} ` +
            `(${formatoNumero(recomendada.porcentajeMargen, 2)} %). ` +
            `No existe otro vehículo con una evaluación ` +
            `completa y comparable.`
        );
    }

    // 4. Advertir sobre evaluaciones no comparables.

    if (comparables.length < alternativas.length) {

        argumentos.push(
            'Las evaluaciones no elegibles o incompletas ' +
            'se excluyeron de la comparación económica.'
        );
    }

    // 5. Explicar la elección del coordinador
    // sin reemplazar la recomendación del sistema.

    if (elegida && !mismoPar(elegida, recomendada)) {

        if (esComparable(elegida)) {

            const diferencia =
                Math.round(elegida.margenProyectado) -
                Math.round(recomendada.margenProyectado);

            let argumentoEleccion =
                `El coordinador ha seleccionado el vehículo ` +
                `${elegida.placa}` +
                (
                    elegida.nombreConductor
                        ? ` con ${elegida.nombreConductor}.`
                        : '.'
                );

            if (diferencia < 0) {

                argumentoEleccion +=
                    ` Esta elección reduce el margen estimado ` +
                    `en ${formatoCop(Math.abs(diferencia))} ` +
                    `respecto a la recomendación original.`;

            } else if (diferencia > 0) {

                argumentoEleccion +=
                    ` Esta elección incrementa el margen estimado ` +
                    `en ${formatoCop(diferencia)} respecto a la ` +
                    `recomendación original.`;

            } else {

                argumentoEleccion +=
                    ' Esta elección mantiene un margen ' +
                    'económico equivalente al peso.';
            }

            argumentos.push(argumentoEleccion);

        } else {

            argumentos.push(
                'La alternativa seleccionada no dispone de ' +
                'una evaluación elegible y completa.'
            );
        }
    }

    argumentos.push(
        'La recomendación respalda la toma de decisiones; ' +
        'el coordinador conserva la decisión final.'
    );

    return argumentos;
}
