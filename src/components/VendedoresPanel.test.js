import { render, screen, fireEvent, waitFor, within } from '@testing-library/react';
import VendedoresPanel, { firstDayOfPreviousMonth, deactivationSummary } from './VendedoresPanel';
import client from '../api/client';

// Apartado "Vendedoras": desactivar a la que ya no trabaja (caso real: MercyMaestre, cuyos
// clientes ya se habían pasado a mano a ArnoldVentas) y volver a activarla.

jest.mock('../api/client', () => ({
    __esModule: true,
    default: { get: jest.fn(), post: jest.fn() },
}));
const mockToast = { success: jest.fn(), error: jest.fn(), warning: jest.fn(), info: jest.fn() };
jest.mock('./ToastContainer', () => ({ useToast: () => mockToast }));
const mockConfirm = jest.fn();
jest.mock('./ConfirmDialog', () => ({ useConfirm: () => mockConfirm }));

let vendedoras;

beforeEach(() => {
    // CRA usa resetMocks: las implementaciones se ponen en cada prueba
    mockConfirm.mockImplementation(() => Promise.resolve(true));
    vendedoras = [
        { id: 'arnold', username: 'ArnoldVentas', active: true, clientCount: 25 },
        { id: 'nina', username: 'NinaTorres', active: true, clientCount: 40 },
        { id: 'mercy', username: 'MercyMaestre', active: true, clientCount: 0 },
        { id: 'vieja', username: 'Antigua', active: false, clientCount: 0 },
    ];
    client.get.mockImplementation(() => Promise.resolve({ data: vendedoras }));
});

const row = (name) => screen.getByText(name, { selector: 'td' }).closest('tr');

test('lista las vendedoras con sus clientes y su estado', async () => {
    render(<VendedoresPanel />);
    await screen.findByText('MercyMaestre');

    expect(client.get).toHaveBeenCalledWith('/admin/vendedores');
    expect(within(row('ArnoldVentas')).getByText('25')).toBeInTheDocument();
    expect(within(row('ArnoldVentas')).getByText('Activa')).toBeInTheDocument();
    expect(within(row('Antigua')).getByText('Desactivada')).toBeInTheDocument();
    expect(within(row('Antigua')).getByRole('button', { name: 'Activar a Antigua' })).toBeInTheDocument();
});

test('caso Mercy: sin clientes, desactivarla pasando sus facturas desde noviembre', async () => {
    client.post.mockResolvedValue({ data: { username: 'MercyMaestre', clientsMoved: 0, invoicesMoved: 37, invoicesKept: 2 } });
    render(<VendedoresPanel />);
    fireEvent.click(await screen.findByRole('button', { name: 'Desactivar a MercyMaestre' }));

    const dialog = screen.getByRole('dialog', { name: 'Desactivar a MercyMaestre' });
    expect(within(dialog).getByText('No tiene clientes a su nombre.')).toBeInTheDocument();
    expect(within(dialog).queryByLabelText('Facturas desde *')).not.toBeInTheDocument();

    fireEvent.click(within(dialog).getByLabelText(/Pasar también sus facturas/));
    const desde = within(dialog).getByLabelText(/Facturas desde/);
    expect(desde).toHaveValue(firstDayOfPreviousMonth());
    fireEvent.change(desde, { target: { value: '2026-11-01' } });
    expect(within(dialog).getByText(/Las facturas desde el 01\/11\/2026/)).toBeInTheDocument();

    fireEvent.click(within(dialog).getByRole('button', { name: 'Desactivar' }));

    await waitFor(() => expect(client.post).toHaveBeenCalledWith('/admin/vendedores/mercy/deactivate', {
        transferClientsTo: null,
        transferInvoicesFrom: '2026-11-01',
    }));
    await waitFor(() => expect(mockToast.success).toHaveBeenCalled());
    const message = mockToast.success.mock.calls[0][0];
    expect(message).toMatch(/MercyMaestre quedó desactivada/);
    expect(message).toMatch(/37 facturas pasaron a la vendedora de cada cliente/);
    expect(message).toMatch(/2 ventas sin cliente se quedaron con ella/);
    // Se cierra y recarga la lista
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
    expect(client.get).toHaveBeenCalledTimes(2);
});

