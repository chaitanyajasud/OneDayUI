const inrFormatter = new Intl.NumberFormat('en-IN', {
  style: 'currency',
  currency: 'INR',
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});

export function formatCurrency(amount) {
  const value = Number(amount);
  if (!Number.isFinite(value)) throw new TypeError('Currency amount must be a finite number.');
  return inrFormatter.format(value);
}
