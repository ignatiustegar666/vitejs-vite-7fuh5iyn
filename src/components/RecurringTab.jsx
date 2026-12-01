import { useState, useMemo } from 'react';
import {
  Plus,
  ChevronDown,
  ChevronUp,
  Pencil,
  Trash2,
  ArrowDownLeft,
  Repeat,
  Receipt,
  CheckCircle2,
  X,
} from 'lucide-react';
import {
  formatRupiah,
  formatInputRibuan,
  cleanNumericInput,
  parseInputRibuan,
  toPeriodMonth,
  formatMonthLabel,
  getItemStatusForMonth,
} from '../utils/projection';

export default function RecurringTab({
  recurringItems,
  wallets,
  walletMap,
  realYear,
  realMonthIndex,
  recType,
  setRecType,
  recName,
  setRecName,
  recAmount,
  setRecAmount,
  recDueDay,
  setRecDueDay,
  recStartMonth,
  setRecStartMonth,
  recTenor,
  setRecTenor,
  recWalletId,
  setRecWalletId,
  previewPayoffLabel,
  handleAddRecurring,
  openEditRecurringSheet,
  requestDeleteRecurring,
}) {
  const [showAddForm, setShowAddForm] = useState(false);
  const [openGroups, setOpenGroups] = useState({
    salary: true,
    installment: true,
    fixed_bill: true,
    completed: false,
  });

  const currentRealPeriod = toPeriodMonth(realYear, realMonthIndex);

  // Hitung status tiap item & kelompokkan ke 4 grup rapi
  const { groups, summary } = useMemo(() => {
    const salaries = [];
    const activeInstallments = [];
    const fixedBills = [];
    const completedInstallments = [];

    for (const item of recurringItems) {
      const statusNow = getItemStatusForMonth(item, currentRealPeriod);

      if (item.item_type === 'salary') {
        salaries.push({ ...item, statusNow });
      } else if (item.item_type === 'fixed_bill') {
        fixedBills.push({ ...item, statusNow });
      } else if (item.item_type === 'installment') {
        const [startY, startM] = item.start_month.split('-').map(Number);
        const monthNumber = (realYear - startY) * 12 + (realMonthIndex + 1 - startM) + 1;
        const isCompleted = item.total_tenor && monthNumber > item.total_tenor;
        const isUpcoming = monthNumber < 1;

        const enriched = {
          ...item,
          statusNow,
          monthNumber,
          isUpcoming,
          progressPct:
            item.total_tenor && monthNumber >= 1
              ? Math.min(100, Math.round((monthNumber / item.total_tenor) * 100))
              : 0,
        };

        if (isCompleted) {
          completedInstallments.push(enriched);
        } else {
          activeInstallments.push(enriched);
        }
      }
    }

    const sortByDue = (a, b) => Number(a.due_day || 1) - Number(b.due_day || 1);
    salaries.sort(sortByDue);
    activeInstallments.sort(sortByDue);
    fixedBills.sort(sortByDue);
    completedInstallments.sort(sortByDue);

    const sumAmt = (arr) => arr.reduce((s, i) => s + Number(i.amount || 0), 0);
    const totalSalary = sumAmt(salaries);
    const totalInstallment = sumAmt(activeInstallments);
    const totalFixedBill = sumAmt(fixedBills);
    const totalCommitment = totalInstallment + totalFixedBill;

    return {
      summary: {
        totalSalary,
        totalCommitment,
        netRoutine: totalSalary - totalCommitment,
      },
      groups: [
        {
          key: 'salary',
          title: 'Gaji & Pemasukan Rutin',
          items: salaries,
          total: totalSalary,
          icon: ArrowDownLeft,
          iconBg: 'bg-emerald-50 text-emerald-600',
          badgeBg: 'bg-emerald-50 text-emerald-700',
          amountColor: 'text-emerald-600',
        },
        {
          key: 'installment',
          title: 'Cicilan Aktif (Tenor)',
          items: activeInstallments,
          total: totalInstallment,
          icon: Repeat,
          iconBg: 'bg-rose-50 text-rose-600',
          badgeBg: 'bg-rose-50 text-rose-700',
          amountColor: 'text-rose-600',
        },
        {
          key: 'fixed_bill',
          title: 'Tagihan Tetap Bulanan',
          items: fixedBills,
          total: totalFixedBill,
          icon: Receipt,
          iconBg: 'bg-amber-50 text-amber-600',
          badgeBg: 'bg-amber-50 text-amber-700',
          amountColor: 'text-amber-700',
        },
        {
          key: 'completed',
          title: 'Cicilan Sudah Lunas',
          items: completedInstallments,
          total: 0,
          icon: CheckCircle2,
          iconBg: 'bg-slate-100 text-slate-500',
          badgeBg: 'bg-slate-100 text-slate-600',
          amountColor: 'text-slate-400',
        },
      ],
    };
  }, [recurringItems, currentRealPeriod, realYear, realMonthIndex]);

  async function onSubmitForm(e) {
    const valid = recName.trim() && parseInputRibuan(recAmount) > 0;
    await handleAddRecurring(e);
    if (valid) setShowAddForm(false);
  }

  return (
    <div className="space-y-4 animate-fade">
      {/* Ringkasan Komitmen Rutin / Bulan + Tombol Tambah */}
      <section className="bg-white rounded-3xl border border-slate-200/70 shadow-sm p-4">
        <div className="flex items-center justify-between gap-2 mb-3">
          <div>
            <h2 className="text-sm font-extrabold text-slate-900">Ringkasan Rutin / Bulan</h2>
            <p className="text-[11px] text-slate-400">Otomatis masuk jadwal & proyeksi 12 bulan</p>
          </div>
          <button
            type="button"
            onClick={() => setShowAddForm((prev) => !prev)}
            className={`shrink-0 px-3.5 py-2 rounded-2xl text-xs font-bold flex items-center gap-1 shadow-sm active:scale-95 transition ${
              showAddForm
                ? 'bg-slate-100 text-slate-700'
                : 'bg-slate-900 text-white'
            }`}
          >
            {showAddForm ? (
              <>
                <X className="w-3.5 h-3.5" /> Tutup
              </>
            ) : (
              <>
                <Plus className="w-3.5 h-3.5 stroke-[2.5]" /> Tambah
              </>
            )}
          </button>
        </div>

        <div className="grid grid-cols-3 gap-2 text-[11px]">
          <div className="bg-emerald-50/70 rounded-2xl p-2.5">
            <p className="text-emerald-700/70 font-medium">Gaji Rutin</p>
            <p className="font-extrabold text-emerald-700 mt-0.5 truncate">
              {formatRupiah(summary.totalSalary)}
            </p>
          </div>
          <div className="bg-rose-50/70 rounded-2xl p-2.5">
            <p className="text-rose-700/70 font-medium">Komitmen</p>
            <p className="font-extrabold text-rose-600 mt-0.5 truncate">
              {formatRupiah(summary.totalCommitment)}
            </p>
          </div>
          <div className="bg-slate-100/80 rounded-2xl p-2.5">
            <p className="text-slate-500 font-medium">Sisa Rutin</p>
            <p
              className={`font-extrabold mt-0.5 truncate ${
                summary.netRoutine >= 0 ? 'text-slate-900' : 'text-rose-700'
              }`}
            >
              {formatRupiah(summary.netRoutine)}
            </p>
          </div>
        </div>
      </section>

      {/* Form Tambah Rutin (Muncul saat tombol + Tambah diklik) */}
      {showAddForm && (
        <section className="bg-white rounded-3xl border border-slate-200/80 shadow-md p-5 animate-pop">
          <h3 className="text-sm font-extrabold text-slate-900 mb-3">
            Tambah Gaji, Cicilan, atau Tagihan
          </h3>

          <div className="grid grid-cols-3 gap-1.5 bg-slate-100 p-1 rounded-2xl mb-4 text-xs font-bold">
            <button
              type="button"
              onClick={() => setRecType('salary')}
              className={`py-2.5 rounded-xl transition ${
                recType === 'salary' ? 'bg-emerald-600 text-white shadow-sm' : 'text-slate-500'
              }`}
            >
              Gaji Rutin
            </button>
            <button
              type="button"
              onClick={() => setRecType('installment')}
              className={`py-2.5 rounded-xl transition ${
                recType === 'installment' ? 'bg-slate-900 text-white shadow-sm' : 'text-slate-500'
              }`}
            >
              Cicilan
            </button>
            <button
              type="button"
              onClick={() => setRecType('fixed_bill')}
              className={`py-2.5 rounded-xl transition ${
                recType === 'fixed_bill' ? 'bg-amber-600 text-white shadow-sm' : 'text-slate-500'
              }`}
            >
              Tagihan
            </button>
          </div>

          <form onSubmit={onSubmitForm} className="space-y-3.5">
            <div>
              <label className="text-xs font-semibold text-slate-500">
                {recType === 'salary'
                  ? 'Nama Perusahaan / Sumber Gaji'
                  : recType === 'installment'
                  ? 'Nama Cicilan Kredit'
                  : 'Nama Tagihan Bulanan'}
              </label>
              <input
                type="text"
                required
                placeholder={
                  recType === 'salary'
                    ? 'Contoh: Gaji Suami / Gaji Istri'
                    : recType === 'installment'
                    ? 'Contoh: Cicilan Motor / KPR / Kartu Kredit'
                    : 'Contoh: WiFi Rumah / Listrik / BPJS'
                }
                value={recName}
                onChange={(e) => setRecName(e.target.value)}
                className="w-full mt-1.5 px-4 py-3 text-xs font-medium rounded-2xl bg-slate-50 border border-slate-200"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="text-xs font-semibold text-slate-500">Nominal / Bln</label>
                <div className="relative mt-1.5">
                  <span className="absolute left-3.5 top-1/2 -translate-y-1/2 text-xs font-bold text-slate-400">
                    Rp
                  </span>
                  <input
                    type="text"
                    inputMode="numeric"
                    required
                    placeholder="1.000.000"
                    value={formatInputRibuan(recAmount)}
                    onChange={(e) => setRecAmount(cleanNumericInput(e.target.value))}
                    className="w-full pl-9 pr-3 py-3 text-xs font-bold rounded-2xl bg-slate-50 border border-slate-200"
                  />
                </div>
              </div>
              <div>
                <label className="text-xs font-semibold text-slate-500">
                  {recType === 'salary' ? 'Tgl Cair' : 'Tgl Jatuh Tempo'}
                </label>
                <input
                  type="number"
                  min="1"
                  max="31"
                  value={recDueDay}
                  onChange={(e) => setRecDueDay(e.target.value)}
                  className="w-full mt-1.5 px-3.5 py-3 text-xs font-bold rounded-2xl bg-slate-50 border border-slate-200"
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="text-xs font-semibold text-slate-500">
                  {recType === 'installment' ? 'Bulan Cicilan ke-1' : 'Mulai Bulan'}
                </label>
                <input
                  type="month"
                  required
                  value={recStartMonth}
                  onChange={(e) => setRecStartMonth(e.target.value)}
                  className="w-full mt-1.5 px-3 py-3 text-xs font-semibold rounded-2xl bg-slate-50 border border-slate-200"
                />
              </div>

              {recType === 'installment' ? (
                <div>
                  <label className="text-xs font-semibold text-slate-500">Total Tenor (Bln)</label>
                  <input
                    type="number"
                    required
                    min="1"
                    value={recTenor}
                    onChange={(e) => setRecTenor(e.target.value)}
                    className="w-full mt-1.5 px-3.5 py-3 text-xs font-bold rounded-2xl bg-slate-50 border border-slate-200"
                  />
                </div>
              ) : (
                <div>
                  <label className="text-xs font-semibold text-slate-500">Dompet Default</label>
                  <select
                    value={recWalletId}
                    onChange={(e) => setRecWalletId(e.target.value)}
                    className="w-full mt-1.5 px-3 py-3 text-xs font-semibold rounded-2xl bg-slate-50 border border-slate-200"
                  >
                    {wallets.map((w) => (
                      <option key={w.id} value={w.id}>
                        {w.name}
                      </option>
                    ))}
                  </select>
                </div>
              )}
            </div>

            {recType === 'installment' && (
              <div>
                <label className="text-xs font-semibold text-slate-500">Dompet Pembayaran</label>
                <select
                  value={recWalletId}
                  onChange={(e) => setRecWalletId(e.target.value)}
                  className="w-full mt-1.5 px-3 py-3 text-xs font-semibold rounded-2xl bg-slate-50 border border-slate-200"
                >
                  {wallets.map((w) => (
                    <option key={w.id} value={w.id}>
                      {w.name}
                    </option>
                  ))}
                </select>
              </div>
            )}

            {recType === 'installment' && previewPayoffLabel && (
              <div className="bg-blue-50/90 border border-blue-200/80 rounded-2xl p-3 text-[11px] text-blue-800">
                Otomatis muncul selama <strong>{recTenor}x</strong> hingga bulan terakhir:{' '}
                <strong>{previewPayoffLabel}</strong>, lalu otomatis selesai.
              </div>
            )}

            <button
              type="submit"
              className="w-full py-3.5 rounded-2xl bg-slate-900 text-white text-xs font-bold shadow-md active:scale-[0.98] transition"
            >
              Simpan ke Daftar Rutin
            </button>
          </form>
        </section>
      )}

      {/* Daftar Rutin Tergroup (Accordion) */}
      {recurringItems.length === 0 ? (
        <div className="bg-white rounded-3xl border border-dashed border-slate-300 p-6 text-center">
          <p className="text-xs font-medium text-slate-500">
            Belum ada jadwal gaji, cicilan, atau tagihan tetap.
          </p>
          <button
            type="button"
            onClick={() => setShowAddForm(true)}
            className="mt-3 px-4 py-2.5 rounded-2xl bg-slate-900 text-white text-xs font-bold active:scale-95 transition"
          >
            + Buat Jadwal Rutin Pertama
          </button>
        </div>
      ) : (
        <div className="space-y-3">
          {groups
            .filter((g) => g.items.length > 0)
            .map((group) => {
              const GIcon = group.icon;
              const isOpen = openGroups[group.key];
              const isCompletedGroup = group.key === 'completed';

              return (
                <section
                  key={group.key}
                  className="bg-white rounded-3xl border border-slate-200/70 shadow-sm overflow-hidden"
                >
                  <button
                    type="button"
                    onClick={() =>
                      setOpenGroups((prev) => ({ ...prev, [group.key]: !prev[group.key] }))
                    }
                    className="w-full px-4 py-3.5 flex items-center justify-between gap-2 text-left"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <div
                        className={`w-9 h-9 rounded-2xl flex items-center justify-center shrink-0 ${group.iconBg}`}
                      >
                        <GIcon className="w-4 h-4" />
                      </div>
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5">
                          <h3 className="text-xs font-extrabold text-slate-900 truncate">
                            {group.title}
                          </h3>
                          <span
                            className={`shrink-0 text-[10px] font-bold px-2 py-0.5 rounded-full ${group.badgeBg}`}
                          >
                            {group.items.length}
                          </span>
                        </div>
                        <p className={`text-[11px] font-bold mt-0.5 ${group.amountColor}`}>
                          {isCompletedGroup
                            ? 'Riwayat cicilan yang sudah selesai'
                            : `${formatRupiah(group.total)} / bulan`}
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
                    <div className="divide-y divide-slate-100 border-t border-slate-100">
                      {group.items.map((item) => {
                        const walletName = walletMap[item.default_wallet_id]?.name;

                        return (
                          <div
                            key={item.id}
                            className={`px-4 py-3.5 flex items-center justify-between gap-3 ${
                              isCompletedGroup ? 'bg-slate-50/70 opacity-75' : 'bg-white'
                            }`}
                          >
                            <div className="min-w-0 flex-1">
                              <div className="flex items-center gap-1.5">
                                <p className="text-xs font-bold text-slate-900 truncate">
                                  {item.name}
                                </p>
                                {item.isUpcoming && (
                                  <span className="shrink-0 text-[9px] font-bold bg-blue-50 text-blue-600 px-1.5 py-0.5 rounded-full">
                                    Mulai {formatMonthLabel(item.start_month)}
                                  </span>
                                )}
                              </div>

                              <p className="text-[11px] text-slate-500 mt-0.5 truncate">
                                <strong className="text-slate-800">
                                  {formatRupiah(item.amount)}
                                </strong>
                                /bln • Tgl {item.due_day}
                                {walletName ? ` • ${walletName}` : ''}
                              </p>

                              {/* Progress Bar Tenor untuk Cicilan Aktif */}
                              {item.item_type === 'installment' && !isCompletedGroup && (
                                <div className="mt-2">
                                  <div className="flex items-center justify-between text-[10px] mb-1">
                                    <span className="font-bold text-blue-600">
                                      {item.statusNow
                                        ? item.statusNow.label
                                        : `Tenor ${item.total_tenor}x`}
                                    </span>
                                    {item.statusNow && (
                                      <span className="font-bold text-slate-400">
                                        {item.progressPct}%
                                      </span>
                                    )}
                                  </div>
                                  <div className="h-1.5 rounded-full bg-slate-100 overflow-hidden">
                                    <div
                                      className="h-full rounded-full bg-slate-900 transition-all"
                                      style={{ width: `${item.progressPct}%` }}
                                    />
                                  </div>
                                </div>
                              )}
                            </div>

                            <div className="flex items-center gap-1 shrink-0">
                              <button
                                type="button"
                                onClick={() => openEditRecurringSheet(item)}
                                className="p-2 rounded-2xl bg-slate-100 text-slate-600 hover:bg-slate-200 hover:text-slate-900 active:scale-95 transition"
                                aria-label="Edit item rutin"
                              >
                                <Pencil className="w-3.5 h-3.5" />
                              </button>
                              <button
                                type="button"
                                onClick={() => requestDeleteRecurring(item)}
                                className="p-2 rounded-2xl text-slate-400 hover:text-rose-600 hover:bg-rose-50 active:scale-95 transition"
                                aria-label="Hapus item rutin"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </section>
              );
            })}
        </div>
      )}
    </div>
  );
}