// src/components/SaleTypeChoice.js
// Selector "Tipo de venta" (Crédito / Contado) del carrito al crear el pedido.
// Crédito viene marcado por defecto; contado vence el mismo día de la factura.
import React from 'react';
import { SALE_TYPE_OPTIONS } from '../utils/saleType';
import './SaleTypeChoice.css';

export default function SaleTypeChoice({ value, onChange, name, disabled = false }) {
    const labelId = `${name}-label`;
    return (
        <div className="ui-field vd-field sale-type-field">
            <span id={labelId} className="ui-label vd-label sale-type-label">
                <span className="material-icons-round" aria-hidden="true">request_quote</span>
                Tipo de venta
            </span>
            <div className="ui-choice-grid sale-type-choice" role="radiogroup" aria-labelledby={labelId}>
                {SALE_TYPE_OPTIONS.map(option => {
                    const selected = value === option.value;
                    return (
                        <label
                            key={option.value}
                            className={`ui-choice ui-choice--compact${selected ? ' is-selected' : ''}${disabled ? ' is-disabled' : ''}`}
                        >
                            <input
                                type="radio"
                                name={name}
                                value={option.value}
                                checked={selected}
                                disabled={disabled}
                                onChange={() => onChange(option.value)}
                            />
                            <span className="material-icons-round ui-choice-icon" aria-hidden="true">{option.icon}</span>
                            <span className="ui-choice-text">
                                <span className="ui-choice-title">{option.title}</span>
                                <span className="ui-choice-desc">{option.desc}</span>
                            </span>
                        </label>
                    );
                })}
            </div>
        </div>
    );
}
