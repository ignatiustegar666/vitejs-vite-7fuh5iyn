import { useState, useEffect, useMemo } from 'react';
import {
  X,
  Search,
  ArrowDownLeft,
  ArrowUpRight,
  ArrowRightLeft,
  Plus,
  Pencil,
  Trash2,
  Tag,
  Users,
  Loader2,
} from 'lucide-react';
import { supabase } from '../lib/supabase';
import { formatRupiah, formatFriendlyDate } from '../utils/projection';

const CATEGORY_EMOJIS = [
  '💵', '🏠', '🛒', '🍜', '⚡', '📱', '💧', '🍼', '🧸', '🩺',
  '🪙', '⛽', '🔧', '👗', '🎓', '🏥', '🏨', '💳', '📲', '🤝',
  '💐', '🎟️', '💼', '💰', '🔄',
];

const TAG_EMOJIS = ['🏠', '👨', '👩', '👧', '👦', '👶', '💐', '👵', '👴', '🚗', '💼', '🎁'];

export default function SearchAndCategoryModals({
  profile,
  categories,
  spendingTags = [],
  walletMap,
  categoryMap,
  tagMap = {},
  memberMap,
  // Modal Pencarian Lintas Bulan
  searchOpen,
  setSearchOpen,
  openEditTxSheet,
  // Modal Kelola Kategori Custom
  categorySheetOpen,
  setCategorySheetOpen,
  // Modal Kelola Daftar Orang ("Untuk Siapa")
  tagSheetOpen,
  setTagSheetOpen,
  onRefresh,
  showToast,
  setDialog,
}) {
  // ==================== 1. STATE PENCARIAN LINTAS BULAN ====================
  const [query, setQuery] = useState('');
  const [typeFilter, setTypeFilter] = useState('all'); // all | expense | income | transfer
  const [tagFilter, setTagFilter] = useState('all'); // all | tag_id
  const [allTx, setAllTx] = useState([]);
  const [loadingSearch, setLoadingSearch] = useState(false);

  useEffect(() => {
    if (!searchOpen || !profile?.family_id) return;
    let active = true;

    async function fetchRecentHistory() {
      setLoadingSearch(true);
      try {
        const { data, error } = await supabase
          .from('transactions')
          .select('*')
          .order('tx_date', { ascending: false })
          .order('created_at', { ascending: false })
          .limit(500);
        if (!error && active) {
          setAllTx(data || []);
        }
      } finally {
        if (active) setLoadingSearch(false);
      }
    }

    fetchRecentHistory();
    return () => {
      active = false;
    };
  }, [searchOpen, profile?.family_id]);

  const searchResults = useMemo(() => {
    const q = query.trim().toLowerCase();
    const numericQ = q.replace(/\D/g, '');

    return allTx.filter((tx) => {
      if (typeFilter !== 'all' && tx.type !== typeFilter) return false;
      if (tagFilter !== 'all' && tx.tag_id !== tagFilter) return false;
      if (!q) return true;

      const note = (tx.note || '').toLowerCase();
      const catName = (categoryMap[tx.category_id]?.name || '').toLowerCase();
      const tagName = (tagMap[tx.tag_id]?.name || '').toLowerCase();
      const wFrom = (walletMap[tx.wallet_id]?.name || '').toLowerCase();
      const wTo = (walletMap[tx.target_wallet_id]?.name || '').toLowerCase();
      const creator = (memberMap[tx.created_by] || '').toLowerCase();
      const dateStr = (tx.tx_date || '').toLowerCase();
      const amtStr = String(Math.round(Number(tx.amount || 0)));

      return (
        note.includes(q) ||
        catName.includes(q) ||
        tagName.includes(q) ||
        wFrom.includes(q) ||
        wTo.includes(q) ||
        creator.includes(q) ||
        dateStr.includes(q) ||
        (numericQ.length >= 2 && amtStr.includes(numericQ))
      );
    });
  }, [allTx, query, typeFilter, tagFilter, categoryMap, tagMap, walletMap, memberMap]);

  const searchTotals = useMemo(() => {
    let income = 0;
    let expense = 0;
    for (const t of searchResults) {
      if (t.type === 'income') income += Number(t.amount || 0);
      if (t.type === 'expense') expense += Number(t.amount || 0);
    }
    return { income, expense };
  }, [searchResults]);

  // ==================== 2. STATE KELOLA KATEGORI CUSTOM ====================
  const [catTab, setCatTab] = useState('expense');
  const [editingCat, setEditingCat] = useState(null);
  const [catNameInput, setCatNameInput] = useState('');
  const [catIconInput, setCatIconInput] = useState('🛒');
  const [savingCat, setSavingCat] = useState(false);

  const filteredCats = useMemo(
    () => categories.filter((c) => c.type === catTab),
    [categories, catTab]
  );

  function resetCatForm(nextTab = catTab) {
    setEditingCat(null);
    setCatNameInput('');
    setCatIconInput(nextTab === 'income' ? '💰' : '🛒');
  }

  function startEditCat(c) {
    setEditingCat(c);
    setCatTab(c.type);
    setCatNameInput(c.name || '');
    setCatIconInput(c.icon || (c.type === 'income' ? '💰' : '🛒'));
  }

  async function handleSaveCategory(e) {
    e.preventDefault();
    if (!catNameInput.trim()) return showToast('Nama kategori tidak boleh kosong', 'error');

    setSavingCat(true);
    try {
      const payload = {
        name: catNameInput.trim(),
        icon: catIconInput || '',
        type: catTab,
      };

      if (editingCat) {
        const { error } = await supabase
          .from('categories')
          .update(payload)
          .eq('id', editingCat.id);
        if (error) throw error;
        showToast('Kategori diperbarui');
      } else {
        const { error } = await supabase
          .from('categories')
          .insert({ ...payload, family_id: profile.family_id, monthly_budget: 0 });
        if (error) throw error;
        showToast('Kategori baru ditambahkan');
      }

      resetCatForm(catTab);
      await onRefresh();
    } catch (err) {
      showToast(err.message || 'Gagal menyimpan kategori', 'error');
    } finally {
      setSavingCat(false);
    }
  }

  function requestDeleteCategory(c) {
    setDialog({
      title: `Hapus Kategori "${c.name}"?`,
      message:
        'Kategori yang sudah dipakai pada transaksi lama akan dilepas labelnya, namun nominal dan saldo dompet tetap aman.',
      confirmText: 'Ya, Hapus',
      tone: 'danger',
      onConfirm: async () => {
        const { error } = await supabase.from('categories').delete().eq('id', c.id);
        if (error) {
          return showToast('Kategori masih terikat dengan transaksi/jadwal rutin', 'error');
        }
        if (editingCat?.id === c.id) resetCatForm(catTab);
        await onRefresh();
        showToast('Kategori berhasil dihapus');
      },
    });
  }

  // ==================== 3. STATE KELOLA DAFTAR ORANG ("UNTUK SIAPA") ====================
  const [editingTag, setEditingTag] = useState(null);
  const [tagNameInput, setTagNameInput] = useState('');
  const [tagIconInput, setTagIconInput] = useState('💐');
  const [savingTag, setSavingTag] = useState(false);

  function resetTagForm() {
    setEditingTag(null);
    setTagNameInput('');
    setTagIconInput('💐');
  }

  function startEditTag(t) {
    setEditingTag(t);
    setTagNameInput(t.name || '');
    setTagIconInput(t.icon || '👤');
  }

  async function handleSaveTag(e) {
    e.preventDefault();
    if (!tagNameInput.trim()) return showToast('Nama tidak boleh kosong', 'error');

    setSavingTag(true);
    try {
      const payload = {
        name: tagNameInput.trim(),
        icon: tagIconInput || '👤',
      };

      if (editingTag) {
        const { error } = await supabase
          .from('spending_tags')
          .update(payload)
          .eq('id', editingTag.id);
        if (error) throw error;
        showToast('Daftar orang diperbarui');
      } else {
        const { error } = await supabase.from('spending_tags').insert({
          ...payload,
          family_id: profile.family_id,
          sort_order: (spendingTags.length + 1) * 10,
        });
        if (error) throw error;
        showToast('Label orang baru ditambahkan!');
      }

      resetTagForm();
      await onRefresh();
    } catch (err) {
      showToast(err.message || 'Gagal menyimpan data', 'error');
    } finally {
      setSavingTag(false);
    }
  }

  function requestDeleteTag(t) {
    setDialog({
      title: `Hapus "${t.name}"?`,
      message:
        'Label ini akan dihapus dari daftar pilihan. Riwayat transaksi dan saldo dompet tetap aman.',
      confirmText: 'Ya, Hapus',
      tone: 'danger',
      onConfirm: async () => {
        const { error } = await supabase.from('spending_tags').delete().eq('id', t.id);
        if (error) return showToast('Gagal menghapus label', 'error');
        if (editingTag?.id === t.id) resetTagForm();
        await onRefresh();
        showToast('Label berhasil dihapus');
      },
    });
  }

  return (
    <>
      {/* ==================== 1. MODAL PENCARIAN LINTAS BULAN ==================== */}
      {searchOpen && (
        <div className="fixed inset-0 bg-slate-900/55 backdrop-blur-sm z-40 flex items-end justify-center animate-fade">
          <div className="w-full max-w-md h-[88vh] bg-white rounded-t-[32px] flex flex-col animate-sheet shadow-2xl overflow-hidden">
            <div className="p-5 pb-3 border-b border-slate-100 space-y-3 shrink-0">
              <div className="w-10 h-1 bg-slate-200 rounded-full mx-auto -mt-2" />

              <div className="flex items-center justify-between">
                <div>
                  <h3 className="text-base font-extrabold text-slate-900">Cari Transaksi</h3>
                  <p className="text-[11px] text-slate-400">
                    Cari lintas bulan berdasarkan catatan, orang, kategori, atau nominal
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setSearchOpen(false)}
                  className="p-2 rounded-full bg-slate-100 text-slate-500"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              {/* Kotak Input Pencarian */}
              <div className="relative">
                <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  autoFocus
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="Ketik catatan, Alina, Daddy, BCA, atau nominal..."
                  className="w-full pl-10 pr-9 py-3 text-xs font-semibold rounded-2xl bg-slate-50 border border-slate-200 focus:bg-white focus:outline-none focus:ring-2 focus:ring-slate-900"
                />
                {query && (
                  <button
                    type="button"
                    onClick={() => setQuery('')}
                    className="p-1 rounded-full text-slate-400 hover:text-slate-700 absolute right-2.5 top-1/2 -translate-y-1/2"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>

              {/* Pill Filter Orang ("Untuk Siapa") */}
              {spendingTags.length > 0 && (
                <div className="flex gap-1.5 overflow-x-auto no-scrollbar">
                  <button
                    type="button"
                    onClick={() => setTagFilter('all')}
                    className={`shrink-0 px-3 py-1.5 rounded-xl text-[11px] font-bold border transition ${
                      tagFilter === 'all'
                        ? 'bg-emerald-600 text-white border-emerald-600'
                        : 'bg-slate-50 text-slate-600 border-slate-200'
                    }`}
                  >
                    Semua Orang
                  </button>
                  {spendingTags.map((t) => (
                    <button
                      key={t.id}
                      type="button"
                      onClick={() => setTagFilter(tagFilter === t.id ? 'all' : t.id)}
                      className={`shrink-0 px-3 py-1.5 rounded-xl text-[11px] font-bold border transition ${
                        tagFilter === t.id
                          ? 'bg-emerald-600 text-white border-emerald-600'
                          : 'bg-slate-50 text-slate-600 border-slate-200'
                      }`}
                    >
                      {t.icon} {t.name}
                    </button>
                  ))}
                </div>
              )}

              {/* Pill Filter Jenis */}
              <div className="flex gap-1.5 overflow-x-auto no-scrollbar">
                {[
                  { id: 'all', label: 'Semua' },
                  { id: 'expense', label: 'Keluar' },
                  { id: 'income', label: 'Masuk' },
                  { id: 'transfer', label: 'Pindah' },
                ].map((f) => (
                  <button
                    key={f.id}
                    type="button"
                    onClick={() => setTypeFilter(f.id)}
                    className={`px-3 py-1.5 rounded-xl text-[11px] font-bold border transition ${
                      typeFilter === f.id
                        ? 'bg-slate-900 text-white border-slate-900'
                        : 'bg-slate-50 text-slate-600 border-slate-200'
                    }`}
                  >
                    {f.label}
                  </button>
                ))}
              </div>

              {/* Ringkasan Hasil Pencarian */}
              <div className="flex items-center justify-between text-[11px] bg-slate-50 rounded-2xl px-3.5 py-2">
                <span className="font-bold text-slate-500">{searchResults.length} ditemukan</span>
                <div className="flex items-center gap-2.5 font-extrabold">
                  {searchTotals.income > 0 && (
                    <span className="text-emerald-600">+{formatRupiah(searchTotals.income)}</span>
                  )}
                  {searchTotals.expense > 0 && (
                    <span className="text-rose-600">-{formatRupiah(searchTotals.expense)}</span>
                  )}
                </div>
              </div>
            </div>

            {/* Daftar Hasil Pencarian */}
            <div className="flex-1 overflow-y-auto divide-y divide-slate-100 px-2 pb-6">
              {loadingSearch ? (
                <div className="py-12 flex flex-col items-center justify-center gap-2 text-slate-400">
                  <Loader2 className="w-5 h-5 animate-spin" />
                  <p className="text-xs font-medium">Memuat riwayat transaksi...</p>
                </div>
              ) : searchResults.length === 0 ? (
                <div className="py-12 text-center px-4">
                  <p className="text-xs font-bold text-slate-500">Tidak ada transaksi yang cocok</p>
                  <p className="text-[11px] text-slate-400 mt-1">
                    Coba kata kunci lain seperti nama orang, kategori, dompet, atau bulan (2026-12).
                  </p>
                </div>
              ) : (
                searchResults.map((tx) => {
                  const wFrom = walletMap[tx.wallet_id]?.name || 'Dompet';
                  const wTo = walletMap[tx.target_wallet_id]?.name || '';
                  const cat = categoryMap[tx.category_id];
                  const tag = tagMap[tx.tag_id];
                  const catLabel =
                    tx.type === 'transfer'
                      ? `${wFrom} → ${wTo}`
                      : cat
                      ? `${cat.icon ? `${cat.icon} ` : ''}${cat.name}`
                      : tx.type === 'income'
                      ? 'Pemasukan'
                      : 'Pengeluaran';

                  return (
                    <button
                      type="button"
                      key={tx.id}
                      onClick={() => {
                        setSearchOpen(false);
                        openEditTxSheet(tx);
                      }}
                      className="w-full p-3 flex items-center justify-between gap-2.5 text-left hover:bg-slate-50 rounded-2xl transition"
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
                            <p className="text-xs font-bold text-slate-900 truncate">
                              {tx.note || catLabel}
                            </p>
                            {tag && (
                              <span className="shrink-0 text-[9px] font-bold bg-slate-100 text-slate-600 px-1.5 py-0.5 rounded-full">
                                {tag.icon} {tag.name}
                              </span>
                            )}
                          </div>
                          <p className="text-[11px] text-slate-400 mt-0.5 truncate">
                            {formatFriendlyDate(tx.tx_date)} • {catLabel}{' '}
                            {tx.type !== 'transfer' && `(${wFrom})`}
                          </p>
                        </div>
                      </div>

                      <span
                        className={`text-xs font-extrabold shrink-0 ${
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
                    </button>
                  );
                })
              )}
            </div>
          </div>
        </div>
      )}

      {/* ==================== 2. MODAL KELOLA KATEGORI CUSTOM (EMOJI) ==================== */}
      {categorySheetOpen && (
        <div className="fixed inset-0 bg-slate-900/55 backdrop-blur-sm z-40 flex items-end justify-center animate-fade">
          <div className="w-full max-w-md max-h-[90vh] overflow-y-auto bg-white rounded-t-[32px] p-6 pb-8 space-y-4 animate-sheet shadow-2xl">
            <div className="w-10 h-1 bg-slate-200 rounded-full mx-auto -mt-2 mb-1" />

            <div className="flex items-center justify-between">
              <div>
                <h3 className="text-base font-extrabold text-slate-900 flex items-center gap-1.5">
                  <Tag className="w-4 h-4 text-emerald-600" /> Kategori Custom
                </h3>
                <p className="text-xs text-slate-500 mt-0.5">
                  Tambah atau ubah kategori beserta ikon emoji-nya
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  setCategorySheetOpen(false);
                  resetCatForm();
                }}
                className="p-2 rounded-full bg-slate-100 text-slate-500"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="grid grid-cols-2 gap-1.5 bg-slate-100 p-1 rounded-2xl text-xs font-bold">
              <button
                type="button"
                onClick={() => {
                  setCatTab('expense');
                  resetCatForm('expense');
                }}
                className={`py-2.5 rounded-xl transition ${
                  catTab === 'expense' ? 'bg-rose-600 text-white shadow-sm' : 'text-slate-500'
                }`}
              >
                Pengeluaran
              </button>
              <button
                type="button"
                onClick={() => {
                  setCatTab('income');
                  resetCatForm('income');
                }}
                className={`py-2.5 rounded-xl transition ${
                  catTab === 'income' ? 'bg-emerald-600 text-white shadow-sm' : 'text-slate-500'
                }`}
              >
                Pemasukan
              </button>
            </div>

            <form
              onSubmit={handleSaveCategory}
              className="bg-slate-50 border border-slate-200/80 rounded-3xl p-4 space-y-3"
            >
              <div className="flex items-center justify-between">
                <span className="text-xs font-extrabold text-slate-800">
                  {editingCat ? `Edit "${editingCat.name}"` : 'Tambah Kategori Baru'}
                </span>
                {editingCat && (
                  <button
                    type="button"
                    onClick={() => resetCatForm(catTab)}
                    className="text-[11px] font-bold text-slate-500 hover:text-slate-800"
                  >
                    Batal Edit
                  </button>
                )}
              </div>

              <div className="flex gap-1.5 overflow-x-auto no-scrollbar pb-1">
                {CATEGORY_EMOJIS.map((em) => (
                  <button
                    type="button"
                    key={em}
                    onClick={() => setCatIconInput(em)}
                    className={`w-9 h-9 rounded-xl text-base flex items-center justify-center shrink-0 border transition ${
                      catIconInput === em
                        ? 'bg-slate-900 border-slate-900 scale-105'
                        : 'bg-white border-slate-200'
                    }`}
                  >
                    {em}
                  </button>
                ))}
              </div>

              <div className="flex gap-2">
                <input
                  type="text"
                  required
                  value={catNameInput}
                  onChange={(e) => setCatNameInput(e.target.value)}
                  placeholder={
                    catTab === 'expense'
                      ? 'Contoh: Popok & Susu / Kopi / Servis'
                      : 'Contoh: Bonus / Jualan / Cashback'
                  }
                  className="flex-1 px-3.5 py-2.5 text-xs font-semibold rounded-2xl bg-white border border-slate-200"
                />
                <button
                  type="submit"
                  disabled={savingCat}
                  className="px-4 py-2.5 rounded-2xl bg-slate-900 text-white text-xs font-bold flex items-center gap-1 shrink-0 active:scale-95 transition disabled:opacity-50"
                >
                  <Plus className="w-3.5 h-3.5 stroke-[2.5]" />
                  <span>{editingCat ? 'Simpan' : 'Tambah'}</span>
                </button>
              </div>
            </form>

            <div className="space-y-2">
              <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400 px-1">
                Daftar Kategori ({filteredCats.length})
              </p>

              <div className="bg-white rounded-3xl border border-slate-200/80 divide-y divide-slate-100 overflow-hidden">
                {filteredCats.map((c) => (
                  <div
                    key={c.id}
                    className="px-3.5 py-3 flex items-center justify-between gap-2"
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <span className="w-8 h-8 rounded-xl bg-slate-100 flex items-center justify-center text-sm shrink-0">
                        {c.icon || (c.type === 'income' ? '💰' : '🏷️')}
                      </span>
                      <span className="text-xs font-bold text-slate-800 truncate">{c.name}</span>
                    </div>

                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        onClick={() => startEditCat(c)}
                        className="p-2 rounded-xl bg-slate-100 text-slate-500 hover:text-slate-900 active:scale-95 transition"
                        aria-label="Edit kategori"
                      >
                        <Pencil className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => requestDeleteCategory(c)}
                        className="p-2 rounded-xl text-slate-400 hover:text-rose-600 hover:bg-rose-50 active:scale-95 transition"
                        aria-label="Hapus kategori"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ==================== 3. MODAL KELOLA DAFTAR ORANG ("UNTUK SIAPA") ==================== */}
      {tagSheetOpen && (
        <div className="fixed inset-0 bg-slate-900/55 backdrop-blur-sm z-40 flex items-end justify-center animate-fade">
          <div className="w-full max-w-md max-h-[88vh] overflow-y-auto bg-white rounded-t-[32px] p-6 pb-8 space-y-4 animate-sheet shadow-2xl">
            <div className="w-10 h-1 bg-slate-200 rounded-full mx-auto -mt-2 mb-1" />

            <div className="flex items-center justify-between">
              <div>
                <h3 className="text-base font-extrabold text-slate-900 flex items-center gap-1.5">
                  <Users className="w-4 h-4 text-emerald-600" /> Daftar "Untuk Siapa"
                </h3>
                <p className="text-xs text-slate-500 mt-0.5">
                  Tambah atau ubah label orang untuk memisahkan histori pengeluaran
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  setTagSheetOpen(false);
                  resetTagForm();
                }}
                className="p-2 rounded-full bg-slate-100 text-slate-500"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form
              onSubmit={handleSaveTag}
              className="bg-slate-50 border border-slate-200/80 rounded-3xl p-4 space-y-3"
            >
              <div className="flex items-center justify-between">
                <span className="text-xs font-extrabold text-slate-800">
                  {editingTag ? `Edit "${editingTag.name}"` : 'Tambah Orang / Label Baru'}
                </span>
                {editingTag && (
                  <button
                    type="button"
                    onClick={resetTagForm}
                    className="text-[11px] font-bold text-slate-500 hover:text-slate-800"
                  >
                    Batal Edit
                  </button>
                )}
              </div>

              <div className="flex gap-1.5 overflow-x-auto no-scrollbar pb-1">
                {TAG_EMOJIS.map((em) => (
                  <button
                    type="button"
                    key={em}
                    onClick={() => setTagIconInput(em)}
                    className={`w-9 h-9 rounded-xl text-base flex items-center justify-center shrink-0 border transition ${
                      tagIconInput === em
                        ? 'bg-slate-900 border-slate-900 scale-105'
                        : 'bg-white border-slate-200'
                    }`}
                  >
                    {em}
                  </button>
                ))}
              </div>

              <div className="flex gap-2">
                <input
                  type="text"
                  required
                  value={tagNameInput}
                  onChange={(e) => setTagNameInput(e.target.value)}
                  placeholder="Contoh: Ibuk / Orang Tua / Adik"
                  className="flex-1 px-3.5 py-2.5 text-xs font-semibold rounded-2xl bg-white border border-slate-200"
                />
                <button
                  type="submit"
                  disabled={savingTag}
                  className="px-4 py-2.5 rounded-2xl bg-slate-900 text-white text-xs font-bold flex items-center gap-1 shrink-0 active:scale-95 transition disabled:opacity-50"
                >
                  <Plus className="w-3.5 h-3.5 stroke-[2.5]" />
                  <span>{editingTag ? 'Simpan' : 'Tambah'}</span>
                </button>
              </div>
            </form>

            <div className="space-y-2">
              <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400 px-1">
                Daftar Aktif ({spendingTags.length})
              </p>

              <div className="bg-white rounded-3xl border border-slate-200/80 divide-y divide-slate-100 overflow-hidden">
                {spendingTags.map((t) => (
                  <div
                    key={t.id}
                    className="px-3.5 py-3 flex items-center justify-between gap-2"
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <span className="w-8 h-8 rounded-xl bg-slate-100 flex items-center justify-center text-sm shrink-0">
                        {t.icon || '👤'}
                      </span>
                      <span className="text-xs font-bold text-slate-800 truncate">{t.name}</span>
                    </div>

                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        onClick={() => startEditTag(t)}
                        className="p-2 rounded-xl bg-slate-100 text-slate-500 hover:text-slate-900 active:scale-95 transition"
                        aria-label="Edit label"
                      >
                        <Pencil className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => requestDeleteTag(t)}
                        className="p-2 rounded-xl text-slate-400 hover:text-rose-600 hover:bg-rose-50 active:scale-95 transition"
                        aria-label="Hapus label"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}
    </>
  );
}