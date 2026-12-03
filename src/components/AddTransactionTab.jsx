import { useState, useMemo } from 'react';
import {
  Zap,
  Plus,
  Pencil,
  Trash2,
  X,
  ArrowRightLeft,
  Tag,
  Settings2,
  Loader2,
  Banknote,
} from 'lucide-react';
import { supabase } from '../lib/supabase';
import {
  formatRupiah,
  formatInputRibuan,
  cleanNumericInput,
  parseInputRibuan,
} from '../utils/projection';

const PRESET_EMOJIS = ['⚡', '💵', '⛽', '🅿️', '💧', '☕', '🍜', '🛒', '🍼', '💊', '📦', '💰'];

function getTodayString() {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(
    now.getDate()
  ).padStart(2, '0')}`;
}

export default function AddTransactionTab({
  profile,
  wallets,
  categories,
  quickPresets,
  spendingTags = [],
  tagMap = {},
  txType,
  setTxType,
  txAmount,
  setTxAmount,
  txDate,
  setTxDate,
  txWalletId,
  setTxWalletId,
  txTargetWalletId,
  setTxTargetWalletId,
  txCategoryId,
  setTxCategoryId,
  txTagId,
  setTxTagId,
  txNote,
  setTxNote,
  savingTx,
  handleAddTransaction,
  openCategorySheet,
  openTagManagerSheet,
  onRefresh,
  showToast,
  setDialog,
}) {
  const [cashMode, setCashMode] = useState(false);
  const [manageMode, setManageMode] = useState(false);
  const [runningPresetId, setRunningPresetId] = useState(null);

  // Bottom Sheet Tambah / Edit Pintasan 1-Klik
  const [presetSheetOpen, setPresetSheetOpen] = useState(false);
  const [editingPreset, setEditingPreset] = useState(null);
  const [pName, setPName] = useState('');
  const [pIcon, setPIcon] = useState('⚡');
  const [pType, setPType] = useState('expense');
  const [pAmount, setPAmount] = useState('');
  const [pCategoryId, setPCategoryId] = useState('');
  const [pTagId, setPTagId] = useState('');
  const [pWalletId, setPWalletId] = useState('');
  const [savingPreset, setSavingPreset] = useState(false);

  const defaultTagId = useMemo(
    () =>
      spendingTags.find((t) => t.name.toLowerCase() === 'keluarga')?.id ||
      spendingTags[0]?.id ||
      '',
    [spendingTags]
  );

  const cashCategory = useMemo(
    () =>
      categories.find(
        (c) => c.type === 'expense' && c.name.toLowerCase().includes('ambil uang cash')
      ),
    [categories]
  );

  const filteredCategories = categories.filter((c) => c.type === txType);
  const presetCategories = categories.filter((c) => c.type === pType);

  function selectMode(mode) {
    if (mode === 'cash') {
      setCashMode(true);
      setTxType('expense');
      setTxCategoryId(cashCategory?.id || '');
      if (!txTagId && defaultTagId && setTxTagId) setTxTagId(defaultTagId);
      return;
    }
    setCashMode(false);
    setTxType(mode);
    setTxCategoryId('');
  }

  function openNewPresetSheet() {
    setEditingPreset(null);
    setPName('');
    setPIcon('⚡');
    setPType('expense');
    setPAmount('');
    setPCategoryId('');
    setPTagId(defaultTagId);
    setPWalletId(wallets[0]?.id || '');
    setPresetSheetOpen(true);
  }

  function openEditPresetSheet(p) {
    setEditingPreset(p);
    setPName(p.name || '');
    setPIcon(p.icon || '⚡');
    setPType(p.type || 'expense');
    const amt = Math.round(Number(p.amount || 0));
    setPAmount(amt > 0 ? String(amt) : '');
    setPCategoryId(p.category_id || '');
    setPTagId(p.tag_id || defaultTagId);
    setPWalletId(p.wallet_id || wallets[0]?.id || '');
    setPresetSheetOpen(true);
  }

  async function handleSavePreset(e) {
    e.preventDefault();
    if (!pName.trim()) return showToast('Isi nama pintasan', 'error');

    setSavingPreset(true);
    try {
      const payload = {
        name: pName.trim(),
        icon: pIcon || '⚡',
        type: pType,
        amount: parseInputRibuan(pAmount),
        category_id: pCategoryId || null,
        tag_id: pTagId || defaultTagId || null,
        wallet_id: pWalletId || wallets[0]?.id || null,
      };

      if (editingPreset) {
        const { error } = await supabase
          .from('quick_presets')
          .update(payload)
          .eq('id', editingPreset.id);
        if (error) throw error;
        showToast('Pintasan diperbarui');
      } else {
        const { error } = await supabase
          .from('quick_presets')
          .insert({ ...payload, family_id: profile.family_id });
        if (error) throw error;
        showToast('Pintasan 1-klik ditambahkan!');
      }

      setPresetSheetOpen(false);
      await onRefresh();
    } catch (err) {
      showToast(err.message || 'Gagal menyimpan pintasan', 'error');
    } finally {
      setSavingPreset(false);
    }
  }

  function requestDeletePreset(p) {
    setPresetSheetOpen(false);
    setDialog({
      title: `Hapus Pintasan "${p.name}"?`,
      message: 'Pintasan akan dihapus dari daftar tombol cepat. Transaksi lama tetap aman.',
      confirmText: 'Ya, Hapus',
      tone: 'danger',
      onConfirm: async () => {
        const { error } = await supabase.from('quick_presets').delete().eq('id', p.id);
        if (error) return showToast('Gagal menghapus pintasan', 'error');
        await onRefresh();
        showToast('Pintasan dihapus');
      },
    });
  }

  async function handleUsePreset(p) {
    if (manageMode) {
      openEditPresetSheet(p);
      return;
    }

    const amt = Number(p.amount || 0);
    const targetWallet = p.wallet_id || wallets[0]?.id;
    const chosenTagId = p.tag_id || defaultTagId || null;

    if (!targetWallet) return showToast('Buat dompet terlebih dahulu', 'error');

    if (amt <= 0) {
      setCashMode(false);
      setTxType(p.type || 'expense');
      setTxCategoryId(p.category_id || '');
      if (setTxTagId) setTxTagId(chosenTagId || '');
      setTxWalletId(targetWallet);
      setTxNote(p.name || '');
      setTxAmount('');
      showToast('Form diisi, silakan ketik nominalnya');
      return;
    }

    setRunningPresetId(p.id);
    try {
      const { error } = await supabase.from('transactions').insert({
        family_id: profile.family_id,
        tx_date: getTodayString(),
        type: p.type || 'expense',
        amount: amt,
        wallet_id: targetWallet,
        category_id: p.category_id || null,
        tag_id: chosenTagId,
        note: p.name,
        created_by: profile.id,
      });
      if (error) throw error;

      await onRefresh();
      showToast(`Tercatat: ${p.icon || '⚡'} ${p.name} (${formatRupiah(amt)})`);
    } catch (err) {
      showToast(err.message || 'Gagal mencatat pintasan', 'error');
    } finally {
      setRunningPresetId(null);
    }
  }

  function onSubmitForm(e) {
    if (cashMode && !txNote.trim() && !cashCategory) {
      setTxNote('Ambil Uang Cash');
    }
    handleAddTransaction(e, { isCashWithdrawal: cashMode, cashCategoryId: cashCategory?.id });
  }

  const activeTagId = txTagId || defaultTagId;

  return (
    <div className="space-y-4 animate-fade">
      {/* ==================== TOMBOL PINTAS 1-KLIK (QUICK PRESETS) ==================== */}
      <section className="bg-white rounded-3xl border border-slate-200/70 shadow-sm p-4">
        <div className="flex items-center justify-between gap-2 mb-3">
          <div className="flex items-center gap-1.5">
            <Zap className="w-4 h-4 text-amber-500" />
            <h2 className="text-xs font-extrabold text-slate-900 uppercase tracking-wider">
              Catat Cepat 1-Klik
            </h2>
          </div>

          <div className="flex items-center gap-1.5">
            {quickPresets.length > 0 && (
              <button
                type="button"
                onClick={() => setManageMode((prev) => !prev)}
                className={`px-2.5 py-1 rounded-xl text-[11px] font-bold flex items-center gap-1 transition ${
                  manageMode
                    ? 'bg-amber-100 text-amber-800'
                    : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                }`}
              >
                <Settings2 className="w-3 h-3" />
                {manageMode ? 'Selesai' : 'Edit'}
              </button>
            )}
            <button
              type="button"
              onClick={openNewPresetSheet}
              className="px-2.5 py-1 rounded-xl bg-slate-900 text-white text-[11px] font-bold flex items-center gap-0.5 active:scale-95 transition"
            >
              <Plus className="w-3 h-3 stroke-[2.5]" /> Buat
            </button>
          </div>
        </div>

        {quickPresets.length === 0 ? (
          <div className="bg-slate-50 border border-dashed border-slate-200 rounded-2xl p-3.5 text-center">
            <p className="text-[11px] text-slate-500">
              Buat tombol pintas untuk transaksi rutin (misal: <strong>Ambil Cash Rp 200rb</strong>,{' '}
              <strong>Galon Rp 20rb</strong>, atau <strong>Bensin Rp 50rb</strong>).
            </p>
          </div>
        ) : (
          <>
            <div className="flex gap-2 overflow-x-auto no-scrollbar pb-1">
              {quickPresets.map((p) => {
                const isRunning = runningPresetId === p.id;
                const amt = Number(p.amount || 0);
                const pTag = tagMap[p.tag_id];
                return (
                  <button
                    type="button"
                    key={p.id}
                    disabled={Boolean(runningPresetId)}
                    onClick={() => handleUsePreset(p)}
                    className={`shrink-0 min-w-[116px] text-left p-3 rounded-2xl border transition active:scale-95 ${
                      manageMode
                        ? 'bg-amber-50/70 border-amber-200'
                        : 'bg-slate-50 hover:bg-slate-100 border-slate-200/80'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-1 mb-1">
                      <span className="text-base leading-none">{p.icon || '⚡'}</span>
                      {isRunning ? (
                        <Loader2 className="w-3.5 h-3.5 animate-spin text-slate-500" />
                      ) : manageMode ? (
                        <Pencil className="w-3 h-3 text-amber-700" />
                      ) : (
                        <span
                          className={`text-[9px] font-bold px-1.5 py-0.5 rounded-full ${
                            p.type === 'income'
                              ? 'bg-emerald-100 text-emerald-700'
                              : 'bg-rose-100 text-rose-700'
                          }`}
                        >
                          {p.type === 'income' ? '+' : '-'}
                        </span>
                      )}
                    </div>
                    <p className="text-xs font-bold text-slate-900 truncate">{p.name}</p>
                    <p className="text-[11px] font-extrabold text-slate-600 mt-0.5">
                      {amt > 0 ? formatRupiah(amt) : 'Isi nominal'}
                    </p>
                    {pTag && (
                      <p className="text-[9px] font-semibold text-slate-400 mt-0.5 truncate">
                        {pTag.icon} {pTag.name}
                      </p>
                    )}
                  </button>
                );
              })}
            </div>
            <p className="text-[10px] text-slate-400 mt-1.5">
              {manageMode
                ? 'Ketuk tombol pintasan di atas untuk mengubah atau menghapusnya.'
                : 'Ketuk sekali untuk langsung mencatat transaksi hari ini.'}
            </p>
          </>
        )}
      </section>

      {/* ==================== FORM CATAT TRANSAKSI MANUAL ==================== */}
      <section className="bg-white rounded-3xl border border-slate-200/70 shadow-sm p-5">
        <h2 className="text-base font-extrabold text-slate-900 mb-3.5">Catat Transaksi</h2>

        {/* 4 Mode Jelas: Keluar | Ambil Cash | Masuk | Pindah */}
        <div className="grid grid-cols-4 gap-1 bg-slate-100 p-1 rounded-2xl mb-4 text-[11px] font-bold">
          <button
            type="button"
            onClick={() => selectMode('expense')}
            className={`py-2.5 rounded-xl transition ${
              txType === 'expense' && !cashMode
                ? 'bg-rose-600 text-white shadow-sm'
                : 'text-slate-500'
            }`}
          >
            Keluar
          </button>
          <button
            type="button"
            onClick={() => selectMode('cash')}
            className={`py-2.5 rounded-xl transition ${
              cashMode ? 'bg-amber-600 text-white shadow-sm' : 'text-slate-500'
            }`}
          >
            💵 Cash
          </button>
          <button
            type="button"
            onClick={() => selectMode('income')}
            className={`py-2.5 rounded-xl transition ${
              txType === 'income' ? 'bg-emerald-600 text-white shadow-sm' : 'text-slate-500'
            }`}
          >
            Masuk
          </button>
          <button
            type="button"
            onClick={() => selectMode('transfer')}
            className={`py-2.5 rounded-xl transition ${
              txType === 'transfer' ? 'bg-blue-600 text-white shadow-sm' : 'text-slate-500'
            }`}
          >
            Pindah
          </button>
        </div>

        {/* Info Jelas Mode Ambil Uang Cash (Opsi B) */}
        {cashMode && (
          <div className="mb-4 bg-amber-50 border border-amber-200/80 rounded-2xl p-3 flex items-start gap-2.5">
            <div className="w-8 h-8 rounded-xl bg-amber-100 text-amber-700 flex items-center justify-center shrink-0">
              <Banknote className="w-4 h-4" />
            </div>
            <div className="text-[11px] text-amber-900 leading-snug">
              <p className="font-extrabold">Ambil Uang Cash (Pegangan Harian)</p>
              <p className="text-amber-700 mt-0.5">
                Langsung dicatat keluar dari rekening sebagai uang cash—tidak perlu repot mencatat
                jajan tunai kecil satu per satu.
              </p>
            </div>
          </div>
        )}

        <form onSubmit={onSubmitForm} className="space-y-4">
          <div>
            <label className="text-xs font-semibold text-slate-500">Nominal</label>
            <div className="relative mt-1.5">
              <span className="absolute left-4 top-1/2 -translate-y-1/2 text-base font-bold text-slate-400">
                Rp
              </span>
              <input
                type="text"
                inputMode="numeric"
                required
                placeholder="0"
                value={formatInputRibuan(txAmount)}
                onChange={(e) => setTxAmount(cleanNumericInput(e.target.value))}
                className="w-full pl-12 pr-4 py-3.5 text-2xl font-extrabold rounded-2xl bg-slate-50 border border-slate-200 focus:bg-white focus:outline-none focus:ring-2 focus:ring-slate-900"
              />
            </div>
            <div className="flex gap-1.5 mt-2 overflow-x-auto no-scrollbar">
              {[50000, 100000, 200000, 500000].map((val) => (
                <button
                  type="button"
                  key={val}
                  onClick={() => setTxAmount(String(parseInputRibuan(txAmount) + val))}
                  className="shrink-0 px-3 py-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-[11px] font-bold text-slate-700 active:scale-95 transition"
                >
                  +{val / 1000}rb
                </button>
              ))}
              {txAmount && (
                <button
                  type="button"
                  onClick={() => setTxAmount('')}
                  className="shrink-0 px-3 py-1.5 rounded-xl bg-rose-50 text-[11px] font-bold text-rose-600 active:scale-95 transition"
                >
                  Reset
                </button>
              )}
            </div>
          </div>

          {/* Pilih Untuk Siapa (Keluarga / Daddy / Mommy / Alina) */}
          {txType !== 'transfer' && spendingTags.length > 0 && (
            <div>
              <div className="flex items-center justify-between">
                <label className="text-xs font-semibold text-slate-500">Untuk Siapa</label>
                {openTagManagerSheet && (
                  <button
                    type="button"
                    onClick={openTagManagerSheet}
                    className="text-[11px] font-bold text-emerald-600 flex items-center gap-1"
                  >
                    <Settings2 className="w-3 h-3" /> Tambah/Atur
                  </button>
                )}
              </div>
              <div className="flex flex-wrap gap-1.5 mt-2">
                {spendingTags.map((t) => {
                  const selected = activeTagId === t.id;
                  return (
                    <button
                      type="button"
                      key={t.id}
                      onClick={() => setTxTagId && setTxTagId(t.id)}
                      className={`px-3 py-2 rounded-2xl text-xs font-bold border transition active:scale-95 ${
                        selected
                          ? 'bg-slate-900 text-white border-slate-900 shadow-sm'
                          : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100'
                      }`}
                    >
                      {t.icon} {t.name}
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="text-xs font-semibold text-slate-500">Tanggal</label>
              <input
                type="date"
                required
                value={txDate}
                onChange={(e) => setTxDate(e.target.value)}
                className="w-full mt-1.5 px-3 py-3 text-xs font-semibold rounded-2xl bg-slate-50 border border-slate-200"
              />
            </div>
            <div>
              <label className="text-xs font-semibold text-slate-500">
                {txType === 'income'
                  ? 'Masuk Rekening'
                  : txType === 'transfer'
                  ? 'Dari Rekening'
                  : cashMode
                  ? 'Ambil Dari Rekening'
                  : 'Bayar Pakai'}
              </label>
              <select
                required
                value={txWalletId}
                onChange={(e) => setTxWalletId(e.target.value)}
                className="w-full mt-1.5 px-3 py-3 text-xs font-semibold rounded-2xl bg-slate-50 border border-slate-200"
              >
                {wallets.map((w) => (
                  <option key={w.id} value={w.id}>
                    {w.name}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {txType === 'transfer' ? (
            <div>
              <label className="text-xs font-semibold text-slate-500 flex items-center gap-1">
                <ArrowRightLeft className="w-3.5 h-3.5" /> Pindah ke Rekening Tujuan
              </label>
              <select
                required
                value={txTargetWalletId}
                onChange={(e) => setTxTargetWalletId(e.target.value)}
                className="w-full mt-1.5 px-3 py-3 text-xs font-semibold rounded-2xl bg-slate-50 border border-slate-200"
              >
                {wallets.map((w) => (
                  <option key={w.id} value={w.id}>
                    {w.name}
                  </option>
                ))}
              </select>
            </div>
          ) : !cashMode ? (
            <div>
              <div className="flex items-center justify-between">
                <label className="text-xs font-semibold text-slate-500">Pilih Kategori</label>
                <button
                  type="button"
                  onClick={openCategorySheet}
                  className="text-[11px] font-bold text-emerald-600 flex items-center gap-1"
                >
                  <Tag className="w-3 h-3" /> Kelola
                </button>
              </div>
              <div className="flex flex-wrap gap-2 mt-2">
                {filteredCategories.map((c) => {
                  const selected = txCategoryId === c.id;
                  return (
                    <button
                      type="button"
                      key={c.id}
                      onClick={() => setTxCategoryId(selected ? '' : c.id)}
                      className={`px-3 py-2 rounded-2xl text-xs font-semibold border transition active:scale-95 ${
                        selected
                          ? 'bg-slate-900 text-white border-slate-900 shadow-sm'
                          : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100'
                      }`}
                    >
                      {c.icon ? `${c.icon} ` : ''}
                      {c.name}
                    </button>
                  );
                })}
              </div>
            </div>
          ) : null}

          <div>
            <label className="text-xs font-semibold text-slate-500">Keterangan</label>
            <input
              type="text"
              placeholder={
                cashMode
                  ? 'Misal: Ambil cash ATM BCA / ganti uang Expresi buat hidup'
                  : txType === 'income'
                  ? 'Misal: Gaji tambahan / freelance / cashback'
                  : txType === 'transfer'
                  ? 'Misal: Pindah saldo BCA ke GoPay'
                  : 'Misal: Susu Alina, makan siang, belanja bulanan'
              }
              value={txNote}
              onChange={(e) => setTxNote(e.target.value)}
              className="w-full mt-1.5 px-4 py-3 text-xs rounded-2xl bg-slate-50 border border-slate-200 focus:bg-white focus:outline-none focus:ring-2 focus:ring-slate-900"
            />
          </div>

          <button
            type="submit"
            disabled={savingTx}
            className={`w-full py-3.5 rounded-2xl text-white text-sm font-bold shadow-lg active:scale-[0.98] transition disabled:opacity-50 ${
              cashMode ? 'bg-amber-600 shadow-amber-600/20' : 'bg-slate-900 shadow-slate-900/20'
            }`}
          >
            {savingTx
              ? 'Menyimpan...'
              : cashMode
              ? 'Catat Ambil Uang Cash'
              : 'Simpan Transaksi'}
          </button>
        </form>
      </section>

      {/* ==================== BOTTOM SHEET: BUAT / EDIT PINTASAN 1-KLIK ==================== */}
      {presetSheetOpen && (
        <div className="fixed inset-0 bg-slate-900/50 backdrop-blur-sm z-40 flex items-end justify-center animate-fade">
          <div className="w-full max-w-md max-h-[90vh] overflow-y-auto bg-white rounded-t-[32px] p-6 pb-8 space-y-4 animate-sheet shadow-2xl">
            <div className="w-10 h-1 bg-slate-200 rounded-full mx-auto -mt-2 mb-1" />
            <div className="flex items-center justify-between">
              <h3 className="text-base font-extrabold text-slate-900">
                {editingPreset ? 'Edit Pintasan 1-Klik' : 'Buat Pintasan 1-Klik'}
              </h3>
              <button
                type="button"
                onClick={() => setPresetSheetOpen(false)}
                className="p-2 rounded-full bg-slate-100 text-slate-500"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="grid grid-cols-2 gap-1.5 bg-slate-100 p-1 rounded-2xl text-xs font-bold">
              <button
                type="button"
                onClick={() => {
                  setPType('expense');
                  setPCategoryId('');
                }}
                className={`py-2 rounded-xl transition ${
                  pType === 'expense' ? 'bg-rose-600 text-white shadow-sm' : 'text-slate-500'
                }`}
              >
                Pengeluaran
              </button>
              <button
                type="button"
                onClick={() => {
                  setPType('income');
                  setPCategoryId('');
                }}
                className={`py-2 rounded-xl transition ${
                  pType === 'income' ? 'bg-emerald-600 text-white shadow-sm' : 'text-slate-500'
                }`}
              >
                Pemasukan
              </button>
            </div>

            <form onSubmit={handleSavePreset} className="space-y-3.5">
              <div>
                <label className="text-xs font-semibold text-slate-500">Ikon</label>
                <div className="flex gap-1.5 overflow-x-auto no-scrollbar mt-1.5 pb-1">
                  {PRESET_EMOJIS.map((em) => (
                    <button
                      type="button"
                      key={em}
                      onClick={() => setPIcon(em)}
                      className={`w-9 h-9 rounded-xl text-base flex items-center justify-center shrink-0 border transition ${
                        pIcon === em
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
                <label className="text-xs font-semibold text-slate-500">Nama Pintasan</label>
                <input
                  type="text"
                  required
                  placeholder="Contoh: Ambil Cash 200rb / Susu Alina / Bensin"
                  value={pName}
                  onChange={(e) => setPName(e.target.value)}
                  className="w-full mt-1.5 px-4 py-3 text-sm font-semibold rounded-2xl bg-slate-50 border border-slate-200"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-xs font-semibold text-slate-500">
                    Nominal (0 = ketik manual)
                  </label>
                  <div className="relative mt-1.5">
                    <span className="absolute left-3.5 top-1/2 -translate-y-1/2 text-xs font-bold text-slate-400">
                      Rp
                    </span>
                    <input
                      type="text"
                      inputMode="numeric"
                      placeholder="20.000"
                      value={formatInputRibuan(pAmount)}
                      onChange={(e) => setPAmount(cleanNumericInput(e.target.value))}
                      className="w-full pl-9 pr-3 py-3 text-xs font-bold rounded-2xl bg-slate-50 border border-slate-200"
                    />
                  </div>
                </div>

                <div>
                  <label className="text-xs font-semibold text-slate-500">Rekening Default</label>
                  <select
                    value={pWalletId}
                    onChange={(e) => setPWalletId(e.target.value)}
                    className="w-full mt-1.5 px-3 py-3 text-xs font-semibold rounded-2xl bg-slate-50 border border-slate-200"
                  >
                    {wallets.map((w) => (
                      <option key={w.id} value={w.id}>
                        {w.name}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-xs font-semibold text-slate-500">Kategori</label>
                  <select
                    value={pCategoryId}
                    onChange={(e) => setPCategoryId(e.target.value)}
                    className="w-full mt-1.5 px-3 py-3 text-xs font-semibold rounded-2xl bg-slate-50 border border-slate-200"
                  >
                    <option value="">-- Tanpa Kategori --</option>
                    {presetCategories.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.icon ? `${c.icon} ` : ''}
                        {c.name}
                      </option>
                    ))}
                  </select>
                </div>

                {spendingTags.length > 0 && (
                  <div>
                    <label className="text-xs font-semibold text-slate-500">Untuk Siapa</label>
                    <select
                      value={pTagId}
                      onChange={(e) => setPTagId(e.target.value)}
                      className="w-full mt-1.5 px-3 py-3 text-xs font-semibold rounded-2xl bg-slate-50 border border-slate-200"
                    >
                      {spendingTags.map((t) => (
                        <option key={t.id} value={t.id}>
                          {t.icon} {t.name}
                        </option>
                      ))}
                    </select>
                  </div>
                )}
              </div>

              <div className="flex gap-2 pt-1">
                {editingPreset && (
                  <button
                    type="button"
                    onClick={() => requestDeletePreset(editingPreset)}
                    className="px-4 py-3.5 rounded-2xl bg-rose-50 text-rose-600 text-xs font-bold"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                )}
                <button
                  type="submit"
                  disabled={savingPreset}
                  className="flex-1 py-3.5 rounded-2xl bg-slate-900 text-white text-sm font-bold shadow-md active:scale-[0.98] transition disabled:opacity-50"
                >
                  {savingPreset
                    ? 'Menyimpan...'
                    : editingPreset
                    ? 'Simpan Perubahan'
                    : 'Simpan Pintasan'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}