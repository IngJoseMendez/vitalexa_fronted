import { render, screen, fireEvent, within } from '@testing-library/react';
import BalancesPage from './BalancesPage';
import balanceService from '../api/balanceService';
import clientApi from '../api/client';

// Saldos: la mora es POR FACTURA. Cada factura muestra si es Crédito o Contado y, mientras
// debe, cuándo vence o desde cuándo está vencida con sus días de mora (los calcula el backend).

jest.mock('../api/balanceService', () => ({
  __esModule: true,
  default: { getAllBalances: jest.fn(), getClientBalance: jest.fn(), exportToExcel: jest.fn() },
}));
jest.mock('../api/client', () => ({ __esModule: true, default: { get: jest.fn() } }));
const mockToast = { error: jest.fn(), success: jest.fn(), warning: jest.fn(), info: jest.fn() };
jest.mock('../components/ToastContainer', () => ({ useToast: () => mockToast }));
jest.mock('../components/ConfirmDialog', () => ({ useConfirm: () => jest.fn(() => Promise.resolve(true)) }));
jest.mock('../components/modals/PaymentHistoryModal', () => ({
  __esModule: true,
  PaymentHistoryModal: () => <div role="dialog" aria-label="Historial de pagos" />,
}));
jest.mock('../components/modals/OrderManagementModal', () => ({
  __esModule: true,
  OrderDetailModal: () => <div role="dialog" aria-label="Detalle de la orden" />,
  PaymentFormModal: () => <div role="dialog" aria-label="Registrar pago" />,
}));

const creditoEnPlazo = {
  id: 'o-1', orderId: 'o-1', invoiceNumber: 1500, fecha: '2026-11-27T10:00:00', total: 60000,
  discountedTotal: 60000, paidAmount: 0, pendingAmount: 60000,
  saleType: 'CREDITO', dueDate: '2026-12-27', daysOverdue: 0,
};
const contadoVencido = {
  id: 'o-2', orderId: 'o-2', invoiceNumber: 1501, fecha: '2026-11-27T11:00:00', total: 40000,
  discountedTotal: 40000, paidAmount: 0, pendingAmount: 40000,
  saleType: 'CONTADO', dueDate: '2026-11-27', daysOverdue: 3,
};
const contadoPagado = {
  id: 'o-3', orderId: 'o-3', invoiceNumber: 1502, fecha: '2026-10-01T09:00:00', total: 10000,
  discountedTotal: 10000, paidAmount: 10000, pendingAmount: 0,
  saleType: 'CONTADO', dueDate: '2026-10-01', daysOverdue: 0,
};

beforeEach(() => {
  jest.clearAllMocks();
  localStorage.setItem('role', 'ROLE_VENDEDOR');
  balanceService.getAllBalances.mockResolvedValue({
    data: [{ clientId: 'c1', clientName: 'Tienda Uno', clientPhone: '3001234567', pendingBalance: 100000, totalPaid: 10000, daysOverdue: 3 }],
  });
  balanceService.getClientBalance.mockResolvedValue({
    data: {
      totalOrders: 110000, totalPaid: 10000, pendingBalance: 100000, daysOverdue: 3, creditLimit: 0,
      balanceFavor: 0, initialBalanceSet: true, initialBalance: 0,
      pendingOrders: [creditoEnPlazo, contadoVencido, contadoPagado],
    },
  });
  clientApi.get.mockResolvedValue({ data: [] });
});

afterEach(() => {
  localStorage.removeItem('role');
});

const openClient = async () => {
  render(<BalancesPage />);
  fireEvent.click(await screen.findByText('Tienda Uno'));
  await screen.findByText('Órdenes Pendientes de Pago');
};

const invoiceCard = (label) => screen.getByText(label).closest('.bp-order');

it('crédito en plazo: badge Crédito y "Vence el" sin mora', async () => {
  await openClient();
  const card = invoiceCard('Factura #1500');
  expect(within(card).getByText('Crédito')).toBeInTheDocument();
  expect(within(card).getByText('Vence el 27/12/2026')).toBeInTheDocument();
  expect(card).not.toHaveClass('ui-stripe--danger');
});

it('contado sin pagar: badge Contado, "Venció el" con sus días de mora y franja roja', async () => {
  await openClient();
  const card = invoiceCard('Factura #1501');
  expect(within(card).getByText('Contado')).toBeInTheDocument();
  expect(within(card).getByText(/Venció el 27\/11\/2026/)).toBeInTheDocument();
  expect(within(card).getByText('3 días de mora')).toBeInTheDocument();
  expect(card).toHaveClass('ui-stripe--danger');
});

it('factura pagada: sin línea de vencimiento', async () => {
  await openClient();
  const card = invoiceCard('Factura #1502');
  expect(within(card).getByText('Contado')).toBeInTheDocument();
  expect(within(card).queryByText(/Vence|Venció/)).not.toBeInTheDocument();
});
