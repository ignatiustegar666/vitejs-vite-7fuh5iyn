import { useState, useEffect, useMemo } from 'react';
import {
  Home,
  PlusCircle,
  Repeat,
  TrendingUp,
  Wallet,
  LogOut,
  Trash2,
  CheckCircle2,
  Copy,
  Check,
  ArrowRightLeft,
  ArrowDownLeft,
  ArrowUpRight,
  Plus,
  ChevronDown,
  ChevronUp,
  Sparkles,
} from 'lucide-react';
import { supabase } from './lib/supabase';
import {
  formatRupiah,
  toPeriodMonth,
  formatMonthLabel,
  getItemStatusForMonth,
  buildMonthlyForecast,
} from './utils/projection';

function getTodayString() {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function getCurrentMonthInput() {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
}

export default function App() {
  const [session, setSession] = useState(null);
  const [loadingAuth, setLoadingAuth] = useState(true);
  const [profile, setProfile] = useState(null);
  const [family, setFamily] = useState(null);
  const [members, setMembers] = useState([]);

  // Data utama
  const [wallets, setWallets] = useState([]);
  const [categories, setCategories] = useState([]);
  const [recurringItems, setRecurringItems] = useState([]);
  const [transactions, setTransactions] = useState([]);
  const [loadingData, setLoadingData] = useState(false);

  // Navigasi & UI
  const [activeTab, setActiveTab] = useState('home'); // home | add | recurring | forecast
  const [toast, setToast] = useState('');
  const [copiedCode, setCopiedCode] = useState(false);

  // State Auth (Username + Password)
  const [authMode, setAuthMode] = useState('login'); // login | register
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [authError, setAuthError] = useState('');
  const [authSubmitting, setAuthSubmitting] = useState(false);

  // State Onboarding Keluarga
  const [onboardMode, setOnboardMode] = useState('create'); // create | join
  const [displayName, setDisplayName] = useState('');
  const [familyName, setFamilyName] = useState('Keuangan Keluarga');
  const [joinCode, setJoinCode] = useState('');

  // State Tambah Dompet
  const [showWalletForm, setShowWalletForm] = useState(false);
  const [newWalletName, setNewWalletName] = useState('');
  const [newWalletType, setNewWalletType] = useState('bank');
  const [newWalletBalance, setNewWalletBalance] = useState('');

  // State Input Cepat Transaksi
  const [txType, setTxType] = useState('expense'); // expense | income | transfer
  const [txAmount, setTxAmount] = useState('');
  const [txDate, setTxDate] = useState(getTodayString());
  const [txWalletId, setTxWalletId] = useState('');
  const [txTargetWalletId, setTxTargetWalletId] = useState('');
  const [txCategoryId, setTxCategoryId] = useState('');
  const [txNote, setTxNote] = useState('');
  const [savingTx, setSavingTx] = useState(false);

  // State Konfirmasi Terima Gaji / Bayar Cicilan di Beranda
  const [confirmItem, setConfirmItem] = useState(null);
  const [confirmAmount, setConfirmAmount] = useState('');
  const [confirmWalletId, setConfirmWalletId] = useState('');

  // State Tambah Rutin / Gaji / Cicilan
  const [recType, setRecType] = useState('installment'); // salary | installment | fixed_bill
  const [recName, setRecName] = useState('');
  const [recAmount, setRecAmount] = useState('');
  const [recDueDay, setRecDueDay] = useState('25');
  const [recStartMonth, setRecStartMonth] = useState(getCurrentMonthInput());
  const [recTenor, setRecTenor] = useState('12');
  const [recWalletId, setRecWalletId] = useState('');

  // State Proyeksi
  const [dailyBudgetEst, setDailyBudgetEst] = useState(() => {
    return localStorage.getItem('est_daily_budget') || '0';
  });
  const [expandedMonth, setExpandedMonth] = useState(null);

  const now = new Date();
  const currentYear = now.getFullYear();
  const currentMonthIndex = now.getMonth();
  const currentPeriodMonth = toPeriodMonth(currentYear, currentMonthIndex);

  const showToast = (msg) => {
    setToast(msg);
    setTimeout(() => setToast(''), 2800);
  };

  const envMissing =
    !supabase ||
    !import.meta.env.VITE_SUPABASE_URL ||
    !import.meta.env.VITE_SUPABASE_ANON_KEY ||
    import.meta.env.VITE_SUPABASE_URL.includes('ganti-dengan');

  useEffect(() => {
    if (envMissing) {
      setLoadingAuth(false);
      return;
    }

    supabase.auth.getSession().then(({ data }) => {
      setSession(data.session);
      setLoadingAuth(false);
    });

    const { data: listener } = supabase.auth.onAuthStateChange((_event, nextSession) => {
      setSession(nextSession);
      if (!nextSession) {
        setProfile(null);
        setFamily(null);
      }
    });

    return () => listener.subscription.unsubscribe();
  }, [envMissing]);

  useEffect(() => {
    if (session?.user) {
      loadUserAndData(session.user.id);
    }
  }, [session]);

  async function loadUserAndData(userId) {
    setLoadingData(true);
    try {
      const { data: prof } = await supabase
        .from('profiles')
        .select('*')
        .eq('id', userId)
        .maybeSingle();

      setProfile(prof || null);
      if (!prof) {
        setLoadingData(false);
        return;
      }

      const monthStart = toPeriodMonth(currentYear, currentMonthIndex);
      const lastDay = new Date(currentYear, currentMonthIndex + 1, 0).getDate();
      const monthEnd = `${currentYear}-${String(currentMonthIndex + 1).padStart(2, '0')}-${String(lastDay).padStart(2, '0')}`;

      const [famRes, memRes, walRes, catRes, recRes, txRes] = await Promise.all([
        supabase.from('families').select('*').eq('id', prof.family_id).single(),
        supabase.from('profiles').select('id, display_name').eq('family_id', prof.family_id),
        supabase.from('wallets').select('*').order('created_at', { ascending: true }),
        supabase.from('categories').select('*').order('name', { ascending: true }),
        supabase.from('recurring_items').select('*').order('due_day', { ascending: true }),
        supabase
          .from('transactions')
          .select('*')
          .gte('tx_date', monthStart)
          .lte('tx_date', monthEnd)
          .order('tx_date', { ascending: false })
          .order('created_at', { ascending: false }),
      ]);

      setFamily(famRes.data || null);
      setMembers(memRes.data || []);
      const wList = walRes.data || [];
      setWallets(wList);
      setCategories(catRes.data || []);
      setRecurringItems(recRes.data || []);
      setTransactions(txRes.data || []);

      if (wList.length > 0) {
        setTxWalletId((prev) => prev || wList[0].id);
        setRecWalletId((prev) => prev || wList[0].id);
        if (wList.length > 1) {
          setTxTargetWalletId((prev) => prev || wList[1].id);
        }
      }
    } finally {
      setLoadingData(false);
    }
  }

  // Lookup helpers
  const walletMap = useMemo(() => Object.fromEntries(wallets.map((w) => [w.id, w])), [wallets]);
  const categoryMap = useMemo(() => Object.fromEntries(categories.map((c) => [c.id, c])), [categories]);
  const memberMap = useMemo(() => Object.fromEntries(members.map((m) => [m.id, m.display_name])), [members]);

  // Ringkasan saldo & arus kas bulan ini
  const totalBalance = useMemo(
    () => wallets.reduce((sum, w) => sum + Number(w.balance || 0), 0),
    [wallets]
  );

  const monthSummary = useMemo(() => {
    let income = 0;
    let expense = 0;
    for (const t of transactions) {
      if (t.type === 'income') income += Number(t.amount);
      if (t.type === 'expense') expense += Number(t.amount);
    }
    return { income, expense, net: income - expense };
  }, [transactions]);

  // Jadwal gaji, tagihan & cicilan bulan aktif
  const currentMonthSchedule = useMemo(() => {
    const paidIds = new Set(
      transactions
        .filter((t) => t.recurring_item_id && t.period_month === currentPeriodMonth)
        .map((t) => t.recurring_item_id)
    );

    return recurringItems
      .map((item) => {
        const status = getItemStatusForMonth(item, currentPeriodMonth);
        if (!status) return null;
        return {
          ...item,
          status,
          isDone: paidIds.has(item.id),
        };
      })
      .filter(Boolean);
  }, [recurringItems, transactions, currentPeriodMonth]);

  // Proyeksi 12 bulan ke depan
  const forecastList = useMemo(
    () => buildMonthlyForecast(recurringItems, currentYear, currentMonthIndex, 12),
    [recurringItems, currentYear, currentMonthIndex]
  );

  // Login / Daftar pakai Username
  async function handleAuthSubmit(e) {
    e.preventDefault();
    setAuthError('');

    const cleanUsername = username.trim().toLowerCase().replace(/[^a-z0-9._-]/g, '');
    if (cleanUsername.length < 3) {
      setAuthError('Username minimal 3 huruf/angka tanpa spasi.');
      return;
    }

    const virtualEmail = `${cleanUsername}@keluargaku.app`;

    setAuthSubmitting(true);
    try {
      const { data, error } =
        authMode === 'login'
          ? await supabase.auth.signInWithPassword({ email: virtualEmail, password })
          : await supabase.auth.signUp({ email: virtualEmail, password });

      if (error) {
        if (error.message.includes('Invalid login credentials')) {
          setAuthError('Username atau password salah.');
        } else if (error.message.includes('already registered')) {
          setAuthError('Username sudah dipakai, gunakan username lain.');
        } else {
          setAuthError(error.message);
        }
      } else if (authMode === 'register') {
        if (!data.session) {
          setAuthError(
            'Akun dibuat, tapi verifikasi email di Supabase masih menyala. Matikan "Confirm email" di Supabase → Authentication → Providers → Email.'
          );
        } else {
          showToast('Akun berhasil dibuat!');
        }
      }
    } finally {
      setAuthSubmitting(false);
    }
  }

  async function handleOnboardSubmit(e) {
    e.preventDefault();
    setAuthError('');
    setAuthSubmitting(true);
    try {
      if (onboardMode === 'create') {
        const { error } = await supabase.rpc('create_family_with_defaults', {
          p_family_name: familyName,
          p_display_name: displayName,
        });
        if (error) throw error;
      } else {
        const { error } = await supabase.rpc('join_family', {
          p_family_id: joinCode.trim(),
          p_display_name: displayName,
        });
        if (error) throw error;
      }
      await loadUserAndData(session.user.id);
      showToast('Selamat datang di Keuangan Keluarga!');
    } catch (err) {
      setAuthError(err.message || 'Gagal memproses data keluarga');
    } finally {
      setAuthSubmitting(false);
    }
  }

  async function handleAddWallet(e) {
    e.preventDefault();
    if (!newWalletName.trim()) return;
    const { error } = await supabase.from('wallets').insert({
      family_id: profile.family_id,
      name: newWalletName.trim(),
      type: newWalletType,
      balance: Number(newWalletBalance || 0),
    });
    if (error) return showToast('Gagal menambah dompet: ' + error.message);
    setNewWalletName('');
    setNewWalletBalance('');
    setShowWalletForm(false);
    await loadUserAndData(session.user.id);
    showToast('Dompet ditambahkan');
  }

  async function handleAddTransaction(e) {
    e.preventDefault();
    const amountNum = Number(txAmount);
    if (!amountNum || amountNum <= 0) return showToast('Masukkan nominal yang valid');
    if (!txWalletId) return showToast('Pilih dompet terlebih dahulu');
    if (txType === 'transfer' && (!txTargetWalletId || txWalletId === txTargetWalletId)) {
      return showToast('Dompet asal dan tujuan harus berbeda');
    }

    setSavingTx(true);
    try {
      const { error } = await supabase.from('transactions').insert({
        family_id: profile.family_id,
        tx_date: txDate,
        type: txType,
        amount: amountNum,
        wallet_id: txWalletId,
        target_wallet_id: txType === 'transfer' ? txTargetWalletId : null,
        category_id: txType === 'transfer' ? null : txCategoryId || null,
        note: txNote.trim() || null,
        created_by: profile.id,
      });
      if (error) throw error;

      setTxAmount('');
      setTxNote('');
      await loadUserAndData(session.user.id);
      showToast('Transaksi tersimpan & saldo diperbarui');
      setActiveTab('home');
    } catch (err) {
      showToast('Error: ' + err.message);
    } finally {
      setSavingTx(false);
    }
  }

  async function handleConfirmRecurring(e) {
    e.preventDefault();
    if (!confirmItem) return;
    const amt = Number(confirmAmount);
    if (!amt || amt <= 0) return showToast('Nominal tidak valid');

    const isSalary = confirmItem.item_type === 'salary';
    const autoCategory = categories.find((c) =>
      isSalary
        ? c.name.toLowerCase().includes('gaji')
        : confirmItem.item_type === 'installment'
        ? c.name.toLowerCase().includes('cicilan')
        : c.name.toLowerCase().includes('tagihan')
    );

    const { error } = await supabase.from('transactions').insert({
      family_id: profile.family_id,
      tx_date: getTodayString(),
      type: isSalary ? 'income' : 'expense',
      amount: amt,
      wallet_id: confirmWalletId || wallets[0]?.id,
      category_id: confirmItem.category_id || autoCategory?.id || null,
      recurring_item_id: confirmItem.id,
      period_month: currentPeriodMonth,
      note: `${confirmItem.name} — ${confirmItem.status.label}`,
      created_by: profile.id,
    });

    if (error) return showToast('Gagal mencatat: ' + error.message);
    setConfirmItem(null);
    await loadUserAndData(session.user.id);
    showToast(isSalary ? 'Pendapatan rutin dicatat!' : 'Pembayaran berhasil dicatat!');
  }

  async function handleDeleteTransaction(id) {
    if (!confirm('Hapus transaksi ini? Saldo dompet akan otomatis dikembalikan.')) return;
    const { error } = await supabase.from('transactions').delete().eq('id', id);
    if (error) return showToast('Gagal menghapus: ' + error.message);
    await loadUserAndData(session.user.id);
    showToast('Transaksi dihapus & saldo dikembalikan');
  }

  async function handleAddRecurring(e) {
    e.preventDefault();
    const amt = Number(recAmount);
    if (!recName.trim() || !amt || amt <= 0) return showToast('Lengkapi nama & nominal');

    const payload = {
      family_id: profile.family_id,
      name: recName.trim(),
      item_type: recType,
      amount: amt,
      due_day: Math.min(31, Math.max(1, Number(recDueDay) || 1)),
      default_wallet_id: recWalletId || wallets[0]?.id || null,
      start_month: `${recStartMonth}-01`,
      total_tenor: recType === 'installment' ? Math.max(1, Number(recTenor) || 1) : null,
      is_active: true,
    };

    const { error } = await supabase.from('recurring_items').insert(payload);
    if (error) return showToast('Gagal menyimpan: ' + error.message);

    setRecName('');
    setRecAmount('');
    await loadUserAndData(session.user.id);
    showToast('Jadwal rutin berhasil ditambahkan!');
  }

  async function handleDeleteRecurring(id) {
    if (!confirm('Hapus aturan rutin/cicilan ini dari daftar & proyeksi?')) return;
    const { error } = await supabase.from('recurring_items').delete().eq('id', id);
    if (error) return showToast('Gagal menghapus: ' + error.message);
    await loadUserAndData(session.user.id);
    showToast('Item rutin dihapus');
  }

  function handleCopyFamilyCode() {
    if (!family?.id) return;
    navigator.clipboard.writeText(family.id);
    setCopiedCode(true);
    showToast('Kode Keluarga disalin! Kirim ke pasangan untuk gabung.');
    setTimeout(() => setCopiedCode(false), 2000);
  }

  // Preview bulan lunas saat tambah cicilan
  const previewPayoffLabel = useMemo(() => {
    if (recType !== 'installment' || !recStartMonth || !recTenor) return '';
    const [y, m] = recStartMonth.split('-').map(Number);
    const tenorNum = Math.max(1, Number(recTenor) || 1);
    const endDate = new Date(y, m - 1 + (tenorNum - 1), 1);
    return endDate.toLocaleDateString('id-ID', { month: 'long', year: 'numeric' });
  }, [recType, recStartMonth, recTenor]);

  // --- TAMPILAN JIKA .ENV BELUM DIISI ---
  if (envMissing) {
    return (
      <div className="min-h-screen flex items-center justify-center p-6 bg-slate-100">
        <div className="max-w-md w-full bg-white rounded-2xl shadow-sm p-6 border border-amber-200">
          <h1 className="text-lg font-bold text-slate-900 mb-2">Kunci Supabase Belum Diisi</h1>
          <p className="text-sm text-slate-600">
            Buka file <code className="bg-slate-100 px-1.5 py-0.5 rounded">.env</code> di panel kiri
            StackBlitz, isi <strong>VITE_SUPABASE_URL</strong> dan{' '}
            <strong>VITE_SUPABASE_ANON_KEY</strong> dari dashboard Supabase Anda, lalu restart server.
          </p>
        </div>
      </div>
    );
  }

  if (loadingAuth) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50 text-slate-500 text-sm">
        Memuat aplikasi...
      </div>
    );
  }

  // --- LAYAR LOGIN / DAFTAR (USERNAME) ---
  if (!session) {
    return (
      <div className="min-h-screen flex items-center justify-center p-4 bg-slate-100">
        <div className="w-full max-w-sm bg-white rounded-2xl shadow-sm border border-slate-200 p-6">
          <div className="flex items-center gap-2.5 mb-1">
            <div className="w-9 h-9 rounded-xl bg-slate-900 text-white flex items-center justify-center">
              <Wallet className="w-5 h-5" />
            </div>
            <div>
              <h1 className="font-bold text-lg text-slate-900 leading-tight">Keuangan Keluarga</h1>
              <p className="text-xs text-slate-500">Arus kas & proyeksi cicilan bersama</p>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-1 bg-slate-100 p-1 rounded-xl my-5 text-sm font-medium">
            <button
              type="button"
              onClick={() => {
                setAuthMode('login');
                setAuthError('');
              }}
              className={`py-2 rounded-lg transition ${
                authMode === 'login' ? 'bg-white shadow-sm text-slate-900' : 'text-slate-500'
              }`}
            >
              Masuk
            </button>
            <button
              type="button"
              onClick={() => {
                setAuthMode('register');
                setAuthError('');
              }}
              className={`py-2 rounded-lg transition ${
                authMode === 'register' ? 'bg-white shadow-sm text-slate-900' : 'text-slate-500'
              }`}
            >
              Daftar Baru
            </button>
          </div>

          <form onSubmit={handleAuthSubmit} className="space-y-3">
            <div>
              <label className="text-xs font-medium text-slate-600">Username</label>
              <input
                type="text"
                required
                autoCapitalize="none"
                autoComplete="username"
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                placeholder="Contoh: ayah / bunda"
                className="w-full mt-1 px-3 py-2.5 rounded-xl border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-slate-900"
              />
            </div>
            <div>
              <label className="text-xs font-medium text-slate-600">Password</label>
              <input
                type="password"
                required
                minLength={6}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Minimal 6 karakter"
                className="w-full mt-1 px-3 py-2.5 rounded-xl border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-slate-900"
              />
            </div>

            {authError && (
              <p className="text-xs text-red-600 bg-red-50 border border-red-200 p-2.5 rounded-lg">
                {authError}
              </p>
            )}

            <button
              type="submit"
              disabled={authSubmitting}
              className="w-full py-2.5 rounded-xl bg-slate-900 text-white text-sm font-semibold hover:bg-slate-800 disabled:opacity-50"
            >
              {authSubmitting
                ? 'Memproses...'
                : authMode === 'login'
                ? 'Masuk ke Aplikasi'
                : 'Buat Akun'}
            </button>
          </form>
        </div>
      </div>
    );
  }

  // --- LAYAR SETUP KELUARGA (PERTAMA KALI LOGIN) ---
  if (!profile) {
    return (
      <div className="min-h-screen flex items-center justify-center p-4 bg-slate-100">
        <div className="w-full max-w-sm bg-white rounded-2xl shadow-sm border border-slate-200 p-6">
          <h1 className="font-bold text-lg text-slate-900">Atur Profil Keluarga</h1>
          <p className="text-xs text-slate-500 mt-1">
            Buat ruang baru atau masukkan Kode Keluarga dari pasangan agar saldo tersinkron.
          </p>

          <div className="grid grid-cols-2 gap-1 bg-slate-100 p-1 rounded-xl my-4 text-xs font-semibold">
            <button
              type="button"
              onClick={() => setOnboardMode('create')}
              className={`py-2 rounded-lg ${
                onboardMode === 'create' ? 'bg-white shadow-sm text-slate-900' : 'text-slate-500'
              }`}
            >
              Buat Baru
            </button>
            <button
              type="button"
              onClick={() => setOnboardMode('join')}
              className={`py-2 rounded-lg ${
                onboardMode === 'join' ? 'bg-white shadow-sm text-slate-900' : 'text-slate-500'
              }`}
            >
              Gabung Pasangan
            </button>
          </div>

          <form onSubmit={handleOnboardSubmit} className="space-y-3">
            <div>
              <label className="text-xs font-medium text-slate-600">Nama Panggilan Anda</label>
              <input
                type="text"
                required
                value={displayName}
                onChange={(e) => setDisplayName(e.target.value)}
                placeholder="Contoh: Suami / Istri"
                className="w-full mt-1 px-3 py-2.5 rounded-xl border border-slate-300 text-sm"
              />
            </div>

            {onboardMode === 'create' ? (
              <div>
                <label className="text-xs font-medium text-slate-600">Nama Buku Keuangan</label>
                <input
                  type="text"
                  required
                  value={familyName}
                  onChange={(e) => setFamilyName(e.target.value)}
                  className="w-full mt-1 px-3 py-2.5 rounded-xl border border-slate-300 text-sm"
                />
              </div>
            ) : (
              <div>
                <label className="text-xs font-medium text-slate-600">Kode Keluarga dari Pasangan</label>
                <input
                  type="text"
                  required
                  value={joinCode}
                  onChange={(e) => setJoinCode(e.target.value)}
                  placeholder="Tempel kode keluarga"
                  className="w-full mt-1 px-3 py-2.5 rounded-xl border border-slate-300 text-sm font-mono"
                />
              </div>
            )}

            {authError && (
              <p className="text-xs text-red-600 bg-red-50 p-2.5 rounded-lg">{authError}</p>
            )}

            <button
              type="submit"
              disabled={authSubmitting}
              className="w-full py-2.5 rounded-xl bg-slate-900 text-white text-sm font-semibold"
            >
              {authSubmitting ? 'Menyimpan...' : 'Mulai Pakai Aplikasi'}
            </button>
          </form>
        </div>
      </div>
    );
  }

  const filteredCategories = categories.filter((c) => c.type === txType);

  // --- APLIKASI UTAMA (4 TAB MOBILE-FIRST) ---
  return (
    <div className="min-h-screen bg-slate-100 pb-24">
      <div className="max-w-md mx-auto min-h-screen bg-slate-50 shadow-sm relative">
        {toast && (
          <div className="fixed top-4 left-1/2 -translate-x-1/2 z-50 bg-slate-900 text-white text-xs font-medium px-4 py-2.5 rounded-full shadow-lg">
            {toast}
          </div>
        )}

        {/* Header Saldo */}
        <header className="bg-slate-900 text-white px-4 pt-4 pb-5 rounded-b-3xl">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-[11px] text-slate-400">
                {family?.name || 'Keuangan Keluarga'} • {profile.display_name}
              </p>
              <h1 className="text-xl font-bold mt-0.5">{formatRupiah(totalBalance)}</h1>
            </div>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={handleCopyFamilyCode}
                title="Salin Kode Keluarga untuk Pasangan"
                className="flex items-center gap-1 text-[11px] bg-slate-800 hover:bg-slate-700 px-2.5 py-1.5 rounded-lg text-slate-200"
              >
                {copiedCode ? (
                  <Check className="w-3.5 h-3.5 text-emerald-400" />
                ) : (
                  <Copy className="w-3.5 h-3.5" />
                )}
                <span>Undang</span>
              </button>
              <button
                type="button"
                onClick={() => supabase.auth.signOut()}
                title="Keluar"
                className="p-2 bg-slate-800 hover:bg-slate-700 rounded-lg text-slate-300"
              >
                <LogOut className="w-4 h-4" />
              </button>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-2.5 mt-4">
            <div className="bg-slate-800/80 rounded-2xl p-3">
              <div className="flex items-center gap-1.5 text-[11px] text-emerald-300">
                <ArrowDownLeft className="w-3.5 h-3.5" />
                <span>Masuk {formatMonthLabel(currentPeriodMonth).split(' ')[0]}</span>
              </div>
              <p className="text-sm font-bold mt-1">{formatRupiah(monthSummary.income)}</p>
            </div>
            <div className="bg-slate-800/80 rounded-2xl p-3">
              <div className="flex items-center gap-1.5 text-[11px] text-rose-300">
                <ArrowUpRight className="w-3.5 h-3.5" />
                <span>Keluar {formatMonthLabel(currentPeriodMonth).split(' ')[0]}</span>
              </div>
              <p className="text-sm font-bold mt-1">{formatRupiah(monthSummary.expense)}</p>
            </div>
          </div>
        </header>

        <main className="p-4 space-y-5">
          {loadingData && (
            <p className="text-center text-xs text-slate-400">Menyinkronkan data...</p>
          )}

          {/* ==================== TAB 1: BERANDA ==================== */}
          {activeTab === 'home' && (
            <>
              <section>
                <div className="flex items-center justify-between mb-2">
                  <h2 className="text-xs font-bold uppercase tracking-wider text-slate-500">
                    Dompet & Rekening
                  </h2>
                  <button
                    type="button"
                    onClick={() => setShowWalletForm(!showWalletForm)}
                    className="text-xs font-semibold text-slate-700 flex items-center gap-1"
                  >
                    <Plus className="w-3.5 h-3.5" /> Tambah
                  </button>
                </div>

                {showWalletForm && (
                  <form
                    onSubmit={handleAddWallet}
                    className="bg-white p-3 rounded-2xl border border-slate-200 mb-3 space-y-2"
                  >
                    <input
                      type="text"
                      required
                      placeholder="Nama dompet (misal: BCA, GoPay, Cash)"
                      value={newWalletName}
                      onChange={(e) => setNewWalletName(e.target.value)}
                      className="w-full px-3 py-2 text-xs rounded-xl border border-slate-300"
                    />
                    <div className="grid grid-cols-2 gap-2">
                      <select
                        value={newWalletType}
                        onChange={(e) => setNewWalletType(e.target.value)}
                        className="px-3 py-2 text-xs rounded-xl border border-slate-300 bg-white"
                      >
                        <option value="bank">Bank</option>
                        <option value="ewallet">E-Wallet</option>
                        <option value="cash">Uang Tunai</option>
                      </select>
                      <input
                        type="number"
                        placeholder="Saldo awal (Rp)"
                        value={newWalletBalance}
                        onChange={(e) => setNewWalletBalance(e.target.value)}
                        className="px-3 py-2 text-xs rounded-xl border border-slate-300"
                      />
                    </div>
                    <button
                      type="submit"
                      className="w-full py-2 rounded-xl bg-slate-900 text-white text-xs font-semibold"
                    >
                      Simpan Dompet
                    </button>
                  </form>
                )}

                <div className="flex gap-2.5 overflow-x-auto pb-1">
                  {wallets.map((w) => (
                    <div
                      key={w.id}
                      className="min-w-[140px] bg-white p-3 rounded-2xl border border-slate-200"
                    >
                      <p className="text-[11px] text-slate-500 capitalize">{w.type}</p>
                      <p className="text-xs font-semibold text-slate-800 truncate">{w.name}</p>
                      <p className="text-sm font-bold text-slate-900 mt-1">
                        {formatRupiah(w.balance)}
                      </p>
                    </div>
                  ))}
                </div>
              </section>

              <section>
                <div className="flex items-center justify-between mb-2">
                  <h2 className="text-xs font-bold uppercase tracking-wider text-slate-500">
                    Jadwal {formatMonthLabel(currentPeriodMonth)}
                  </h2>
                  <button
                    type="button"
                    onClick={() => setActiveTab('recurring')}
                    className="text-xs font-semibold text-blue-600"
                  >
                    Atur Rutin →
                  </button>
                </div>

                {currentMonthSchedule.length === 0 ? (
                  <div className="bg-white rounded-2xl border border-dashed border-slate-300 p-4 text-center">
                    <p className="text-xs text-slate-500">
                      Belum ada daftar gaji, tagihan, atau cicilan rutin.
                    </p>
                    <button
                      type="button"
                      onClick={() => setActiveTab('recurring')}
                      className="mt-2 text-xs font-semibold text-slate-900 underline"
                    >
                      + Tambah Gaji & Cicilan Pertama
                    </button>
                  </div>
                ) : (
                  <div className="space-y-2">
                    {currentMonthSchedule.map((item) => {
                      const isSalary = item.item_type === 'salary';
                      return (
                        <div
                          key={item.id}
                          className="bg-white p-3.5 rounded-2xl border border-slate-200 flex items-center justify-between gap-2"
                        >
                          <div className="min-w-0">
                            <div className="flex items-center gap-1.5">
                              <span
                                className={`w-2 h-2 rounded-full ${
                                  isSalary ? 'bg-emerald-500' : 'bg-rose-500'
                                }`}
                              />
                              <p className="text-sm font-semibold text-slate-900 truncate">
                                {item.name}
                              </p>
                            </div>
                            <p className="text-[11px] text-slate-500 mt-0.5">
                              Tgl {item.due_day} • {item.status.label}
                            </p>
                            <p className="text-xs font-bold text-slate-800 mt-1">
                              {formatRupiah(item.amount)}
                            </p>
                          </div>

                          {item.isDone ? (
                            <span className="shrink-0 flex items-center gap-1 text-[11px] font-semibold text-emerald-700 bg-emerald-50 border border-emerald-200 px-2.5 py-1.5 rounded-xl">
                              <CheckCircle2 className="w-3.5 h-3.5" />
                              {isSalary ? 'Masuk' : 'Lunas'}
                            </span>
                          ) : (
                            <button
                              type="button"
                              onClick={() => {
                                setConfirmItem(item);
                                setConfirmAmount(String(item.amount));
                                setConfirmWalletId(item.default_wallet_id || wallets[0]?.id || '');
                              }}
                              className={`shrink-0 text-xs font-semibold px-3 py-1.5 rounded-xl text-white ${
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
              </section>

              <section>
                <h2 className="text-xs font-bold uppercase tracking-wider text-slate-500 mb-2">
                  Transaksi Bulan Ini
                </h2>

                {transactions.length === 0 ? (
                  <p className="text-xs text-slate-400 text-center py-6 bg-white rounded-2xl border border-slate-200">
                    Belum ada catatan transaksi bulan ini.
                  </p>
                ) : (
                  <div className="space-y-2">
                    {transactions.map((tx) => {
                      const wFrom = walletMap[tx.wallet_id]?.name || 'Dompet';
                      const wTo = walletMap[tx.target_wallet_id]?.name || '';
                      const catName =
                        tx.type === 'transfer'
                          ? `Transfer: ${wFrom} → ${wTo}`
                          : categoryMap[tx.category_id]?.name ||
                            (tx.type === 'income' ? 'Pemasukan' : 'Pengeluaran');
                      const creator = memberMap[tx.created_by] || '';

                      return (
                        <div
                          key={tx.id}
                          className="bg-white p-3 rounded-2xl border border-slate-200 flex items-center justify-between gap-2"
                        >
                          <div className="min-w-0">
                            <p className="text-xs font-semibold text-slate-900 truncate">
                              {tx.note || catName}
                            </p>
                            <p className="text-[11px] text-slate-500 mt-0.5">
                              {tx.tx_date} • {catName} {tx.type !== 'transfer' && `(${wFrom})`}
                              {creator ? ` • ${creator}` : ''}
                            </p>
                          </div>
                          <div className="flex items-center gap-2 shrink-0">
                            <span
                              className={`text-xs font-bold ${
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
                              onClick={() => handleDeleteTransaction(tx.id)}
                              className="text-slate-300 hover:text-rose-500 p-1"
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
            </>
          )}

          {/* ==================== TAB 2: INPUT CEPAT ==================== */}
          {activeTab === 'add' && (
            <section className="bg-white rounded-2xl border border-slate-200 p-4">
              <h2 className="text-sm font-bold text-slate-900 mb-3">Catat Transaksi Harian</h2>

              <div className="grid grid-cols-3 gap-1.5 bg-slate-100 p-1 rounded-xl mb-4 text-xs font-semibold">
                <button
                  type="button"
                  onClick={() => {
                    setTxType('expense');
                    setTxCategoryId('');
                  }}
                  className={`py-2 rounded-lg transition ${
                    txType === 'expense' ? 'bg-rose-600 text-white' : 'text-slate-600'
                  }`}
                >
                  Pengeluaran
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setTxType('income');
                    setTxCategoryId('');
                  }}
                  className={`py-2 rounded-lg transition ${
                    txType === 'income' ? 'bg-emerald-600 text-white' : 'text-slate-600'
                  }`}
                >
                  Tambahan
                </button>
                <button
                  type="button"
                  onClick={() => setTxType('transfer')}
                  className={`py-2 rounded-lg transition ${
                    txType === 'transfer' ? 'bg-blue-600 text-white' : 'text-slate-600'
                  }`}
                >
                  Tarik/Pindah
                </button>
              </div>

              <form onSubmit={handleAddTransaction} className="space-y-3">
                <div>
                  <label className="text-xs font-medium text-slate-600">Nominal (Rp)</label>
                  <input
                    type="number"
                    required
                    min="1"
                    placeholder="Contoh: 150000"
                    value={txAmount}
                    onChange={(e) => setTxAmount(e.target.value)}
                    className="w-full mt-1 px-3 py-3 text-lg font-bold rounded-xl border border-slate-300 focus:outline-none focus:ring-2 focus:ring-slate-900"
                  />
                </div>

                <div className="grid grid-cols-2 gap-2.5">
                  <div>
                    <label className="text-xs font-medium text-slate-600">Tanggal</label>
                    <input
                      type="date"
                      required
                      value={txDate}
                      onChange={(e) => setTxDate(e.target.value)}
                      className="w-full mt-1 px-3 py-2.5 text-xs rounded-xl border border-slate-300 bg-white"
                    />
                  </div>
                  <div>
                    <label className="text-xs font-medium text-slate-600">
                      {txType === 'income'
                        ? 'Masuk ke Dompet'
                        : txType === 'transfer'
                        ? 'Dari Dompet'
                        : 'Bayar Pakai'}
                    </label>
                    <select
                      required
                      value={txWalletId}
                      onChange={(e) => setTxWalletId(e.target.value)}
                      className="w-full mt-1 px-3 py-2.5 text-xs rounded-xl border border-slate-300 bg-white"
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
                    <label className="text-xs font-medium text-slate-600 flex items-center gap-1">
                      <ArrowRightLeft className="w-3.5 h-3.5" /> Pindah ke Dompet Tujuan (misal: Uang Tunai)
                    </label>
                    <select
                      required
                      value={txTargetWalletId}
                      onChange={(e) => setTxTargetWalletId(e.target.value)}
                      className="w-full mt-1 px-3 py-2.5 text-xs rounded-xl border border-slate-300 bg-white"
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
                    <label className="text-xs font-medium text-slate-600">Kategori</label>
                    <select
                      value={txCategoryId}
                      onChange={(e) => setTxCategoryId(e.target.value)}
                      className="w-full mt-1 px-3 py-2.5 text-xs rounded-xl border border-slate-300 bg-white"
                    >
                      <option value="">-- Pilih Kategori --</option>
                      {filteredCategories.map((c) => (
                        <option key={c.id} value={c.id}>
                          {c.name}
                        </option>
                      ))}
                    </select>
                  </div>
                )}

                <div>
                  <label className="text-xs font-medium text-slate-600">Keterangan</label>
                  <input
                    type="text"
                    placeholder={
                      txType === 'income'
                        ? 'Misal: Freelance proyek harian'
                        : txType === 'transfer'
                        ? 'Misal: Tarik tunai ATM untuk belanja'
                        : 'Misal: Belanja sayur, bayar token listrik'
                    }
                    value={txNote}
                    onChange={(e) => setTxNote(e.target.value)}
                    className="w-full mt-1 px-3 py-2.5 text-xs rounded-xl border border-slate-300"
                  />
                </div>

                <button
                  type="submit"
                  disabled={savingTx}
                  className="w-full py-3 rounded-xl bg-slate-900 text-white text-sm font-semibold hover:bg-slate-800 disabled:opacity-50"
                >
                  {savingTx ? 'Menyimpan...' : 'Simpan Transaksi'}
                </button>
              </form>
            </section>
          )}

          {/* ==================== TAB 3: GAJI, TAGIHAN & CICILAN ==================== */}
          {activeTab === 'recurring' && (
            <>
              <section className="bg-white rounded-2xl border border-slate-200 p-4">
                <h2 className="text-sm font-bold text-slate-900 mb-1">
                  Tambah Gaji, Tagihan, atau Cicilan
                </h2>
                <p className="text-[11px] text-slate-500 mb-3">
                  Data di sini otomatis masuk ke Checklist Bulanan dan hitung proyeksi 12 bulan ke depan.
                </p>

                <div className="grid grid-cols-3 gap-1.5 bg-slate-100 p-1 rounded-xl mb-4 text-xs font-semibold">
                  <button
                    type="button"
                    onClick={() => setRecType('salary')}
                    className={`py-2 rounded-lg ${
                      recType === 'salary' ? 'bg-emerald-600 text-white' : 'text-slate-600'
                    }`}
                  >
                    Gaji Rutin
                  </button>
                  <button
                    type="button"
                    onClick={() => setRecType('installment')}
                    className={`py-2 rounded-lg ${
                      recType === 'installment' ? 'bg-slate-900 text-white' : 'text-slate-600'
                    }`}
                  >
                    Cicilan (Tenor)
                  </button>
                  <button
                    type="button"
                    onClick={() => setRecType('fixed_bill')}
                    className={`py-2 rounded-lg ${
                      recType === 'fixed_bill' ? 'bg-amber-600 text-white' : 'text-slate-600'
                    }`}
                  >
                    Tagihan Tetap
                  </button>
                </div>

                <form onSubmit={handleAddRecurring} className="space-y-3">
                  <div>
                    <label className="text-xs font-medium text-slate-600">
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
                          ? 'Contoh: Gaji Company A / Company B'
                          : recType === 'installment'
                          ? 'Contoh: Cicilan Motor / Kartu Kredit'
                          : 'Contoh: WiFi Rumah / Listrik / Iuran'
                      }
                      value={recName}
                      onChange={(e) => setRecName(e.target.value)}
                      className="w-full mt-1 px-3 py-2.5 text-xs rounded-xl border border-slate-300"
                    />
                  </div>

                  <div className="grid grid-cols-2 gap-2.5">
                    <div>
                      <label className="text-xs font-medium text-slate-600">Nominal / Bulan (Rp)</label>
                      <input
                        type="number"
                        required
                        min="1"
                        placeholder="Contoh: 1000000"
                        value={recAmount}
                        onChange={(e) => setRecAmount(e.target.value)}
                        className="w-full mt-1 px-3 py-2.5 text-xs font-semibold rounded-xl border border-slate-300"
                      />
                    </div>
                    <div>
                      <label className="text-xs font-medium text-slate-600">
                        {recType === 'salary' ? 'Tgl Cair' : 'Tgl Jatuh Tempo'}
                      </label>
                      <input
                        type="number"
                        min="1"
                        max="31"
                        value={recDueDay}
                        onChange={(e) => setRecDueDay(e.target.value)}
                        className="w-full mt-1 px-3 py-2.5 text-xs rounded-xl border border-slate-300"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-2.5">
                    <div>
                      <label className="text-xs font-medium text-slate-600">
                        {recType === 'installment' ? 'Bulan Cicilan ke-1' : 'Mulai Bulan'}
                      </label>
                      <input
                        type="month"
                        required
                        value={recStartMonth}
                        onChange={(e) => setRecStartMonth(e.target.value)}
                        className="w-full mt-1 px-3 py-2.5 text-xs rounded-xl border border-slate-300 bg-white"
                      />
                    </div>

                    {recType === 'installment' ? (
                      <div>
                        <label className="text-xs font-medium text-slate-600">Total Tenor (Bulan)</label>
                        <input
                          type="number"
                          required
                          min="1"
                          value={recTenor}
                          onChange={(e) => setRecTenor(e.target.value)}
                          className="w-full mt-1 px-3 py-2.5 text-xs font-semibold rounded-xl border border-slate-300"
                        />
                      </div>
                    ) : (
                      <div>
                        <label className="text-xs font-medium text-slate-600">Dompet Default</label>
                        <select
                          value={recWalletId}
                          onChange={(e) => setRecWalletId(e.target.value)}
                          className="w-full mt-1 px-3 py-2.5 text-xs rounded-xl border border-slate-300 bg-white"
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
                      <label className="text-xs font-medium text-slate-600">Dompet Pembayaran Default</label>
                      <select
                        value={recWalletId}
                        onChange={(e) => setRecWalletId(e.target.value)}
                        className="w-full mt-1 px-3 py-2.5 text-xs rounded-xl border border-slate-300 bg-white"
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
                    <div className="bg-blue-50 border border-blue-200 rounded-xl p-2.5 text-[11px] text-blue-800">
                      Otomatis dihitung selama <strong>{recTenor}x</strong> hingga bulan terakhir:{' '}
                      <strong>{previewPayoffLabel}</strong>. Setelah itu otomatis hilang dari proyeksi.
                    </div>
                  )}

                  <button
                    type="submit"
                    className="w-full py-2.5 rounded-xl bg-slate-900 text-white text-xs font-semibold"
                  >
                    Simpan ke Daftar Rutin
                  </button>
                </form>
              </section>

              <section className="space-y-2">
                <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500">
                  Daftar Aktif ({recurringItems.length})
                </h3>
                {recurringItems.map((item) => {
                  const statusNow = getItemStatusForMonth(item, currentPeriodMonth);
                  return (
                    <div
                      key={item.id}
                      className="bg-white p-3.5 rounded-2xl border border-slate-200 flex items-center justify-between gap-2"
                    >
                      <div className="min-w-0">
                        <span
                          className={`text-[10px] font-bold uppercase px-2 py-0.5 rounded-full ${
                            item.item_type === 'salary'
                              ? 'bg-emerald-100 text-emerald-800'
                              : item.item_type === 'installment'
                              ? 'bg-rose-100 text-rose-800'
                              : 'bg-amber-100 text-amber-800'
                          }`}
                        >
                          {item.item_type === 'salary'
                            ? 'Gaji'
                            : item.item_type === 'installment'
                            ? `Cicilan ${item.total_tenor}x`
                            : 'Tagihan Tetap'}
                        </span>
                        <p className="text-sm font-bold text-slate-900 mt-1 truncate">{item.name}</p>
                        <p className="text-[11px] text-slate-500">
                          {formatRupiah(item.amount)}/bln • Tgl {item.due_day} • Mulai{' '}
                          {formatMonthLabel(item.start_month)}
                        </p>
                        {statusNow && item.item_type === 'installment' && (
                          <p className="text-[11px] font-semibold text-blue-600 mt-0.5">
                            Bulan ini: {statusNow.label}
                          </p>
                        )}
                      </div>
                      <button
                        type="button"
                        onClick={() => handleDeleteRecurring(item.id)}
                        className="p-2 text-slate-400 hover:text-rose-600"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  );
                })}
              </section>
            </>
          )}

          {/* ==================== TAB 4: PROYEKSI 12 BULAN ==================== */}
          {activeTab === 'forecast' && (
            <section className="space-y-3">
              <div className="bg-white p-4 rounded-2xl border border-slate-200">
                <h2 className="text-sm font-bold text-slate-900">Proyeksi 12 Bulan ke Depan</h2>
                <p className="text-[11px] text-slate-500 mt-0.5">
                  Menghitung otomatis seluruh gaji multi-company, tagihan tetap, dan cicilan sampai lunas.
                </p>

                <div className="mt-3 pt-3 border-t border-slate-100">
                  <label className="text-[11px] font-semibold text-slate-600">
                    Opsional: Estimasi Belanja Harian Keluarga / Bulan (Rp)
                  </label>
                  <input
                    type="number"
                    min="0"
                    value={dailyBudgetEst}
                    onChange={(e) => {
                      setDailyBudgetEst(e.target.value);
                      localStorage.setItem('est_daily_budget', e.target.value);
                    }}
                    placeholder="Contoh: 3000000"
                    className="w-full mt-1 px-3 py-2 text-xs font-semibold rounded-xl border border-slate-300"
                  />
                </div>
              </div>

              {forecastList.map((m) => {
                const estDaily = Number(dailyBudgetEst || 0);
                const netAfterDaily = m.estimatedRemaining - estDaily;
                const isExpanded = expandedMonth === m.periodMonth;

                return (
                  <div
                    key={m.periodMonth}
                    className="bg-white rounded-2xl border border-slate-200 overflow-hidden"
                  >
                    <button
                      type="button"
                      onClick={() => setExpandedMonth(isExpanded ? null : m.periodMonth)}
                      className="w-full p-4 text-left"
                    >
                      <div className="flex items-center justify-between">
                        <h3 className="text-sm font-bold text-slate-900">{m.label}</h3>
                        {isExpanded ? (
                          <ChevronUp className="w-4 h-4 text-slate-400" />
                        ) : (
                          <ChevronDown className="w-4 h-4 text-slate-400" />
                        )}
                      </div>

                      <div className="grid grid-cols-3 gap-2 mt-3 text-[11px]">
                        <div>
                          <p className="text-slate-400">Est. Gaji</p>
                          <p className="font-bold text-emerald-700">{formatRupiah(m.totalSalary)}</p>
                        </div>
                        <div>
                          <p className="text-slate-400">Tagihan+Cicilan</p>
                          <p className="font-bold text-rose-600">{formatRupiah(m.totalCommitment)}</p>
                        </div>
                        <div>
                          <p className="text-slate-400">
                            {estDaily > 0 ? 'Est. Sisa Bersih' : 'Sisa Dana'}
                          </p>
                          <p
                            className={`font-bold ${
                              netAfterDaily >= 0 ? 'text-slate-900' : 'text-rose-700'
                            }`}
                          >
                            {formatRupiah(netAfterDaily)}
                          </p>
                        </div>
                      </div>

                      {m.endingInstallments.length > 0 && (
                        <div className="mt-2.5 flex items-center gap-1.5 bg-emerald-50 border border-emerald-200 text-emerald-800 px-2.5 py-1.5 rounded-xl text-[11px] font-medium">
                          <Sparkles className="w-3.5 h-3.5 shrink-0" />
                          <span>Lunas bulan ini: {m.endingInstallments.join(', ')}</span>
                        </div>
                      )}
                    </button>

                    {isExpanded && (
                      <div className="px-4 pb-4 pt-2 border-t border-slate-100 bg-slate-50/70 space-y-1.5">
                        {m.activeItems.length === 0 ? (
                          <p className="text-[11px] text-slate-400">Tidak ada item rutin di bulan ini.</p>
                        ) : (
                          m.activeItems.map((it) => (
                            <div
                              key={it.id}
                              className="flex items-center justify-between text-[11px] py-1"
                            >
                              <div>
                                <span className="font-semibold text-slate-800">{it.name}</span>
                                <span className="text-slate-500 ml-1.5">({it.status.label})</span>
                              </div>
                              <span
                                className={`font-bold ${
                                  it.item_type === 'salary' ? 'text-emerald-600' : 'text-rose-600'
                                }`}
                              >
                                {it.item_type === 'salary' ? '+' : '-'}
                                {formatRupiah(it.amount)}
                              </span>
                            </div>
                          ))
                        )}
                      </div>
                    )}
                  </div>
                );
              })}
            </section>
          )}
        </main>

        {/* Modal Konfirmasi Terima Gaji / Bayar Cicilan */}
        {confirmItem && (
          <div className="fixed inset-0 bg-black/50 z-40 flex items-end sm:items-center justify-center p-4">
            <div className="w-full max-w-sm bg-white rounded-2xl p-5 space-y-3">
              <h3 className="text-sm font-bold text-slate-900">
                {confirmItem.item_type === 'salary' ? 'Konfirmasi Gaji Masuk' : 'Konfirmasi Pembayaran'}
              </h3>
              <p className="text-xs text-slate-500">
                {confirmItem.name} • {confirmItem.status.label}
              </p>

              <form onSubmit={handleConfirmRecurring} className="space-y-3">
                <div>
                  <label className="text-xs font-medium text-slate-600">
                    Nominal Aktual (bisa ubah jika ada lembur/denda)
                  </label>
                  <input
                    type="number"
                    required
                    value={confirmAmount}
                    onChange={(e) => setConfirmAmount(e.target.value)}
                    className="w-full mt-1 px-3 py-2.5 text-sm font-bold rounded-xl border border-slate-300"
                  />
                </div>
                <div>
                  <label className="text-xs font-medium text-slate-600">
                    {confirmItem.item_type === 'salary' ? 'Masuk ke Dompet' : 'Bayar dari Dompet'}
                  </label>
                  <select
                    value={confirmWalletId}
                    onChange={(e) => setConfirmWalletId(e.target.value)}
                    className="w-full mt-1 px-3 py-2.5 text-xs rounded-xl border border-slate-300 bg-white"
                  >
                    {wallets.map((w) => (
                      <option key={w.id} value={w.id}>
                        {w.name} ({formatRupiah(w.balance)})
                      </option>
                    ))}
                  </select>
                </div>
                <div className="grid grid-cols-2 gap-2 pt-1">
                  <button
                    type="button"
                    onClick={() => setConfirmItem(null)}
                    className="py-2.5 rounded-xl border border-slate-300 text-xs font-semibold text-slate-700"
                  >
                    Batal
                  </button>
                  <button
                    type="submit"
                    className="py-2.5 rounded-xl bg-slate-900 text-white text-xs font-semibold"
                  >
                    Konfirmasi
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}

        {/* Navigasi Bawah */}
        <nav className="fixed bottom-0 left-1/2 -translate-x-1/2 w-full max-w-md bg-white border-t border-slate-200 px-2 py-2 grid grid-cols-4 z-30">
          {[
            { id: 'home', label: 'Beranda', icon: Home },
            { id: 'add', label: 'Catat +', icon: PlusCircle },
            { id: 'recurring', label: 'Rutin', icon: Repeat },
            { id: 'forecast', label: 'Proyeksi', icon: TrendingUp },
          ].map((tab) => {
            const Icon = tab.icon;
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                className={`flex flex-col items-center gap-0.5 py-1 rounded-xl transition ${
                  active ? 'text-slate-900 font-bold' : 'text-slate-400'
                }`}
              >
                <Icon className={`w-5 h-5 ${active ? 'stroke-[2.5]' : ''}`} />
                <span className="text-[10px]">{tab.label}</span>
              </button>
            );
          })}
        </nav>
      </div>
    </div>
  );
}