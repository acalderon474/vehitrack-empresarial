
import type {
    AlternativaAsignacion
} from '../models/asignacion-flujo';

/**
 * Agrupa todas las evaluaciones económicas
 * correspondientes a un mismo vehículo físico.
 */
export interface GrupoAlternativasVehiculo {

    vehiculoId: string;

    combinaciones: AlternativaAsignacion[];
}

/**
 * Agrupa las alternativas por identificador de vehículo.
 *
 * No elimina combinaciones ni modifica los datos
 * originales recibidos desde el backend.
 */
export function agruparAlternativasPorVehiculo(
    alternativas: readonly AlternativaAsignacion[]
): GrupoAlternativasVehiculo[] {

    const grupos = new Map<
        string,
        GrupoAlternativasVehiculo
    >();

    for (const alternativa of alternativas) {

        const grupo = grupos.get(
            alternativa.vehiculoId
        );

        if (grupo !== undefined) {

            grupo.combinaciones.push(alternativa);

        } else {

            grupos.set(alternativa.vehiculoId, {

                vehiculoId: alternativa.vehiculoId,

                combinaciones: [alternativa]
            });
        }
    }

    return Array.from(grupos.values());
}

/**
 * Determina si las alternativas utilizan
 * el contrato vehículo-conductor de la API real.
 */
export function tieneCombinacionesPorConductor(
    alternativas: readonly AlternativaAsignacion[]
): boolean {

    return alternativas.some(
        alternativa =>
            alternativa.conductorId !== undefined
    );
}

/**
 * Selecciona una alternativa representativa
 * cuando todavía no se ha elegido un conductor.
 *
 * Respeta la recomendación y el orden del backend.
 * No calcula ni modifica la rentabilidad.
 */
function alternativaRepresentativa(
    grupo: GrupoAlternativasVehiculo
): AlternativaAsignacion | undefined {

    return grupo.combinaciones.find(
        alternativa =>
            alternativa.recomendado &&
            alternativa.elegible !== false
    )

    ?? grupo.combinaciones.find(
        alternativa =>
            alternativa.elegible !== false
    )

    ?? grupo.combinaciones[0];
}

/**
 * Devuelve una alternativa visible por vehículo.
 *
 * Si se selecciona un conductor, utiliza exclusivamente
 * la evaluación correspondiente a esa combinación.
 *
 * Los datos simulados anteriores, que no contienen
 * conductorId, conservan su comportamiento original.
 */
export function seleccionarAlternativasVisibles(
    alternativas: readonly AlternativaAsignacion[],
    conductorId: string | null = null
): AlternativaAsignacion[] {

    const grupos =
        agruparAlternativasPorVehiculo(alternativas);

    const contratoPorConductor =
        tieneCombinacionesPorConductor(alternativas);

    const seleccionadas: AlternativaAsignacion[] = [];

    for (const grupo of grupos) {

        let alternativa:
            AlternativaAsignacion | undefined;

        if (
            contratoPorConductor &&
            conductorId !== null &&
            conductorId !== ''
        ) {

            const coincidencias =
                grupo.combinaciones.filter(
                    combinacion =>
                        combinacion.conductorId === conductorId
                );

            // No seleccionar una combinación ambigua
            // ni sustituirla por la de otro conductor.
            alternativa = coincidencias.length === 1
                ? coincidencias[0]
                : undefined;

        } else {

            alternativa =
                alternativaRepresentativa(grupo);
        }

        if (alternativa !== undefined) {

            seleccionadas.push(alternativa);
        }
    }

    return seleccionadas;
}