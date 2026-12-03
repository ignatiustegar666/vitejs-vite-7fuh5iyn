import { useState, useMemo } from 'react';
import {
  Plus,
  ChevronDown,
  ChevronUp,
  Pencil,
  Trash2,
  ArrowDownLeft,
  Smartphone,
  CreditCard,
  Home,
  Users,
  Target,
  CheckCircle2,
  X,
} from 'lucide-react';
import { supabase } from '../lib/supabase';
import {
  formatRupiah,
  formatInputRibuan,
  cleanNumericInput,
  parseInputRibuan,
  toPeriodMonth,
  formatMonthLabel,
  getItemStatusForMonth,
} from '../utils/projection';

const CHECKLIST_GROUPS = [
  {
    key: 'salary',
    shortLabel: 'Gaji',
    title: 'Gaji & Pemasukan Rutin',
    icon: ArrowDownLeft,
    iconBg: 'bg-emerald-50 text-emerald-600',
    badgeBg: 'bg-emerald-50 text-emerald-700',
    amountColor: 'text-emerald-600',
  },
  {
    key: 'paylater',
    shortLabel: 'Paylater/Pinjol',
    title: 'Paylater & Pinjol',
    icon: Smartphone,
    iconBg: 'bg-rose-50 text-rose-600',
    badgeBg: 'bg-rose-50 text-rose-700',
    amountColor: 'text-rose-600',
  },
  {
    key: 'credit_card',
    shortLabel: 'Kartu Kredit',
    title: 'Kartu Kredit (CC)',
    icon: CreditCard,
    iconBg: 'bg-violet-50 text-violet-600',
    badgeBg: 'bg-violet-50 text-violet-700',
    amountColor: 'text-violet-600',
  },
  {
    key: 'fixed_bill',
    shortLabel: 'Tagihan',
    title: 'Tagihan Wajib & Rumah Tangga',
    icon: Home,
    iconBg: 'bg-amber-50 text-amber-600',
    badgeBg: 'bg-amber-50 text-amber-700',
    amountColor: 'text-amber-700',
  },
  {
    key: 'family_debt',
    shortLabel: 'Keluarga/Utang',
    title: 'Keluarga, Utang & Arisan',
    icon: Users,
    iconBg: 'bg-blue-50 text-blue-600',
    badgeBg: 'bg-blue-50 text-blue-700',
    amountColor: 'text-blue-600',
  },
  {
    key: 'savings_edu',
    shortLabel: 'Tabungan/Kuliah',
    title: 'Tabungan & Pendidikan',
    icon: Target,
    iconBg: 'bg-teal-50 text-teal-600',
    badgeBg: 'bg-teal-50 text-teal-700',
    amountColor: 'text-teal-600',
  },
];

const DEFAULT_PROVIDERS = [
  'BCA Paylater',
  'Spinjam',
  'SPaylater',
  'Kredivo',
  'Atome',
  'TikTok Paylater',
];

function getCurrentMonthInput() {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
}

function resolveGroupKey(item) {
  if (item.item_type === 'salary') return 'salary';
  if (item.checklist_group && CHECKLIST_GROUPS.some((g) => g.key === item.checklist_group)) {
    return item.checklist_group;
  }
  return item.item_type === 'installment' ? 'paylater' : 'fixed_bill';
}

