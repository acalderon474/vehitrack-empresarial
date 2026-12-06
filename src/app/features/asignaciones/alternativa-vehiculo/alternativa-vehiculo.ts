
import { ChangeDetectionStrategy, Component, input, output } from '@angular/core';

import type { AlternativaAsignacion } from '../../../core/models/asignacion-flujo';
import { formatoCop, formatoNumero } from '../../../core/utils/formato';

/**
 * Tarjeta de un vehículo evaluado para una solicitud (diseño de Asignaciones).
 *
 * En modo "consulta" solo muestra los datos. En modo "elegir" permite
 * seleccionar el vehículo para confirmar la asignación (VT-013).
 */
@Component({
    selector: 'app-alternativa-vehiculo',
    styleUrl: './alternativa-vehiculo.scss',
    templateUrl: './alternativa-vehiculo.html',
    changeDetection: ChangeDetectionStrategy.OnPush
})
export class AlternativaVehiculo {

    readonly alternativa = input.required<AlternativaAsignacion>();

    /** Letra que identifica la tarjeta: A, B, C... */
    readonly letra = input.required<string>();

    readonly modo = input<'consulta' | 'elegir'>('consulta');

    /** Vehículo elegido por el coordinador. */
    readonly elegida = input(false);

    /** Vehículo con el que se confirmó la asignación (vista de historial). */
    readonly confirmada = input(false);

    readonly elegir = output<string>();

    /**
 * Comprueba que un valor económico
 * o una distancia estén disponibles.
 */
valorDisponible(
    valor: number | null | undefined
): valor is number {

    return typeof valor === 'number' &&
        Number.isFinite(valor);
}

formatoCop(
    valor: number | null | undefined,
    textoAusente = 'No disponible'
): string {

    return this.valorDisponible(valor)
        ? formatoCop(valor)
        : textoAusente;
}

formatoNumero(
    valor: number | null | undefined,
    decimales = 1
): string {

    return this.valorDisponible(valor)
        ? formatoNumero(valor, decimales)
        : 'No disponible';
}
}
