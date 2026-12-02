import { render, screen, fireEvent, waitFor, within, act } from '@testing-library/react';
import ProductsPanel from './ProductsPanel';
import client from '../api/client';
import { tagService } from '../api/tagService';

// "Eliminar" antes solo desactivaba: el producto seguía en la lista (y en Stock Real) y parecía que
// no pasaba nada. Ahora el backend ya no lo trae en la lista; la pestaña "Eliminados" los pide
// aparte y permite restaurarlos (vuelven inactivos).

jest.mock('../api/client', () => ({
    __esModule: true,
    default: { get: jest.fn(), post: jest.fn(), put: jest.fn(), patch: jest.fn(), delete: jest.fn() },
}));
jest.mock('../api/tagService', () => ({ __esModule: true, tagService: { getAll: jest.fn() } }));
const mockToast = { success: jest.fn(), error: jest.fn(), warning: jest.fn(), info: jest.fn() };
jest.mock('./ToastContainer', () => ({ useToast: () => mockToast }));
const mockConfirm = jest.fn(() => Promise.resolve(true));
jest.mock('./ConfirmDialog', () => ({ useConfirm: () => mockConfirm }));
jest.mock('./modals/ProductFormModal', () => () => null);
jest.mock('./modals/StockArrivalModal', () => () => null);
jest.mock('./modals/PhysicalCountModal', () => () => null);

const product = (id, nombre, active = true) => ({
    id, nombre, descripcion: '', precio: 1000, stock: 50, active, reorderPoint: 1, createdAt: '2026-01-10T10:00:00',
});

let listed;
let deleted;

beforeEach(() => {
    // CRA usa resetMocks: la implementación se vuelve a poner en cada prueba
    mockConfirm.mockImplementation(() => Promise.resolve(true));
    localStorage.clear();
    localStorage.setItem('username', 'admin1');
    window.URL.createObjectURL = jest.fn(() => 'blob:x');
    listed = [product('p1', 'Aceite'), product('p2', 'Zinc')];
    deleted = [product('p9', 'Crema Vieja', false)];
    tagService.getAll.mockResolvedValue({ data: [] });
    client.get.mockImplementation((url) => {
        if (url === '/admin/products/deleted') return Promise.resolve({ data: deleted });
        return Promise.resolve({ data: listed });
    });
});

const statusBtn = (name) => within(screen.getByRole('group', { name: 'Estado de los productos' }))
    .getByRole('button', { name });

test('eliminar avisa qué pasa y el producto sale de la lista', async () => {
    client.delete.mockImplementation(() => {
        listed = listed.filter((p) => p.id !== 'p2'); // el backend ya no lo lista
        return Promise.resolve({ data: new Blob(['pdf']) });
    });
    render(<ProductsPanel />);
    await screen.findByText('Zinc');

    const zincCard = screen.getByText('Zinc').closest('article');
    fireEvent.click(within(zincCard).getByRole('button', { name: 'Eliminar' }));

    await waitFor(() => expect(client.delete).toHaveBeenCalledWith('/admin/products/p2', { responseType: 'blob' }));
    expect(mockConfirm.mock.calls[0][0].message).toMatch(/Stock Real/);
    await waitFor(() => expect(screen.queryByText('Zinc')).not.toBeInTheDocument());
    expect(screen.getByText('Aceite')).toBeInTheDocument();
});

test('la pestaña Eliminados muestra los eliminados y Restaurar los devuelve a la lista', async () => {
    client.post.mockImplementation((url) => {
        if (url === '/admin/products/p9/restore') {
            listed = [...listed, product('p9', 'Crema Vieja', false)];
            deleted = [];
            return Promise.resolve({ data: {} });
        }
        return Promise.reject(new Error('unexpected ' + url));
    });
    render(<ProductsPanel />);
    await screen.findByText('Aceite');
    // Al montar NO se piden los eliminados
    expect(client.get.mock.calls.some(([url]) => url === '/admin/products/deleted')).toBe(false);

    fireEvent.click(statusBtn('Eliminados'));
    await screen.findByText('Crema Vieja');
    expect(screen.queryByText('Aceite')).not.toBeInTheDocument();
    expect(screen.getByText('ELIMINADO')).toBeInTheDocument();
    // En Eliminados no se edita, ni se activa, ni se vuelve a eliminar
    const card = screen.getByText('Crema Vieja').closest('article');
    expect(within(card).queryByRole('button', { name: 'Eliminar' })).not.toBeInTheDocument();
    expect(within(card).queryByRole('checkbox')).not.toBeInTheDocument();

    fireEvent.click(within(card).getByRole('button', { name: 'Restaurar Crema Vieja' }));
    await waitFor(() => expect(client.post).toHaveBeenCalledWith('/admin/products/p9/restore'));
    await screen.findByText('No hay productos eliminados.');

    // Vuelve a la lista normal como inactivo
    fireEvent.click(statusBtn('Inactivos'));
    await screen.findByText('Crema Vieja');
    await act(async () => {});
});