export default function RecurringTab({
  profile,
  recurringItems,
  wallets,
  walletMap,
  categories = [],
  spendingTags = [],
  tagMap = {},
  realYear,
  realMonthIndex,
  onRefresh,
  showToast,
  openEditRecurringSheet,
  requestDeleteRecurring,
}) {
  const [showAddForm, setShowAddForm] = useState(false);
  const [openGroups, setOpenGroups] = useState({
    salary: false,
    paylater: false,
    credit_card: false,
    fixed_bill: false,
    family_debt: false,
    savings_edu: false,
    completed: false,
  });
  const [openProviders, setOpenProviders] = useState({});

  // State Form Tambah Jadwal Rutin
  const defaultTagId =
    spendingTags.find((t) => t.name.toLowerCase() === 'keluarga')?.id || spendingTags[0]?.id || '';

  const [recGroup, setRecGroup] = useState('paylater');
  const [recType, setRecType] = useState('installment');
  const [recProvider, setRecProvider] = useState('');
  const [recName, setRecName] = useState('');
  const [recAmount, setRecAmount] = useState('');
  const [recDueDay, setRecDueDay] = useState('5');
  const [recStartMonth, setRecStartMonth] = useState(getCurrentMonthInput());
  const [recTenor, setRecTenor] = useState('6');
  const [recWalletId, setRecWalletId] = useState('');
  const [recCategoryId, setRecCategoryId] = useState('');
  const [recTagId, setRecTagId] = useState('');
  const [recSourceNote, setRecSourceNote] = useState('');
  const [savingRec, setSavingRec] = useState(false);

  const currentRealPeriod = toPeriodMonth(realYear, realMonthIndex);

  // Daftar penyedia Paylater/Pinjol (bawaan + custom yang pernah diinput)
  const providerSuggestions = useMemo(() => {
    const set = new Set(DEFAULT_PROVIDERS);
    for (const it of recurringItems) {
      if (it.provider_name && it.provider_name.trim()) {
        set.add(it.provider_name.trim());
      }
    }
    return Array.from(set);
  }, [recurringItems]);

  const previewPayoffLabel = useMemo(() => {
    if (recType !== 'installment' || !recStartMonth || !recTenor) return '';
    const [y, m] = recStartMonth.split('-').map(Number);
    const tenorNum = Math.max(1, Number(recTenor) || 1);
    const endDate = new Date(y, m - 1 + (tenorNum - 1), 1);
    return endDate.toLocaleDateString('id-ID', { month: 'long', year: 'numeric' });
  }, [recType, recStartMonth, recTenor]);

  const formCategories = useMemo(() => {
    const targetType = recGroup === 'salary' ? 'income' : 'expense';
    return categories.filter((c) => c.type === targetType);
  }, [categories, recGroup]);

  function handleSelectGroup(nextGroup) {
    setRecGroup(nextGroup);
    setRecCategoryId('');
    if (nextGroup === 'salary') {
      setRecType('salary');
      setRecProvider('');
    } else if (nextGroup === 'paylater') {
      setRecType('installment');
    } else {
      setRecType('fixed_bill');
      setRecProvider('');
    }
  }

  async function handleSubmitAdd(e) {
    e.preventDefault();
    if (!recName.trim()) return showToast('Nama item wajib diisi', 'error');

    const amt = parseInputRibuan(recAmount);
    const finalType = recGroup === 'salary' ? 'salary' : recType;
    const finalTagId = recTagId || defaultTagId || null;

    setSavingRec(true);
    try {
      const payload = {
        family_id: profile.family_id,
        name: recName.trim(),
        item_type: finalType,
        checklist_group: recGroup,
        provider_name: recGroup === 'paylater' && recProvider.trim() ? recProvider.trim() : null,
        amount: amt,
        due_day: Math.min(31, Math.max(1, Number(recDueDay) || 1)),
        default_wallet_id: recWalletId || wallets[0]?.id || null,
        category_id: recCategoryId || null,
        tag_id: finalTagId,
        source_note: recSourceNote.trim() || null,
        start_month: `${recStartMonth}-01`,
        total_tenor: finalType === 'installment' ? Math.max(1, Number(recTenor) || 1) : null,
        is_active: true,
      };

      const { error } = await supabase.from('recurring_items').insert(payload);
      if (error) throw error;

      setRecName('');
      setRecAmount('');
      setRecSourceNote('');
      setShowAddForm(false);
      await onRefresh();
      showToast('Jadwal rutin berhasil ditambahkan!');
    } catch (err) {
      showToast(err.message || 'Gagal menyimpan jadwal rutin', 'error');
    } finally {
      setSavingRec(false);
    }
  }

  // Kelompokkan semua item rutin ke 6 grup aktif + 1 grup cicilan lunas
  const { groups, summary } = useMemo(() => {
    const bucket = {
      salary: [],
      paylater: [],
      credit_card: [],
      fixed_bill: [],
      family_debt: [],
      savings_edu: [],
      completed: [],
    };

    for (const item of recurringItems) {
      const statusNow = getItemStatusForMonth(item, currentRealPeriod);
      const groupKey = resolveGroupKey(item);

      if (item.item_type === 'installment') {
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
          bucket.completed.push(enriched);
        } else {
          bucket[groupKey].push(enriched);
        }
      } else {
        bucket[groupKey].push({ ...item, statusNow });
      }
    }

    const sortByDue = (a, b) => Number(a.due_day || 1) - Number(b.due_day || 1);
    Object.values(bucket).forEach((arr) => arr.sort(sortByDue));

    const sumAmt = (arr) => arr.reduce((s, i) => s + Number(i.amount || 0), 0);
    const totalSalary = sumAmt(bucket.salary);
    const totalCommitment =
      sumAmt(bucket.paylater) +
      sumAmt(bucket.credit_card) +
      sumAmt(bucket.fixed_bill) +
      sumAmt(bucket.family_debt) +
      sumAmt(bucket.savings_edu);

    // Sub-grouping penyedia khusus grup Paylater & Pinjol
    const providerMap = {};
    for (const it of bucket.paylater) {
      const pName = it.provider_name?.trim() || 'Lainnya';
      if (!providerMap[pName]) {
        providerMap[pName] = { provider: pName, items: [], total: 0 };
      }
      providerMap[pName].items.push(it);
      providerMap[pName].total += Number(it.amount || 0);
    }
    const paylaterProviders = Object.values(providerMap).sort((a, b) => b.total - a.total);

    const builtGroups = CHECKLIST_GROUPS.map((def) => ({
      ...def,
      items: bucket[def.key],
      total: sumAmt(bucket[def.key]),
      providers: def.key === 'paylater' ? paylaterProviders : null,
    }));

    builtGroups.push({
      key: 'completed',
      title: 'Cicilan Sudah Lunas',
      items: bucket.completed,
      total: 0,
      icon: CheckCircle2,
      iconBg: 'bg-slate-100 text-slate-500',
      badgeBg: 'bg-slate-100 text-slate-600',
      amountColor: 'text-slate-400',
      providers: null,
    });

    return {
      summary: {
        totalSalary,
        totalCommitment,
        netRoutine: totalSalary - totalCommitment,
      },
      groups: builtGroups,
    };
  }, [recurringItems, currentRealPeriod, realYear, realMonthIndex]);

  const renderItemRow = (item, isCompletedGroup = false) => {
    const walletName = walletMap[item.default_wallet_id]?.name;
    const tag = tagMap[item.tag_id];
    const amt = Number(item.amount || 0);

    return (
      <div
        key={item.id}
        className={`px-4 py-3 flex items-center justify-between gap-3 ${
          isCompletedGroup ? 'bg-slate-50/70 opacity-75' : 'bg-white'
        }`}
      >
        <div className="min-w-0 flex-1">
          <div className="flex items-center flex-wrap gap-1.5">
            <p className="text-xs font-bold text-slate-900 truncate">{item.name}</p>
            {tag && (
              <span className="shrink-0 text-[9px] font-bold bg-slate-100 text-slate-600 px-1.5 py-0.5 rounded-full">
                {tag.icon} {tag.name}
              </span>
            )}
            {item.isUpcoming && (
              <span className="shrink-0 text-[9px] font-bold bg-blue-50 text-blue-600 px-1.5 py-0.5 rounded-full">
                Mulai {formatMonthLabel(item.start_month)}
              </span>
            )}
          </div>

          <p className="text-[11px] text-slate-500 mt-0.5 truncate">
            <strong className="text-slate-800">
              {amt > 0 ? `${formatRupiah(amt)}/bln` : 'Nominal fleksibel'}
            </strong>{' '}
            • Tgl {item.due_day}
            {walletName ? ` • ${walletName}` : ''}
          </p>

          {item.source_note && (
            <p className="text-[10px] font-semibold text-amber-700 mt-0.5 truncate">
              💡 {item.source_note}
            </p>
          )}

          {item.item_type === 'installment' && !isCompletedGroup && (
            <div className="mt-2">
              <div className="flex items-center justify-between text-[10px] mb-1">
                <span className="font-bold text-blue-600">
                  {item.statusNow ? item.statusNow.label : `Tenor ${item.total_tenor}x`}
                </span>
                {item.statusNow && (
                  <span className="font-bold text-slate-400">{item.progressPct}%</span>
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
  };

  return (
    <div className="space-y-4 animate-fade">
      {/* Ringkasan Pemasukan, Pengeluaran & Sisa Uang / Bulan */}
      <section className="bg-white rounded-3xl border border-slate-200/70 shadow-sm p-4">
        <div className="flex items-center justify-between gap-2 mb-3">
          <div>
            <h2 className="text-sm font-extrabold text-slate-900">Ringkasan Rutin / Bulan</h2>
            <p className="text-[11px] text-slate-400">Otomatis masuk checklist & proyeksi 12 bln</p>
          </div>
          <button
            type="button"
            onClick={() => setShowAddForm((prev) => !prev)}
            className={`shrink-0 px-3.5 py-2 rounded-2xl text-xs font-bold flex items-center gap-1 shadow-sm active:scale-95 transition ${
              showAddForm ? 'bg-slate-100 text-slate-700' : 'bg-slate-900 text-white'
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
            <p className="text-emerald-700/70 font-medium">Pemasukan</p>
            <p className="font-extrabold text-emerald-700 mt-0.5 truncate">
              {formatRupiah(summary.totalSalary)}
            </p>
          </div>
          <div className="bg-rose-50/70 rounded-2xl p-2.5">
            <p className="text-rose-700/70 font-medium">Pengeluaran</p>
            <p className="font-extrabold text-rose-600 mt-0.5 truncate">
              {formatRupiah(summary.totalCommitment)}
            </p>
          </div>
          <div className="bg-slate-100/80 rounded-2xl p-2.5">
            <p className="text-slate-500 font-medium">Sisa Uang</p>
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

      {/* Form Tambah Jadwal Rutin */}
      {showAddForm && (
        <section className="bg-white rounded-3xl border border-slate-200/80 shadow-md p-5 animate-pop">
          <h3 className="text-sm font-extrabold text-slate-900 mb-3">Tambah ke Checklist Bulanan</h3>

          {/* Pilih Grup Checklist */}
          <div className="grid grid-cols-3 gap-1.5 mb-4">
            {CHECKLIST_GROUPS.map((g) => {
              const active = recGroup === g.key;
              return (
                <button
                  type="button"
                  key={g.key}
                  onClick={() => handleSelectGroup(g.key)}
                  className={`py-2 px-2 rounded-2xl text-[11px] font-bold border transition ${
                    active
                      ? 'bg-slate-900 text-white border-slate-900 shadow-sm'
                      : 'bg-slate-50 text-slate-600 border-slate-200'
                  }`}
                >
                  {g.shortLabel}
                </button>
              );
            })}
          </div>

          <form onSubmit={handleSubmitAdd} className="space-y-3.5">
            {/* Jenis Bulanan Tetap vs Cicilan Tenor (kecuali Gaji) */}
            {recGroup !== 'salary' && (
              <div className="grid grid-cols-2 gap-1.5 bg-slate-100 p-1 rounded-2xl text-xs font-bold">
                <button
                  type="button"
                  onClick={() => setRecType('fixed_bill')}
                  className={`py-2 rounded-xl transition ${
                    recType === 'fixed_bill' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-500'
                  }`}
                >
                  Tagihan Bulanan
                </button>
                <button
                  type="button"
                  onClick={() => setRecType('installment')}
                  className={`py-2 rounded-xl transition ${
                    recType === 'installment' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-500'
                  }`}
                >
                  Cicilan (Ada Tenor)
                </button>
              </div>
            )}

            {/* Nama Penyedia Induk khusus Paylater & Pinjol */}
            {recGroup === 'paylater' && (
              <div>
                <label className="text-xs font-semibold text-slate-500">
                  Aplikasi / Penyedia (Induk)
                </label>
                <input
                  type="text"
                  required
                  value={recProvider}
                  onChange={(e) => setRecProvider(e.target.value)}
                  placeholder="Contoh: BCA Paylater / Spinjam / Kredivo / Atome"
                  className="w-full mt-1.5 px-4 py-3 text-xs font-bold rounded-2xl bg-slate-50 border border-slate-200"
                />
                <div className="flex gap-1.5 overflow-x-auto no-scrollbar mt-2 pb-0.5">
                  {providerSuggestions.map((p) => (
                    <button
                      type="button"
                      key={p}
                      onClick={() => setRecProvider(p)}
                      className={`shrink-0 px-2.5 py-1 rounded-xl text-[10px] font-bold border transition ${
                        recProvider === p
                          ? 'bg-rose-600 text-white border-rose-600'
                          : 'bg-slate-50 text-slate-600 border-slate-200'
                      }`}
                    >
                      {p}
                    </button>
                  ))}
                </div>
              </div>
            )}

            <div>
              <label className="text-xs font-semibold text-slate-500">
                {recGroup === 'salary'
                  ? 'Nama Sumber Gaji'
                  : recGroup === 'paylater'
                  ? 'Nama Rincian / Sub-Cicilan'
                  : 'Nama Pos / Tagihan'}
              </label>
              <input
                type="text"
                required
                placeholder={
                  recGroup === 'salary'
                    ? 'Contoh: Gaji Utama / Gaji Ko Mike'
                    : recGroup === 'paylater'
                    ? 'Contoh: QRIS Daddy / Susu Alina / Bayar Kampus'
                    : recGroup === 'credit_card'
                    ? 'Contoh: CC BCA / CC JCB / CC DBS'
                    : recGroup === 'family_debt'
                    ? 'Contoh: Uang Ibuk / Ganti Uang Cici / Arisan'
                    : recGroup === 'savings_edu'
                    ? 'Contoh: Nabung Emas Alina / Kuliah Daddy'
                    : 'Contoh: Sewa Aparna / Pascabayar IM3 / Belanja Bulanan'
                }
                value={recName}
                onChange={(e) => setRecName(e.target.value)}
                className="w-full mt-1.5 px-4 py-3 text-xs font-semibold rounded-2xl bg-slate-50 border border-slate-200"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="text-xs font-semibold text-slate-500">
                  Nominal / Bln (0 = fleksibel)
                </label>
                <div className="relative mt-1.5">
                  <span className="absolute left-3.5 top-1/2 -translate-y-1/2 text-xs font-bold text-slate-400">
                    Rp
                  </span>
                  <input
                    type="text"
                    inputMode="numeric"
                    placeholder="0"
                    value={formatInputRibuan(recAmount)}
                    onChange={(e) => setRecAmount(cleanNumericInput(e.target.value))}
                    className="w-full pl-9 pr-3 py-3 text-xs font-bold rounded-2xl bg-slate-50 border border-slate-200"
                  />
                </div>
              </div>
              <div>
                <label className="text-xs font-semibold text-slate-500">
                  {recGroup === 'salary' ? 'Tgl Cair' : 'Tgl Jatuh Tempo'}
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

              {recType === 'installment' && recGroup !== 'salary' ? (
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
                    value={recWalletId || wallets[0]?.id || ''}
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

            {recType === 'installment' && recGroup !== 'salary' && (
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-xs font-semibold text-slate-500">Dompet Pembayaran</label>
                  <select
                    value={recWalletId || wallets[0]?.id || ''}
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
                <div>
                  <label className="text-xs font-semibold text-slate-500">Kategori</label>
                  <select
                    value={recCategoryId}
                    onChange={(e) => setRecCategoryId(e.target.value)}
                    className="w-full mt-1.5 px-3 py-3 text-xs font-semibold rounded-2xl bg-slate-50 border border-slate-200"
                  >
                    <option value="">Otomatis</option>
                    {formCategories.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.icon ? `${c.icon} ` : ''}
                        {c.name}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
            )}

            {(recType !== 'installment' || recGroup === 'salary') && (
              <div>
                <label className="text-xs font-semibold text-slate-500">Kategori</label>
                <select
                  value={recCategoryId}
                  onChange={(e) => setRecCategoryId(e.target.value)}
                  className="w-full mt-1.5 px-3.5 py-3 text-xs font-semibold rounded-2xl bg-slate-50 border border-slate-200"
                >
                  <option value="">Otomatis</option>
                  {formCategories.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.icon ? `${c.icon} ` : ''}
                      {c.name}
                    </option>
                  ))}
                </select>
              </div>
            )}

            {/* Pilih Untuk Siapa */}
            {spendingTags.length > 0 && (
              <div>
                <label className="text-xs font-semibold text-slate-500">Untuk Siapa</label>
                <div className="flex flex-wrap gap-1.5 mt-1.5">
                  {spendingTags.map((t) => {
                    const active = (recTagId || defaultTagId) === t.id;
                    return (
                      <button
                        type="button"
                        key={t.id}
                        onClick={() => setRecTagId(t.id)}
                        className={`px-3 py-1.5 rounded-2xl text-xs font-bold border transition active:scale-95 ${
                          active
                            ? 'bg-slate-900 text-white border-slate-900'
                            : 'bg-slate-50 text-slate-600 border-slate-200'
                        }`}
                      >
                        {t.icon} {t.name}
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            <div>
              <label className="text-xs font-semibold text-slate-500">
                Catatan Sumber Dana / Info Tambahan (opsional)
              </label>
              <input
                type="text"
                placeholder="Contoh: Dari gaji Ko Mike / Opsi 650rb atau 1,3jt"
                value={recSourceNote}
                onChange={(e) => setRecSourceNote(e.target.value)}
                className="w-full mt-1.5 px-4 py-3 text-xs rounded-2xl bg-slate-50 border border-slate-200"
              />
            </div>

            {recType === 'installment' && recGroup !== 'salary' && previewPayoffLabel && (
              <div className="bg-blue-50/90 border border-blue-200/80 rounded-2xl p-3 text-[11px] text-blue-800">
                Otomatis muncul selama <strong>{recTenor}x</strong> hingga bulan terakhir:{' '}
                <strong>{previewPayoffLabel}</strong>, lalu otomatis selesai.
              </div>
            )}

            <button
              type="submit"
              disabled={savingRec}
              className="w-full py-3.5 rounded-2xl bg-slate-900 text-white text-xs font-bold shadow-md active:scale-[0.98] transition disabled:opacity-50"
            >
              {savingRec ? 'Menyimpan...' : 'Simpan ke Checklist Bulanan'}
            </button>
          </form>
        </section>
      )}

      {/* Daftar Rutin Tergroup */}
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
            + Buat Jadwal Pertama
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
                    <div className="border-t border-slate-100">
                      {/* Khusus Paylater & Pinjol: Tampilkan sub-grup Induk -> Sub-Cicilan */}
                      {group.providers ? (
                        <div className="p-2.5 space-y-2 bg-slate-50/60">
                          {group.providers.map((prov) => {
                            const provOpen = openProviders[prov.provider] ?? prov.items.length <= 2;
                            return (
                              <div
                                key={prov.provider}
                                className="bg-white rounded-2xl border border-slate-200/80 overflow-hidden"
                              >
                                <button
                                  type="button"
                                  onClick={() =>
                                    setOpenProviders((prev) => ({
                                      ...prev,
                                      [prov.provider]: !provOpen,
                                    }))
                                  }
                                  className="w-full px-3.5 py-2.5 flex items-center justify-between gap-2 text-left bg-slate-50/70"
                                >
                                  <div className="min-w-0">
                                    <p className="text-xs font-extrabold text-slate-900 truncate">
                                      {prov.provider}
                                    </p>
                                    <p className="text-[11px] font-bold text-rose-600">
                                      {prov.items.length} rincian • {formatRupiah(prov.total)}/bln
                                    </p>
                                  </div>
                                  {provOpen ? (
                                    <ChevronUp className="w-4 h-4 text-slate-400 shrink-0" />
                                  ) : (
                                    <ChevronDown className="w-4 h-4 text-slate-400 shrink-0" />
                                  )}
                                </button>
                                {provOpen && (
                                  <div className="divide-y divide-slate-100 border-t border-slate-100">
                                    {prov.items.map((item) => renderItemRow(item, false))}
                                  </div>
                                )}
                              </div>
                            );
                          })}
                        </div>
                      ) : (
                        <div className="divide-y divide-slate-100">
                          {group.items.map((item) => renderItemRow(item, isCompletedGroup))}
                        </div>
                      )}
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