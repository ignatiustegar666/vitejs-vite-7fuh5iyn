import { useState, useMemo } from 'react';
import {
  Plus,
  Repeat,
  CheckCircle2,
  ArrowRightLeft,
  ArrowDownLeft,
  ArrowUpRight,
  ChevronDown,
  ChevronUp,
  ChevronLeft,
  ChevronRight,
  Landmark,
  Smartphone,
  Banknote,
  Calendar,
  Pencil,
  PieChart,
  SlidersHorizontal,
  RotateCcw,
  FileSpreadsheet,
  Layers,
  List,
  Search,
  TrendingDown,
  TrendingUp,
  Target,
  Coins,
  CreditCard,
  Home,
  Users,
  Settings2,
} from 'lucide-react';
import { formatRupiah, formatMonthLabel } from '../utils/projection';

function getWalletTheme(type) {
  if (type === 'bank') {
    return { icon: Landmark, bg: 'bg-blue-50 text-blue-600', badge: 'Bank' };
  }
  if (type === 'ewallet') {
    return { icon: Smartphone, bg: 'bg-violet-50 text-violet-600', badge: 'E-Wallet' };
  }
  return { icon: Banknote, bg: 'bg-emerald-50 text-emerald-600', badge: 'Tunai' };
}

function getGroupMeta(key) {
  switch (key) {
    case 'salary':
      return {
        icon: ArrowDownLeft,
        iconBg: 'bg-emerald-50 text-emerald-600',
        badgeBg: 'bg-emerald-50 text-emerald-700',
      };
    case 'paylater':
      return {
        icon: Smartphone,
        iconBg: 'bg-rose-50 text-rose-600',
        badgeBg: 'bg-rose-50 text-rose-700',
      };
    case 'credit_card':
      return {
        icon: CreditCard,
        iconBg: 'bg-violet-50 text-violet-600',
        badgeBg: 'bg-violet-50 text-violet-700',
      };
    case 'family_debt':
      return {
        icon: Users,
        iconBg: 'bg-blue-50 text-blue-600',
        badgeBg: 'bg-blue-50 text-blue-700',
      };
    case 'savings_edu':
      return {
        icon: Target,
        iconBg: 'bg-teal-50 text-teal-600',
        badgeBg: 'bg-teal-50 text-teal-700',
      };
    default:
      return {
        icon: Home,
        iconBg: 'bg-amber-50 text-amber-600',
        badgeBg: 'bg-amber-50 text-amber-700',
      };
  }
}

