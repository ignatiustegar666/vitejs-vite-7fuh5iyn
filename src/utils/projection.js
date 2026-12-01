// Format angka ke Rupiah dengan pemisah titik ribuan pasti (contoh: Rp 1.500.000)
export function formatRupiah(amount) {
  const num = Math.round(Number(amount || 0));
  const isNegative = num < 0;
  const formatted = Math.abs(num)
    .toString()
    .replace(/\B(?=(\d{3})+(?!\d))/g, '.');
  return `${isNegative ? '-' : ''}Rp ${formatted}`;
}

// Format angka bertitik saat diketik di kolom input (contoh: "1500000" -> "1.500.000")
export function formatInputRibuan(value, allowNegative = false) {
  if (value === null || value === undefined || value === '') return '';
  const str = String(value);
  const isNegative = allowNegative && str.trim().startsWith('-');
  const digits = str.replace(/\D/g, '');
  if (!digits) return isNegative ? '-' : '';
  const formatted = digits.replace(/\B(?=(\d{3})+(?!\d))/g, '.');
  return isNegative ? `-${formatted}` : formatted;
}

// Bersihkan input ketikan menjadi string digit murni untuk state
export function cleanNumericInput(value, allowNegative = false) {
  if (value === null || value === undefined) return '';
  const str = String(value);
  const isNegative = allowNegative && str.trim().startsWith('-');
  const digits = str.replace(/\D/g, '');
  return isNegative ? `-${digits}` : digits;
}

// Ubah teks bertitik ("1.500.000") kembali ke angka murni (1500000) untuk database
export function parseInputRibuan(value, allowNegative = false) {
  if (value === null || value === undefined || value === '') return 0;
  const str = String(value);
  const isNegative = allowNegative && str.trim().startsWith('-');
  const digits = str.replace(/\D/g, '');
  if (!digits) return 0;
  const num = Number(digits);
  return isNegative ? -num : num;
}

// Ubah Date menjadi string 'YYYY-MM-01'
export function toPeriodMonth(year, monthIndex) {
  const m = String(monthIndex + 1).padStart(2, '0');
  return `${year}-${m}-01`;
}

// Ubah '2026-12-01' menjadi 'Desember 2026'
export function formatMonthLabel(periodMonth) {
  const [y, m] = periodMonth.split('-').map(Number);
  return new Date(y, m - 1, 1).toLocaleDateString('id-ID', {
    month: 'long',
    year: 'numeric',
  });
}

// Ubah 'YYYY-MM-DD' menjadi 'Hari Ini', 'Kemarin', atau 'Sel, 1 Des 2026'
export function formatFriendlyDate(dateStr) {
  if (!dateStr) return '-';
  const [y, m, d] = dateStr.split('-').map(Number);
  const target = new Date(y, m - 1, d);
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const diffDays = Math.round((today - target) / 86400000);

  if (diffDays === 0) return 'Hari Ini';
  if (diffDays === 1) return 'Kemarin';

  return target.toLocaleDateString('id-ID', {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });
}

// Palet warna konsisten untuk grafik donat kategori
export const CHART_COLORS = [
  '#0f172a',
  '#10b981',
  '#3b82f6',
  '#f59e0b',
  '#f43f5e',
  '#8b5cf6',
  '#06b6d4',
  '#ec4899',
];

