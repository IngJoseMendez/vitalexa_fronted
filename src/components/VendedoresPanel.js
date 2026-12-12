// src/components/VendedoresPanel.js
// Apartado "Vendedoras" (admin y dueño). Desactivar a la que deja de trabajar: ya no entra a la
// app (su sesión abierta también se cierra). Al desactivarla, sus clientes pasan a otra vendedora
// y, si se marca, sus facturas desde una fecha pasan a la vendedora que ahora tiene cada cliente
// (así salen en su reporte y no en el de la que se fue). Las facturas anteriores siguen siendo suyas.
import { useCallback, useEffect, useState } from 'react';
import vendedorAdminService from '../api/vendedorAdminService';
import { useToast } from './ToastContainer';
import { useConfirm } from './ConfirmDialog';

const plural = (n, singular, pluralForm) => `${n} ${n === 1 ? singular : pluralForm}`;

// Primer día del mes anterior, "YYYY-MM-DD" en hora local (sin toISOString: en Colombia
// correría la fecha un día)
export function firstDayOfPreviousMonth(now = new Date()) {
    const d = new Date(now.getFullYear(), now.getMonth() - 1, 1);
    const mm = String(d.getMonth() + 1).padStart(2, '0');
    return `${d.getFullYear()}-${mm}-01`;
}

// "2026-11-01" → "01/11/2026"
const formatDate = (value) => {
    const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value || '');
    return m ? `${m[3]}/${m[2]}/${m[1]}` : value;
};

export function deactivationSummary(result, destinoNombre) {
    const parts = [`${result.username} quedó desactivada: ya no puede entrar a la app.`];
    if (result.clientsMoved > 0) {
        parts.push(`${plural(result.clientsMoved, 'cliente pasó', 'clientes pasaron')} a ${destinoNombre}.`);
    }
    if (result.invoicesMoved > 0) {
        parts.push(`${plural(result.invoicesMoved, 'factura pasó', 'facturas pasaron')} a la vendedora de cada cliente.`);
    }
    if (result.invoicesKept > 0) {
        parts.push(`${plural(result.invoicesKept, 'venta sin cliente se quedó', 'ventas sin cliente se quedaron')} con ella.`);
    }
    return parts.join(' ');
}

function DeactivateModal({ vendedora, otherActive, onClose, onDone }) {
    const toast = useToast();
    const [clientsTo, setClientsTo] = useState('');
    const [moveInvoices, setMoveInvoices] = useState(false);
    const [fromDate, setFromDate] = useState(firstDayOfPreviousMonth());
    const [saving, setSaving] = useState(false);

    const hasClients = vendedora.clientCount > 0;
    const missingDestino = hasClients && !clientsTo;
    const missingDate = moveInvoices && !fromDate;

    const handleConfirm = async () => {
        if (missingDestino || missingDate || saving) return;
        setSaving(true);
        try {
            const res = await vendedorAdminService.deactivate(vendedora.id, {
                transferClientsTo: hasClients ? clientsTo : null,
                transferInvoicesFrom: moveInvoices ? fromDate : null,
            });
            const destino = otherActive.find((v) => v.id === clientsTo)?.username || '';
            toast.success(deactivationSummary(res.data, destino));
            onDone();
        } catch (error) {
            toast.error(error.response?.data?.message || 'No se pudo desactivar la vendedora');
            setSaving(false);
        }
    };

    return (
        <div className="ui-modal-overlay">
            <div
                className="ui-modal ui-modal--md"
                role="dialog"
                aria-modal="true"
                aria-labelledby="deactivate-vendedora-title"
                onClick={(e) => e.stopPropagation()}
            >
                <div className="ui-modal-header">
                    <span className="ui-modal-icon ui-modal-icon--danger" aria-hidden="true">
                        <span className="material-icons-round">person_off</span>
                    </span>
                    <div className="ui-modal-heading">
                        <h3 id="deactivate-vendedora-title" className="ui-modal-title">
                            Desactivar a {vendedora.username}
                        </h3>
                    </div>
                    <button type="button" className="ui-icon-btn" onClick={onClose} disabled={saving} aria-label="Cerrar">
                        <span className="material-icons-round" aria-hidden="true">close</span>
                    </button>
                </div>

                <div className="ui-modal-body ui-modal-body--plain ui-stack">
                    <div className="ui-alert ui-alert--warning">
                        <span className="material-icons-round" aria-hidden="true">lock</span>
                        <p>
                            Ya no podrá entrar a la app (si la tiene abierta, se le cierra). Sus ventas
                            y su historial se conservan, y la puedes volver a activar.
                        </p>
                    </div>

                    {hasClients ? (
                        <div className="ui-field">
                            <label htmlFor="deactivate-clients-to" className="ui-label">
                                Sus {plural(vendedora.clientCount, 'cliente pasa', 'clientes pasan')} a{' '}
                                <span className="ui-required">*</span>
                            </label>
                            <select
                                id="deactivate-clients-to"
                                className="ui-select"
                                value={clientsTo}
                                onChange={(e) => setClientsTo(e.target.value)}
                                disabled={saving}
                            >
                                <option value="">Escoge una vendedora…</option>
                                {otherActive.map((v) => (
                                    <option key={v.id} value={v.id}>{v.username}</option>
                                ))}
                            </select>
                        </div>
                    ) : (
                        <p className="ui-help">No tiene clientes a su nombre.</p>
                    )}

                    <label className="ui-checkbox">
                        <input
                            type="checkbox"
                            checked={moveInvoices}
                            onChange={(e) => setMoveInvoices(e.target.checked)}
                            disabled={saving}
                        />
                        Pasar también sus facturas a la vendedora que ahora tiene cada cliente
                    </label>

                    {moveInvoices && (
                        <div className="ui-field">
                            <label htmlFor="deactivate-invoices-from" className="ui-label">
                                Facturas desde <span className="ui-required">*</span>
                            </label>
                            <input
                                id="deactivate-invoices-from"
                                type="date"
                                className="ui-input"
                                value={fromDate}
                                onChange={(e) => setFromDate(e.target.value)}
                                disabled={saving}
                            />
                            <p className="ui-help">
                                Las facturas desde el {formatDate(fromDate) || '…'} salen en el reporte de la
                                vendedora que ahora tiene cada cliente, y ya no en el de {vendedora.username}.
                                Las anteriores siguen siendo de {vendedora.username}. Las ventas sin cliente
                                se quedan con ella.
                            </p>
                        </div>
                    )}
                </div>

                <div className="ui-modal-footer">
                    <button type="button" className="ui-btn ui-btn--secondary" onClick={onClose} disabled={saving}>
                        Cancelar
                    </button>
                    <button
                        type="button"
                        className="ui-btn ui-btn--danger"
                        onClick={handleConfirm}
                        disabled={saving || missingDestino || missingDate}
                    >
                        {saving && <span className="ui-spinner" aria-hidden="true" />}
                        {saving ? 'Desactivando…' : 'Desactivar'}
                    </button>
                </div>
            </div>
        </div>
    );
}

