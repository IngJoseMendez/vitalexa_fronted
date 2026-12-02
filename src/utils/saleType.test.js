import { formatDueDate, isCashSale, isToday, overdueDaysLabel, saleTypeLabel, DEFAULT_SALE_TYPE } from './saleType';

test('crédito es el tipo por defecto; sin dato se trata como crédito', () => {
  expect(DEFAULT_SALE_TYPE).toBe('CREDITO');
  expect(saleTypeLabel(undefined)).toBe('Crédito');
  expect(saleTypeLabel('CREDITO')).toBe('Crédito');
  expect(saleTypeLabel('CONTADO')).toBe('Contado');
  expect(isCashSale(null)).toBe(false);
  expect(isCashSale('CONTADO')).toBe(true);
});

test('el vencimiento se muestra dd/mm/aaaa sin correr el día por la zona horaria', () => {
  expect(formatDueDate('2026-12-01')).toBe('01/12/2026');
  expect(formatDueDate('')).toBe('');
  expect(formatDueDate(null)).toBe('');
});

test('isToday compara con el día local', () => {
  const now = new Date(2026, 10, 30, 23, 30); // 30/nov 11:30 p. m. local
  expect(isToday('2026-11-30', now)).toBe(true);
  expect(isToday('2026-12-01', now)).toBe(false);
});

test('días de mora en singular y plural', () => {
  expect(overdueDaysLabel(1)).toBe('1 día de mora');
  expect(overdueDaysLabel(12)).toBe('12 días de mora');
});
