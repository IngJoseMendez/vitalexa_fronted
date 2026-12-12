import client from './client';

// Apartado "Vendedoras" (admin y dueño): desactivar a la que deja de trabajar y volver a activarla
const vendedorAdminService = {
    // [{ id, username, active, clientCount }], activas primero
    getAll: () => client.get('/admin/vendedores'),

    /**
     * Desactiva la vendedora: ya no entra a la app.
     * @param {string} id
     * @param {{ transferClientsTo: string|null, transferInvoicesFrom: string|null }} body
     *   transferClientsTo: a qué vendedora pasan sus clientes (obligatorio si tiene clientes)
     *   transferInvoicesFrom: "YYYY-MM-DD"; sus facturas desde ese día pasan a quien ahora tiene
     *   cada cliente
     * Responde { username, clientsMoved, invoicesMoved, invoicesKept }
     */
    deactivate: (id, body) => client.post(`/admin/vendedores/${id}/deactivate`, body),

    activate: (id) => client.post(`/admin/vendedores/${id}/activate`),
};

export default vendedorAdminService;
