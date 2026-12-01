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
    selectedMonthSchedule,
    groupedSchedule,
    openScheduleGroups,
    setOpenScheduleGroups,
    openConfirmRecurringSheet,
    handleUnskipRecurring,
    setActiveTab,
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
    const donutRadius = 56;
    const donutCircumference = 2 * Math.PI * donutRadius;
  
    // Hitung Perbandingan Pengeluaran vs Bulan Lalu (MoM)
    const curExp = Number(monthSummary?.expense || 0);
    const prevExp = Number(prevMonthSummary?.expense || 0);
    const expDiff = curExp - prevExp;
    const expPct = prevExp > 0 ? Math.round((Math.abs(expDiff) / prevExp) * 100) : null;
  
    const renderTxRow = (tx) => {
      const wFrom = walletMap[tx.wallet_id]?.name || 'Dompet';
      const wTo = walletMap[tx.target_wallet_id]?.name || '';
      const cat = categoryMap[tx.category_id];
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
              <p className="text-xs font-bold text-slate-900 truncate">{tx.note || catName}</p>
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
        {/* Pemilih Bulan (< Desember 2026 >) + Badge Perbandingan Bulan Lalu (MoM) */}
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
  
          {/* Badge Evaluasi Perbandingan Bulan Lalu (MoM) */}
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
  
        {/* Kartu Pintas: Target Tabungan & Utang/Piutang */}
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
  
        {/* Dompet & Rekening */}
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
                  className="min-w-[152px] text-left bg-white p-3.5 rounded-3xl border border-slate-200/70 shadow-sm hover:shadow-md active:scale-[0.98] transition"
                >
                  <div className="flex items-center justify-between mb-2.5">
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
  
        {/* Grouping Jadwal Rutin: Gaji, Cicilan, Tagihan Tetap */}
        <section>
          <div className="flex items-center justify-between mb-2.5 px-0.5">
            <h2 className="text-xs font-bold text-slate-500 uppercase tracking-wider">
              Jadwal {formatMonthLabel(selectedPeriodMonth)}
            </h2>
            <button
              type="button"
              onClick={() => setActiveTab('recurring')}
              className="text-xs font-bold text-slate-700 hover:text-slate-900"
            >
              Kelola →
            </button>
          </div>
  
          {selectedMonthSchedule.length === 0 ? (
            <div className="bg-white rounded-3xl border border-dashed border-slate-300 p-5 text-center">
              <div className="w-10 h-10 rounded-2xl bg-slate-100 text-slate-400 flex items-center justify-center mx-auto mb-2">
                <Calendar className="w-5 h-5" />
              </div>
              <p className="text-xs font-medium text-slate-500">
                Tidak ada jadwal gaji, tagihan, atau cicilan di bulan ini.
              </p>
              <button
                type="button"
                onClick={() => setActiveTab('recurring')}
                className="mt-3 px-4 py-2 rounded-xl bg-slate-900 text-white text-xs font-bold active:scale-95 transition"
              >
                + Tambah Gaji & Cicilan
              </button>
            </div>
          ) : (
            <div className="space-y-3">
              {groupedSchedule
                .filter((g) => g.items.length > 0)
                .map((group) => {
                  const isOpen = openScheduleGroups[group.key];
                  const isSalaryGroup = group.key === 'salary';
                  const badgeBg =
                    group.accent === 'emerald'
                      ? 'bg-emerald-50 text-emerald-700'
                      : group.accent === 'rose'
                      ? 'bg-rose-50 text-rose-700'
                      : 'bg-amber-50 text-amber-700';
  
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
                            [group.key]: !prev[group.key],
                          }))
                        }
                        className="w-full px-4 py-3.5 flex items-center justify-between gap-2 text-left"
                      >
                        <div className="min-w-0">
                          <div className="flex items-center gap-2">
                            <span className="text-xs font-extrabold text-slate-900">
                              {group.title}
                            </span>
                            <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${badgeBg}`}>
                              {group.settledCount}/{group.items.length} {group.doneLabel}
                            </span>
                          </div>
                          <p className="text-[11px] text-slate-500 mt-0.5">
                            {group.unpaidAmount > 0
                              ? isSalaryGroup
                                ? `Menunggu masuk: ${formatRupiah(group.unpaidAmount)}`
                                : `Sisa belum dibayar: ${formatRupiah(group.unpaidAmount)}`
                              : 'Semua selesai bulan ini'}
                          </p>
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
                        <div className="divide-y divide-slate-100 border-t border-slate-100">
                          {group.items.map((item) => {
                            const isSalary = item.item_type === 'salary';
                            const settled = item.isDone || item.isSkipped;
  
                            return (
                              <div
                                key={item.id}
                                className={`px-4 py-3.5 flex items-center justify-between gap-3 transition ${
                                  settled ? 'bg-slate-50/70 opacity-75' : 'bg-white'
                                }`}
                              >
                                <div className="flex items-center gap-3 min-w-0">
                                  <div
                                    className={`w-9 h-9 rounded-2xl flex items-center justify-center shrink-0 ${
                                      isSalary
                                        ? 'bg-emerald-50 text-emerald-600'
                                        : 'bg-rose-50 text-rose-600'
                                    }`}
                                  >
                                    {isSalary ? (
                                      <ArrowDownLeft className="w-4 h-4" />
                                    ) : (
                                      <Repeat className="w-4 h-4" />
                                    )}
                                  </div>
                                  <div className="min-w-0">
                                    <div className="flex items-center gap-1.5">
                                      <p className="text-xs font-bold text-slate-900 truncate">
                                        {item.name}
                                      </p>
                                      {item.isOverdue && (
                                        <span className="shrink-0 text-[9px] font-bold bg-rose-100 text-rose-700 px-1.5 py-0.5 rounded-full">
                                          Lewat Tgl {item.due_day}
                                        </span>
                                      )}
                                    </div>
                                    <p className="text-[11px] text-slate-500 mt-0.5 truncate">
                                      Tgl {item.due_day} • {item.status.label}
                                    </p>
                                    <p className="text-xs font-extrabold text-slate-800 mt-0.5">
                                      {formatRupiah(item.amount)}
                                    </p>
                                  </div>
                                </div>
  
                                {item.isDone ? (
                                  <span className="shrink-0 flex items-center gap-1 text-[11px] font-bold text-emerald-700 bg-emerald-50 px-3 py-1.5 rounded-2xl">
                                    <CheckCircle2 className="w-3.5 h-3.5" />
                                    {isSalary ? 'Masuk' : 'Lunas'}
                                  </span>
                                ) : item.isSkipped ? (
                                  <button
                                    type="button"
                                    onClick={() => handleUnskipRecurring(item.skipRecord)}
                                    className="shrink-0 flex items-center gap-1 text-[11px] font-bold text-slate-500 bg-slate-200/70 hover:bg-slate-200 px-2.5 py-1.5 rounded-2xl active:scale-95 transition"
                                  >
                                    <RotateCcw className="w-3 h-3" />
                                    Dilewati
                                  </button>
                                ) : (
                                  <button
                                    type="button"
                                    onClick={() => openConfirmRecurringSheet(item)}
                                    className={`shrink-0 text-xs font-bold px-3.5 py-2 rounded-2xl text-white shadow-sm active:scale-95 transition ${
                                      isSalary
                                        ? 'bg-emerald-600 hover:bg-emerald-700'
                                        : 'bg-slate-900 hover:bg-slate-800'
                                    }`}
                                  >
                                    {isSalary ? 'Terima' : 'Bayar'}
                                  </button>
                                )}
                              </div>
                            );
                          })}
                        </div>
                      )}
                    </div>
                  );
                })}
            </div>
          )}
        </section>
  
        {/* Kartu Grafik Ringkas & Limit Budget per Kategori */}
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
  
        {/* Transaksi Bulan Ini (Cari Lintas Bulan + Excel + Mode Kategori / Tanggal) */}
        <section>
          <div className="flex items-center justify-between gap-2 mb-2.5 px-0.5">
            <h2 className="text-xs font-bold text-slate-500 uppercase tracking-wider">
              Transaksi ({filteredTransactions.length})
            </h2>
  
            <div className="flex items-center gap-1.5">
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
      </>
    );
  }