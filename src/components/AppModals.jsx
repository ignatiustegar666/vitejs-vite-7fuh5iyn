import {
  X,
  Trash2,
  Copy,
  Check,
  AlertTriangle,
  LogOut,
  Landmark,
  Smartphone,
  Banknote,
  SkipForward,
  CheckCircle2,
} from 'lucide-react';
import {
  formatRupiah,
  formatInputRibuan,
  cleanNumericInput,
  formatMonthLabel,
} from '../utils/projection';

const EDIT_REC_GROUPS = [
  { key: 'salary', label: 'Gaji' },
  { key: 'paylater', label: 'Paylater/Pinjol' },
  { key: 'credit_card', label: 'Kartu Kredit' },
  { key: 'fixed_bill', label: 'Tagihan' },
  { key: 'family_debt', label: 'Keluarga/Utang' },
  { key: 'savings_edu', label: 'Tabungan/Kuliah' },
];

const PROVIDER_QUICK_LIST = [
  'BCA Paylater',
  'Spinjam',
  'SPaylater',
  'Kredivo',
  'Atome',
  'TikTok Paylater',
];

export default function AppModals({
  profile,
  family,
  wallets,
  categories = [],
  expenseCategories,
  editTxFilteredCategories,
  spendingTags = [],
  tagMap = {},
  selectedPeriodMonth,
  // 1. Konfirmasi Bayar / Terima Satuan
  confirmItem,
  setConfirmItem,
  confirmAmount,
  setConfirmAmount,
  confirmDate,
  setConfirmDate,
  confirmWalletId,
  setConfirmWalletId,
  confirmNote,
  setConfirmNote,
  confirmDiffInfo,
  savingConfirm,
  handleConfirmRecurring,
  handleSkipRecurringForMonth,
  // 2. Konfirmasi Bayar Sekaligus (Induk Paylater / Pinjol)
  confirmBatchProvider,
  setConfirmBatchProvider,
  confirmBatchDate,
  setConfirmBatchDate,
  confirmBatchWalletId,
  setConfirmBatchWalletId,
  confirmBatchNote,
  setConfirmBatchNote,
  savingConfirmBatch,
  handleConfirmBatchProvider,
  // 3. Edit Transaksi Harian
  editingTx,
  setEditingTx,
  editTxType,
  setEditTxType,
  editTxAmount,
  setEditTxAmount,
  editTxDate,
  setEditTxDate,
  editTxWalletId,
  setEditTxWalletId,
  editTxTargetWalletId,
  setEditTxTargetWalletId,
  editTxCategoryId,
  setEditTxCategoryId,
  editTxTagId,
  setEditTxTagId,
  editTxNote,
  setEditTxNote,
  savingEditTx,
  handleUpdateTransaction,
  requestDeleteTransaction,
  // 4. Limit Budget Kategori
  budgetSheetOpen,
  setBudgetSheetOpen,
  budgetDrafts,
  setBudgetDrafts,
  savingBudgets,
  handleSaveBudgets,
  // 5. Edit Nama Buku Keluarga
  familySheetOpen,
  setFamilySheetOpen,
  editFamilyNameInput,
  setEditFamilyNameInput,
  savingFamily,
  handleUpdateFamilyName,
  // 6. Edit Akun Anggota
  editingMember,
  setEditingMember,
  editMemberName,
  setEditMemberName,
  editMemberUsername,
  setEditMemberUsername,
  editMemberPassword,
  setEditMemberPassword,
  savingMember,
  handleSaveMember,
  requestDeleteMember,
  // 7. Edit Jadwal Rutin
  editingRec,
  setEditingRec,
  editRecGroup,
  setEditRecGroup,
  editRecType,
  setEditRecType,
  editRecProvider,
  setEditRecProvider,
  editRecName,
  setEditRecName,
  editRecAmount,
  setEditRecAmount,
  editRecDueDay,
  setEditRecDueDay,
  editRecStartMonth,
  setEditRecStartMonth,
  editRecTenor,
  setEditRecTenor,
  editRecWalletId,
  setEditRecWalletId,
  editRecCategoryId,
  setEditRecCategoryId,
  editRecTagId,
  setEditRecTagId,
  editRecSourceNote,
  setEditRecSourceNote,
  editPreviewPayoffLabel,
  savingEditRec,
  handleUpdateRecurring,
  requestDeleteRecurring,
  // 8. Tambah / Edit Dompet
  walletSheetOpen,
  setWalletSheetOpen,
  editingWallet,
  walletNameInput,
  setWalletNameInput,
  walletTypeInput,
  setWalletTypeInput,
  walletBalanceInput,
  setWalletBalanceInput,
  handleSaveWallet,
  requestDeleteWallet,
  // 9. Undang Pasangan
  inviteSheetOpen,
  setInviteSheetOpen,
  copiedCode,
  handleCopyFamilyCode,
  // 10. In-App Dialog Konfirmasi
  dialog,
  setDialog,
}) {
  const editRecCategories = categories.filter(
    (c) => c.type === (editRecGroup === 'salary' ? 'income' : 'expense')
  );

  function handleChangeEditRecGroup(nextGroup) {
    setEditRecGroup(nextGroup);
    if (nextGroup === 'salary') {
      setEditRecType('salary');
      setEditRecProvider('');
    } else if (editRecType === 'salary') {
      setEditRecType(nextGroup === 'paylater' ? 'installment' : 'fixed_bill');
    }
    if (nextGroup !== 'paylater') {
      setEditRecProvider('');
    }
  }

  return (
    <>
      {/* 1. BOTTOM SHEET: KONFIRMASI BAYAR / TERIMA SATUAN (BULAN INI SAJA) */}
      {confirmItem && (
        <div className="fixed inset-0 bg-slate-900/50 backdrop-blur-sm z-40 flex items-end justify-center animate-fade">
          <div className="w-full max-w-md max-h-[90vh] overflow-y-auto bg-white rounded-t-[32px] p-6 pb-8 space-y-4 animate-sheet shadow-2xl">
            <div className="w-10 h-1 bg-slate-200 rounded-full mx-auto -mt-2 mb-1" />
            <div className="flex items-center justify-between gap-2">
              <div className="min-w-0">
                <h3 className="text-base font-extrabold text-slate-900">
                  {confirmItem.item_type === 'salary'
                    ? 'Konfirmasi Gaji Masuk'
                    : 'Konfirmasi Pembayaran'}
                </h3>
                <p className="text-xs text-slate-500 mt-0.5 truncate">
                  {confirmItem.provider_name ? `${confirmItem.provider_name} — ` : ''}
                  {confirmItem.name} • {formatMonthLabel(selectedPeriodMonth)}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setConfirmItem(null)}
                className="p-2 rounded-full bg-slate-100 text-slate-500 shrink-0"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {confirmItem.source_note && (
              <div className="bg-amber-50 border border-amber-200/80 rounded-2xl px-3.5 py-2.5 text-[11px] font-semibold text-amber-800">
                💡 {confirmItem.source_note}
              </div>
            )}

            <div className="bg-slate-50 border border-slate-200/80 rounded-2xl px-3.5 py-2.5 text-[11px] text-slate-600">
              Perubahan di sini hanya berlaku untuk{' '}
              <strong>{formatMonthLabel(selectedPeriodMonth)}</strong> dan tidak mengubah nominal
              rutin di bulan berikutnya.
            </div>

            <form onSubmit={handleConfirmRecurring} className="space-y-3.5">
              <div>
                <label className="text-xs font-semibold text-slate-500">
                  Nominal Aktual Bulan Ini
                </label>
                <div className="relative mt-1.5">
                  <span className="absolute left-4 top-1/2 -translate-y-1/2 text-sm font-bold text-slate-400">
                    Rp
                  </span>
                  <input
                    type="text"
                    inputMode="numeric"
                    required
                    placeholder="Masukkan nominal"
                    value={formatInputRibuan(confirmAmount)}
                    onChange={(e) => setConfirmAmount(cleanNumericInput(e.target.value))}
                    className="w-full pl-11 pr-4 py-3 text-lg font-extrabold rounded-2xl bg-slate-50 border border-slate-200 focus:bg-white focus:outline-none focus:ring-2 focus:ring-slate-900"
                  />
                </div>
                {confirmDiffInfo && Number(confirmItem.amount || 0) > 0 && (
                  <p
                    className={`text-[11px] font-bold mt-1.5 px-1 ${
                      confirmDiffInfo.tone === 'good'
                        ? 'text-emerald-600'
                        : confirmDiffInfo.tone === 'warn'
                        ? 'text-amber-600'
                        : 'text-slate-400'
                    }`}
                  >
                    {confirmDiffInfo.text}
                  </p>
                )}
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-xs font-semibold text-slate-500">Tanggal Aktual</label>
                  <input
                    type="date"
                    required
                    value={confirmDate}
                    onChange={(e) => setConfirmDate(e.target.value)}
                    className="w-full mt-1.5 px-3 py-3 text-xs font-semibold rounded-2xl bg-slate-50 border border-slate-200"
                  />
                </div>
                <div>
                  <label className="text-xs font-semibold text-slate-500">
                    {confirmItem.item_type === 'salary' ? 'Masuk Dompet' : 'Bayar Dari'}
                  </label>
                  <select
                    value={confirmWalletId}
                    onChange={(e) => setConfirmWalletId(e.target.value)}
                    className="w-full mt-1.5 px-3 py-3 text-xs font-semibold rounded-2xl bg-slate-50 border border-slate-200"
                  >
                    {wallets.map((w) => (
                      <option key={w.id} value={w.id}>
                        {w.name} ({formatRupiah(w.balance)})
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label className="text-xs font-semibold text-slate-500">
                  Catatan Khusus Bulan Ini (opsional)
                </label>
                <input
                  type="text"
                  placeholder={
                    confirmItem.item_type === 'salary'
                      ? 'Misal: Termasuk lembur / bonus'
                      : 'Misal: Bayar kuliah 2 bulan / ganti nominal'
                  }
                  value={confirmNote}
                  onChange={(e) => setConfirmNote(e.target.value)}
                  className="w-full mt-1.5 px-4 py-3 text-xs rounded-2xl bg-slate-50 border border-slate-200"
                />
              </div>

              <div className="space-y-2 pt-1">
                <button
                  type="submit"
                  disabled={savingConfirm}
                  className={`w-full py-3.5 rounded-2xl text-white text-sm font-bold shadow-md active:scale-[0.98] transition disabled:opacity-50 ${
                    confirmItem.item_type === 'salary' ? 'bg-emerald-600' : 'bg-slate-900'
                  }`}
                >
                  {savingConfirm
                    ? 'Menyimpan...'
                    : confirmItem.item_type === 'salary'
                    ? 'Catat Gaji Masuk'
                    : 'Konfirmasi Bayar'}
                </button>

                <button
                  type="button"
                  disabled={savingConfirm}
                  onClick={() => handleSkipRecurringForMonth(confirmItem)}
                  className="w-full py-3 rounded-2xl bg-slate-100 hover:bg-slate-200 text-slate-600 text-xs font-bold flex items-center justify-center gap-1.5 active:scale-[0.98] transition"
                >
                  <SkipForward className="w-3.5 h-3.5" /> Lewati Khusus Bulan Ini
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* 2. BOTTOM SHEET: BAYAR SEKALIGUS (INDUK PAYLATER / PINJOL) */}
      {confirmBatchProvider && (
        <div className="fixed inset-0 bg-slate-900/50 backdrop-blur-sm z-40 flex items-end justify-center animate-fade">
          <div className="w-full max-w-md max-h-[90vh] overflow-y-auto bg-white rounded-t-[32px] p-6 pb-8 space-y-4 animate-sheet shadow-2xl">
            <div className="w-10 h-1 bg-slate-200 rounded-full mx-auto -mt-2 mb-1" />
            <div className="flex items-center justify-between gap-2">
              <div className="min-w-0">
                <h3 className="text-base font-extrabold text-slate-900">
                  Bayar Semua — {confirmBatchProvider.provider}
                </h3>
                <p className="text-xs text-slate-500 mt-0.5">
                  {confirmBatchProvider.unpaidItems.length} sub-cicilan belum lunas di{' '}
                  {formatMonthLabel(selectedPeriodMonth)}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setConfirmBatchProvider(null)}
                className="p-2 rounded-full bg-slate-100 text-slate-500 shrink-0"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Rincian Sub-Cicilan yang Akan Dilunasi */}
            <div className="bg-slate-50 border border-slate-200/80 rounded-2xl p-3 space-y-2 max-h-44 overflow-y-auto">
              {confirmBatchProvider.unpaidItems.map((it) => {
                const tag = tagMap[it.tag_id];
                return (
                  <div
                    key={it.id}
                    className="flex items-center justify-between gap-2 text-[11px]"
                  >
                    <div className="min-w-0">
                      <p className="font-bold text-slate-800 truncate">{it.name}</p>
                      <p className="text-[10px] text-slate-400 truncate">
                        {it.status.label}
                        {tag ? ` • ${tag.icon} ${tag.name}` : ''}
                      </p>
                    </div>
                    <span className="font-extrabold text-rose-600 shrink-0">
                      {formatRupiah(it.amount)}
                    </span>
                  </div>
                );
              })}

              <div className="pt-2 border-t border-slate-200 flex items-center justify-between text-xs font-extrabold">
                <span className="text-slate-700">Total Dibayar</span>
                <span className="text-rose-600">
                  {formatRupiah(confirmBatchProvider.unpaidAmount)}
                </span>
              </div>
            </div>

            <form onSubmit={handleConfirmBatchProvider} className="space-y-3.5">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-xs font-semibold text-slate-500">Tanggal Bayar</label>
                  <input
                    type="date"
                    required
                    value={confirmBatchDate}
                    onChange={(e) => setConfirmBatchDate(e.target.value)}
                    className="w-full mt-1.5 px-3 py-3 text-xs font-semibold rounded-2xl bg-slate-50 border border-slate-200"
                  />
                </div>
                <div>
                  <label className="text-xs font-semibold text-slate-500">Bayar Dari</label>
                  <select
                    value={confirmBatchWalletId}
                    onChange={(e) => setConfirmBatchWalletId(e.target.value)}
                    className="w-full mt-1.5 px-3 py-3 text-xs font-semibold rounded-2xl bg-slate-50 border border-slate-200"
                  >
                    {wallets.map((w) => (
                      <option key={w.id} value={w.id}>
                        {w.name} ({formatRupiah(w.balance)})
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label className="text-xs font-semibold text-slate-500">
                  Catatan Tambahan (opsional)
                </label>
                <input
                  type="text"
                  placeholder="Misal: Lunas tagihan bulanan via m-BCA"
                  value={confirmBatchNote}
                  onChange={(e) => setConfirmBatchNote(e.target.value)}
                  className="w-full mt-1.5 px-4 py-3 text-xs rounded-2xl bg-slate-50 border border-slate-200"
                />
              </div>

              <button
                type="submit"
                disabled={savingConfirmBatch}
                className="w-full py-3.5 rounded-2xl bg-slate-900 text-white text-sm font-bold shadow-md flex items-center justify-center gap-1.5 active:scale-[0.98] transition disabled:opacity-50"
              >
                <CheckCircle2 className="w-4 h-4 text-emerald-400" />
                <span>
                  {savingConfirmBatch
                    ? 'Mencatat Pelunasan...'
                    : `Konfirmasi Bayar ${formatRupiah(confirmBatchProvider.unpaidAmount)}`}
                </span>
              </button>
            </form>
          </div>
        </div>
      )}

      {/* 3. BOTTOM SHEET: EDIT TRANSAKSI HARIAN */}
      {editingTx && (
        <div className="fixed inset-0 bg-slate-900/50 backdrop-blur-sm z-40 flex items-end justify-center animate-fade">
          <div className="w-full max-w-md max-h-[90vh] overflow-y-auto bg-white rounded-t-[32px] p-6 pb-8 space-y-4 animate-sheet shadow-2xl">
            <div className="w-10 h-1 bg-slate-200 rounded-full mx-auto -mt-2 mb-1" />
            <div className="flex items-center justify-between">
              <h3 className="text-base font-extrabold text-slate-900">Edit Transaksi</h3>
              <button
                type="button"
                onClick={() => setEditingTx(null)}
                className="p-2 rounded-full bg-slate-100 text-slate-500"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="grid grid-cols-3 gap-1.5 bg-slate-100 p-1 rounded-2xl text-xs font-bold">
              <button
                type="button"
                onClick={() => {
                  setEditTxType('expense');
                  setEditTxCategoryId('');
                }}
                className={`py-2.5 rounded-xl transition ${
                  editTxType === 'expense' ? 'bg-rose-600 text-white shadow-sm' : 'text-slate-500'
                }`}
              >
                Keluar
              </button>
              <button
                type="button"
                onClick={() => {
                  setEditTxType('income');
                  setEditTxCategoryId('');
                }}
                className={`py-2.5 rounded-xl transition ${
                  editTxType === 'income'
                    ? 'bg-emerald-600 text-white shadow-sm'
                    : 'text-slate-500'
                }`}
              >
                Masuk
              </button>
              <button
                type="button"
                onClick={() => setEditTxType('transfer')}
                className={`py-2.5 rounded-xl transition ${
                  editTxType === 'transfer' ? 'bg-blue-600 text-white shadow-sm' : 'text-slate-500'
                }`}
              >
                Pindah
              </button>
            </div>

            <form onSubmit={handleUpdateTransaction} className="space-y-3.5">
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
                    value={formatInputRibuan(editTxAmount)}
                    onChange={(e) => setEditTxAmount(cleanNumericInput(e.target.value))}
                    className="w-full pl-11 pr-4 py-3 text-lg font-extrabold rounded-2xl bg-slate-50 border border-slate-200"
                  />
                </div>
              </div>

              {/* Pilih Untuk Siapa */}
              {editTxType !== 'transfer' && spendingTags.length > 0 && (
                <div>
                  <label className="text-xs font-semibold text-slate-500">Untuk Siapa</label>
                  <div className="flex flex-wrap gap-1.5 mt-1.5">
                    {spendingTags.map((t) => {
                      const selected = editTxTagId === t.id;
                      return (
                        <button
                          type="button"
                          key={t.id}
                          onClick={() => setEditTxTagId(selected ? '' : t.id)}
                          className={`px-3 py-1.5 rounded-2xl text-xs font-bold border transition ${
                            selected
                              ? 'bg-slate-900 text-white border-slate-900'
                              : 'bg-slate-50 text-slate-700 border-slate-200'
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
                    value={editTxDate}
                    onChange={(e) => setEditTxDate(e.target.value)}
                    className="w-full mt-1.5 px-3 py-3 text-xs font-semibold rounded-2xl bg-slate-50 border border-slate-200"
                  />
                </div>
                <div>
                  <label className="text-xs font-semibold text-slate-500">
                    {editTxType === 'income'
                      ? 'Masuk Dompet'
                      : editTxType === 'transfer'
                      ? 'Dari Dompet'
                      : 'Bayar Pakai'}
                  </label>
                  <select
                    required
                    value={editTxWalletId}
                    onChange={(e) => setEditTxWalletId(e.target.value)}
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

              {editTxType === 'transfer' ? (
                <div>
                  <label className="text-xs font-semibold text-slate-500">Dompet Tujuan</label>
                  <select
                    required
                    value={editTxTargetWalletId}
                    onChange={(e) => setEditTxTargetWalletId(e.target.value)}
                    className="w-full mt-1.5 px-3 py-3 text-xs font-semibold rounded-2xl bg-slate-50 border border-slate-200"
                  >
                    {wallets.map((w) => (
                      <option key={w.id} value={w.id}>
                        {w.name}
                      </option>
                    ))}
                  </select>
                </div>
              ) : (
                <div>
                  <label className="text-xs font-semibold text-slate-500">Kategori</label>
                  <div className="flex flex-wrap gap-2 mt-2">
                    {editTxFilteredCategories.map((c) => {
                      const selected = editTxCategoryId === c.id;
                      return (
                        <button
                          type="button"
                          key={c.id}
                          onClick={() => setEditTxCategoryId(selected ? '' : c.id)}
                          className={`px-3 py-1.5 rounded-2xl text-xs font-semibold border transition ${
                            selected
                              ? 'bg-slate-900 text-white border-slate-900'
                              : 'bg-slate-50 text-slate-700 border-slate-200'
                          }`}
                        >
                          {c.icon ? `${c.icon} ` : ''}
                          {c.name}
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              <div>
                <label className="text-xs font-semibold text-slate-500">Keterangan</label>
                <input
                  type="text"
                  value={editTxNote}
                  onChange={(e) => setEditTxNote(e.target.value)}
                  placeholder="Keterangan transaksi"
                  className="w-full mt-1.5 px-4 py-3 text-xs rounded-2xl bg-slate-50 border border-slate-200"
                />
              </div>

              <div className="flex gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => requestDeleteTransaction(editingTx)}
                  className="px-4 py-3.5 rounded-2xl bg-rose-50 text-rose-600 text-xs font-bold active:scale-95 transition"
                  aria-label="Hapus transaksi"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
                <button
                  type="submit"
                  disabled={savingEditTx}
                  className="flex-1 py-3.5 rounded-2xl bg-slate-900 text-white text-sm font-bold shadow-md active:scale-[0.98] transition disabled:opacity-50"
                >
                  {savingEditTx ? 'Menyimpan...' : 'Simpan Perubahan'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* 4. BOTTOM SHEET: ATUR LIMIT BUDGET KATEGORI */}
      {budgetSheetOpen && (
        <div className="fixed inset-0 bg-slate-900/50 backdrop-blur-sm z-40 flex items-end justify-center animate-fade">
          <div className="w-full max-w-md max-h-[88vh] overflow-y-auto bg-white rounded-t-[32px] p-6 pb-8 space-y-4 animate-sheet shadow-2xl">
            <div className="w-10 h-1 bg-slate-200 rounded-full mx-auto -mt-2 mb-1" />
            <div className="flex items-center justify-between">
              <div>
                <h3 className="text-base font-extrabold text-slate-900">Limit Budget Bulanan</h3>
                <p className="text-xs text-slate-500 mt-0.5">
                  Kosongkan (0) jika kategori tidak perlu dibatasi.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setBudgetSheetOpen(false)}
                className="p-2 rounded-full bg-slate-100 text-slate-500"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSaveBudgets} className="space-y-3">
              {expenseCategories.map((c) => (
                <div
                  key={c.id}
                  className="flex items-center justify-between gap-3 bg-slate-50 border border-slate-200/80 rounded-2xl px-3.5 py-2.5"
                >
                  <span className="text-xs font-bold text-slate-800 truncate">
                    {c.icon ? `${c.icon} ` : ''}
                    {c.name}
                  </span>
                  <div className="relative w-36 shrink-0">
                    <span className="absolute left-3 top-1/2 -translate-y-1/2 text-[11px] font-bold text-slate-400">
                      Rp
                    </span>
                    <input
                      type="text"
                      inputMode="numeric"
                      placeholder="Tanpa limit"
                      value={formatInputRibuan(budgetDrafts[c.id] || '')}
                      onChange={(e) =>
                        setBudgetDrafts((prev) => ({
                          ...prev,
                          [c.id]: cleanNumericInput(e.target.value),
                        }))
                      }
                      className="w-full pl-8 pr-2.5 py-2 text-xs font-bold rounded-xl bg-white border border-slate-200 text-right"
                    />
                  </div>
                </div>
              ))}

              <button
                type="submit"
                disabled={savingBudgets}
                className="w-full py-3.5 mt-2 rounded-2xl bg-slate-900 text-white text-sm font-bold shadow-md active:scale-[0.98] transition disabled:opacity-50"
              >
                {savingBudgets ? 'Menyimpan...' : 'Simpan Limit Budget'}
              </button>
            </form>
          </div>
        </div>
      )}

      {/* 5. BOTTOM SHEET: EDIT NAMA BUKU KELUARGA */}
      {familySheetOpen && (
        <div className="fixed inset-0 bg-slate-900/50 backdrop-blur-sm z-40 flex items-end justify-center animate-fade">
          <div className="w-full max-w-md bg-white rounded-t-[32px] p-6 pb-8 space-y-4 animate-sheet shadow-2xl">
            <div className="w-10 h-1 bg-slate-200 rounded-full mx-auto -mt-2 mb-1" />
            <div className="flex items-center justify-between">
              <h3 className="text-base font-extrabold text-slate-900">Edit Buku Keuangan</h3>
              <button
                type="button"
                onClick={() => setFamilySheetOpen(false)}
                className="p-2 rounded-full bg-slate-100 text-slate-500"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleUpdateFamilyName} className="space-y-3.5">
              <div>
                <label className="text-xs font-semibold text-slate-500">Nama Buku Keuangan</label>
                <input
                  type="text"
                  required
                  value={editFamilyNameInput}
                  onChange={(e) => setEditFamilyNameInput(e.target.value)}
                  placeholder="Contoh: Keuangan Keluarga"
                  className="w-full mt-1.5 px-4 py-3 text-sm font-semibold rounded-2xl bg-slate-50 border border-slate-200"
                />
              </div>
              <button
                type="submit"
                disabled={savingFamily}
                className="w-full py-3.5 rounded-2xl bg-slate-900 text-white text-sm font-bold shadow-md active:scale-[0.98] transition disabled:opacity-50"
              >
                {savingFamily ? 'Menyimpan...' : 'Simpan Nama Buku'}
              </button>
            </form>
          </div>
        </div>
      )}

      {/* 6. BOTTOM SHEET: EDIT AKUN ANGGOTA */}
      {editingMember && (
        <div className="fixed inset-0 bg-slate-900/50 backdrop-blur-sm z-40 flex items-end justify-center animate-fade">
          <div className="w-full max-w-md max-h-[90vh] overflow-y-auto bg-white rounded-t-[32px] p-6 pb-8 space-y-4 animate-sheet shadow-2xl">
            <div className="w-10 h-1 bg-slate-200 rounded-full mx-auto -mt-2 mb-1" />
            <div className="flex items-center justify-between">
              <div>
                <h3 className="text-base font-extrabold text-slate-900">
                  {editingMember.id === profile?.id ? 'Edit Akun Anda' : 'Edit Akun Anggota'}
                </h3>
                <p className="text-xs text-slate-500 mt-0.5">
                  {editingMember.id === profile?.id
                    ? 'Ubah nama panggilan, username, atau password login'
                    : 'Ubah nama panggilan atau hapus akses anggota ini'}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setEditingMember(null)}
                className="p-2 rounded-full bg-slate-100 text-slate-500"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSaveMember} className="space-y-3.5">
              <div>
                <label className="text-xs font-semibold text-slate-500">Nama Panggilan</label>
                <input
                  type="text"
                  required
                  value={editMemberName}
                  onChange={(e) => setEditMemberName(e.target.value)}
                  placeholder="Contoh: Daddy / Mommy"
                  className="w-full mt-1.5 px-4 py-3 text-sm font-semibold rounded-2xl bg-slate-50 border border-slate-200"
                />
              </div>

              {editingMember.id === profile?.id ? (
                <>
                  <div>
                    <label className="text-xs font-semibold text-slate-500">
                      Username Login (opsional)
                    </label>
                    <input
                      type="text"
                      autoCapitalize="none"
                      value={editMemberUsername}
                      onChange={(e) => setEditMemberUsername(e.target.value)}
                      placeholder="Minimal 3 karakter tanpa spasi"
                      className="w-full mt-1.5 px-4 py-3 text-sm font-semibold rounded-2xl bg-slate-50 border border-slate-200"
                    />
                  </div>
                  <div>
                    <label className="text-xs font-semibold text-slate-500">
                      Password Baru (kosongkan jika tidak ingin ganti)
                    </label>
                    <input
                      type="password"
                      value={editMemberPassword}
                      onChange={(e) => setEditMemberPassword(e.target.value)}
                      placeholder="Minimal 6 karakter"
                      className="w-full mt-1.5 px-4 py-3 text-sm rounded-2xl bg-slate-50 border border-slate-200"
                    />
                  </div>
                </>
              ) : (
                <div className="bg-slate-50 border border-slate-200 rounded-2xl p-3 text-[11px] text-slate-500 leading-relaxed">
                  Untuk keamanan, username dan password hanya bisa diubah saat login menggunakan
                  akun tersebut, atau hapus akun ini lalu buat akun baru.
                </div>
              )}

              <div className="flex gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => requestDeleteMember(editingMember)}
                  className="px-4 py-3.5 rounded-2xl bg-rose-50 text-rose-600 text-xs font-bold active:scale-95 transition"
                  aria-label="Hapus akun"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
                <button
                  type="submit"
                  disabled={savingMember}
                  className="flex-1 py-3.5 rounded-2xl bg-slate-900 text-white text-sm font-bold shadow-md active:scale-[0.98] transition disabled:opacity-50"
                >
                  {savingMember ? 'Menyimpan...' : 'Simpan Perubahan'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* 7. BOTTOM SHEET: EDIT JADWAL RUTIN (GRUP, PENYEDIA, TENOR, UNTUK SIAPA, SUMBER DANA) */}
      {editingRec && (
        <div className="fixed inset-0 bg-slate-900/50 backdrop-blur-sm z-40 flex items-end justify-center animate-fade">
          <div className="w-full max-w-md max-h-[90vh] overflow-y-auto bg-white rounded-t-[32px] p-6 pb-8 space-y-4 animate-sheet shadow-2xl">
            <div className="w-10 h-1 bg-slate-200 rounded-full mx-auto -mt-2 mb-1" />
            <div className="flex items-center justify-between">
              <h3 className="text-base font-extrabold text-slate-900">Edit Jadwal Rutin</h3>
              <button
                type="button"
                onClick={() => setEditingRec(null)}
                className="p-2 rounded-full bg-slate-100 text-slate-500"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Pilih Grup Checklist */}
            <div className="grid grid-cols-3 gap-1.5">
              {EDIT_REC_GROUPS.map((g) => (
                <button
                  type="button"
                  key={g.key}
                  onClick={() => handleChangeEditRecGroup(g.key)}
                  className={`py-2 px-2 rounded-2xl text-[11px] font-bold border transition ${
                    editRecGroup === g.key
                      ? 'bg-slate-900 text-white border-slate-900 shadow-sm'
                      : 'bg-slate-50 text-slate-600 border-slate-200'
                  }`}
                >
                  {g.label}
                </button>
              ))}
            </div>

            <form onSubmit={handleUpdateRecurring} className="space-y-3.5">
              {editRecGroup !== 'salary' && (
                <div className="grid grid-cols-2 gap-1.5 bg-slate-100 p-1 rounded-2xl text-xs font-bold">
                  <button
                    type="button"
                    onClick={() => setEditRecType('fixed_bill')}
                    className={`py-2 rounded-xl transition ${
                      editRecType === 'fixed_bill'
                        ? 'bg-white text-slate-900 shadow-sm'
                        : 'text-slate-500'
                    }`}
                  >
                    Tagihan Bulanan
                  </button>
                  <button
                    type="button"
                    onClick={() => setEditRecType('installment')}
                    className={`py-2 rounded-xl transition ${
                      editRecType === 'installment'
                        ? 'bg-white text-slate-900 shadow-sm'
                        : 'text-slate-500'
                    }`}
                  >
                    Cicilan (Tenor)
                  </button>
                </div>
              )}

              {editRecGroup === 'paylater' && (
                <div>
                  <label className="text-xs font-semibold text-slate-500">
                    Aplikasi / Penyedia (Induk)
                  </label>
                  <input
                    type="text"
                    required
                    value={editRecProvider}
                    onChange={(e) => setEditRecProvider(e.target.value)}
                    placeholder="Contoh: BCA Paylater / Spinjam / Kredivo / Atome"
                    className="w-full mt-1.5 px-4 py-3 text-xs font-bold rounded-2xl bg-slate-50 border border-slate-200"
                  />
                  <div className="flex gap-1.5 overflow-x-auto no-scrollbar mt-1.5">
                    {PROVIDER_QUICK_LIST.map((p) => (
                      <button
                        type="button"
                        key={p}
                        onClick={() => setEditRecProvider(p)}
                        className={`shrink-0 px-2.5 py-1 rounded-xl text-[10px] font-bold border ${
                          editRecProvider === p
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
                  {editRecGroup === 'salary'
                    ? 'Nama Sumber Gaji'
                    : editRecGroup === 'paylater'
                    ? 'Nama Rincian / Sub-Cicilan'
                    : 'Nama Pos / Tagihan'}
                </label>
                <input
                  type="text"
                  required
                  value={editRecName}
                  onChange={(e) => setEditRecName(e.target.value)}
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
                      value={formatInputRibuan(editRecAmount)}
                      onChange={(e) => setEditRecAmount(cleanNumericInput(e.target.value))}
                      className="w-full pl-9 pr-3 py-3 text-xs font-bold rounded-2xl bg-slate-50 border border-slate-200"
                    />
                  </div>
                </div>
                <div>
                  <label className="text-xs font-semibold text-slate-500">
                    {editRecGroup === 'salary' ? 'Tgl Cair' : 'Tgl Jatuh Tempo'}
                  </label>
                  <input
                    type="number"
                    min="1"
                    max="31"
                    value={editRecDueDay}
                    onChange={(e) => setEditRecDueDay(e.target.value)}
                    className="w-full mt-1.5 px-3.5 py-3 text-xs font-bold rounded-2xl bg-slate-50 border border-slate-200"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-xs font-semibold text-slate-500">
                    {editRecType === 'installment' ? 'Bulan Cicilan ke-1' : 'Mulai Bulan'}
                  </label>
                  <input
                    type="month"
                    required
                    value={editRecStartMonth}
                    onChange={(e) => setEditRecStartMonth(e.target.value)}
                    className="w-full mt-1.5 px-3 py-3 text-xs font-semibold rounded-2xl bg-slate-50 border border-slate-200"
                  />
                </div>

                {editRecType === 'installment' && editRecGroup !== 'salary' ? (
                  <div>
                    <label className="text-xs font-semibold text-slate-500">
                      Total Tenor (Bln)
                    </label>
                    <input
                      type="number"
                      required
                      min="1"
                      value={editRecTenor}
                      onChange={(e) => setEditRecTenor(e.target.value)}
                      className="w-full mt-1.5 px-3.5 py-3 text-xs font-bold rounded-2xl bg-slate-50 border border-slate-200"
                    />
                  </div>
                ) : (
                  <div>
                    <label className="text-xs font-semibold text-slate-500">Dompet Default</label>
                    <select
                      value={editRecWalletId}
                      onChange={(e) => setEditRecWalletId(e.target.value)}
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

              <div className="grid grid-cols-2 gap-3">
                {editRecType === 'installment' && editRecGroup !== 'salary' && (
                  <div>
                    <label className="text-xs font-semibold text-slate-500">
                      Dompet Pembayaran
                    </label>
                    <select
                      value={editRecWalletId}
                      onChange={(e) => setEditRecWalletId(e.target.value)}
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

                <div
                  className={
                    editRecType === 'installment' && editRecGroup !== 'salary' ? '' : 'col-span-2'
                  }
                >
                  <label className="text-xs font-semibold text-slate-500">Kategori</label>
                  <select
                    value={editRecCategoryId}
                    onChange={(e) => setEditRecCategoryId(e.target.value)}
                    className="w-full mt-1.5 px-3 py-3 text-xs font-semibold rounded-2xl bg-slate-50 border border-slate-200"
                  >
                    <option value="">Otomatis</option>
                    {editRecCategories.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.icon ? `${c.icon} ` : ''}
                        {c.name}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {spendingTags.length > 0 && (
                <div>
                  <label className="text-xs font-semibold text-slate-500">Untuk Siapa</label>
                  <div className="flex flex-wrap gap-1.5 mt-1.5">
                    {spendingTags.map((t) => {
                      const active = editRecTagId === t.id;
                      return (
                        <button
                          type="button"
                          key={t.id}
                          onClick={() => setEditRecTagId(active ? '' : t.id)}
                          className={`px-3 py-1.5 rounded-2xl text-xs font-bold border transition ${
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
                  value={editRecSourceNote}
                  onChange={(e) => setEditRecSourceNote(e.target.value)}
                  placeholder="Misal: Dari gaji Ko Mike / Opsi 650rb atau 1,3jt"
                  className="w-full mt-1.5 px-4 py-3 text-xs rounded-2xl bg-slate-50 border border-slate-200"
                />
              </div>

              {editRecType === 'installment' &&
                editRecGroup !== 'salary' &&
                editPreviewPayoffLabel && (
                  <div className="bg-blue-50/90 border border-blue-200/80 rounded-2xl p-3 text-[11px] text-blue-800">
                    Perubahan tenor <strong>{editRecTenor}x</strong> akan berakhir di bulan:{' '}
                    <strong>{editPreviewPayoffLabel}</strong>.
                  </div>
                )}

              <div className="flex gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => requestDeleteRecurring(editingRec)}
                  className="px-4 py-3.5 rounded-2xl bg-rose-50 text-rose-600 text-xs font-bold active:scale-95 transition"
                  aria-label="Hapus item"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
                <button
                  type="submit"
                  disabled={savingEditRec}
                  className="flex-1 py-3.5 rounded-2xl bg-slate-900 text-white text-sm font-bold shadow-md active:scale-[0.98] transition disabled:opacity-50"
                >
                  {savingEditRec ? 'Menyimpan...' : 'Simpan Perubahan'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* 8. BOTTOM SHEET: TAMBAH / EDIT DOMPET */}
      {walletSheetOpen && (
        <div className="fixed inset-0 bg-slate-900/50 backdrop-blur-sm z-40 flex items-end justify-center animate-fade">
          <div className="w-full max-w-md bg-white rounded-t-[32px] p-6 pb-8 space-y-4 animate-sheet shadow-2xl">
            <div className="w-10 h-1 bg-slate-200 rounded-full mx-auto -mt-2 mb-1" />
            <div className="flex items-center justify-between">
              <h3 className="text-base font-extrabold text-slate-900">
                {editingWallet ? 'Edit Dompet' : 'Tambah Dompet Baru'}
              </h3>
              <button
                type="button"
                onClick={() => setWalletSheetOpen(false)}
                className="p-2 rounded-full bg-slate-100 text-slate-500"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSaveWallet} className="space-y-3.5">
              <div>
                <label className="text-xs font-semibold text-slate-500">Nama Dompet</label>
                <input
                  type="text"
                  required
                  placeholder="Contoh: BCA, Mandiri, GoPay, Cash"
                  value={walletNameInput}
                  onChange={(e) => setWalletNameInput(e.target.value)}
                  className="w-full mt-1.5 px-4 py-3 text-sm font-semibold rounded-2xl bg-slate-50 border border-slate-200"
                />
              </div>

              <div>
                <label className="text-xs font-semibold text-slate-500">Jenis</label>
                <div className="grid grid-cols-3 gap-2 mt-1.5">
                  {[
                    { id: 'bank', label: 'Bank', icon: Landmark },
                    { id: 'ewallet', label: 'E-Wallet', icon: Smartphone },
                    { id: 'cash', label: 'Tunai', icon: Banknote },
                  ].map((t) => {
                    const TIcon = t.icon;
                    const active = walletTypeInput === t.id;
                    return (
                      <button
                        type="button"
                        key={t.id}
                        onClick={() => setWalletTypeInput(t.id)}
                        className={`py-2.5 px-2 rounded-2xl border text-xs font-bold flex flex-col items-center gap-1 transition ${
                          active
                            ? 'bg-slate-900 text-white border-slate-900'
                            : 'bg-slate-50 text-slate-600 border-slate-200'
                        }`}
                      >
                        <TIcon className="w-4 h-4" />
                        <span>{t.label}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div>
                <label className="text-xs font-semibold text-slate-500">
                  {editingWallet ? 'Saldo Saat Ini' : 'Saldo Awal'}
                </label>
                <div className="relative mt-1.5">
                  <span className="absolute left-4 top-1/2 -translate-y-1/2 text-sm font-bold text-slate-400">
                    Rp
                  </span>
                  <input
                    type="text"
                    inputMode="numeric"
                    placeholder="0"
                    value={formatInputRibuan(walletBalanceInput, true)}
                    onChange={(e) => setWalletBalanceInput(cleanNumericInput(e.target.value, true))}
                    className="w-full pl-11 pr-4 py-3 text-base font-extrabold rounded-2xl bg-slate-50 border border-slate-200"
                  />
                </div>
              </div>

              <div className="flex gap-2 pt-1">
                {editingWallet && (
                  <button
                    type="button"
                    onClick={() => requestDeleteWallet(editingWallet)}
                    className="px-4 py-3.5 rounded-2xl bg-rose-50 text-rose-600 text-xs font-bold"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                )}
                <button
                  type="submit"
                  className="flex-1 py-3.5 rounded-2xl bg-slate-900 text-white text-sm font-bold shadow-md active:scale-[0.98] transition"
                >
                  {editingWallet ? 'Simpan Perubahan' : 'Tambahkan Dompet'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* 9. BOTTOM SHEET: UNDANG PASANGAN */}
      {inviteSheetOpen && (
        <div className="fixed inset-0 bg-slate-900/50 backdrop-blur-sm z-40 flex items-end justify-center animate-fade">
          <div className="w-full max-w-md bg-white rounded-t-[32px] p-6 pb-8 space-y-4 animate-sheet shadow-2xl">
            <div className="w-10 h-1 bg-slate-200 rounded-full mx-auto -mt-2 mb-1" />
            <div className="flex items-center justify-between">
              <h3 className="text-base font-extrabold text-slate-900">Undang Pasangan</h3>
              <button
                type="button"
                onClick={() => setInviteSheetOpen(false)}
                className="p-2 rounded-full bg-slate-100 text-slate-500"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <p className="text-xs text-slate-500 leading-relaxed">
              Kirimkan kode ini ke pasangan Anda. Saat pasangan mendaftar, pilih tab{' '}
              <strong>Gabung Pasangan</strong> lalu tempel kode ini agar kalian berbagi buku
              keuangan yang sama.
            </p>

            <div className="bg-slate-50 border border-slate-200 rounded-2xl p-3.5 text-center">
              <p className="text-[11px] font-mono font-bold text-slate-800 break-all select-all">
                {family?.id}
              </p>
            </div>

            <button
              type="button"
              onClick={handleCopyFamilyCode}
              className="w-full py-3.5 rounded-2xl bg-slate-900 text-white text-sm font-bold flex items-center justify-center gap-2 active:scale-[0.98] transition"
            >
              {copiedCode ? (
                <>
                  <Check className="w-4 h-4 text-emerald-400" /> Kode Tersalin!
                </>
              ) : (
                <>
                  <Copy className="w-4 h-4" /> Salin Kode Keluarga
                </>
              )}
            </button>
          </div>
        </div>
      )}

      {/* 10. IN-APP POP-UP DIALOG (PENGGANTI POP-UP ANDROID / WINDOWS) */}
      {dialog && (
        <div className="fixed inset-0 bg-slate-900/55 backdrop-blur-sm z-50 flex items-center justify-center p-6 animate-fade">
          <div className="w-full max-w-xs bg-white rounded-[28px] p-6 text-center shadow-2xl animate-pop">
            <div
              className={`w-12 h-12 rounded-2xl mx-auto flex items-center justify-center mb-3 ${
                dialog.tone === 'danger'
                  ? 'bg-rose-50 text-rose-600'
                  : 'bg-slate-100 text-slate-800'
              }`}
            >
              {dialog.tone === 'danger' ? (
                <AlertTriangle className="w-6 h-6" />
              ) : (
                <LogOut className="w-5 h-5" />
              )}
            </div>
            <h3 className="text-base font-extrabold text-slate-900">{dialog.title}</h3>
            <p className="text-xs text-slate-500 mt-1.5 leading-relaxed">{dialog.message}</p>

            <div className="grid grid-cols-2 gap-2.5 mt-5">
              <button
                type="button"
                onClick={() => setDialog(null)}
                className="py-3 rounded-2xl bg-slate-100 text-slate-700 text-xs font-bold active:scale-95 transition"
              >
                Batal
              </button>
              <button
                type="button"
                onClick={async () => {
                  const fn = dialog.onConfirm;
                  setDialog(null);
                  if (fn) await fn();
                }}
                className={`py-3 rounded-2xl text-white text-xs font-bold shadow-sm active:scale-95 transition ${
                  dialog.tone === 'danger' ? 'bg-rose-600' : 'bg-slate-900'
                }`}
              >
                {dialog.confirmText || 'Lanjutkan'}
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}