// Ekspor daftar transaksi bulan terpilih ke file CSV ramah Microsoft Excel
export function exportTransactionsToCSV({
  transactions,
  walletMap,
  categoryMap,
  memberMap,
  monthLabel,
  familyName,
}) {
  const headers = [
    'Tanggal',
    'Jenis',
    'Kategori',
    'Dompet',
    'Dompet Tujuan',
    'Nominal',
    'Keterangan',
    'Dicatat Oleh',
  ];

  const escapeCell = (val) => {
    const str = String(val ?? '');
    if (str.includes(',') || str.includes('"') || str.includes('\n')) {
      return `"${str.replace(/"/g, '""')}"`;
    }
    return str;
  };

  const typeLabelMap = {
    income: 'Pemasukan',
    expense: 'Pengeluaran',
    transfer: 'Transfer/Pindah',
  };

  const rows = transactions.map((tx) => [
    tx.tx_date,
    typeLabelMap[tx.type] || tx.type,
    tx.type === 'transfer'
      ? 'Pindah Saldo'
      : categoryMap[tx.category_id]?.name || (tx.type === 'income' ? 'Pemasukan' : 'Pengeluaran'),
    walletMap[tx.wallet_id]?.name || '-',
    tx.type === 'transfer' ? walletMap[tx.target_wallet_id]?.name || '-' : '-',
    Math.round(Number(tx.amount || 0)),
    tx.note || '',
    memberMap[tx.created_by] || '',
  ]);

  const csvContent =
    '\uFEFF' +
    [headers, ...rows].map((row) => row.map(escapeCell).join(',')).join('\r\n');

  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  const safeFile = `${familyName || 'Keuangan'}_${monthLabel}`.replace(/[^a-zA-Z0-9_-]/g, '_');
  a.href = url;
  a.download = `Laporan_${safeFile}.csv`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

// Hitung status gaji, tagihan tetap, atau cicilan pada bulan tertentu
export function getItemStatusForMonth(item, targetPeriodMonth) {
  if (!item.is_active) return null;

  const [startY, startM] = item.start_month.split('-').map(Number);
  const [targetY, targetM] = targetPeriodMonth.split('-').map(Number);

  const monthNumber = (targetY - startY) * 12 + (targetM - startM) + 1;

  if (monthNumber < 1) return null;

  if (item.item_type !== 'installment') {
    return {
      active: true,
      isEnding: false,
      label: item.item_type === 'salary' ? 'Pendapatan Rutin' : 'Tagihan Tetap',
    };
  }

  if (item.total_tenor && monthNumber > item.total_tenor) return null;

  const remaining = item.total_tenor - monthNumber;
  return {
    active: true,
    currentMonth: monthNumber,
    totalTenor: item.total_tenor,
    remainingAfterThis: remaining,
    isEnding: remaining === 0,
    label:
      remaining === 0
        ? `Cicilan ${monthNumber}/${item.total_tenor} (Lunas Bulan Ini)`
        : `Cicilan ${monthNumber}/${item.total_tenor} (Sisa ${remaining} bln)`,
  };
}

// Hasilkan daftar proyeksi arus kas untuk N bulan ke depan (default 12 bulan)
export function buildMonthlyForecast(recurringItems, startYear, startMonthIndex, monthsCount = 12) {
  const forecast = [];

  for (let i = 0; i < monthsCount; i++) {
    const d = new Date(startYear, startMonthIndex + i, 1);
    const periodMonth = toPeriodMonth(d.getFullYear(), d.getMonth());

    let totalSalary = 0;
    let totalFixedBills = 0;
    let totalInstallments = 0;
    const activeItems = [];
    const endingInstallments = [];

    for (const item of recurringItems) {
      const status = getItemStatusForMonth(item, periodMonth);
      if (!status) continue;

      const amt = Number(item.amount || 0);
      if (item.item_type === 'salary') totalSalary += amt;
      if (item.item_type === 'fixed_bill') totalFixedBills += amt;
      if (item.item_type === 'installment') {
        totalInstallments += amt;
        if (status.isEnding) endingInstallments.push(item.name);
      }

      activeItems.push({ ...item, status });
    }

    const totalCommitment = totalFixedBills + totalInstallments;
    const estimatedRemaining = totalSalary - totalCommitment;

    forecast.push({
      periodMonth,
      label: formatMonthLabel(periodMonth),
      totalSalary,
      totalFixedBills,
      totalInstallments,
      totalCommitment,
      estimatedRemaining,
      activeItems,
      endingInstallments,
    });
  }

  return forecast;
}