export default function HomeDashboard({
  selectedPeriodMonth,
  isCurrentRealMonth,
  shiftMonth,
  resetToCurrentMonth,
  monthSummary,
  prevMonthSummary,
  prevMonthLabel,
  savingsSummary,
  debtSummary,
  openGoalsTab,
  openSearchModal,
  wallets,
  hideBalance,
  openNewWalletSheet,
  openEditWalletSheet,
  selectedMonthSchedule = [],
  groupedSchedule = [],
  openScheduleGroups,
  setOpenScheduleGroups,
  openConfirmRecurringSheet,
  openConfirmBatchProviderSheet,
  handleToggleSoon,
  handleUnskipRecurring,
  setActiveTab,
  spendingTags = [],
  tagMap = {},
  spendingByTag = {},
  tagFilter = 'all',
  setTagFilter,
  openTagManagerSheet,
  insightMode,
  setInsightMode,
  openBudgetSheet,
  donutSlices,
  expenseByCategory,
  budgetedCategories,
  filteredTransactions,
  handleExportCSV,
  txViewMode,
  setTxViewMode,
  txFilter,
  setTxFilter,
  expandedTxGroup,
  setExpandedTxGroup,
  groupedTxByCategory,
  groupedTxByDate,
  walletMap,
  categoryMap,
  memberMap,
  openEditTxSheet,
}) {
  const [openProviders, setOpenProviders] = useState({});

  const donutRadius = 56;
  const donutCircumference = 2 * Math.PI * donutRadius;

  // Hitung Perbandingan Pengeluaran vs Bulan Lalu (MoM)
  const curExp = Number(monthSummary?.expense || 0);
  const prevExp = Number(prevMonthSummary?.expense || 0);
  const expDiff = curExp - prevExp;
  const expPct = prevExp > 0 ? Math.round((Math.abs(expDiff) / prevExp) * 100) : null;

  // Hitung Ringkasan Checklist & Prioritas 🔜 Segera
  const checklistStats = useMemo(() => {
    const obligations = selectedMonthSchedule.filter((i) => i.item_type !== 'salary');
    const doneCount = obligations.filter((i) => i.isDone || i.isSkipped).length;
    const soonItems = obligations.filter((i) => i.isSoon && !i.isDone && !i.isSkipped);
    const soonTotal = soonItems.reduce((sum, i) => sum + Number(i.amount || 0), 0);
    return {
      totalObligations: obligations.length,
      doneCount,
      soonCount: soonItems.length,
      soonTotal,
    };
  }, [selectedMonthSchedule]);

  const activeTagObj = tagFilter !== 'all' ? tagMap[tagFilter] : null;

  const renderScheduleItemRow = (item, compact = false) => {
    const isSalary = item.item_type === 'salary';
    const settled = item.isDone || item.isSkipped;
    const tag = tagMap[item.tag_id];
    const amt = Number(item.amount || 0);

    return (
      <div
        key={item.id}
        className={`${compact ? 'px-3.5 py-3' : 'px-4 py-3.5'} flex items-center justify-between gap-2.5 transition ${
          settled
            ? 'bg-slate-50/70 opacity-75'
            : item.isSoon
            ? 'bg-amber-50/40'
            : 'bg-white'
        }`}
      >
        <div className="flex items-start gap-2.5 min-w-0 flex-1">
          {!compact && (
            <div
              className={`w-8 h-8 rounded-2xl flex items-center justify-center shrink-0 mt-0.5 ${
                isSalary
                  ? 'bg-emerald-50 text-emerald-600'
                  : item.isSoon && !settled
                  ? 'bg-amber-100 text-amber-700'
                  : 'bg-rose-50 text-rose-600'
              }`}
            >
              {isSalary ? (
                <ArrowDownLeft className="w-4 h-4" />
              ) : (
                <Repeat className="w-3.5 h-3.5" />
              )}
            </div>
          )}

          <div className="min-w-0 flex-1">
            <div className="flex items-center flex-wrap gap-1">
              <p
                className={`text-xs font-bold truncate ${
                  settled ? 'line-through text-slate-400' : 'text-slate-900'
                }`}
              >
                {item.name}
              </p>

              {!settled && item.isSoon && (
                <span className="shrink-0 text-[9px] font-extrabold bg-amber-100 text-amber-800 px-1.5 py-0.5 rounded-full">
                  🔜 Segera
                </span>
              )}

              {tag && (
                <span className="shrink-0 text-[9px] font-bold bg-slate-100 text-slate-600 px-1.5 py-0.5 rounded-full">
                  {tag.icon} {tag.name}
                </span>
              )}

              {item.isOverdue && (
                <span className="shrink-0 text-[9px] font-bold bg-rose-100 text-rose-700 px-1.5 py-0.5 rounded-full">
                  Lewat Tgl {item.due_day}
                </span>
              )}
            </div>

            <p className="text-[11px] text-slate-500 mt-0.5 truncate">
              Tgl {item.due_day} • {item.status.label}
            </p>

            {item.source_note && (
              <p className="text-[10px] font-semibold text-amber-700 mt-0.5 truncate">
                💡 {item.source_note}
              </p>
            )}

            <p className="text-xs font-extrabold text-slate-800 mt-0.5">
              {amt > 0 ? formatRupiah(amt) : 'Isi nominal saat bayar'}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          {item.isDone ? (
            <span className="flex items-center gap-1 text-[11px] font-bold text-emerald-700 bg-emerald-50 px-2.5 py-1.5 rounded-2xl">
              <CheckCircle2 className="w-3.5 h-3.5" />
              {isSalary ? 'Masuk' : 'Lunas'}
            </span>
          ) : item.isSkipped ? (
            <button
              type="button"
              onClick={() => handleUnskipRecurring(item.skipRecord)}
              className="flex items-center gap-1 text-[11px] font-bold text-slate-500 bg-slate-200/70 hover:bg-slate-200 px-2.5 py-1.5 rounded-2xl active:scale-95 transition"
              title="Aktifkan kembali bulan ini"
            >
              <RotateCcw className="w-3 h-3" />
              Dilewati
            </button>
          ) : (
            <>
              {!isSalary && (
                <button
                  type="button"
                  onClick={() => handleToggleSoon(item)}
                  className={`w-8 h-8 rounded-xl border text-xs flex items-center justify-center active:scale-90 transition ${
                    item.isSoon
                      ? 'bg-amber-100 border-amber-300 shadow-sm'
                      : 'bg-slate-50 border-slate-200 opacity-70 hover:opacity-100'
                  }`}
                  title={item.isSoon ? 'Hapus tanda Segera' : 'Tandai 🔜 Segera'}
                  aria-label="Tandai Segera"
                >
                  🔜
                </button>
              )}
              <button
                type="button"
                onClick={() => openConfirmRecurringSheet(item)}
                className={`text-xs font-bold px-3 py-2 rounded-2xl text-white shadow-sm active:scale-95 transition ${
                  isSalary
                    ? 'bg-emerald-600 hover:bg-emerald-700'
                    : 'bg-slate-900 hover:bg-slate-800'
                }`}
              >
                {isSalary ? 'Terima' : 'Bayar'}
              </button>
            </>
          )}
        </div>
      </div>
    );
  };

  const renderTxRow = (tx) => {
    const wFrom = walletMap[tx.wallet_id]?.name || 'Dompet';
    const wTo = walletMap[tx.target_wallet_id]?.name || '';
    const cat = categoryMap[tx.category_id];
    const tag = tagMap[tx.tag_id];
    const catName =
      tx.type === 'transfer'
        ? `${wFrom} → ${wTo}`
        : cat
        ? `${cat.icon ? `${cat.icon} ` : ''}${cat.name}`
        : tx.type === 'income'
        ? 'Pemasukan'
        : 'Pengeluaran';
    const creator = memberMap[tx.created_by] || '';

    return (
      <div
        key={tx.id}
        onClick={() => openEditTxSheet(tx)}
        className="p-3.5 flex items-center justify-between gap-2.5 hover:bg-slate-50/90 active:bg-slate-100/70 transition cursor-pointer"
      >
        <div className="flex items-center gap-3 min-w-0">
          <div
            className={`w-9 h-9 rounded-2xl flex items-center justify-center shrink-0 ${
              tx.type === 'income'
                ? 'bg-emerald-50 text-emerald-600'
                : tx.type === 'expense'
                ? 'bg-rose-50 text-rose-600'
                : 'bg-blue-50 text-blue-600'
            }`}
          >
            {cat?.icon && tx.type !== 'transfer' ? (
              <span className="text-base leading-none">{cat.icon}</span>
            ) : tx.type === 'income' ? (
              <ArrowDownLeft className="w-4 h-4" />
            ) : tx.type === 'expense' ? (
              <ArrowUpRight className="w-4 h-4" />
            ) : (
              <ArrowRightLeft className="w-4 h-4" />
            )}
          </div>
          <div className="min-w-0">
            <div className="flex items-center gap-1.5">
              <p className="text-xs font-bold text-slate-900 truncate">{tx.note || catName}</p>
              {tag && (
                <span className="shrink-0 text-[9px] font-bold bg-slate-100 text-slate-600 px-1.5 py-0.5 rounded-full">
                  {tag.icon} {tag.name}
                </span>
              )}
            </div>
            <p className="text-[11px] text-slate-400 mt-0.5 truncate">
              {tx.tx_date} • {catName} {tx.type !== 'transfer' && `(${wFrom})`}
              {creator ? ` • ${creator}` : ''}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          <span
            className={`text-xs font-extrabold ${
              tx.type === 'income'
                ? 'text-emerald-600'
                : tx.type === 'expense'
                ? 'text-rose-600'
                : 'text-blue-600'
            }`}
          >
            {tx.type === 'income' ? '+' : tx.type === 'expense' ? '-' : ''}
            {formatRupiah(tx.amount)}
          </span>
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              openEditTxSheet(tx);
            }}
            className="p-1.5 rounded-xl text-slate-300 hover:text-slate-700 hover:bg-slate-100 transition"
            aria-label="Edit transaksi"
          >
            <Pencil className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>
    );
  };

  return (
    <>
      {/* 1. Pemilih Bulan (< Desember 2026 >) + Badge Perbandingan Bulan Lalu (MoM) */}
      <div className="space-y-2">
        <div className="bg-white rounded-2xl border border-slate-200/70 shadow-sm px-2.5 py-2 flex items-center justify-between">
          <button
            type="button"
            onClick={() => shiftMonth(-1)}
            className="p-2 rounded-xl hover:bg-slate-100 text-slate-600 active:scale-90 transition"
            aria-label="Bulan sebelumnya"
          >
            <ChevronLeft className="w-4 h-4" />
          </button>

          <div className="flex items-center gap-2">
            <Calendar className="w-3.5 h-3.5 text-slate-400" />
            <span className="text-xs font-extrabold text-slate-900">
              {formatMonthLabel(selectedPeriodMonth)}
            </span>
            {!isCurrentRealMonth && (
              <button
                type="button"
                onClick={resetToCurrentMonth}
                className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200"
              >
                Bulan Ini
              </button>
            )}
          </div>

          <button
            type="button"
            onClick={() => shiftMonth(1)}
            className="p-2 rounded-xl hover:bg-slate-100 text-slate-600 active:scale-90 transition"
            aria-label="Bulan berikutnya"
          >
            <ChevronRight className="w-4 h-4" />
          </button>
        </div>

        {prevExp > 0 && (
          <div
            className={`rounded-2xl px-3.5 py-2.5 border flex items-center justify-between gap-2 text-[11px] font-bold ${
              expDiff < 0
                ? 'bg-emerald-50 border-emerald-200/80 text-emerald-700'
                : expDiff > 0
                ? 'bg-amber-50 border-amber-200/80 text-amber-800'
                : 'bg-white border-slate-200/70 text-slate-600'
            }`}
          >
            <div className="flex items-center gap-1.5 min-w-0">
              {expDiff < 0 ? (
                <TrendingDown className="w-4 h-4 shrink-0" />
              ) : (
                <TrendingUp className="w-4 h-4 shrink-0" />
              )}
              <span className="truncate">
                {expDiff < 0
                  ? `${expPct}% lebih hemat dari ${prevMonthLabel}`
                  : expDiff > 0
                  ? `Pengeluaran naik ${expPct}% dari ${prevMonthLabel}`
                  : `Pengeluaran sama dengan ${prevMonthLabel}`}
              </span>
            </div>
            <span className="shrink-0 font-extrabold">
              {expDiff === 0
                ? 'Rp 0'
                : `${expDiff > 0 ? '+' : '-'}${formatRupiah(Math.abs(expDiff))}`}
            </span>
          </div>
        )}
      </div>

      {/* 2. Dompet & Rekening */}
      <section>
        <div className="flex items-center justify-between mb-2.5 px-0.5">
          <h2 className="text-xs font-bold text-slate-500 uppercase tracking-wider">
            Dompet & Rekening
          </h2>
          <button
            type="button"
            onClick={openNewWalletSheet}
            className="text-xs font-bold text-emerald-600 hover:text-emerald-700 flex items-center gap-1 active:scale-95 transition"
          >
            <Plus className="w-3.5 h-3.5 stroke-[2.5]" /> Tambah
          </button>
        </div>

        <div className="flex gap-3 overflow-x-auto no-scrollbar pb-1 -mx-4 px-4">
          {wallets.map((w) => {
            const theme = getWalletTheme(w.type);
            const WIcon = theme.icon;
            return (
              <button
                type="button"
                key={w.id}
                onClick={() => openEditWalletSheet(w)}
                className="min-w-[148px] text-left bg-white p-3.5 rounded-3xl border border-slate-200/70 shadow-sm hover:shadow-md active:scale-[0.98] transition"
              >
                <div className="flex items-center justify-between mb-2">
                  <div className={`w-8 h-8 rounded-2xl flex items-center justify-center ${theme.bg}`}>
                    <WIcon className="w-4 h-4" />
                  </div>
                  <Pencil className="w-3 h-3 text-slate-300" />
                </div>
                <p className="text-[11px] font-medium text-slate-400">{theme.badge}</p>
                <p className="text-xs font-bold text-slate-800 truncate">{w.name}</p>
                <p className="text-sm font-extrabold text-slate-900 mt-1">
                  {hideBalance ? '••••••' : formatRupiah(w.balance)}
                </p>
              </button>
            );
          })}
        </div>
      </section>

      {/* 3. CHECKLIST BULANAN GAYA CATATAN ISTRI (6 GRUP + INDUK->SUB-CICILAN + 🔜) */}
      <section>
        <div className="flex items-center justify-between mb-2.5 px-0.5">
          <div>
            <h2 className="text-xs font-bold text-slate-500 uppercase tracking-wider">
              Checklist {formatMonthLabel(selectedPeriodMonth)}
            </h2>
            {checklistStats.totalObligations > 0 && (
              <p className="text-[11px] text-slate-400 mt-0.5">
                {checklistStats.doneCount}/{checklistStats.totalObligations} pos tagihan selesai
              </p>
            )}
          </div>
          <button
            type="button"
            onClick={() => setActiveTab('recurring')}
            className="text-xs font-bold text-slate-700 hover:text-slate-900"
          >
            Kelola →
          </button>
        </div>

        {/* Ringkasan Prioritas 🔜 Segera */}
        {checklistStats.soonCount > 0 && (
          <div className="mb-3 bg-amber-50 border border-amber-200/80 rounded-2xl px-3.5 py-2.5 flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 min-w-0">
              <span className="text-sm leading-none">🔜</span>
              <div className="min-w-0">
                <p className="text-[11px] font-extrabold text-amber-900 truncate">
                  Prioritas Segera ({checklistStats.soonCount} pos)
                </p>
                <p className="text-[10px] text-amber-700 truncate">
                  Otomatis berada di urutan atas tiap grup
                </p>
              </div>
            </div>
            <span className="text-xs font-extrabold text-amber-900 shrink-0">
              {hideBalance ? '••••••' : formatRupiah(checklistStats.soonTotal)}
            </span>
          </div>
        )}

        {selectedMonthSchedule.length === 0 ? (
          <div className="bg-white rounded-3xl border border-dashed border-slate-300 p-5 text-center">
            <div className="w-10 h-10 rounded-2xl bg-slate-100 text-slate-400 flex items-center justify-center mx-auto mb-2">
              <Calendar className="w-5 h-5" />
            </div>
            <p className="text-xs font-medium text-slate-500">
              Belum ada checklist gaji, cicilan, atau tagihan di bulan ini.
            </p>
            <button
              type="button"
              onClick={() => setActiveTab('recurring')}
              className="mt-3 px-4 py-2 rounded-xl bg-slate-900 text-white text-xs font-bold active:scale-95 transition"
            >
              + Tambah Checklist Rutin
            </button>
          </div>
        ) : (
          <div className="space-y-3">
            {groupedSchedule
              .filter((g) => g.items.length > 0)
              .map((group) => {
                const isOpen = openScheduleGroups[group.key] ?? true;
                const isSalaryGroup = group.key === 'salary';
                const meta = getGroupMeta(group.key);
                const GIcon = meta.icon;

                return (
                  <div
                    key={group.key}
                    className="bg-white rounded-3xl border border-slate-200/70 shadow-sm overflow-hidden"
                  >
                    <button
                      type="button"
                      onClick={() =>
                        setOpenScheduleGroups((prev) => ({
                          ...prev,
                          [group.key]: !isOpen,
                        }))
                      }
                      className="w-full px-4 py-3.5 flex items-center justify-between gap-2 text-left"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <div
                          className={`w-9 h-9 rounded-2xl flex items-center justify-center shrink-0 ${meta.iconBg}`}
                        >
                          <GIcon className="w-4 h-4" />
                        </div>
                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5">
                            <span className="text-xs font-extrabold text-slate-900 truncate">
                              {group.title}
                            </span>
                            <span
                              className={`shrink-0 text-[10px] font-bold px-2 py-0.5 rounded-full ${meta.badgeBg}`}
                            >
                              {group.settledCount}/{group.items.length} {group.doneLabel}
                            </span>
                          </div>
                          <p className="text-[11px] text-slate-500 mt-0.5 truncate">
                            {group.unpaidAmount > 0
                              ? isSalaryGroup
                                ? `Menunggu masuk: ${formatRupiah(group.unpaidAmount)}`
                                : `Sisa belum dibayar: ${formatRupiah(group.unpaidAmount)}`
                              : group.settledCount === group.items.length
                              ? '✅ Semua selesai bulan ini'
                              : 'Ada pos nominal fleksibel'}
                          </p>
                        </div>
                      </div>

                      <div className="w-7 h-7 rounded-full bg-slate-100 flex items-center justify-center text-slate-500 shrink-0">
                        {isOpen ? (
                          <ChevronUp className="w-4 h-4" />
                        ) : (
                          <ChevronDown className="w-4 h-4" />
                        )}
                      </div>
                    </button>

                    {isOpen && (
                      <div className="border-t border-slate-100">
                        {/* KHUSUS PAYLATER & PINJOL: INDUK PENYEDIA -> SUB-CICILAN + BAYAR SEKALIGUS */}
                        {group.providers && group.providers.length > 0 ? (
                          <div className="p-2.5 space-y-2 bg-slate-50/60">
                            {group.providers.map((prov) => {
                              const provOpen = openProviders[prov.provider] ?? false;

                              return (
                                <div
                                  key={prov.provider}
                                  className={`bg-white rounded-2xl border overflow-hidden transition ${
                                    prov.allSettled
                                      ? 'border-slate-200/70 opacity-80'
                                      : prov.hasSoon
                                      ? 'border-amber-300 shadow-sm'
                                      : 'border-slate-200/90 shadow-sm'
                                  }`}
                                >
                                  <div className="px-3.5 py-3 flex items-center justify-between gap-2">
                                    <button
                                      type="button"
                                      onClick={() =>
                                        setOpenProviders((prev) => ({
                                          ...prev,
                                          [prov.provider]: !provOpen,
                                        }))
                                      }
                                      className="flex-1 min-w-0 text-left"
                                    >
                                      <div className="flex items-center gap-1.5">
                                        <p className="text-xs font-extrabold text-slate-900 truncate">
                                          {prov.provider}
                                        </p>
                                        <span className="shrink-0 text-[10px] font-bold bg-slate-100 text-slate-600 px-1.5 py-0.5 rounded-full">
                                          {prov.settledCount}/{prov.items.length}
                                        </span>
                                        {prov.hasSoon && !prov.allSettled && (
                                          <span className="shrink-0 text-[10px]">🔜</span>
                                        )}
                                      </div>

                                      <p className="text-[11px] font-extrabold text-rose-600 mt-0.5 truncate">
                                        {prov.allSettled
                                          ? `Total ${formatRupiah(prov.totalAmount)}`
                                          : prov.unpaidItems.length < prov.items.length
                                          ? `Sisa ${formatRupiah(prov.unpaidAmount)} / ${formatRupiah(prov.totalAmount)}`
                                          : formatRupiah(prov.totalAmount)}
                                      </p>

                                      <p className="text-[10px] text-slate-400 mt-0.5 flex items-center gap-0.5">
                                        <span>
                                          {provOpen ? 'Sembunyikan' : 'Lihat'} {prov.items.length}{' '}
                                          rincian
                                        </span>
                                        {provOpen ? (
                                          <ChevronUp className="w-3 h-3" />
                                        ) : (
                                          <ChevronDown className="w-3 h-3" />
                                        )}
                                      </p>
                                    </button>

                                    <div className="shrink-0">
                                      {prov.allSettled ? (
                                        <span className="flex items-center gap-1 text-[11px] font-bold text-emerald-700 bg-emerald-50 px-2.5 py-1.5 rounded-2xl">
                                          <CheckCircle2 className="w-3.5 h-3.5" /> Lunas
                                        </span>
                                      ) : prov.unpaidItems.length > 1 ? (
                                        <button
                                          type="button"
                                          onClick={() => openConfirmBatchProviderSheet(prov)}
                                          className="text-[11px] font-bold px-3 py-2 rounded-2xl bg-slate-900 hover:bg-slate-800 text-white shadow-sm active:scale-95 transition"
                                        >
                                          Bayar Semua
                                        </button>
                                      ) : (
                                        <button
                                          type="button"
                                          onClick={() =>
                                            openConfirmRecurringSheet(prov.unpaidItems[0])
                                          }
                                          className="text-xs font-bold px-3.5 py-2 rounded-2xl bg-slate-900 hover:bg-slate-800 text-white shadow-sm active:scale-95 transition"
                                        >
                                          Bayar
                                        </button>
                                      )}
                                    </div>
                                  </div>

                                  {provOpen && (
                                    <div className="border-t border-slate-100 divide-y divide-slate-100 bg-slate-50/40">
                                      {prov.items.map((subItem) =>
                                        renderScheduleItemRow(subItem, true)
                                      )}
                                    </div>
                                  )}
                                </div>
                              );
                            })}
                          </div>
                        ) : (
                          <div className="divide-y divide-slate-100">
                            {group.items.map((item) => renderScheduleItemRow(item, false))}
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                );
              })}
          </div>
        )}
      </section>

      {/* 4. PENGELUARAN PER ORANG (KELUARGA / DADDY / MOMMY / ALINA) */}
      {spendingTags.length > 0 && (
        <section>
          <div className="flex items-center justify-between mb-2.5 px-0.5">
            <h2 className="text-xs font-bold text-slate-500 uppercase tracking-wider">
              Pengeluaran per Orang
            </h2>
            <button
              type="button"
              onClick={openTagManagerSheet}
              className="text-xs font-bold text-emerald-600 hover:text-emerald-700 flex items-center gap-1 active:scale-95 transition"
            >
              <Settings2 className="w-3.5 h-3.5" /> Atur
            </button>
          </div>

          <div className="flex gap-2.5 overflow-x-auto no-scrollbar pb-1 -mx-4 px-4">
            <button
              type="button"
              onClick={() => {
                setTagFilter('all');
                setExpandedTxGroup(null);
              }}
              className={`min-w-[116px] text-left p-3 rounded-3xl border transition active:scale-95 ${
                tagFilter === 'all'
                  ? 'bg-slate-900 text-white border-slate-900 shadow-md'
                  : 'bg-white text-slate-800 border-slate-200/70 shadow-sm'
              }`}
            >
              <span className="text-lg leading-none">📋</span>
              <p
                className={`text-[11px] font-bold mt-1.5 ${
                  tagFilter === 'all' ? 'text-slate-200' : 'text-slate-500'
                }`}
              >
                Semua
              </p>
              <p className="text-xs font-extrabold mt-0.5 truncate">
                {hideBalance ? '••••••' : formatRupiah(monthSummary?.expense || 0)}
              </p>
            </button>

            {spendingTags.map((t) => {
              const active = tagFilter === t.id;
              const spent = Number(spendingByTag[t.id] || 0);
              return (
                <button
                  type="button"
                  key={t.id}
                  onClick={() => {
                    setTagFilter(active ? 'all' : t.id);
                    setExpandedTxGroup(null);
                  }}
                  className={`min-w-[122px] text-left p-3 rounded-3xl border transition active:scale-95 ${
                    active
                      ? 'bg-slate-900 text-white border-slate-900 shadow-md'
                      : 'bg-white text-slate-800 border-slate-200/70 shadow-sm'
                  }`}
                >
                  <span className="text-lg leading-none">{t.icon || '👤'}</span>
                  <p
                    className={`text-[11px] font-bold mt-1.5 truncate ${
                      active ? 'text-slate-200' : 'text-slate-500'
                    }`}
                  >
                    {t.name}
                  </p>
                  <p className="text-xs font-extrabold mt-0.5 truncate">
                    {hideBalance ? '••••••' : formatRupiah(spent)}
                  </p>
                </button>
              );
            })}
          </div>
        </section>
      )}

      {/* 5. RIWAYAT TRANSAKSI (OTOMATIS TERFILTER OLEH ORANG & JENIS) */}
      <section>
        <div className="flex items-center justify-between gap-2 mb-2.5 px-0.5">
          <div className="flex items-center gap-1.5 min-w-0">
            <h2 className="text-xs font-bold text-slate-500 uppercase tracking-wider truncate">
              Riwayat {activeTagObj ? `${activeTagObj.icon} ${activeTagObj.name}` : ''} (
              {filteredTransactions.length})
            </h2>
            {activeTagObj && (
              <button
                type="button"
                onClick={() => setTagFilter('all')}
                className="shrink-0 text-[10px] font-bold px-2 py-0.5 rounded-full bg-slate-200/80 text-slate-700"
              >
                Reset
              </button>
            )}
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={openSearchModal}
              className="p-1.5 rounded-xl bg-white border border-slate-200 text-slate-600 hover:bg-slate-50 active:scale-95 transition"
              title="Cari transaksi lintas bulan"
              aria-label="Cari transaksi lintas bulan"
            >
              <Search className="w-3.5 h-3.5" />
            </button>

            <button
              type="button"
              onClick={handleExportCSV}
              className="flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-white border border-slate-200 text-[11px] font-bold text-slate-700 hover:bg-slate-50 active:scale-95 transition"
              title="Unduh laporan Excel (CSV)"
            >
              <FileSpreadsheet className="w-3.5 h-3.5 text-emerald-600" />
              <span>Excel</span>
            </button>

            <div className="inline-flex bg-slate-200/70 p-0.5 rounded-xl text-[10px] font-bold">
              <button
                type="button"
                onClick={() => setTxViewMode('category')}
                className={`px-2 py-1 rounded-lg flex items-center gap-1 transition ${
                  txViewMode === 'category' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-500'
                }`}
              >
                <Layers className="w-3 h-3" /> Kategori
              </button>
              <button
                type="button"
                onClick={() => setTxViewMode('date')}
                className={`px-2 py-1 rounded-lg flex items-center gap-1 transition ${
                  txViewMode === 'date' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-500'
                }`}
              >
                <List className="w-3 h-3" /> Tanggal
              </button>
            </div>
          </div>
        </div>

        {/* Pill Filter Jenis Transaksi */}
        <div className="flex gap-1.5 overflow-x-auto no-scrollbar mb-3">
          {[
            { id: 'all', label: 'Semua' },
            { id: 'expense', label: 'Keluar' },
            { id: 'income', label: 'Masuk' },
            { id: 'transfer', label: 'Pindah' },
          ].map((f) => (
            <button
              key={f.id}
              type="button"
              onClick={() => {
                setTxFilter(f.id);
                setExpandedTxGroup(null);
              }}
              className={`px-3.5 py-1.5 rounded-2xl text-xs font-bold border transition active:scale-95 ${
                txFilter === f.id
                  ? 'bg-slate-900 text-white border-slate-900'
                  : 'bg-white text-slate-600 border-slate-200/80'
              }`}
            >
              {f.label}
            </button>
          ))}
        </div>

        {filteredTransactions.length === 0 ? (
          <div className="text-xs text-slate-400 text-center py-8 bg-white rounded-3xl border border-slate-200/70">
            Belum ada transaksi pada filter ini.
          </div>
        ) : txViewMode === 'category' ? (
          <div className="space-y-2.5">
            {groupedTxByCategory.map((group) => {
              const isExpanded = expandedTxGroup === group.key;
              const budgetPct =
                group.budget > 0 ? Math.round((group.total / group.budget) * 100) : null;

              return (
                <div
                  key={group.key}
                  className="bg-white rounded-3xl border border-slate-200/70 shadow-sm overflow-hidden"
                >
                  <button
                    type="button"
                    onClick={() => setExpandedTxGroup(isExpanded ? null : group.key)}
                    className="w-full p-3.5 text-left"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2.5 min-w-0">
                        <div
                          className={`w-9 h-9 rounded-2xl flex items-center justify-center shrink-0 ${
                            group.type === 'income'
                              ? 'bg-emerald-50 text-emerald-600'
                              : group.type === 'expense'
                              ? 'bg-rose-50 text-rose-600'
                              : 'bg-blue-50 text-blue-600'
                          }`}
                        >
                          {group.icon && group.type !== 'transfer' ? (
                            <span className="text-base leading-none">{group.icon}</span>
                          ) : group.type === 'income' ? (
                            <ArrowDownLeft className="w-4 h-4" />
                          ) : group.type === 'expense' ? (
                            <ArrowUpRight className="w-4 h-4" />
                          ) : (
                            <ArrowRightLeft className="w-4 h-4" />
                          )}
                        </div>
                        <div className="min-w-0">
                          <p className="text-xs font-extrabold text-slate-900 truncate">
                            {group.name}
                          </p>
                          <p className="text-[11px] text-slate-400">
                            {group.items.length} transaksi • {group.pct}%
                            {budgetPct !== null && (
                              <span
                                className={`ml-1 font-bold ${
                                  budgetPct >= 100
                                    ? 'text-rose-600'
                                    : budgetPct >= 75
                                    ? 'text-amber-600'
                                    : 'text-emerald-600'
                                }`}
                              >
                                • Budget {budgetPct}%
                              </span>
                            )}
                          </p>
                        </div>
                      </div>

                      <div className="flex items-center gap-1.5 shrink-0">
                        <span
                          className={`text-xs font-extrabold ${
                            group.type === 'income'
                              ? 'text-emerald-600'
                              : group.type === 'expense'
                              ? 'text-rose-600'
                              : 'text-blue-600'
                          }`}
                        >
                          {group.type === 'income' ? '+' : group.type === 'expense' ? '-' : ''}
                          {formatRupiah(group.total)}
                        </span>
                        {isExpanded ? (
                          <ChevronUp className="w-4 h-4 text-slate-400" />
                        ) : (
                          <ChevronDown className="w-4 h-4 text-slate-400" />
                        )}
                      </div>
                    </div>
                  </button>

                  {isExpanded && (
                    <div className="border-t border-slate-100 divide-y divide-slate-100 bg-slate-50/50">
                      {group.items.map(renderTxRow)}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        ) : (
          <div className="space-y-3">
            {groupedTxByDate.map((day) => (
              <div
                key={day.date}
                className="bg-white rounded-3xl border border-slate-200/70 shadow-sm overflow-hidden"
              >
                <div className="px-4 py-2.5 bg-slate-50/90 border-b border-slate-100 flex items-center justify-between gap-2">
                  <span className="text-[11px] font-extrabold text-slate-700">{day.label}</span>
                  <div className="flex items-center gap-2 text-[10px] font-bold">
                    {day.income > 0 && (
                      <span className="text-emerald-600">+{formatRupiah(day.income)}</span>
                    )}
                    {day.expense > 0 && (
                      <span className="text-rose-600">-{formatRupiah(day.expense)}</span>
                    )}
                  </div>
                </div>
                <div className="divide-y divide-slate-100">{day.items.map(renderTxRow)}</div>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* 6. GRAFIK RINGKAS & LIMIT BUDGET */}
      <section className="bg-white rounded-3xl border border-slate-200/70 shadow-sm p-4">
        <div className="flex items-center justify-between gap-2 mb-3.5">
          <div className="inline-flex bg-slate-100 p-1 rounded-2xl text-[11px] font-bold">
            <button
              type="button"
              onClick={() => setInsightMode('chart')}
              className={`px-3 py-1.5 rounded-xl flex items-center gap-1.5 transition ${
                insightMode === 'chart' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-500'
              }`}
            >
              <PieChart className="w-3.5 h-3.5" /> Grafik
            </button>
            <button
              type="button"
              onClick={() => setInsightMode('budget')}
              className={`px-3 py-1.5 rounded-xl flex items-center gap-1.5 transition ${
                insightMode === 'budget' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-500'
              }`}
            >
              <SlidersHorizontal className="w-3.5 h-3.5" /> Budget
            </button>
          </div>

          {insightMode === 'budget' ? (
            <button
              type="button"
              onClick={openBudgetSheet}
              className="text-xs font-bold text-emerald-600 hover:text-emerald-700 active:scale-95 transition"
            >
              Atur Limit
            </button>
          ) : (
            <span className="text-[11px] font-semibold text-slate-400">Porsi Pengeluaran</span>
          )}
        </div>

        {insightMode === 'chart' ? (
          donutSlices.length === 0 ? (
            <p className="text-xs text-slate-400 text-center py-5">
              Belum ada pengeluaran di {formatMonthLabel(selectedPeriodMonth)}.
            </p>
          ) : (
            <div className="flex items-center gap-4">
              <div className="relative w-32 h-32 shrink-0">
                <svg viewBox="0 0 144 144" className="w-full h-full -rotate-90">
                  <circle
                    cx="72"
                    cy="72"
                    r={donutRadius}
                    fill="transparent"
                    stroke="#f1f5f9"
                    strokeWidth="18"
                  />
                  {(() => {
                    let cumulative = 0;
                    return donutSlices.map((slice) => {
                      const dash = (slice.pct / 100) * donutCircumference;
                      const offset = -cumulative;
                      cumulative += dash;
                      return (
                        <circle
                          key={slice.id}
                          cx="72"
                          cy="72"
                          r={donutRadius}
                          fill="transparent"
                          stroke={slice.color}
                          strokeWidth="18"
                          strokeDasharray={`${dash} ${donutCircumference - dash}`}
                          strokeDashoffset={offset}
                        />
                      );
                    });
                  })()}
                </svg>
                <div className="absolute inset-0 flex flex-col items-center justify-center text-center px-3">
                  <span className="text-[9px] font-semibold text-slate-400 uppercase">
                    Total Keluar
                  </span>
                  <span className="text-[11px] font-extrabold text-slate-900 leading-tight mt-0.5">
                    {hideBalance ? '••••' : formatRupiah(expenseByCategory.total)}
                  </span>
                </div>
              </div>

              <div className="flex-1 min-w-0 space-y-2">
                {donutSlices.map((slice) => (
                  <div key={slice.id} className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2 min-w-0">
                      <span
                        className="w-2.5 h-2.5 rounded-full shrink-0"
                        style={{ backgroundColor: slice.color }}
                      />
                      <span className="text-[11px] font-semibold text-slate-700 truncate">
                        {slice.icon ? `${slice.icon} ` : ''}
                        {slice.name}
                      </span>
                    </div>
                    <span className="text-[11px] font-extrabold text-slate-900 shrink-0">
                      {Math.round(slice.pct)}%
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )
        ) : budgetedCategories.length === 0 ? (
          <div className="text-center py-4">
            <p className="text-xs text-slate-500">
              Pasang batas bulanan pada pos rawan bocor (seperti Makan, Jajan, atau Belanja).
            </p>
            <button
              type="button"
              onClick={openBudgetSheet}
              className="mt-3 px-4 py-2 rounded-xl bg-slate-900 text-white text-xs font-bold active:scale-95 transition"
            >
              + Pasang Limit Budget
            </button>
          </div>
        ) : (
          <div className="space-y-3">
            {budgetedCategories.map((b) => {
              const barColor =
                b.pct >= 100 ? 'bg-rose-500' : b.pct >= 75 ? 'bg-amber-500' : 'bg-emerald-500';
              const textColor =
                b.pct >= 100 ? 'text-rose-600' : b.pct >= 75 ? 'text-amber-600' : 'text-emerald-600';

              return (
                <div key={b.id}>
                  <div className="flex items-center justify-between text-[11px] mb-1">
                    <span className="font-bold text-slate-800">
                      {b.icon ? `${b.icon} ` : ''}
                      {b.name}
                    </span>
                    <span className={`font-extrabold ${textColor}`}>
                      {formatRupiah(b.spent)} / {formatRupiah(b.budget)} ({b.pct}%)
                    </span>
                  </div>
                  <div className="h-2 rounded-full bg-slate-100 overflow-hidden">
                    <div
                      className={`h-full rounded-full transition-all ${barColor}`}
                      style={{ width: `${Math.min(100, b.pct)}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* 7. KARTU PINTAS: TARGET TABUNGAN & UTANG/PIUTANG */}
      <div className="grid grid-cols-2 gap-2.5">
        <button
          type="button"
          onClick={openGoalsTab}
          className="bg-white p-3.5 rounded-3xl border border-slate-200/70 shadow-sm text-left hover:shadow-md active:scale-[0.98] transition"
        >
          <div className="flex items-center justify-between mb-1.5">
            <div className="w-8 h-8 rounded-2xl bg-emerald-50 text-emerald-600 flex items-center justify-center">
              <Target className="w-4 h-4" />
            </div>
            <span className="text-[10px] font-bold text-slate-400">
              {savingsSummary?.count || 0} target
            </span>
          </div>
          <p className="text-[11px] font-semibold text-slate-500">Tabungan</p>
          <p className="text-xs font-extrabold text-slate-900 mt-0.5 truncate">
            {hideBalance ? '••••••' : formatRupiah(savingsSummary?.totalSaved || 0)}
          </p>
        </button>

        <button
          type="button"
          onClick={openGoalsTab}
          className="bg-white p-3.5 rounded-3xl border border-slate-200/70 shadow-sm text-left hover:shadow-md active:scale-[0.98] transition"
        >
          <div className="flex items-center justify-between mb-1.5">
            <div className="w-8 h-8 rounded-2xl bg-amber-50 text-amber-600 flex items-center justify-center">
              <Coins className="w-4 h-4" />
            </div>
            <span className="text-[10px] font-bold text-slate-400">
              {debtSummary?.activeCount || 0} aktif
            </span>
          </div>
          <p className="text-[11px] font-semibold text-slate-500">Utang & Piutang</p>
          <p className="text-xs font-extrabold text-slate-900 mt-0.5 truncate">
            {debtSummary?.activeCount > 0
              ? hideBalance
                ? '••••••'
                : formatRupiah((debtSummary?.receivable || 0) - (debtSummary?.payable || 0))
              : 'Bersih'}
          </p>
        </button>
      </div>
    </>
  );
}