export default function VendedoresPanel() {
    const toast = useToast();
    const confirm = useConfirm();
    const [vendedoras, setVendedoras] = useState([]);
    const [loading, setLoading] = useState(true);
    const [toDeactivate, setToDeactivate] = useState(null);

    const load = useCallback(async () => {
        try {
            const res = await vendedorAdminService.getAll();
            setVendedoras(res.data || []);
        } catch (error) {
            toast.error('No se pudieron cargar las vendedoras');
        } finally {
            setLoading(false);
        }
    }, [toast]);

    useEffect(() => {
        load();
    }, [load]);

    const handleActivate = async (v) => {
        const ok = await confirm({
            title: `Activar a ${v.username}`,
            message: `${v.username} podrá entrar otra vez a la app. Los clientes y facturas que pasaron a otras vendedoras no vuelven solos.`,
            confirmText: 'Activar',
        });
        if (!ok) return;
        try {
            await vendedorAdminService.activate(v.id);
            toast.success(`${v.username} está activa otra vez`);
            load();
        } catch (error) {
            toast.error(error.response?.data?.message || 'No se pudo activar la vendedora');
        }
    };

    const otherActive = toDeactivate
        ? vendedoras.filter((v) => v.active && v.id !== toDeactivate.id)
        : [];

    return (
        <div className="vendedoras-panel">
            <header className="ui-page-header">
                <div className="ui-page-heading">
                    <h2 className="ui-page-title">
                        <span className="material-icons-round" aria-hidden="true">badge</span>
                        Vendedoras
                    </h2>
                    <p className="ui-page-desc">
                        Desactiva a la vendedora que ya no trabaja: no podrá entrar a la app y sus clientes
                        pasan a otra. Sus ventas y su historial se conservan.
                    </p>
                </div>
            </header>

            {loading ? (
                <div className="ui-loading" role="status">
                    <span className="ui-spinner" aria-hidden="true" />
                    Cargando...
                </div>
            ) : vendedoras.length === 0 ? (
                <div className="ui-empty">
                    <p className="ui-empty-title">No hay vendedoras.</p>
                </div>
            ) : (
                <div className="ui-card ui-card--flush">
                    <div className="ui-table-wrap">
                        <table className="ui-table">
                            <thead>
                                <tr>
                                    <th scope="col">Vendedora</th>
                                    <th scope="col">Clientes</th>
                                    <th scope="col">Estado</th>
                                    <th scope="col"><span className="ui-sr-only">Acciones</span></th>
                                </tr>
                            </thead>
                            <tbody>
                                {vendedoras.map((v) => (
                                    <tr key={v.id}>
                                        <td>{v.username}</td>
                                        <td className="ui-num">{v.clientCount}</td>
                                        <td>
                                            <span className={`ui-badge ${v.active ? 'ui-badge--success' : 'ui-badge--neutral'}`}>
                                                {v.active ? 'Activa' : 'Desactivada'}
                                            </span>
                                        </td>
                                        <td>
                                            {v.active ? (
                                                <button
                                                    type="button"
                                                    className="ui-btn ui-btn--danger-ghost ui-btn--sm"
                                                    onClick={() => setToDeactivate(v)}
                                                    aria-label={`Desactivar a ${v.username}`}
                                                >
                                                    <span className="material-icons-round" aria-hidden="true">person_off</span>
                                                    Desactivar
                                                </button>
                                            ) : (
                                                <button
                                                    type="button"
                                                    className="ui-btn ui-btn--secondary ui-btn--sm"
                                                    onClick={() => handleActivate(v)}
                                                    aria-label={`Activar a ${v.username}`}
                                                >
                                                    <span className="material-icons-round" aria-hidden="true">person</span>
                                                    Activar
                                                </button>
                                            )}
                                        </td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                </div>
            )}

            {toDeactivate && (
                <DeactivateModal
                    vendedora={toDeactivate}
                    otherActive={otherActive}
                    onClose={() => setToDeactivate(null)}
                    onDone={() => {
                        setToDeactivate(null);
                        load();
                    }}
                />
            )}
        </div>
    );
}
