import { HttpErrorResponse } from '@angular/common/http';

/**
 * Mensaje para el usuario en las pantallas de Vehículos y Conductores.
 *
 * Casos comprobados con la API v2:
 *  - 403 enterprise permission denied: fleet.write / drivers.write
 *  - 409 vehicle plate already exists for tenant
 *  - 400 invalid vehicle request / invalid driver availability request
 */
export function mensajeErrorFlota(
    fallo: unknown,
    accion: string,
    mensajeConflicto = 'El registro ya existe o cambió. Actualice el listado.'
): string {

    if (fallo instanceof HttpErrorResponse) {

        switch (fallo.status) {
            case 0:
                return 'No se pudo conectar con el servidor. Revise la conexión e intente de nuevo.';
            case 401:
                return 'La sesión venció. Recargue la página para iniciar sesión de nuevo.';
            case 403:
                return `Su usuario no tiene permiso para ${accion}. Solicite el permiso al administrador.`;
            case 404:
                return 'El registro ya no existe. Actualice el listado.';
            case 409:
                return mensajeConflicto;
            case 400:
            case 422:
                return 'El servidor rechazó los datos. Revise la información e intente de nuevo.';
            default:
                if (fallo.status >= 500) {
                    return 'El servidor tuvo un problema. Intente de nuevo en unos minutos.';
                }
        }
    }

    return `No fue posible ${accion}. Intente de nuevo.`;
}
