import { Injectable } from '@angular/core';
import { HttpErrorResponse } from '@angular/common/http';

import type {
    CambioEstadoVehiculoDto,
    RegistroVehiculoDto,
    VehiculoDto
} from '../dto/vehiculo.dto';

import type {
    CambioDisponibilidadDto,
    ConductorDto,
    NuevoUsuarioAppDto,
    RegistroConductorDto,
    UsuarioCreadoDto
} from '../dto/conductor.dto';

/** Estados que la API v2 permite cambiar manualmente. */
export const ESTADOS_MANUALES_VEHICULO = ['disponible', 'mantenimiento', 'inactivo'] as const;
export const ESTADOS_MANUALES_CONDUCTOR = ['disponible', 'descanso', 'inactivo'] as const;

/**
 * Flota de prueba del caso académico (diseños 02 y 03).
 * Solo se usa cuando no hay dirección de API configurada.
 * Responde con los mismos códigos de error que la API v2.
 */
@Injectable({
    providedIn: 'root'
})
export class FlotaPruebaStore {

    private vehiculos: VehiculoDto[] = [
        vehiculo('veh-101', 'KLM-203', 'van', 'Kia', 'Carnival', 2021, 6, 29, 950, 40000, 'disponible'),
        vehiculo('veh-102', 'JTR-441', 'minibus', 'Mercedes-Benz', 'Sprinter', 2020, 16, 22, 1200, 55000, 'en_servicio'),
        vehiculo('veh-103', 'QAZ-118', 'sedan', 'Chevrolet', 'Onix', 2023, 4, 45, 700, 30000, 'disponible'),
        vehiculo('veh-104', 'HGT-762', 'van', 'Renault', 'Trafic', 2022, 8, 31, 900, 40000, 'disponible'),
        vehiculo('veh-105', 'MNB-554', 'suv', 'Toyota', 'Fortuner', 2021, 5, 27, 1050, 35000, 'en_servicio'),
        vehiculo('veh-106', 'KLA-452', 'van', 'Renault', 'Master', 2024, 15, 32.5, 850, 45000, 'disponible'),
    ];

    private conductores: ConductorDto[] = [
        conductor('con-001', 'Carlos Pérez', '79451236', 'C1', '2028-08-15', 'disponible'),
        conductor('con-002', 'Luis Herrera', '80123457', 'C2', '2027-04-03', 'asignado', 'veh-102'),
        conductor('con-003', 'Marta Ospina', '52487123', 'C1', '2027-01-21', 'disponible'),
        conductor('con-004', 'Jorge Castañeda', '1018456789', 'C2', '2026-12-10', 'descanso'),
        conductor('con-005', 'Andrea Villalba', '1032456781', 'C1', '2026-11-30', 'asignado', 'veh-105'),
        conductor('con-006', 'Ricardo Mejía', '79987654', 'C2', '2026-11-15', 'disponible'),
    ];

    private secuencia = 200;

    /** Usuarios de la app creados en la simulación: correo → tenant_user_id. */
    private usuarios = new Map<string, string>();

    // ---------- Vehículos ----------

    listarVehiculos(): VehiculoDto[] {
        return structuredClone(this.vehiculos);
    }

    registrarVehiculo(dto: RegistroVehiculoDto): VehiculoDto {

        this.validarPlacaUnica(dto.placa);

        const { ubicacion, ...datos } = dto;

        const nuevo: VehiculoDto = {
            ...datos,
            id: `veh-${++this.secuencia}`,
            fecha_creacion: new Date().toISOString(),
        };

        if (ubicacion != null) {
            nuevo.ubicacion = {
                ...ubicacion,
                recorded_at: ubicacion.recorded_at
                    ?? new Date().toISOString(),
                fuente: 'manual'
            };
        }

        this.vehiculos.push(nuevo);

        return structuredClone(nuevo);
    }

    actualizarVehiculo(
        id: string,
        dto: RegistroVehiculoDto
    ): VehiculoDto {

        const actual = this.buscarVehiculo(id);

        this.validarPlacaUnica(dto.placa, id);

        const { ubicacion, ...datos } = dto;

        Object.assign(actual, datos);

        if (ubicacion != null) {
            actual.ubicacion = {
                ...ubicacion,
                recorded_at: ubicacion.recorded_at
                    ?? new Date().toISOString(),
                fuente: 'manual'
            };
        }

        return structuredClone(actual);
    }

    cambiarEstadoVehiculo(id: string, cambio: CambioEstadoVehiculoDto): VehiculoDto {
        if (!(ESTADOS_MANUALES_VEHICULO as readonly string[]).includes(cambio.estado)) {
            throw errorHttp(400, 'invalid vehicle status request');
        }

        const actual = this.buscarVehiculo(id);
        actual.estado = cambio.estado;
        return structuredClone(actual);
    }

    // ---------- Conductores ----------

