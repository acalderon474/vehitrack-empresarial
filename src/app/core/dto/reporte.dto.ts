
/**
 * VEHITRACK EMPRESARIAL
 * Contrato VT-015 — Reportes de rentabilidad.
 *
 * Basado en las columnas I, J y K
 * de la matriz aprobada por Luis.
 */

/**
 * Parámetros de consulta del reporte.
 * Fechas en formato YYYY-MM-DD.
 */
export interface FiltrosReporteDto {
    desde: string;
    hasta: string;

    vehiculo_id?: string;
    conductor_id?: string;
}

/**
 * Resumen económico del período consultado.
 * Valores monetarios expresados en COP.
 */
export interface ResumenRentabilidadDto {
    tarifa_total: number;
    costo_estimado_total: number;
    costo_real_total: number;
    desviacion: number;

    /** La API v2 también devuelve los márgenes totales. */
    margen_estimado_total?: number;
    margen_real_total?: number;
}

/**
 * Resultado económico de un recorrido.
 * Campos validados contra la respuesta real de la API v2:
 * la API no envía "codigo"; se identifica por solicitud_id.
 */
export interface RecorridoRentabilidadDto {
    codigo?: string;
    solicitud_id?: string;
    placa: string;

    vehiculo_id?: string;
    conductor_id?: string;
    conductor?: string;

    tarifa_pactada?: number;
    costo_estimado?: number;
    costo_real?: number;
    desviacion_costos?: number;

    margen_estimado: number;
    margen_real: number;

    fecha_cierre?: string;
}

/**
 * Respuesta del endpoint VT-015.
 * La API v2 la entrega paginada (total, pagina, limite).
 */
export interface ReporteRentabilidadDto {
    resumen: ResumenRentabilidadDto;
    recorridos: RecorridoRentabilidadDto[];

    total?: number;
    pagina?: number;
    limite?: number;
}
