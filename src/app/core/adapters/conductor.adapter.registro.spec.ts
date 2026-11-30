import { conductorARegistroDto, conductorDesdeDto } from './conductor.adapter';

import type { ConductorDto } from '../dto/conductor.dto';

describe('Adaptador de Conductores · registro y respuesta de la API v2', () => {

    it('debe construir el cuerpo de POST/PUT /enterprise/drivers', () => {

        expect(conductorARegistroDto({
            nombreCompleto: ' Marta Ospina ',
            numeroIdentificacion: '52487123',
            telefono: '3104567812',
            numeroLicencia: 'LIC-52487123',
            categoriaLicencia: 'C2',
            vencimientoLicencia: '2028-05-10',
            viaticoDiario: 60000,
            estado: 'disponible'
        })).toEqual({
            nombre_completo: 'Marta Ospina',
            numero_identificacion: '52487123',
            telefono: '3104567812',
            numero_licencia: 'LIC-52487123',
            categoria_licencia: 'C2',
            vencimiento_licencia: '2028-05-10',
            viatico_diario: 60000,
            estado: 'disponible'
        });

    });

    it('debe leer la respuesta real de la API v2', () => {

        const dto: ConductorDto = {
            id: '40b739d6',
            usuario_vinculado: false,
            nombre_completo: 'Marta Ospina',
            numero_identificacion: '52487123',
            telefono: '3104567812',
            numero_licencia: 'LIC-52487123',
            categoria_licencia: 'C2',
            vencimiento_licencia: '2028-05-10',
            viatico_diario: 60000,
            estado: 'disponible',
            licencia_vigente: true,
            fecha_creacion: '2026-11-23T22:12:10.03183-05:00'
        };

        expect(conductorDesdeDto(dto)).toEqual({
            id: '40b739d6',
            usuarioVinculado: false,
            nombreCompleto: 'Marta Ospina',
            numeroIdentificacion: '52487123',
            telefono: '3104567812',
            numeroLicencia: 'LIC-52487123',
            categoriaLicencia: 'C2',
            vencimientoLicencia: '2028-05-10',
            viaticoDiario: 60000,
            estado: 'disponible',
            licenciaVigente: true,
            fechaCreacion: '2026-11-23T22:12:10.03183-05:00'
        });

    });

});