    listarConductores(): ConductorDto[] {
        return structuredClone(this.conductores).map(c => ({
            ...c,
            licencia_vigente: licenciaVigente(c.vencimiento_licencia),
        }));
    }

    registrarConductor(dto: RegistroConductorDto): ConductorDto {
        const { tenant_user_id, ...datos } = dto;

        const nuevo: ConductorDto = {
            ...datos,
            id: `con-${++this.secuencia}`,
            usuario_vinculado: this.usuarioExiste(tenant_user_id),
            fecha_creacion: new Date().toISOString(),
        };

        this.conductores.push(nuevo);
        return this.conVigencia(nuevo);
    }

    actualizarConductor(id: string, dto: RegistroConductorDto): ConductorDto {
        const actual = this.buscarConductor(id);
        const { tenant_user_id, ...datos } = dto;

        Object.assign(actual, datos);

        if (tenant_user_id) {
            actual.usuario_vinculado = this.usuarioExiste(tenant_user_id);
        }

        return this.conVigencia(actual);
    }

    /** Simula POST /auth/users: devuelve el tenant_user_id del usuario creado. */
    crearUsuarioApp(dto: NuevoUsuarioAppDto): UsuarioCreadoDto {
        const correo = dto.email.trim().toLowerCase();

        if (this.usuarios.has(correo)) {
            throw errorHttp(409, 'user already exists');
        }

        const tenantUserId = `usr-${++this.secuencia}`;
        this.usuarios.set(correo, tenantUserId);
        return { tenant_user_id: tenantUserId };
    }

    cambiarDisponibilidad(id: string, cambio: CambioDisponibilidadDto): ConductorDto {
        if (!(ESTADOS_MANUALES_CONDUCTOR as readonly string[]).includes(cambio.estado)) {
            throw errorHttp(400, 'invalid driver availability request');
        }

        const actual = this.buscarConductor(id);
        actual.estado = cambio.estado;
        return this.conVigencia(actual);
    }

    // ---------- Auxiliares ----------

    private buscarVehiculo(id: string): VehiculoDto {
        const v = this.vehiculos.find(x => x.id === id);
        if (!v) {
            throw errorHttp(404, 'vehicle not found');
        }
        return v;
    }

    private buscarConductor(id: string): ConductorDto {
        const c = this.conductores.find(x => x.id === id);
        if (!c) {
            throw errorHttp(404, 'driver not found');
        }
        return c;
    }

    private validarPlacaUnica(placa: string, exceptoId?: string): void {
        const repetida = this.vehiculos.some(v =>
            v.id !== exceptoId && v.placa.toUpperCase() === placa.toUpperCase()
        );

        if (repetida) {
            throw errorHttp(409, 'vehicle plate already exists for tenant');
        }
    }

    private usuarioExiste(tenantUserId?: string): boolean {
        return !!tenantUserId && [...this.usuarios.values()].includes(tenantUserId);
    }

    private conVigencia(c: ConductorDto): ConductorDto {
        return { ...structuredClone(c), licencia_vigente: licenciaVigente(c.vencimiento_licencia) };
    }
}

function vehiculo(
    id: string, placa: string, tipo: string, marca: string, modelo: string,
    anio: number, puestos: number, rendimiento: number, costoKm: number,
    despacho: number, estado: VehiculoDto['estado']
): VehiculoDto {
    return {
        id, placa, tipo, marca, modelo,
        anio_modelo: anio,
        capacidad_pasajeros: puestos,
        rendimiento_km_gal: rendimiento,
        costo_por_km: costoKm,
        costo_despacho: despacho,
        estado,
        fecha_creacion: '2026-11-01T08:00:00-05:00',
    };
}

function conductor(
    id: string, nombre: string, identificacion: string, categoria: string,
    vencimiento: string, estado: ConductorDto['estado'], vehiculoId?: string
): ConductorDto {
    return {
        id,
        nombre_completo: nombre,
        numero_identificacion: identificacion,
        telefono: '300' + identificacion.slice(-7),
        numero_licencia: 'LIC-' + identificacion,
        categoria_licencia: categoria,
        vencimiento_licencia: vencimiento,
        viatico_diario: 60000,
        estado,
        usuario_vinculado: false,
        fecha_creacion: '2026-11-01T08:00:00-05:00',
        ...(vehiculoId ? { vehiculo_asignado_id: vehiculoId } : {}),
    };
}

function licenciaVigente(vencimiento?: string): boolean {
    if (!vencimiento) {
        return false;
    }
    const hoy = new Date();
    const hoyIso = `${hoy.getFullYear()}-${String(hoy.getMonth() + 1).padStart(2, '0')}-${String(hoy.getDate()).padStart(2, '0')}`;
    return vencimiento >= hoyIso;
}

function errorHttp(status: number, message: string): HttpErrorResponse {
    return new HttpErrorResponse({
        status,
        error: { errors: [{ message }] },
    });
}
