

export function formatCurrency(value) {
  if (value === null || value === undefined || value === '') return 'Rp 0';
  const number = Number(value);
  return new Intl.NumberFormat('id-ID', {
    style: 'currency',
    currency: 'IDR',
    minimumFractionDigits: 0,
    maximumFractionDigits: 0,
  }).format(number);
}

export function formatDate(value) {
  if (!value) return '-';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '-';
  return new Intl.DateTimeFormat('id-ID', {
    day: '2-digit',
    month: 'long',
    year: 'numeric',
  }).format(date);
}

export function formatNumber(value) {
  if (value === null || value === undefined || value === '') return '0';
  return new Intl.NumberFormat('id-ID').format(Number(value));
}
