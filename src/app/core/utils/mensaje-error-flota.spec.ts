import { HttpErrorResponse } from '@angular/common/http';

import { mensajeErrorFlota } from './mensaje-error-flota';

describe('Mensajes de error de la flota', () => {

    const error = (status: number) => new HttpErrorResponse({ status });

    it('debe explicar la falta de permisos (403 fleet.write)', () => {
        expect(mensajeErrorFlota(error(403), 'registrar vehículos'))
            .toBe('Su usuario no tiene permiso para registrar vehículos. Solicite el permiso al administrador.');
    });

    it('debe usar el mensaje de conflicto de la pantalla (409 placa repetida)', () => {
        expect(mensajeErrorFlota(error(409), 'registrar vehículos', 'Placa repetida.'))
            .toBe('Placa repetida.');
    });

    it('debe distinguir datos rechazados, conexión y fallas del servidor', () => {
        expect(mensajeErrorFlota(error(400), 'x')).toContain('rechazó los datos');
        expect(mensajeErrorFlota(error(0), 'x')).toContain('No se pudo conectar');
        expect(mensajeErrorFlota(error(502), 'x')).toContain('El servidor tuvo un problema');
    });

    it('debe dar un mensaje general para errores desconocidos', () => {
        expect(mensajeErrorFlota(new Error('x'), 'consultar la flota'))
            .toBe('No fue posible consultar la flota. Intente de nuevo.');
    });

});
