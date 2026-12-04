/**
 * VEHITRACK EMPRESARIAL
 *
 * Mecanismo de recuperación de vinculaciones
 * pendientes de conductores (VT-008).
 *
 * Permite conservar el identificador de una cuenta
 * creada cuando falla el registro o la vinculación
 * del conductor.
 */

export interface VinculacionPendiente {
    email: string;
    conductorId: string | null;
    tenantUserId: string | null;
}

/**
 * Genera una clave independiente por entorno,
 * empresa, usuario autenticado y conductor.
 */
export function claveRecuperacion(
    entorno: string,
    tenantId: string,
    usuario: string,
    identificacion: string
): string {

    return JSON.stringify([
        'vehitrack',
        'conductor-pendiente',
        entorno,
        tenantId,
        usuario,
        identificacion.trim()
    ]);
}

/**
 * Conserva temporalmente la operación pendiente.
 */
export function guardarPendiente(
    clave: string,
    pendiente: VinculacionPendiente
): void {

    sessionStorage.setItem(
        clave,
        JSON.stringify(pendiente)
    );
}

/**
 * Recupera y valida la operación almacenada.
 */
export function recuperarPendiente(
    clave: string
): VinculacionPendiente | null {

    const valor = sessionStorage.getItem(clave);

    if (valor === null) {
        return null;
    }

    const datos = JSON.parse(valor);

    if (
        !datos ||
        typeof datos.email !== 'string' ||
        !(
            datos.conductorId === null ||
            typeof datos.conductorId === 'string'
        ) ||
        !(
            datos.tenantUserId === null ||
            (
                typeof datos.tenantUserId === 'string' &&
                datos.tenantUserId.trim() !== ''
            )
        )
    ) {
        throw new Error(
            'El registro de recuperación no es válido.'
        );
    }

    return datos as VinculacionPendiente;
}

/**
 * Elimina la operación temporal después de
 * confirmar exitosamente la vinculación.
 */
export function eliminarPendiente(
    clave: string
): void {

    sessionStorage.removeItem(clave);
}