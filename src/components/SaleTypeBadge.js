// src/components/SaleTypeBadge.js
// Badge del tipo de venta de un pedido / factura. En las listas de pedidos solo se marca
// "Contado" (el crédito es lo normal y no hace falta repetirlo en cada tarjeta); con
// showCredit también se muestra "Crédito" (detalle de cartera).
import React from 'react';
import { isCashSale } from '../utils/saleType';

export default function SaleTypeBadge({ saleType, showCredit = false, className = '' }) {
    const cash = isCashSale(saleType);
    if (!cash && !showCredit) return null;
    return (
        <span
            className={`ui-badge ${cash ? 'ui-badge--primary' : 'ui-badge--neutral'} ${className}`.trim()}
            title={cash ? 'Venta de contado: vence el mismo día de la factura' : 'Venta a crédito: 30 días de plazo'}
        >
            <span className="material-icons-round" aria-hidden="true">{cash ? 'payments' : 'event'}</span>
            {cash ? 'Contado' : 'Crédito'}
        </span>
    );
}
