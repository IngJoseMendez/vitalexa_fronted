// src/utils/saleType.js
// Tipo de venta de un pedido / factura (backend: SaleType). Define el plazo de pago:
// - CREDITO: el cliente tiene 30 días desde la fecha de la factura (por defecto).
// - CONTADO: paga al recibir; la factura vence el mismo día.
// La mora de cada factura la calcula el backend (dueDate y daysOverdue en la cartera).

export const SALE_TYPE = Object.freeze({
    CREDITO: 'CREDITO',
    CONTADO: 'CONTADO',
});

export const DEFAULT_SALE_TYPE = SALE_TYPE.CREDITO;

// Opciones del selector "Tipo de venta" al crear el pedido (crédito primero: es el predeterminado)
export const SALE_TYPE_OPTIONS = [
    { value: SALE_TYPE.CREDITO, title: 'Crédito', desc: 'Paga en 30 días', icon: 'event' },
    { value: SALE_TYPE.CONTADO, title: 'Contado', desc: 'Paga al recibir', icon: 'payments' },
];

// Sin dato (orden o backend anteriores) = crédito, igual que en el backend
export function isCashSale(saleType) {
    return saleType === SALE_TYPE.CONTADO;
}

export function saleTypeLabel(saleType) {
    return isCashSale(saleType) ? 'Contado' : 'Crédito';
}

// "2026-12-27" (LocalDate del backend) → "27/12/2026", sin pasar por Date: new Date("2026-12-27")
// es medianoche UTC y en Colombia se mostraría el día anterior.
export function formatDueDate(value) {
    const match = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(value || ''));
    if (!match) return '';
    return `${match[3]}/${match[2]}/${match[1]}`;
}

// ¿La fecha "YYYY-MM-DD" es hoy (día local del navegador, Colombia)?
export function isToday(value, now = new Date()) {
    const match = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(value || ''));
    if (!match) return false;
    return Number(match[1]) === now.getFullYear()
        && Number(match[2]) === now.getMonth() + 1
        && Number(match[3]) === now.getDate();
}

// Texto de los días de mora: "1 día de mora" / "12 días de mora"
export function overdueDaysLabel(days) {
    return `${days} ${days === 1 ? 'día' : 'días'} de mora`;
}
