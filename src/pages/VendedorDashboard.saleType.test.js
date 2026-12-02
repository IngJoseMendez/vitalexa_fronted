import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import VendedorDashboard from './VendedorDashboard';
import apiClient from '../api/client';
import vendedorInitService from '../api/vendedorInitService';

// Tipo de venta al crear el pedido: Crédito viene marcado (también en el carrito del celular) y
// la vendedora puede cambiar a Contado. Se envía en saleType y, tras registrar la venta, la
// siguiente vuelve a Crédito.

jest.mock('../api/client', () => ({ __esModule: true, default: { get: jest.fn(), post: jest.fn(), put: jest.fn() } }));
jest.mock('../api/vendedorInitService', () => ({
  __esModule: true,
  default: { cargarDatosInicio: jest.fn(), invalidarCache: jest.fn() },
}));
const mockToast = { success: jest.fn(), error: jest.fn(), warning: jest.fn(), info: jest.fn() };
jest.mock('../components/ToastContainer', () => ({ useToast: () => mockToast }));
jest.mock('../services/NotificationService', () => ({
  __esModule: true,
  default: { connect: () => () => {} },
}));

beforeEach(() => {
  jest.spyOn(console, 'log').mockImplementation(() => {});
  Object.values(mockToast).forEach((fn) => fn.mockClear());
  localStorage.clear();
  vendedorInitService.cargarDatosInicio.mockResolvedValue({
    productos: [{ id: 'p1', nombre: 'Crema Facial', descripcion: '', precio: 1000, stock: 5 }],
    promociones: [],
    promocionesEspeciales: [],
  });
  apiClient.get.mockImplementation((url) => {
    if (url === '/vendedor/clients') return Promise.resolve({ data: [{ id: 'c1', nombre: 'Tienda Uno' }] });
    return Promise.resolve({ data: [] });
  });
  apiClient.post.mockResolvedValue({ data: { orders: [{ id: 'o-1', orderNumber: 101 }], wasSplit: false } });
});

afterEach(() => {
  console.log.mockRestore();
});

const fillCart = async () => {
  render(<VendedorDashboard />);
  await screen.findByText('Crema Facial');
  fireEvent.click(screen.getByRole('button', { name: /Agregar/ }));
  // Sin cliente para no depender del buscador (casilla del carrito de escritorio)
  fireEvent.click(screen.getAllByLabelText('Venta sin cliente (confirmo que estoy seguro)')[0]);
};

const finishSale = () => fireEvent.click(screen.getAllByRole('button', { name: /Finalizar Venta/ })[0]);

const radiosOf = (name) => screen.getAllByRole('radio', { name: new RegExp(name) });

test('Crédito viene marcado por defecto en los dos carritos (escritorio y celular)', async () => {
  await fillCart();
  const groups = screen.getAllByRole('radiogroup', { name: 'Tipo de venta' });
  expect(groups).toHaveLength(2);
  radiosOf('Crédito').forEach((radio) => expect(radio).toBeChecked());
  radiosOf('Contado').forEach((radio) => expect(radio).not.toBeChecked());
});

test('sin cambiar nada la venta se envía a crédito', async () => {
  await fillCart();
  finishSale();
  await waitFor(() => expect(apiClient.post).toHaveBeenCalledTimes(1));
  const [url, body] = apiClient.post.mock.calls[0];
  expect(url).toBe('/vendedor/orders');
  expect(body.saleType).toBe('CREDITO');
});

test('la vendedora escoge Contado: se envía CONTADO y la siguiente venta vuelve a Crédito', async () => {
  await fillCart();
  // Escoger en el carrito del celular también marca el de escritorio (mismo estado)
  fireEvent.click(radiosOf('Contado')[1]);
  radiosOf('Contado').forEach((radio) => expect(radio).toBeChecked());

  finishSale();
  await waitFor(() => expect(apiClient.post).toHaveBeenCalledTimes(1));
  expect(apiClient.post.mock.calls[0][1].saleType).toBe('CONTADO');

  await waitFor(() => radiosOf('Crédito').forEach((radio) => expect(radio).toBeChecked()));
});
