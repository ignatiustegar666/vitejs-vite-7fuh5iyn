import { useState, useMemo } from 'react';
import {
  Target,
  Coins,
  Plus,
  Minus,
  Pencil,
  Trash2,
  CheckCircle2,
  X,
  ArrowDownLeft,
  ArrowUpRight,
  Calendar,
  Sparkles,
  RotateCcw,
} from 'lucide-react';
import { supabase } from '../lib/supabase';
import {
  formatRupiah,
  formatInputRibuan,
  cleanNumericInput,
  parseInputRibuan,
} from '../utils/projection';

const GOAL_EMOJIS = ['🎯', '🛡️', '🎓', '🏠', '🚗', '✈️', '🏥', '💍', '📱', '🎁'];

function getMonthsUntil(targetDateStr) {
  if (!targetDateStr) return null;
  const now = new Date();
  const [y, m] = targetDateStr.split('-').map(Number);
  if (!y || !m) return null;
  const diff = (y - now.getFullYear()) * 12 + (m - (now.getMonth() + 1));
  return Math.max(1, diff);
}

export default function GoalsDebtsView({
  profile,
  wallets,
  savingsGoals,
  debts,
  hideBalance,
  onRefresh,
  showToast,
  setDialog,
}) {
  const [subTab, setSubTab] = useState('goals'); // goals | debts
  const [debtFilter, setDebtFilter] = useState('active'); // active | settled

  // Bottom Sheet: Tambah / Edit Target Tabungan
  const [goalSheetOpen, setGoalSheetOpen] = useState(false);
  const [editingGoal, setEditingGoal] = useState(null);
  const [goalName, setGoalName] = useState('');
  const [goalIcon, setGoalIcon] = useState('🎯');
  const [goalTarget, setGoalTarget] = useState('');
  const [goalCurrent, setGoalCurrent] = useState('');
  const [goalDate, setGoalDate] = useState('');
  const [savingGoal, setSavingGoal] = useState(false);

  // Bottom Sheet: Isi / Tarik Dana Tabungan
  const [fundGoal, setFundGoal] = useState(null);
  const [fundMode, setFundMode] = useState('add'); // add | withdraw
  const [fundAmount, setFundAmount] = useState('');
  const [fundSyncWallet, setFundSyncWallet] = useState(false);
  const [fundWalletId, setFundWalletId] = useState('');
  const [savingFund, setSavingFund] = useState(false);

  // Bottom Sheet: Tambah / Edit Utang / Piutang
  const [debtSheetOpen, setDebtSheetOpen] = useState(false);
  const [editingDebt, setEditingDebt] = useState(null);
  const [debtType, setDebtType] = useState('receivable'); // receivable | payable
  const [debtPerson, setDebtPerson] = useState('');
  const [debtAmount, setDebtAmount] = useState('');
  const [debtDueDate, setDebtDueDate] = useState('');
  const [debtNote, setDebtNote] = useState('');
  const [savingDebt, setSavingDebt] = useState(false);

  // Bottom Sheet: Catat Pembayaran / Pelunasan Utang / Piutang
  const [payDebt, setPayDebt] = useState(null);
  const [payAmount, setPayAmount] = useState('');
  const [paySyncWallet, setPaySyncWallet] = useState(true);
  const [payWalletId, setPayWalletId] = useState('');
  const [savingPay, setSavingPay] = useState(false);

  // Ringkasan Tabungan
  const goalSummary = useMemo(() => {
    let totalSaved = 0;
    let totalTarget = 0;
    for (const g of savingsGoals) {
      totalSaved += Number(g.current_amount || 0);
      totalTarget += Number(g.target_amount || 0);
    }
    const overallPct = totalTarget > 0 ? Math.min(100, Math.round((totalSaved / totalTarget) * 100)) : 0;
    return { totalSaved, totalTarget, overallPct };
  }, [savingsGoals]);

  // Ringkasan Utang & Piutang
  const debtSummary = useMemo(() => {
    let receivableRemaining = 0;
    let payableRemaining = 0;
    for (const d of debts) {
      if (d.is_settled) continue;
      const rem = Math.max(0, Number(d.amount || 0) - Number(d.paid_amount || 0));
      if (d.debt_type === 'receivable') receivableRemaining += rem;
      else payableRemaining += rem;
    }
    return { receivableRemaining, payableRemaining };
  }, [debts]);

  const filteredDebts = useMemo(() => {
    return debts.filter((d) => (debtFilter === 'settled' ? d.is_settled : !d.is_settled));
  }, [debts, debtFilter]);

  // ==================== HANDLERS TABUNGAN (GOALS) ====================
  function openNewGoalSheet() {
    setEditingGoal(null);
    setGoalName('');
    setGoalIcon('🎯');
    setGoalTarget('');
    setGoalCurrent('');
    setGoalDate('');
    setGoalSheetOpen(true);
  }

  function openEditGoalSheet(g) {
    setEditingGoal(g);
    setGoalName(g.name || '');
    setGoalIcon(g.icon || '🎯');
    setGoalTarget(String(Math.round(Number(g.target_amount || 0))));
    const cur = Math.round(Number(g.current_amount || 0));
    setGoalCurrent(cur > 0 ? String(cur) : '');
    setGoalDate(g.target_date || '');
    setGoalSheetOpen(true);
  }

  async function handleSaveGoal(e) {
    e.preventDefault();
    const targetNum = parseInputRibuan(goalTarget);
    const currentNum = parseInputRibuan(goalCurrent);
    if (!goalName.trim() || targetNum <= 0) {
      return showToast('Isi nama target & nominal target', 'error');
    }

    setSavingGoal(true);
    try {
      const payload = {
        name: goalName.trim(),
        icon: goalIcon || '🎯',
        target_amount: targetNum,
        current_amount: currentNum,
        target_date: goalDate || null,
      };

      if (editingGoal) {
        const { error } = await supabase
          .from('savings_goals')
          .update(payload)
          .eq('id', editingGoal.id);
        if (error) throw error;
        showToast('Target tabungan diperbarui');
      } else {
        const { error } = await supabase
          .from('savings_goals')
          .insert({ ...payload, family_id: profile.family_id });
        if (error) throw error;
        showToast('Kantong tabungan baru dibuat!');
      }

      setGoalSheetOpen(false);
      await onRefresh();
    } catch (err) {
      showToast(err.message || 'Gagal menyimpan target tabungan', 'error');
    } finally {
      setSavingGoal(false);
    }
  }

  function requestDeleteGoal(g) {
    setGoalSheetOpen(false);
    setDialog({
      title: `Hapus Target "${g.name}"?`,
      message: 'Kantong tabungan ini akan dihapus. Saldo dompet Anda tidak akan berubah.',
      confirmText: 'Ya, Hapus',
      tone: 'danger',
      onConfirm: async () => {
        const { error } = await supabase.from('savings_goals').delete().eq('id', g.id);
        if (error) return showToast('Gagal menghapus target', 'error');
        await onRefresh();
        showToast('Target tabungan dihapus');
      },
    });
  }

  function openFundSheet(g, mode) {
    setFundGoal(g);
    setFundMode(mode);
    setFundAmount('');
    setFundSyncWallet(false);
    setFundWalletId(wallets[0]?.id || '');
  }

  async function handleFundSubmit(e) {
    e.preventDefault();
    if (!fundGoal) return;
    const amt = parseInputRibuan(fundAmount);
    if (amt <= 0) return showToast('Masukkan nominal yang valid', 'error');

    const prevSaved = Number(fundGoal.current_amount || 0);
    const nextSaved = fundMode === 'add' ? prevSaved + amt : Math.max(0, prevSaved - amt);

    setSavingFund(true);
    try {
      const { error } = await supabase
        .from('savings_goals')
        .update({ current_amount: nextSaved })
        .eq('id', fundGoal.id);
      if (error) throw error;

      // Opsional: sesuaikan saldo dompet tanpa mencampur grafik pengeluaran
      if (fundSyncWallet && fundWalletId) {
        const targetWallet = wallets.find((w) => w.id === fundWalletId);
        if (targetWallet) {
          const nextBal =
            fundMode === 'add'
              ? Number(targetWallet.balance || 0) - amt
              : Number(targetWallet.balance || 0) + amt;
          await supabase.from('wallets').update({ balance: nextBal }).eq('id', targetWallet.id);
        }
      }

      setFundGoal(null);
      await onRefresh();
      showToast(
        fundMode === 'add'
          ? `Berhasil menabung ${formatRupiah(amt)}!`
          : `Dana ditarik ${formatRupiah(amt)}`
      );
    } catch (err) {
      showToast(err.message || 'Gagal memperbarui tabungan', 'error');
    } finally {
      setSavingFund(false);
    }
  }

  // ==================== HANDLERS UTANG & PIUTANG ====================
  function openNewDebtSheet(defaultType = 'receivable') {
    setEditingDebt(null);
    setDebtType(defaultType);
    setDebtPerson('');
    setDebtAmount('');
    setDebtDueDate('');
    setDebtNote('');
    setDebtSheetOpen(true);
  }

  function openEditDebtSheet(d) {
    setEditingDebt(d);
    setDebtType(d.debt_type);
    setDebtPerson(d.person_name || '');
    setDebtAmount(String(Math.round(Number(d.amount || 0))));
    setDebtDueDate(d.due_date || '');
    setDebtNote(d.note || '');
    setDebtSheetOpen(true);
  }

  async function handleSaveDebt(e) {
    e.preventDefault();
    const amt = parseInputRibuan(debtAmount);
    if (!debtPerson.trim() || amt <= 0) {
      return showToast('Isi nama orang & nominal', 'error');
    }

    setSavingDebt(true);
    try {
      const payload = {
        debt_type: debtType,
        person_name: debtPerson.trim(),
        amount: amt,
        due_date: debtDueDate || null,
        note: debtNote.trim() || null,
      };

      if (editingDebt) {
        const paid = Number(editingDebt.paid_amount || 0);
        const { error } = await supabase
          .from('debts')
          .update({ ...payload, is_settled: paid >= amt })
          .eq('id', editingDebt.id);
        if (error) throw error;
        showToast('Catatan diperbarui');
      } else {
        const { error } = await supabase
          .from('debts')
          .insert({ ...payload, family_id: profile.family_id, paid_amount: 0, is_settled: false });
        if (error) throw error;
        showToast(debtType === 'receivable' ? 'Piutang dicatat!' : 'Utang dicatat!');
      }

      setDebtSheetOpen(false);
      await onRefresh();
    } catch (err) {
      showToast(err.message || 'Gagal menyimpan catatan', 'error');
    } finally {
      setSavingDebt(false);
    }
  }

  function requestDeleteDebt(d) {
    setDebtSheetOpen(false);
    setDialog({
      title: `Hapus Catatan "${d.person_name}"?`,
      message: 'Catatan utang/piutang ini akan dihapus permanen tanpa mengubah saldo dompet.',
      confirmText: 'Ya, Hapus',
      tone: 'danger',
      onConfirm: async () => {
        const { error } = await supabase.from('debts').delete().eq('id', d.id);
        if (error) return showToast('Gagal menghapus catatan', 'error');
        await onRefresh();
        showToast('Catatan dihapus');
      },
    });
  }

  function openPayDebtSheet(d) {
    const remaining = Math.max(0, Math.round(Number(d.amount || 0) - Number(d.paid_amount || 0)));
    setPayDebt(d);
    setPayAmount(String(remaining));
    setPaySyncWallet(true);
    setPayWalletId(wallets[0]?.id || '');
  }

  async function handlePayDebtSubmit(e) {
    e.preventDefault();
    if (!payDebt) return;
    const amt = parseInputRibuan(payAmount);
    if (amt <= 0) return showToast('Masukkan nominal yang valid', 'error');

    const totalAmt = Number(payDebt.amount || 0);
    const nextPaid = Math.min(totalAmt, Number(payDebt.paid_amount || 0) + amt);
    const settled = nextPaid >= totalAmt;

    setSavingPay(true);
    try {
      const { error } = await supabase
        .from('debts')
        .update({ paid_amount: nextPaid, is_settled: settled })
        .eq('id', payDebt.id);
      if (error) throw error;

      // Sesuaikan saldo dompet langsung (tanpa merusak grafik pengeluaran bulanan)
      if (paySyncWallet && payWalletId) {
        const targetWallet = wallets.find((w) => w.id === payWalletId);
        if (targetWallet) {
          const isReceivable = payDebt.debt_type === 'receivable';
          const nextBal = isReceivable
            ? Number(targetWallet.balance || 0) + amt
            : Number(targetWallet.balance || 0) - amt;
          await supabase.from('wallets').update({ balance: nextBal }).eq('id', targetWallet.id);
        }
      }

      setPayDebt(null);
      await onRefresh();
      showToast(settled ? 'Lunas! Status berhasil diperbarui' : 'Pembayaran sebagian dicatat');
    } catch (err) {
      showToast(err.message || 'Gagal mencatat pembayaran', 'error');
    } finally {
      setSavingPay(false);
    }
  }

  async function handleReopenDebt(d) {
    const { error } = await supabase
      .from('debts')
      .update({ paid_amount: 0, is_settled: false })
      .eq('id', d.id);
    if (error) return showToast('Gagal membuka ulang catatan', 'error');
    await onRefresh();
    showToast('Catatan diaktifkan kembali');
  }

  return (
    <div className="space-y-4 animate-fade">
      {/* Switcher Sub-Tab: Tabungan (Goals) vs Utang/Piutang */}
      <div className="grid grid-cols-2 gap-1.5 bg-white p-1.5 rounded-2xl border border-slate-200/70 shadow-sm text-xs font-bold">
        <button
          type="button"
          onClick={() => setSubTab('goals')}
          className={`py-2.5 rounded-xl flex items-center justify-center gap-1.5 transition ${
            subTab === 'goals' ? 'bg-slate-900 text-white shadow-sm' : 'text-slate-500'
          }`}
        >
          <Target className="w-3.5 h-3.5" /> Target Tabungan
        </button>
        <button
          type="button"
          onClick={() => setSubTab('debts')}
          className={`py-2.5 rounded-xl flex items-center justify-center gap-1.5 transition ${
            subTab === 'debts' ? 'bg-slate-900 text-white shadow-sm' : 'text-slate-500'
          }`}
        >
          <Coins className="w-3.5 h-3.5" /> Utang & Piutang
        </button>
      </div>

      {/* ==================== BAGIAN 1: KANTONG TARGET TABUNGAN ==================== */}
      {subTab === 'goals' && (
        <div className="space-y-4">
          <section className="bg-white rounded-3xl border border-slate-200/70 shadow-sm p-4">
            <div className="flex items-center justify-between gap-2">
              <div>
                <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                  Total Dana Terkumpul
                </p>
                <p className="text-xl font-extrabold text-slate-900 mt-0.5">
                  {hideBalance ? 'Rp ••••••••' : formatRupiah(goalSummary.totalSaved)}
                </p>
                <p className="text-[11px] text-slate-500 mt-0.5">
                  Dari total target {formatRupiah(goalSummary.totalTarget)} ({goalSummary.overallPct}%)
                </p>
              </div>
              <button
                type="button"
                onClick={openNewGoalSheet}
                className="shrink-0 px-3.5 py-2.5 rounded-2xl bg-slate-900 text-white text-xs font-bold flex items-center gap-1 shadow-sm active:scale-95 transition"
              >
                <Plus className="w-3.5 h-3.5 stroke-[2.5]" /> Target
              </button>
            </div>

            {goalSummary.totalTarget > 0 && (
              <div className="h-2 rounded-full bg-slate-100 overflow-hidden mt-3">
                <div
                  className="h-full rounded-full bg-emerald-500 transition-all"
                  style={{ width: `${goalSummary.overallPct}%` }}
                />
              </div>
            )}
          </section>

          {savingsGoals.length === 0 ? (
            <div className="bg-white rounded-3xl border border-dashed border-slate-300 p-6 text-center">
              <p className="text-2xl mb-1">🎯</p>
              <p className="text-xs font-bold text-slate-700">Belum Ada Kantong Tabungan</p>
              <p className="text-[11px] text-slate-500 mt-1">
                Pisahkan pos seperti Dana Darurat, Pendidikan Anak, Pajak Kendaraan, atau Liburan.
              </p>
              <button
                type="button"
                onClick={openNewGoalSheet}
                className="mt-3.5 px-4 py-2.5 rounded-2xl bg-slate-900 text-white text-xs font-bold active:scale-95 transition"
              >
                + Buat Target Pertama
              </button>
            </div>
          ) : (
            <div className="space-y-3">
              {savingsGoals.map((g) => {
                const target = Number(g.target_amount || 0);
                const saved = Number(g.current_amount || 0);
                const remaining = Math.max(0, target - saved);
                const pct = target > 0 ? Math.min(100, Math.round((saved / target) * 100)) : 0;
                const isReached = target > 0 && saved >= target;
                const monthsLeft = getMonthsUntil(g.target_date);
                const monthlyNeeded =
                  !isReached && monthsLeft && remaining > 0
                    ? Math.ceil(remaining / monthsLeft)
                    : null;

                return (
                  <div
                    key={g.id}
                    className="bg-white rounded-3xl border border-slate-200/70 shadow-sm p-4 space-y-3"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex items-center gap-3 min-w-0">
                        <div className="w-11 h-11 rounded-2xl bg-slate-100 flex items-center justify-center text-xl shrink-0">
                          {g.icon || '🎯'}
                        </div>
                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5">
                            <h3 className="text-sm font-extrabold text-slate-900 truncate">
                              {g.name}
                            </h3>
                            {isReached && (
                              <span className="shrink-0 text-[10px] font-bold bg-emerald-50 text-emerald-700 px-2 py-0.5 rounded-full flex items-center gap-0.5">
                                <Sparkles className="w-2.5 h-2.5" /> Tercapai
                              </span>
                            )}
                          </div>
                          <p className="text-[11px] text-slate-500 mt-0.5">
                            <strong className="text-slate-800">
                              {hideBalance ? '••••••' : formatRupiah(saved)}
                            </strong>{' '}
                            / {formatRupiah(target)}
                          </p>
                        </div>
                      </div>

                      <button
                        type="button"
                        onClick={() => openEditGoalSheet(g)}
                        className="p-2 rounded-xl bg-slate-100 text-slate-500 hover:text-slate-900 active:scale-95 transition shrink-0"
                        aria-label="Edit target"
                      >
                        <Pencil className="w-3.5 h-3.5" />
                      </button>
                    </div>

                    <div>
                      <div className="flex items-center justify-between text-[11px] mb-1">
                        <span className="text-slate-500 font-medium">
                          {isReached ? 'Target sudah terpenuhi!' : `Kurang ${formatRupiah(remaining)}`}
                        </span>
                        <span className="font-extrabold text-emerald-600">{pct}%</span>
                      </div>
                      <div className="h-2 rounded-full bg-slate-100 overflow-hidden">
                        <div
                          className={`h-full rounded-full transition-all ${
                            isReached ? 'bg-emerald-500' : 'bg-slate-900'
                          }`}
                          style={{ width: `${pct}%` }}
                        />
                      </div>
                      {monthlyNeeded && (
                        <p className="text-[10px] font-semibold text-blue-600 mt-1.5 flex items-center gap-1">
                          <Calendar className="w-3 h-3" />
                          Target {g.target_date} • Nabung ~{formatRupiah(monthlyNeeded)}/bln
                        </p>
                      )}
                    </div>

                    <div className="grid grid-cols-2 gap-2 pt-1">
                      <button
                        type="button"
                        onClick={() => openFundSheet(g, 'add')}
                        className="py-2.5 rounded-2xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold flex items-center justify-center gap-1 active:scale-95 transition"
                      >
                        <Plus className="w-3.5 h-3.5 stroke-[2.5]" /> Isi Dana
                      </button>
                      <button
                        type="button"
                        disabled={saved <= 0}
                        onClick={() => openFundSheet(g, 'withdraw')}
                        className="py-2.5 rounded-2xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold flex items-center justify-center gap-1 active:scale-95 transition disabled:opacity-40"
                      >
                        <Minus className="w-3.5 h-3.5" /> Tarik
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* ==================== BAGIAN 2: UTANG & PIUTANG NON-BANK ==================== */}
      {subTab === 'debts' && (
        <div className="space-y-4">
          <section className="grid grid-cols-2 gap-3">
            <div className="bg-white rounded-3xl border border-slate-200/70 shadow-sm p-4">
              <div className="flex items-center gap-1.5 text-[11px] font-bold text-emerald-600">
                <ArrowDownLeft className="w-3.5 h-3.5" /> Piutang (Talangan)
              </div>
              <p className="text-base font-extrabold text-slate-900 mt-1.5">
                {hideBalance ? '••••••' : formatRupiah(debtSummary.receivableRemaining)}
              </p>
              <p className="text-[10px] text-slate-400 mt-0.5">Uang Anda di orang lain</p>
            </div>

            <div className="bg-white rounded-3xl border border-slate-200/70 shadow-sm p-4">
              <div className="flex items-center gap-1.5 text-[11px] font-bold text-rose-600">
                <ArrowUpRight className="w-3.5 h-3.5" /> Utang Non-Bank
              </div>
              <p className="text-base font-extrabold text-slate-900 mt-1.5">
                {hideBalance ? '••••••' : formatRupiah(debtSummary.payableRemaining)}
              </p>
              <p className="text-[10px] text-slate-400 mt-0.5">Kewajiban ke teman/saudara</p>
            </div>
          </section>

          <div className="flex items-center justify-between gap-2">
            <div className="inline-flex bg-white p-1 rounded-2xl border border-slate-200/70 text-[11px] font-bold">
              <button
                type="button"
                onClick={() => setDebtFilter('active')}
                className={`px-3 py-1.5 rounded-xl transition ${
                  debtFilter === 'active' ? 'bg-slate-900 text-white' : 'text-slate-500'
                }`}
              >
                Belum Lunas
              </button>
              <button
                type="button"
                onClick={() => setDebtFilter('settled')}
                className={`px-3 py-1.5 rounded-xl transition ${
                  debtFilter === 'settled' ? 'bg-slate-900 text-white' : 'text-slate-500'
                }`}
              >
                Lunas
              </button>
            </div>

            <button
              type="button"
              onClick={() => openNewDebtSheet('receivable')}
              className="px-3.5 py-2 rounded-2xl bg-slate-900 text-white text-xs font-bold flex items-center gap-1 shadow-sm active:scale-95 transition"
            >
              <Plus className="w-3.5 h-3.5 stroke-[2.5]" /> Catat
            </button>
          </div>

          {filteredDebts.length === 0 ? (
            <div className="bg-white rounded-3xl border border-dashed border-slate-300 p-6 text-center">
              <p className="text-xs font-medium text-slate-500">
                {debtFilter === 'active'
                  ? 'Tidak ada catatan utang atau piutang yang belum lunas.'
                  : 'Belum ada riwayat utang/piutang yang lunas.'}
              </p>
            </div>
          ) : (
            <div className="space-y-3">
              {filteredDebts.map((d) => {
                const isReceivable = d.debt_type === 'receivable';
                const total = Number(d.amount || 0);
                const paid = Number(d.paid_amount || 0);
                const remaining = Math.max(0, total - paid);
                const pct = total > 0 ? Math.min(100, Math.round((paid / total) * 100)) : 0;

                return (
                  <div
                    key={d.id}
                    className="bg-white rounded-3xl border border-slate-200/70 shadow-sm p-4 space-y-2.5"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <span
                          className={`text-[10px] font-bold uppercase px-2.5 py-0.5 rounded-full ${
                            isReceivable
                              ? 'bg-emerald-50 text-emerald-700'
                              : 'bg-rose-50 text-rose-700'
                          }`}
                        >
                          {isReceivable ? 'Piutang • Uang Kita' : 'Utang • Harus Dibayar'}
                        </span>
                        <h3 className="text-sm font-extrabold text-slate-900 mt-1.5 truncate">
                          {d.person_name}
                        </h3>
                        {d.note && <p className="text-[11px] text-slate-500 mt-0.5">{d.note}</p>}
                        {d.due_date && (
                          <p className="text-[10px] font-semibold text-slate-400 mt-1">
                            Target / Jatuh tempo: {d.due_date}
                          </p>
                        )}
                      </div>

                      <div className="flex items-center gap-1 shrink-0">
                        <button
                          type="button"
                          onClick={() => openEditDebtSheet(d)}
                          className="p-2 rounded-xl bg-slate-100 text-slate-500 hover:text-slate-900"
                          aria-label="Edit catatan"
                        >
                          <Pencil className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => requestDeleteDebt(d)}
                          className="p-2 rounded-xl text-slate-400 hover:text-rose-600 hover:bg-rose-50"
                          aria-label="Hapus catatan"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>

                    <div>
                      <div className="flex items-center justify-between text-[11px] mb-1">
                        <span className="text-slate-500">
                          {d.is_settled
                            ? `Total ${formatRupiah(total)}`
                            : `Sisa ${formatRupiah(remaining)} dari ${formatRupiah(total)}`}
                        </span>
                        <span className="font-extrabold text-slate-700">{pct}%</span>
                      </div>
                      <div className="h-1.5 rounded-full bg-slate-100 overflow-hidden">
                        <div
                          className={`h-full rounded-full transition-all ${
                            isReceivable ? 'bg-emerald-500' : 'bg-rose-500'
                          }`}
                          style={{ width: `${pct}%` }}
                        />
                      </div>
                    </div>

                    {d.is_settled ? (
                      <div className="flex items-center justify-between pt-1">
                        <span className="text-[11px] font-bold text-emerald-600 flex items-center gap-1">
                          <CheckCircle2 className="w-3.5 h-3.5" /> Sudah Lunas
                        </span>
                        <button
                          type="button"
                          onClick={() => handleReopenDebt(d)}
                          className="text-[11px] font-bold text-slate-500 hover:text-slate-800 flex items-center gap-1"
                        >
                          <RotateCcw className="w-3 h-3" /> Buka Lagi
                        </button>
                      </div>
                    ) : (
                      <button
                        type="button"
                        onClick={() => openPayDebtSheet(d)}
                        className={`w-full py-2.5 rounded-2xl text-white text-xs font-bold active:scale-[0.98] transition ${
                          isReceivable
                            ? 'bg-emerald-600 hover:bg-emerald-700'
                            : 'bg-slate-900 hover:bg-slate-800'
                        }`}
                      >
                        {isReceivable ? 'Terima Pembayaran / Pelunasan' : 'Bayar Cicilan / Lunasi'}
                      </button>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* ==================== BOTTOM SHEET: TAMBAH / EDIT TARGET TABUNGAN ==================== */}
      {goalSheetOpen && (
        <div className="fixed inset-0 bg-slate-900/50 backdrop-blur-sm z-40 flex items-end justify-center animate-fade">
          <div className="w-full max-w-md max-h-[90vh] overflow-y-auto bg-white rounded-t-[32px] p-6 pb-8 space-y-4 animate-sheet shadow-2xl">
            <div className="w-10 h-1 bg-slate-200 rounded-full mx-auto -mt-2 mb-1" />
            <div className="flex items-center justify-between">
              <h3 className="text-base font-extrabold text-slate-900">
                {editingGoal ? 'Edit Target Tabungan' : 'Buat Target Tabungan'}
              </h3>
              <button
                type="button"
                onClick={() => setGoalSheetOpen(false)}
                className="p-2 rounded-full bg-slate-100 text-slate-500"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSaveGoal} className="space-y-3.5">
              <div>
                <label className="text-xs font-semibold text-slate-500">Pilih Ikon</label>
                <div className="flex gap-1.5 overflow-x-auto no-scrollbar mt-1.5 pb-1">
                  {GOAL_EMOJIS.map((em) => (
                    <button
                      type="button"
                      key={em}
                      onClick={() => setGoalIcon(em)}
                      className={`w-10 h-10 rounded-2xl text-lg flex items-center justify-center shrink-0 border transition ${
                        goalIcon === em
                          ? 'bg-slate-900 border-slate-900 scale-105'
                          : 'bg-slate-50 border-slate-200'
                      }`}
                    >
                      {em}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label className="text-xs font-semibold text-slate-500">Nama Target</label>
                <input
                  type="text"
                  required
                  placeholder="Contoh: Dana Darurat / Pendidikan Anak / Pajak Mobil"
                  value={goalName}
                  onChange={(e) => setGoalName(e.target.value)}
                  className="w-full mt-1.5 px-4 py-3 text-sm font-semibold rounded-2xl bg-slate-50 border border-slate-200"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-xs font-semibold text-slate-500">Target Nominal</label>
                  <div className="relative mt-1.5">
                    <span className="absolute left-3.5 top-1/2 -translate-y-1/2 text-xs font-bold text-slate-400">
                      Rp
                    </span>
                    <input
                      type="text"
                      inputMode="numeric"
                      required
                      placeholder="10.000.000"
                      value={formatInputRibuan(goalTarget)}
                      onChange={(e) => setGoalTarget(cleanNumericInput(e.target.value))}
                      className="w-full pl-9 pr-3 py-3 text-xs font-bold rounded-2xl bg-slate-50 border border-slate-200"
                    />
                  </div>
                </div>
                <div>
                  <label className="text-xs font-semibold text-slate-500">Sudah Terkumpul</label>
                  <div className="relative mt-1.5">
                    <span className="absolute left-3.5 top-1/2 -translate-y-1/2 text-xs font-bold text-slate-400">
                      Rp
                    </span>
                    <input
                      type="text"
                      inputMode="numeric"
                      placeholder="0"
                      value={formatInputRibuan(goalCurrent)}
                      onChange={(e) => setGoalCurrent(cleanNumericInput(e.target.value))}
                      className="w-full pl-9 pr-3 py-3 text-xs font-bold rounded-2xl bg-slate-50 border border-slate-200"
                    />
                  </div>
                </div>
              </div>

              <div>
                <label className="text-xs font-semibold text-slate-500">
                  Target Tanggal Tercapai (opsional)
                </label>
                <input
                  type="date"
                  value={goalDate}
                  onChange={(e) => setGoalDate(e.target.value)}
                  className="w-full mt-1.5 px-3.5 py-3 text-xs font-semibold rounded-2xl bg-slate-50 border border-slate-200"
                />
              </div>

              <div className="flex gap-2 pt-1">
                {editingGoal && (
                  <button
                    type="button"
                    onClick={() => requestDeleteGoal(editingGoal)}
                    className="px-4 py-3.5 rounded-2xl bg-rose-50 text-rose-600 text-xs font-bold"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                )}
                <button
                  type="submit"
                  disabled={savingGoal}
                  className="flex-1 py-3.5 rounded-2xl bg-slate-900 text-white text-sm font-bold shadow-md active:scale-[0.98] transition disabled:opacity-50"
                >
                  {savingGoal ? 'Menyimpan...' : editingGoal ? 'Simpan Perubahan' : 'Buat Target'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ==================== BOTTOM SHEET: ISI / TARIK DANA TABUNGAN ==================== */}
      {fundGoal && (
        <div className="fixed inset-0 bg-slate-900/50 backdrop-blur-sm z-40 flex items-end justify-center animate-fade">
          <div className="w-full max-w-md bg-white rounded-t-[32px] p-6 pb-8 space-y-4 animate-sheet shadow-2xl">
            <div className="w-10 h-1 bg-slate-200 rounded-full mx-auto -mt-2 mb-1" />
            <div className="flex items-center justify-between">
              <div>
                <h3 className="text-base font-extrabold text-slate-900">
                  {fundMode === 'add' ? 'Isi Dana Tabungan' : 'Tarik Dana Tabungan'}
                </h3>
                <p className="text-xs text-slate-500 mt-0.5">
                  {fundGoal.icon} {fundGoal.name} (Terkumpul {formatRupiah(fundGoal.current_amount)})
                </p>
              </div>
              <button
                type="button"
                onClick={() => setFundGoal(null)}
                className="p-2 rounded-full bg-slate-100 text-slate-500"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleFundSubmit} className="space-y-3.5">
              <div>
                <label className="text-xs font-semibold text-slate-500">Nominal</label>
                <div className="relative mt-1.5">
                  <span className="absolute left-4 top-1/2 -translate-y-1/2 text-sm font-bold text-slate-400">
                    Rp
                  </span>
                  <input
                    type="text"
                    inputMode="numeric"
                    required
                    placeholder="0"
                    value={formatInputRibuan(fundAmount)}
                    onChange={(e) => setFundAmount(cleanNumericInput(e.target.value))}
                    className="w-full pl-11 pr-4 py-3 text-lg font-extrabold rounded-2xl bg-slate-50 border border-slate-200"
                  />
                </div>
                <div className="flex gap-1.5 mt-2 overflow-x-auto no-scrollbar">
                  {[100000, 250000, 500000, 1000000].map((val) => (
                    <button
                      type="button"
                      key={val}
                      onClick={() => setFundAmount(String(parseInputRibuan(fundAmount) + val))}
                      className="shrink-0 px-3 py-1.5 rounded-xl bg-slate-100 text-[11px] font-bold text-slate-700"
                    >
                      +{val >= 1000000 ? `${val / 1000000}jt` : `${val / 1000}rb`}
                    </button>
                  ))}
                </div>
              </div>

              <label className="flex items-start gap-2.5 bg-slate-50 border border-slate-200 rounded-2xl p-3 cursor-pointer">
                <input
                  type="checkbox"
                  checked={fundSyncWallet}
                  onChange={(e) => setFundSyncWallet(e.target.checked)}
                  className="mt-0.5 accent-slate-900"
                />
                <span className="text-[11px] text-slate-600 leading-snug">
                  <strong>Sesuaikan saldo dompet juga</strong> (centang jika dana dipindah keluar dari
                  rekening yang tercatat di aplikasi).
                </span>
              </label>

              {fundSyncWallet && (
                <select
                  value={fundWalletId}
                  onChange={(e) => setFundWalletId(e.target.value)}
                  className="w-full px-3.5 py-3 text-xs font-semibold rounded-2xl bg-slate-50 border border-slate-200"
                >
                  {wallets.map((w) => (
                    <option key={w.id} value={w.id}>
                      {w.name} ({formatRupiah(w.balance)})
                    </option>
                  ))}
                </select>
              )}

              <button
                type="submit"
                disabled={savingFund}
                className={`w-full py-3.5 rounded-2xl text-white text-sm font-bold shadow-md active:scale-[0.98] transition disabled:opacity-50 ${
                  fundMode === 'add' ? 'bg-emerald-600' : 'bg-slate-900'
                }`}
              >
                {savingFund
                  ? 'Menyimpan...'
                  : fundMode === 'add'
                  ? 'Simpan ke Tabungan'
                  : 'Konfirmasi Tarik Dana'}
              </button>
            </form>
          </div>
        </div>
      )}

      {/* ==================== BOTTOM SHEET: TAMBAH / EDIT UTANG & PIUTANG ==================== */}
      {debtSheetOpen && (
        <div className="fixed inset-0 bg-slate-900/50 backdrop-blur-sm z-40 flex items-end justify-center animate-fade">
          <div className="w-full max-w-md max-h-[90vh] overflow-y-auto bg-white rounded-t-[32px] p-6 pb-8 space-y-4 animate-sheet shadow-2xl">
            <div className="w-10 h-1 bg-slate-200 rounded-full mx-auto -mt-2 mb-1" />
            <div className="flex items-center justify-between">
              <h3 className="text-base font-extrabold text-slate-900">
                {editingDebt ? 'Edit Catatan' : 'Catat Utang / Piutang'}
              </h3>
              <button
                type="button"
                onClick={() => setDebtSheetOpen(false)}
                className="p-2 rounded-full bg-slate-100 text-slate-500"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="grid grid-cols-2 gap-1.5 bg-slate-100 p-1 rounded-2xl text-xs font-bold">
              <button
                type="button"
                onClick={() => setDebtType('receivable')}
                className={`py-2.5 rounded-xl transition ${
                  debtType === 'receivable'
                    ? 'bg-emerald-600 text-white shadow-sm'
                    : 'text-slate-500'
                }`}
              >
                Piutang (Menalangi)
              </button>
              <button
                type="button"
                onClick={() => setDebtType('payable')}
                className={`py-2.5 rounded-xl transition ${
                  debtType === 'payable' ? 'bg-rose-600 text-white shadow-sm' : 'text-slate-500'
                }`}
              >
                Utang (Pinjam)
              </button>
            </div>

            <form onSubmit={handleSaveDebt} className="space-y-3.5">
              <div>
                <label className="text-xs font-semibold text-slate-500">Nama Orang / Pihak</label>
                <input
                  type="text"
                  required
                  placeholder={
                    debtType === 'receivable'
                      ? 'Contoh: Adik / Rekan Kantor'
                      : 'Contoh: Orang Tua / Teman'
                  }
                  value={debtPerson}
                  onChange={(e) => setDebtPerson(e.target.value)}
                  className="w-full mt-1.5 px-4 py-3 text-sm font-semibold rounded-2xl bg-slate-50 border border-slate-200"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-xs font-semibold text-slate-500">Total Nominal</label>
                  <div className="relative mt-1.5">
                    <span className="absolute left-3.5 top-1/2 -translate-y-1/2 text-xs font-bold text-slate-400">
                      Rp
                    </span>
                    <input
                      type="text"
                      inputMode="numeric"
                      required
                      placeholder="500.000"
                      value={formatInputRibuan(debtAmount)}
                      onChange={(e) => setDebtAmount(cleanNumericInput(e.target.value))}
                      className="w-full pl-9 pr-3 py-3 text-xs font-bold rounded-2xl bg-slate-50 border border-slate-200"
                    />
                  </div>
                </div>
                <div>
                  <label className="text-xs font-semibold text-slate-500">Jatuh Tempo (ops.)</label>
                  <input
                    type="date"
                    value={debtDueDate}
                    onChange={(e) => setDebtDueDate(e.target.value)}
                    className="w-full mt-1.5 px-3 py-3 text-xs font-semibold rounded-2xl bg-slate-50 border border-slate-200"
                  />
                </div>
              </div>

              <div>
                <label className="text-xs font-semibold text-slate-500">Keterangan</label>
                <input
                  type="text"
                  placeholder="Contoh: Talangi belanja bareng / pinjam sementara"
                  value={debtNote}
                  onChange={(e) => setDebtNote(e.target.value)}
                  className="w-full mt-1.5 px-4 py-3 text-xs rounded-2xl bg-slate-50 border border-slate-200"
                />
              </div>

              <button
                type="submit"
                disabled={savingDebt}
                className="w-full py-3.5 rounded-2xl bg-slate-900 text-white text-sm font-bold shadow-md active:scale-[0.98] transition disabled:opacity-50"
              >
                {savingDebt ? 'Menyimpan...' : editingDebt ? 'Simpan Perubahan' : 'Simpan Catatan'}
              </button>
            </form>
          </div>
        </div>
      )}

      {/* ==================== BOTTOM SHEET: BAYAR / TERIMA UTANG & PIUTANG ==================== */}
      {payDebt && (
        <div className="fixed inset-0 bg-slate-900/50 backdrop-blur-sm z-40 flex items-end justify-center animate-fade">
          <div className="w-full max-w-md bg-white rounded-t-[32px] p-6 pb-8 space-y-4 animate-sheet shadow-2xl">
            <div className="w-10 h-1 bg-slate-200 rounded-full mx-auto -mt-2 mb-1" />
            <div className="flex items-center justify-between">
              <div>
                <h3 className="text-base font-extrabold text-slate-900">
                  {payDebt.debt_type === 'receivable'
                    ? 'Terima Pembayaran Piutang'
                    : 'Bayar Utang'}
                </h3>
                <p className="text-xs text-slate-500 mt-0.5">
                  {payDebt.person_name} • Sisa{' '}
                  {formatRupiah(Number(payDebt.amount) - Number(payDebt.paid_amount))}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setPayDebt(null)}
                className="p-2 rounded-full bg-slate-100 text-slate-500"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handlePayDebtSubmit} className="space-y-3.5">
              <div>
                <label className="text-xs font-semibold text-slate-500">
                  Nominal Dibayar (bisa cicil sebagian atau penuh)
                </label>
                <div className="relative mt-1.5">
                  <span className="absolute left-4 top-1/2 -translate-y-1/2 text-sm font-bold text-slate-400">
                    Rp
                  </span>
                  <input
                    type="text"
                    inputMode="numeric"
                    required
                    value={formatInputRibuan(payAmount)}
                    onChange={(e) => setPayAmount(cleanNumericInput(e.target.value))}
                    className="w-full pl-11 pr-4 py-3 text-lg font-extrabold rounded-2xl bg-slate-50 border border-slate-200"
                  />
                </div>
              </div>

              <label className="flex items-start gap-2.5 bg-slate-50 border border-slate-200 rounded-2xl p-3 cursor-pointer">
                <input
                  type="checkbox"
                  checked={paySyncWallet}
                  onChange={(e) => setPaySyncWallet(e.target.checked)}
                  className="mt-0.5 accent-slate-900"
                />
                <span className="text-[11px] text-slate-600 leading-snug">
                  <strong>
                    {payDebt.debt_type === 'receivable'
                      ? 'Otomatis tambahkan ke saldo dompet'
                      : 'Otomatis potong saldo dompet'}
                  </strong>{' '}
                  (tanpa memengaruhi grafik pengeluaran bulanan).
                </span>
              </label>

              {paySyncWallet && (
                <select
                  value={payWalletId}
                  onChange={(e) => setPayWalletId(e.target.value)}
                  className="w-full px-3.5 py-3 text-xs font-semibold rounded-2xl bg-slate-50 border border-slate-200"
                >
                  {wallets.map((w) => (
                    <option key={w.id} value={w.id}>
                      {w.name} ({formatRupiah(w.balance)})
                    </option>
                  ))}
                </select>
              )}

              <button
                type="submit"
                disabled={savingPay}
                className={`w-full py-3.5 rounded-2xl text-white text-sm font-bold shadow-md active:scale-[0.98] transition disabled:opacity-50 ${
                  payDebt.debt_type === 'receivable' ? 'bg-emerald-600' : 'bg-slate-900'
                }`}
              >
                {savingPay ? 'Memproses...' : 'Konfirmasi'}
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}