test('con clientes: hay que escoger a qué vendedora activa pasan (ni ella ni las desactivadas)', async () => {
    client.post.mockResolvedValue({ data: { username: 'NinaTorres', clientsMoved: 40, invoicesMoved: 0, invoicesKept: 0 } });
    render(<VendedoresPanel />);
    fireEvent.click(await screen.findByRole('button', { name: 'Desactivar a NinaTorres' }));

    const dialog = screen.getByRole('dialog');
    const destino = within(dialog).getByLabelText(/Sus 40 clientes pasan a/);
    const options = within(destino).getAllByRole('option').map((o) => o.textContent);
    expect(options).toEqual(['Escoge una vendedora…', 'ArnoldVentas', 'MercyMaestre']);

    const confirmar = within(dialog).getByRole('button', { name: 'Desactivar' });
    expect(confirmar).toBeDisabled();
    fireEvent.change(destino, { target: { value: 'arnold' } });
    expect(confirmar).toBeEnabled();
    fireEvent.click(confirmar);

    await waitFor(() => expect(client.post).toHaveBeenCalledWith('/admin/vendedores/nina/deactivate', {
        transferClientsTo: 'arnold',
        transferInvoicesFrom: null,
    }));
    await waitFor(() => expect(mockToast.success).toHaveBeenCalledWith(
        'NinaTorres quedó desactivada: ya no puede entrar a la app. 40 clientes pasaron a ArnoldVentas.'));
});

test('si el backend rechaza, muestra su mensaje y el diálogo sigue abierto', async () => {
    client.post.mockRejectedValue({ response: { data: { message: 'ArnoldVentas está desactivada. Escoge otra vendedora.' } } });
    render(<VendedoresPanel />);
    fireEvent.click(await screen.findByRole('button', { name: 'Desactivar a MercyMaestre' }));
    fireEvent.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Desactivar' }));

    await waitFor(() => expect(mockToast.error).toHaveBeenCalledWith('ArnoldVentas está desactivada. Escoge otra vendedora.'));
    expect(screen.getByRole('dialog')).toBeInTheDocument();
    expect(within(screen.getByRole('dialog')).getByRole('button', { name: 'Desactivar' })).toBeEnabled();
});

test('activar de nuevo pide confirmación y llama al backend', async () => {
    client.post.mockResolvedValue({ data: {} });
    render(<VendedoresPanel />);
    fireEvent.click(await screen.findByRole('button', { name: 'Activar a Antigua' }));

    await waitFor(() => expect(client.post).toHaveBeenCalledWith('/admin/vendedores/vieja/activate'));
    expect(mockConfirm.mock.calls[0][0].message).toMatch(/podrá entrar otra vez/);
    await waitFor(() => expect(mockToast.success).toHaveBeenCalledWith('Antigua está activa otra vez'));
});

test('no activa si se cancela la confirmación', async () => {
    mockConfirm.mockImplementation(() => Promise.resolve(false));
    render(<VendedoresPanel />);
    fireEvent.click(await screen.findByRole('button', { name: 'Activar a Antigua' }));
    await waitFor(() => expect(mockConfirm).toHaveBeenCalled());
    expect(client.post).not.toHaveBeenCalled();
});

test('primer día del mes anterior, en hora local (también en enero)', () => {
    expect(firstDayOfPreviousMonth(new Date(2026, 11, 12))).toBe('2026-11-01');
    expect(firstDayOfPreviousMonth(new Date(2027, 0, 3))).toBe('2026-12-01');
});

test('el resumen usa singular cuando es una sola', () => {
    expect(deactivationSummary({ username: 'X', clientsMoved: 1, invoicesMoved: 1, invoicesKept: 1 }, 'Y'))
        .toBe('X quedó desactivada: ya no puede entrar a la app. 1 cliente pasó a Y. 1 factura pasó a la vendedora de cada cliente. 1 venta sin cliente se quedó con ella.');
});
