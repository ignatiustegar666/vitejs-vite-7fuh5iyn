import { useState, useEffect, useMemo } from 'react';
import {
  Home,
  Plus,
  Repeat,
  TrendingUp,
  Users,
  Wallet,
  LogOut,
  Trash2,
  CheckCircle2,
  Copy,
  Check,
  ArrowRightLeft,
  ArrowDownLeft,
  ArrowUpRight,
  ChevronDown,
  ChevronUp,
  Sparkles,
  Eye,
  EyeOff,
  Landmark,
  Smartphone,
  Banknote,
  X,
  AlertTriangle,
  Download,
  Calendar,
  Pencil,
} from 'lucide-react';
import { supabase } from './lib/supabase';
import {
  formatRupiah,
  formatInputRibuan,
  cleanNumericInput,
  parseInputRibuan,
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

function getInitials(name) {
  if (!name) return '?';
  const parts = name.trim().split(/\s+/);
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[1][0]).toUpperCase();
}

function getWalletTheme(type) {
  if (type === 'bank') {
    return {
      icon: Landmark,
      bg: 'bg-blue-50 text-blue-600',
      badge: 'Bank',
    };
  }
  if (type === 'ewallet') {
    return {
      icon: Smartphone,
      bg: 'bg-violet-50 text-violet-600',
      badge: 'E-Wallet',
    };
  }
  return {
    icon: Banknote,
    bg: 'bg-emerald-50 text-emerald-600',
    badge: 'Tunai',
  };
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

  // Navigasi & UI Modern
  const [activeTab, setActiveTab] = useState('home');
  const [hideBalance, setHideBalance] = useState(false);
  const [toast, setToast] = useState({ message: '', type: 'success' });
  const [copiedCode, setCopiedCode] = useState(false);
  const [deferredPrompt, setDeferredPrompt] = useState(null);

  // In-App Custom Dialog
  const [dialog, setDialog] = useState(null);

  // Bottom Sheets
  const [walletSheetOpen, setWalletSheetOpen] = useState(false);
  const [editingWallet, setEditingWallet] = useState(null);
  const [inviteSheetOpen, setInviteSheetOpen] = useState(false);

  // Bottom Sheet Edit Nama Buku Keluarga
  const [familySheetOpen, setFamilySheetOpen] = useState(false);
  const [editFamilyNameInput, setEditFamilyNameInput] = useState('');
  const [savingFamily, setSavingFamily] = useState(false);

  // Bottom Sheet Edit Akun Anggota
  const [editingMember, setEditingMember] = useState(null);
  const [editMemberName, setEditMemberName] = useState('');
  const [editMemberUsername, setEditMemberUsername] = useState('');
  const [editMemberPassword, setEditMemberPassword] = useState('');
  const [savingMember, setSavingMember] = useState(false);

  // Auth Form
  const [authMode, setAuthMode] = useState('login');
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [authError, setAuthError] = useState('');
  const [authSubmitting, setAuthSubmitting] = useState(false);

  // Onboarding Keluarga
  const [onboardMode, setOnboardMode] = useState('create');
  const [displayName, setDisplayName] = useState('');
  const [familyName, setFamilyName] = useState('Keuangan Keluarga');
  const [joinCode, setJoinCode] = useState('');

  // Form Dompet
  const [walletNameInput, setWalletNameInput] = useState('');
  const [walletTypeInput, setWalletTypeInput] = useState('bank');
  const [walletBalanceInput, setWalletBalanceInput] = useState('');

  // Form Input Cepat Transaksi
  const [txType, setTxType] = useState('expense');
  const [txAmount, setTxAmount] = useState('');
  const [txDate, setTxDate] = useState(getTodayString());
  const [txWalletId, setTxWalletId] = useState('');
  const [txTargetWalletId, setTxTargetWalletId] = useState('');
  const [txCategoryId, setTxCategoryId] = useState('');
  const [txNote, setTxNote] = useState('');
  const [savingTx, setSavingTx] = useState(false);

  // Bottom Sheet Konfirmasi Gaji / Cicilan / Tagihan
  const [confirmItem, setConfirmItem] = useState(null);
  const [confirmAmount, setConfirmAmount] = useState('');
  const [confirmWalletId, setConfirmWalletId] = useState('');

  // Form Tambah Rutin / Gaji / Cicilan
  const [recType, setRecType] = useState('installment');
  const [recName, setRecName] = useState('');
  const [recAmount, setRecAmount] = useState('');
  const [recDueDay, setRecDueDay] = useState('25');
  const [recStartMonth, setRecStartMonth] = useState(getCurrentMonthInput());
  const [recTenor, setRecTenor] = useState('12');
  const [recWalletId, setRecWalletId] = useState('');

  // Bottom Sheet Edit Rutin / Gaji / Cicilan
  const [editingRec, setEditingRec] = useState(null);
  const [editRecType, setEditRecType] = useState('installment');
  const [editRecName, setEditRecName] = useState('');
  const [editRecAmount, setEditRecAmount] = useState('');
  const [editRecDueDay, setEditRecDueDay] = useState('25');
  const [editRecStartMonth, setEditRecStartMonth] = useState(getCurrentMonthInput());
  const [editRecTenor, setEditRecTenor] = useState('12');
  const [editRecWalletId, setEditRecWalletId] = useState('');
  const [savingEditRec, setSavingEditRec] = useState(false);

  // Proyeksi
  const [dailyBudgetEst, setDailyBudgetEst] = useState(() => {
    const saved = localStorage.getItem('est_daily_budget');
    const num = parseInputRibuan(saved);
    return num > 0 ? String(num) : '';
  });
  const [expandedMonth, setExpandedMonth] = useState(null);

  const now = new Date();
  const currentYear = now.getFullYear();
  const currentMonthIndex = now.getMonth();
  const currentPeriodMonth = toPeriodMonth(currentYear, currentMonthIndex);

  const showToast = (message, type = 'success') => {
    setToast({ message, type });
    setTimeout(() => setToast({ message: '', type: 'success' }), 2800);
  };

  useEffect(() => {
    const handleBeforeInstall = (e) => {
      e.preventDefault();
      setDeferredPrompt(e);
    };
    const handleInstalled = () => {
      setDeferredPrompt(null);
      showToast('Aplikasi berhasil dipasang di layar utama!');
    };
    window.addEventListener('beforeinstallprompt', handleBeforeInstall);
    window.addEventListener('appinstalled', handleInstalled);
    return () => {
      window.removeEventListener('beforeinstallprompt', handleBeforeInstall);
      window.removeEventListener('appinstalled', handleInstalled);
    };
  }, []);

  async function handleInstallPWA() {
    if (!deferredPrompt) return;
    deferredPrompt.prompt();
    const { outcome } = await deferredPrompt.userChoice;
    if (outcome === 'accepted') {
      setDeferredPrompt(null);
    }
  }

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

      const [famRes, memRpcRes, walRes, catRes, recRes, txRes] = await Promise.all([
        supabase.from('families').select('*').eq('id', prof.family_id).single(),
        supabase.rpc('get_family_members'),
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

      if (!memRpcRes.error && Array.isArray(memRpcRes.data)) {
        setMembers(memRpcRes.data);
      } else {
        const fallbackMem = await supabase
          .from('profiles')
          .select('id, display_name')
          .eq('family_id', prof.family_id);
        setMembers(fallbackMem.data || []);
      }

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

  const walletMap = useMemo(() => Object.fromEntries(wallets.map((w) => [w.id, w])), [wallets]);
  const categoryMap = useMemo(() => Object.fromEntries(categories.map((c) => [c.id, c])), [categories]);
  const memberMap = useMemo(() => Object.fromEntries(members.map((m) => [m.id, m.display_name])), [members]);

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

  const forecastList = useMemo(
    () => buildMonthlyForecast(recurringItems, currentYear, currentMonthIndex, 12),
    [recurringItems, currentYear, currentMonthIndex]
  );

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
          setAuthError('Matikan "Confirm email" di Supabase → Authentication → Providers → Email.');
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

  // Edit Nama Buku Keuangan
  function openEditFamilySheet() {
    setEditFamilyNameInput(family?.name || '');
    setFamilySheetOpen(true);
  }

  async function handleUpdateFamilyName(e) {
    e.preventDefault();
    if (!editFamilyNameInput.trim() || !family?.id) return;
    setSavingFamily(true);
    try {
      const { error } = await supabase
        .from('families')
        .update({ name: editFamilyNameInput.trim() })
        .eq('id', family.id);
      if (error) throw error;
      setFamilySheetOpen(false);
      await loadUserAndData(session.user.id);
      showToast('Nama buku keuangan diperbarui');
    } catch (err) {
      showToast(err.message || 'Gagal memperbarui nama buku', 'error');
    } finally {
      setSavingFamily(false);
    }
  }

  // Edit Akun Anggota / Akun Sendiri
  function openEditMemberSheet(member) {
    const isSelf = member.id === profile?.id;
    const currentUsername =
      member.username ||
      (isSelf && session?.user?.email ? session.user.email.split('@')[0] : '');
    setEditingMember(member);
    setEditMemberName(member.display_name || '');
    setEditMemberUsername(currentUsername);
    setEditMemberPassword('');
  }

  async function handleSaveMember(e) {
    e.preventDefault();
    if (!editingMember || !editMemberName.trim()) {
      return showToast('Nama panggilan tidak boleh kosong', 'error');
    }

    const isSelf = editingMember.id === profile?.id;
    setSavingMember(true);
    try {
      // 1. Update nama panggilan di tabel profiles
      const { error: profErr } = await supabase
        .from('profiles')
        .update({ display_name: editMemberName.trim() })
        .eq('id', editingMember.id);
      if (profErr) throw profErr;

      // 2. Khusus akun sendiri: cek apakah ada perubahan username atau password
      if (isSelf) {
        const authUpdates = {};
        const currentUsername = session?.user?.email?.split('@')[0] || '';
        const cleanNextUsername = editMemberUsername
          .trim()
          .toLowerCase()
          .replace(/[^a-z0-9._-]/g, '');

        if (cleanNextUsername && cleanNextUsername !== currentUsername) {
          if (cleanNextUsername.length < 3) {
            throw new Error('Username minimal 3 huruf/angka tanpa spasi.');
          }
          authUpdates.email = `${cleanNextUsername}@keluargaku.app`;
        }

        if (editMemberPassword) {
          if (editMemberPassword.length < 6) {
            throw new Error('Password baru minimal 6 karakter.');
          }
          authUpdates.password = editMemberPassword;
        }

        if (Object.keys(authUpdates).length > 0) {
          const { error: authErr } = await supabase.auth.updateUser(authUpdates);
          if (authErr) {
            if (authErr.message.toLowerCase().includes('already')) {
              throw new Error('Username tersebut sudah dipakai akun lain.');
            }
            throw authErr;
          }
        }
      }

      setEditingMember(null);
      await loadUserAndData(session.user.id);
      showToast('Data akun berhasil diperbarui');
    } catch (err) {
      showToast(err.message || 'Gagal memperbarui akun', 'error');
    } finally {
      setSavingMember(false);
    }
  }

  // Hapus Akun Anggota / Akun Sendiri
  function requestDeleteMember(member) {
    const isSelf = member.id === profile?.id;
    setEditingMember(null);
    setDialog({
      title: isSelf ? 'Hapus Akun Anda Permanen?' : `Hapus Akun "${member.display_name}"?`,
      message: isSelf
        ? 'Akun Anda akan dihapus permanen dan otomatis keluar dari aplikasi. Riwayat transaksi keluarga yang sudah dicatat tetap aman.'
        : `Akun "${member.display_name}" akan dikeluarkan dan tidak bisa login lagi. Seluruh riwayat transaksi keluarga tetap aman.`,
      confirmText: isSelf ? 'Ya, Hapus Akun Saya' : 'Hapus Akun',
      tone: 'danger',
      onConfirm: async () => {
        const { error } = await supabase.rpc('delete_family_member', {
          p_target_user_id: member.id,
        });
        if (error) {
          return showToast(
            error.message.includes('function')
              ? 'Jalankan dulu skrip SQL delete_family_member di Supabase'
              : error.message,
            'error'
          );
        }
        if (isSelf) {
          await supabase.auth.signOut();
          showToast('Akun Anda berhasil dihapus');
        } else {
          await loadUserAndData(session.user.id);
          showToast(`Akun "${member.display_name}" berhasil dihapus`);
        }
      },
    });
  }

  function openNewWalletSheet() {
    setEditingWallet(null);
    setWalletNameInput('');
    setWalletTypeInput('bank');
    setWalletBalanceInput('');
    setWalletSheetOpen(true);
  }

  function openEditWalletSheet(w) {
    setEditingWallet(w);
    setWalletNameInput(w.name);
    setWalletTypeInput(w.type);
    const rounded = Math.round(Number(w.balance || 0));
    setWalletBalanceInput(rounded === 0 ? '' : String(rounded));
    setWalletSheetOpen(true);
  }

  async function handleSaveWallet(e) {
    e.preventDefault();
    if (!walletNameInput.trim()) return;
    const balanceNum = parseInputRibuan(walletBalanceInput, true);

    if (editingWallet) {
      const { error } = await supabase
        .from('wallets')
        .update({
          name: walletNameInput.trim(),
          type: walletTypeInput,
          balance: balanceNum,
        })
        .eq('id', editingWallet.id);
      if (error) return showToast('Gagal memperbarui dompet', 'error');
      showToast('Dompet diperbarui');
    } else {
      const { error } = await supabase.from('wallets').insert({
        family_id: profile.family_id,
        name: walletNameInput.trim(),
        type: walletTypeInput,
        balance: balanceNum,
      });
      if (error) return showToast('Gagal menambah dompet', 'error');
      showToast('Dompet baru ditambahkan');
    }

    setWalletSheetOpen(false);
    await loadUserAndData(session.user.id);
  }

  function requestDeleteWallet(w) {
    setWalletSheetOpen(false);
    setDialog({
      title: `Hapus Dompet "${w.name}"?`,
      message: 'Dompet hanya bisa dihapus jika belum memiliki riwayat transaksi.',
      confirmText: 'Ya, Hapus',
      tone: 'danger',
      onConfirm: async () => {
        const { error } = await supabase.from('wallets').delete().eq('id', w.id);
        if (error) {
          showToast('Dompet masih dipakai di riwayat transaksi', 'error');
        } else {
          await loadUserAndData(session.user.id);
          showToast('Dompet berhasil dihapus');
        }
      },
    });
  }

  async function handleAddTransaction(e) {
    e.preventDefault();
    const amountNum = parseInputRibuan(txAmount);
    if (!amountNum || amountNum <= 0) return showToast('Masukkan nominal yang valid', 'error');
    if (!txWalletId) return showToast('Pilih dompet terlebih dahulu', 'error');
    if (txType === 'transfer' && (!txTargetWalletId || txWalletId === txTargetWalletId)) {
      return showToast('Dompet asal dan tujuan harus berbeda', 'error');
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
      setTxCategoryId('');
      await loadUserAndData(session.user.id);
      showToast('Transaksi tersimpan & saldo terupdate');
      setActiveTab('home');
    } catch (err) {
      showToast(err.message || 'Gagal menyimpan transaksi', 'error');
    } finally {
      setSavingTx(false);
    }
  }

  async function handleConfirmRecurring(e) {
    e.preventDefault();
    if (!confirmItem) return;
    const amt = parseInputRibuan(confirmAmount);
    if (!amt || amt <= 0) return showToast('Nominal tidak valid', 'error');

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

    if (error) return showToast('Gagal mencatat pembayaran', 'error');
    setConfirmItem(null);
    await loadUserAndData(session.user.id);
    showToast(isSalary ? 'Pendapatan rutin dicatat!' : 'Pembayaran berhasil dicatat!');
  }

  function requestDeleteTransaction(tx) {
    setDialog({
      title: 'Hapus Transaksi Ini?',
      message: `Nominal ${formatRupiah(tx.amount)} akan otomatis dikembalikan ke saldo dompet Anda.`,
      confirmText: 'Hapus Transaksi',
      tone: 'danger',
      onConfirm: async () => {
        const { error } = await supabase.from('transactions').delete().eq('id', tx.id);
        if (error) return showToast('Gagal menghapus transaksi', 'error');
        await loadUserAndData(session.user.id);
        showToast('Transaksi dihapus & saldo dikembalikan');
      },
    });
  }

  async function handleAddRecurring(e) {
    e.preventDefault();
    const amt = parseInputRibuan(recAmount);
    if (!recName.trim() || !amt || amt <= 0) return showToast('Lengkapi nama & nominal', 'error');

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
    if (error) return showToast('Gagal menyimpan aturan rutin', 'error');

    setRecName('');
    setRecAmount('');
    await loadUserAndData(session.user.id);
    showToast('Jadwal rutin berhasil disimpan!');
  }

  function openEditRecurringSheet(item) {
    setEditingRec(item);
    setEditRecType(item.item_type);
    setEditRecName(item.name || '');
    setEditRecAmount(String(Math.round(Number(item.amount || 0))));
    setEditRecDueDay(String(item.due_day || 1));
    setEditRecStartMonth((item.start_month || currentPeriodMonth).slice(0, 7));
    setEditRecTenor(String(item.total_tenor || 12));
    setEditRecWalletId(item.default_wallet_id || wallets[0]?.id || '');
  }

  async function handleUpdateRecurring(e) {
    e.preventDefault();
    if (!editingRec) return;
    const amt = parseInputRibuan(editRecAmount);
    if (!editRecName.trim() || !amt || amt <= 0) {
      return showToast('Lengkapi nama & nominal', 'error');
    }

    setSavingEditRec(true);
    try {
      const payload = {
        name: editRecName.trim(),
        item_type: editRecType,
        amount: amt,
        due_day: Math.min(31, Math.max(1, Number(editRecDueDay) || 1)),
        default_wallet_id: editRecWalletId || wallets[0]?.id || null,
        start_month: `${editRecStartMonth}-01`,
        total_tenor: editRecType === 'installment' ? Math.max(1, Number(editRecTenor) || 1) : null,
      };

      const { error } = await supabase
        .from('recurring_items')
        .update(payload)
        .eq('id', editingRec.id);

      if (error) throw error;

      setEditingRec(null);
      await loadUserAndData(session.user.id);
      showToast('Jadwal rutin diperbarui & proyeksi dihitung ulang');
    } catch (err) {
      showToast(err.message || 'Gagal memperbarui item rutin', 'error');
    } finally {
      setSavingEditRec(false);
    }
  }

  function requestDeleteRecurring(item) {
    setEditingRec(null);
    setDialog({
      title: `Hapus "${item.name}"?`,
      message: 'Aturan ini akan dihapus dari jadwal bulanan dan hitungan proyeksi ke depan.',
      confirmText: 'Ya, Hapus',
      tone: 'danger',
      onConfirm: async () => {
        const { error } = await supabase.from('recurring_items').delete().eq('id', item.id);
        if (error) return showToast('Gagal menghapus item rutin', 'error');
        await loadUserAndData(session.user.id);
        showToast('Item rutin dihapus');
      },
    });
  }

  function requestLogout() {
    setDialog({
      title: 'Keluar dari Akun?',
      message: 'Data keuangan Anda tetap tersimpan aman. Anda bisa masuk kembali kapan saja.',
      confirmText: 'Keluar',
      tone: 'primary',
      onConfirm: async () => {
        await supabase.auth.signOut();
      },
    });
  }

  function handleCopyFamilyCode() {
    if (!family?.id) return;
    navigator.clipboard.writeText(family.id);
    setCopiedCode(true);
    showToast('Kode Keluarga berhasil disalin!');
    setTimeout(() => setCopiedCode(false), 2200);
  }

  const previewPayoffLabel = useMemo(() => {
    if (recType !== 'installment' || !recStartMonth || !recTenor) return '';
    const [y, m] = recStartMonth.split('-').map(Number);
    const tenorNum = Math.max(1, Number(recTenor) || 1);
    const endDate = new Date(y, m - 1 + (tenorNum - 1), 1);
    return endDate.toLocaleDateString('id-ID', { month: 'long', year: 'numeric' });
  }, [recType, recStartMonth, recTenor]);

  const editPreviewPayoffLabel = useMemo(() => {
    if (editRecType !== 'installment' || !editRecStartMonth || !editRecTenor) return '';
    const [y, m] = editRecStartMonth.split('-').map(Number);
    const tenorNum = Math.max(1, Number(editRecTenor) || 1);
    const endDate = new Date(y, m - 1 + (tenorNum - 1), 1);
    return endDate.toLocaleDateString('id-ID', { month: 'long', year: 'numeric' });
  }, [editRecType, editRecStartMonth, editRecTenor]);

  if (envMissing) {
    return (
      <div className="min-h-screen flex items-center justify-center p-6 bg-slate-100">
        <div className="max-w-md w-full bg-white rounded-3xl shadow-sm p-6 border border-amber-200">
          <h1 className="text-lg font-bold text-slate-900 mb-2">Kunci Supabase Belum Diisi</h1>
          <p className="text-sm text-slate-600">
            Pastikan <code className="bg-slate-100 px-1.5 py-0.5 rounded">VITE_SUPABASE_URL</code> dan{' '}
            <code className="bg-slate-100 px-1.5 py-0.5 rounded">VITE_SUPABASE_ANON_KEY</code> sudah
            diisi di <code className="bg-slate-100 px-1.5 py-0.5 rounded">.env</code> atau Vercel.
          </p>
        </div>
      </div>
    );
  }

  if (loadingAuth) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center bg-slate-50 gap-3">
        <div className="w-12 h-12 rounded-2xl bg-gradient-to-br from-slate-900 to-emerald-600 flex items-center justify-center text-white shadow-lg animate-pulse">
          <Wallet className="w-6 h-6" />
        </div>
        <p className="text-xs font-medium text-slate-400">Menyiapkan buku keuangan...</p>
      </div>
    );
  }

  // ==================== LAYAR LOGIN / DAFTAR ====================
  if (!session) {
    return (
      <div className="min-h-screen flex items-center justify-center p-5 bg-gradient-to-b from-slate-900 via-slate-900 to-slate-800">
        <div className="w-full max-w-sm bg-white rounded-[28px] shadow-2xl p-6 animate-pop">
          <div className="flex flex-col items-center text-center mb-6">
            <div className="w-14 h-14 rounded-2xl bg-gradient-to-br from-slate-900 via-slate-800 to-emerald-600 text-white flex items-center justify-center shadow-lg mb-3">
              <Wallet className="w-7 h-7" />
            </div>
            <h1 className="font-extrabold text-xl text-slate-900">Keuangan Keluarga</h1>
            <p className="text-xs text-slate-500 mt-0.5">
              Catat arus kas harian & proyeksi cicilan bersama
            </p>
          </div>

          <div className="grid grid-cols-2 gap-1 bg-slate-100 p-1 rounded-2xl mb-5 text-xs font-bold">
            <button
              type="button"
              onClick={() => {
                setAuthMode('login');
                setAuthError('');
              }}
              className={`py-2.5 rounded-xl transition ${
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
              className={`py-2.5 rounded-xl transition ${
                authMode === 'register' ? 'bg-white shadow-sm text-slate-900' : 'text-slate-500'
              }`}
            >
              Daftar Baru
            </button>
          </div>

          <form onSubmit={handleAuthSubmit} className="space-y-3.5">
            <div>
              <label className="text-xs font-semibold text-slate-600">Username</label>
              <input
                type="text"
                required
                autoCapitalize="none"
                autoComplete="username"
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                placeholder="Contoh: ayah / bunda"
                className="w-full mt-1.5 px-4 py-3 rounded-2xl bg-slate-50 border border-slate-200 text-sm focus:bg-white focus:outline-none focus:ring-2 focus:ring-emerald-500"
              />
            </div>
            <div>
              <label className="text-xs font-semibold text-slate-600">Password</label>
              <input
                type="password"
                required
                minLength={6}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Minimal 6 karakter"
                className="w-full mt-1.5 px-4 py-3 rounded-2xl bg-slate-50 border border-slate-200 text-sm focus:bg-white focus:outline-none focus:ring-2 focus:ring-emerald-500"
              />
            </div>

            {authError && (
              <div className="text-xs text-rose-600 bg-rose-50 border border-rose-200 p-3 rounded-2xl flex items-start gap-2">
                <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
                <span>{authError}</span>
              </div>
            )}

            <button
              type="submit"
              disabled={authSubmitting}
              className="w-full py-3.5 rounded-2xl bg-slate-900 text-white text-sm font-bold shadow-lg shadow-slate-900/20 active:scale-[0.98] transition disabled:opacity-50"
            >
              {authSubmitting
                ? 'Memproses...'
                : authMode === 'login'
                ? 'Masuk ke Aplikasi'
                : 'Buat Akun Sekarang'}
            </button>
          </form>
        </div>
      </div>
    );
  }

  // ==================== LAYAR ONBOARDING KELUARGA ====================
  if (!profile) {
    return (
      <div className="min-h-screen flex items-center justify-center p-5 bg-slate-100">
        <div className="w-full max-w-sm bg-white rounded-[28px] shadow-xl border border-slate-200/80 p-6 animate-pop">
          <h1 className="font-extrabold text-lg text-slate-900">Atur Profil Keluarga</h1>
          <p className="text-xs text-slate-500 mt-1">
            Buat buku baru atau tempel Kode Keluarga dari pasangan agar saldo langsung tersinkron.
          </p>

          <div className="grid grid-cols-2 gap-1 bg-slate-100 p-1 rounded-2xl my-5 text-xs font-bold">
            <button
              type="button"
              onClick={() => setOnboardMode('create')}
              className={`py-2.5 rounded-xl transition ${
                onboardMode === 'create' ? 'bg-white shadow-sm text-slate-900' : 'text-slate-500'
              }`}
            >
              Buat Baru
            </button>
            <button
              type="button"
              onClick={() => setOnboardMode('join')}
              className={`py-2.5 rounded-xl transition ${
                onboardMode === 'join' ? 'bg-white shadow-sm text-slate-900' : 'text-slate-500'
              }`}
            >
              Gabung Pasangan
            </button>
          </div>

          <form onSubmit={handleOnboardSubmit} className="space-y-3.5">
            <div>
              <label className="text-xs font-semibold text-slate-600">Nama Panggilan Anda</label>
              <input
                type="text"
                required
                value={displayName}
                onChange={(e) => setDisplayName(e.target.value)}
                placeholder="Contoh: Suami / Istri"
                className="w-full mt-1.5 px-4 py-3 rounded-2xl bg-slate-50 border border-slate-200 text-sm"
              />
            </div>

            {onboardMode === 'create' ? (
              <div>
                <label className="text-xs font-semibold text-slate-600">Nama Buku Keuangan</label>
                <input
                  type="text"
                  required
                  value={familyName}
                  onChange={(e) => setFamilyName(e.target.value)}
                  className="w-full mt-1.5 px-4 py-3 rounded-2xl bg-slate-50 border border-slate-200 text-sm"
                />
              </div>
            ) : (
              <div>
                <label className="text-xs font-semibold text-slate-600">Kode Keluarga dari Pasangan</label>
                <input
                  type="text"
                  required
                  value={joinCode}
                  onChange={(e) => setJoinCode(e.target.value)}
                  placeholder="Tempel kode keluarga di sini"
                  className="w-full mt-1.5 px-4 py-3 rounded-2xl bg-slate-50 border border-slate-200 text-xs font-mono"
                />
              </div>
            )}

            {authError && (
              <p className="text-xs text-rose-600 bg-rose-50 p-3 rounded-2xl">{authError}</p>
            )}

            <button
              type="submit"
              disabled={authSubmitting}
              className="w-full py-3.5 rounded-2xl bg-slate-900 text-white text-sm font-bold shadow-md"
            >
              {authSubmitting ? 'Menyimpan...' : 'Mulai Pakai Aplikasi'}
            </button>
          </form>
        </div>
      </div>
    );
  }

  const filteredCategories = categories.filter((c) => c.type === txType);

  // ==================== APLIKASI UTAMA ====================
  return (
    <div className="min-h-screen bg-slate-200/70 flex justify-center">
      <div className="w-full max-w-md min-h-screen bg-[#f6f8fb] relative pb-28 shadow-2xl">
        {/* In-App Floating Toast Pill */}
        {toast.message && (
          <div className="fixed top-4 left-1/2 -translate-x-1/2 z-50 w-[90%] max-w-sm flex justify-center pointer-events-none animate-pop">
            <div
              className={`flex items-center gap-2 px-4 py-3 rounded-2xl text-xs font-semibold shadow-xl ${
                toast.type === 'error'
                  ? 'bg-rose-600 text-white'
                  : 'bg-slate-900 text-white'
              }`}
            >
              {toast.type === 'error' ? (
                <AlertTriangle className="w-4 h-4 shrink-0" />
              ) : (
                <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
              )}
              <span>{toast.message}</span>
            </div>
          </div>
        )}

        {/* Header Modern Bergradasi */}
        <header className="relative overflow-hidden bg-gradient-to-br from-slate-900 via-[#131d36] to-[#0f2928] text-white px-5 pt-5 pb-6 rounded-b-[32px] shadow-lg shadow-slate-900/15">
          <div className="absolute -top-12 -right-10 w-40 h-40 rounded-full bg-emerald-400/15 blur-2xl pointer-events-none" />
          <div className="absolute -bottom-16 -left-10 w-40 h-40 rounded-full bg-blue-500/15 blur-2xl pointer-events-none" />

          <div className="relative flex items-center justify-between">
            <div>
              <p className="text-[11px] font-medium text-slate-300 flex items-center gap-1.5">
                <span className="w-2 h-2 rounded-full bg-emerald-400 inline-block" />
                {family?.name || 'Keuangan Keluarga'} • {profile.display_name}
              </p>
              <div className="flex items-center gap-2 mt-1">
                <h1 className="text-2xl font-extrabold tracking-tight">
                  {hideBalance ? 'Rp ••••••••' : formatRupiah(totalBalance)}
                </h1>
                <button
                  type="button"
                  onClick={() => setHideBalance(!hideBalance)}
                  className="p-1.5 rounded-full bg-white/10 hover:bg-white/20 text-slate-200 transition"
                  aria-label="Sembunyikan saldo"
                >
                  {hideBalance ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                </button>
              </div>
            </div>

            <button
              type="button"
              onClick={() => setInviteSheetOpen(true)}
              className="flex items-center gap-1.5 text-[11px] font-semibold bg-white/10 hover:bg-white/20 backdrop-blur-md border border-white/10 px-3 py-2 rounded-2xl text-white active:scale-95 transition"
            >
              <Users className="w-3.5 h-3.5 text-emerald-300" />
              <span>Undang</span>
            </button>
          </div>

          <div className="relative grid grid-cols-2 gap-3 mt-5">
            <div className="bg-white/10 backdrop-blur-md border border-white/10 rounded-2xl p-3.5">
              <div className="flex items-center gap-1.5 text-[11px] font-medium text-emerald-300">
                <div className="w-5 h-5 rounded-full bg-emerald-400/20 flex items-center justify-center">
                  <ArrowDownLeft className="w-3 h-3" />
                </div>
                <span>Masuk {formatMonthLabel(currentPeriodMonth).split(' ')[0]}</span>
              </div>
              <p className="text-sm font-bold mt-1.5">
                {hideBalance ? '••••••' : formatRupiah(monthSummary.income)}
              </p>
            </div>

            <div className="bg-white/10 backdrop-blur-md border border-white/10 rounded-2xl p-3.5">
              <div className="flex items-center gap-1.5 text-[11px] font-medium text-rose-300">
                <div className="w-5 h-5 rounded-full bg-rose-400/20 flex items-center justify-center">
                  <ArrowUpRight className="w-3 h-3" />
                </div>
                <span>Keluar {formatMonthLabel(currentPeriodMonth).split(' ')[0]}</span>
              </div>
              <p className="text-sm font-bold mt-1.5">
                {hideBalance ? '••••••' : formatRupiah(monthSummary.expense)}
              </p>
            </div>
          </div>
        </header>

        <main className="px-4 pt-4 space-y-5">
          {deferredPrompt && (
            <div className="bg-gradient-to-r from-emerald-600 to-teal-600 text-white p-3.5 rounded-2xl shadow-md flex items-center justify-between gap-3 animate-pop">
              <div className="flex items-center gap-2.5 min-w-0">
                <div className="w-9 h-9 rounded-xl bg-white/20 flex items-center justify-center shrink-0">
                  <Download className="w-4 h-4" />
                </div>
                <div className="min-w-0">
                  <p className="text-xs font-bold leading-tight">Pasang di Layar Utama</p>
                  <p className="text-[11px] text-emerald-100 truncate">
                    Buka lebih cepat layaknya aplikasi asli
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={handleInstallPWA}
                className="shrink-0 bg-white text-emerald-700 text-xs font-bold px-3.5 py-2 rounded-xl shadow-sm active:scale-95 transition"
              >
                Instal
              </button>
            </div>
          )}

          {loadingData && (
            <p className="text-center text-[11px] font-medium text-slate-400">
              Menyinkronkan data...
            </p>
          )}

          {/* ==================== TAB 1: BERANDA ==================== */}
          {activeTab === 'home' && (
            <>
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

              <section>
                <div className="flex items-center justify-between mb-2.5 px-0.5">
                  <h2 className="text-xs font-bold text-slate-500 uppercase tracking-wider">
                    Jadwal {formatMonthLabel(currentPeriodMonth)}
                  </h2>
                  <button
                    type="button"
                    onClick={() => setActiveTab('recurring')}
                    className="text-xs font-bold text-slate-700 hover:text-slate-900"
                  >
                    Kelola →
                  </button>
                </div>

                {currentMonthSchedule.length === 0 ? (
                  <div className="bg-white rounded-3xl border border-dashed border-slate-300 p-5 text-center">
                    <div className="w-10 h-10 rounded-2xl bg-slate-100 text-slate-400 flex items-center justify-center mx-auto mb-2">
                      <Calendar className="w-5 h-5" />
                    </div>
                    <p className="text-xs font-medium text-slate-500">
                      Belum ada daftar gaji, tagihan, atau cicilan rutin.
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
                  <div className="space-y-2.5">
                    {currentMonthSchedule.map((item) => {
                      const isSalary = item.item_type === 'salary';
                      return (
                        <div
                          key={item.id}
                          className="bg-white p-4 rounded-3xl border border-slate-200/70 shadow-sm flex items-center justify-between gap-3"
                        >
                          <div className="flex items-center gap-3 min-w-0">
                            <div
                              className={`w-10 h-10 rounded-2xl flex items-center justify-center shrink-0 ${
                                isSalary
                                  ? 'bg-emerald-50 text-emerald-600'
                                  : 'bg-rose-50 text-rose-600'
                              }`}
                            >
                              {isSalary ? (
                                <ArrowDownLeft className="w-5 h-5" />
                              ) : (
                                <Repeat className="w-4 h-4" />
                              )}
                            </div>
                            <div className="min-w-0">
                              <p className="text-sm font-bold text-slate-900 truncate">{item.name}</p>
                              <p className="text-[11px] text-slate-500 mt-0.5 truncate">
                                Tgl {item.due_day} • {item.status.label}
                              </p>
                              <p className="text-xs font-extrabold text-slate-800 mt-1">
                                {formatRupiah(item.amount)}
                              </p>
                            </div>
                          </div>

                          {item.isDone ? (
                            <span className="shrink-0 flex items-center gap-1 text-[11px] font-bold text-emerald-700 bg-emerald-50 px-3 py-2 rounded-2xl">
                              <CheckCircle2 className="w-3.5 h-3.5" />
                              {isSalary ? 'Masuk' : 'Lunas'}
                            </span>
                          ) : (
                            <button
                              type="button"
                              onClick={() => {
                                setConfirmItem(item);
                                setConfirmAmount(String(Math.round(Number(item.amount || 0))));
                                setConfirmWalletId(item.default_wallet_id || wallets[0]?.id || '');
                              }}
                              className={`shrink-0 text-xs font-bold px-4 py-2 rounded-2xl text-white shadow-sm active:scale-95 transition ${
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
                <h2 className="text-xs font-bold text-slate-500 uppercase tracking-wider mb-2.5 px-0.5">
                  Transaksi Bulan Ini
                </h2>

                {transactions.length === 0 ? (
                  <div className="text-xs text-slate-400 text-center py-8 bg-white rounded-3xl border border-slate-200/70">
                    Belum ada catatan transaksi bulan ini.
                  </div>
                ) : (
                  <div className="bg-white rounded-3xl border border-slate-200/70 shadow-sm divide-y divide-slate-100 overflow-hidden">
                    {transactions.map((tx) => {
                      const wFrom = walletMap[tx.wallet_id]?.name || 'Dompet';
                      const wTo = walletMap[tx.target_wallet_id]?.name || '';
                      const catName =
                        tx.type === 'transfer'
                          ? `${wFrom} → ${wTo}`
                          : categoryMap[tx.category_id]?.name ||
                            (tx.type === 'income' ? 'Pemasukan' : 'Pengeluaran');
                      const creator = memberMap[tx.created_by] || '';

                      return (
                        <div
                          key={tx.id}
                          className="p-3.5 flex items-center justify-between gap-2.5 hover:bg-slate-50/80 transition"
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
                              {tx.type === 'income' ? (
                                <ArrowDownLeft className="w-4 h-4" />
                              ) : tx.type === 'expense' ? (
                                <ArrowUpRight className="w-4 h-4" />
                              ) : (
                                <ArrowRightLeft className="w-4 h-4" />
                              )}
                            </div>
                            <div className="min-w-0">
                              <p className="text-xs font-bold text-slate-900 truncate">
                                {tx.note || catName}
                              </p>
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
                              onClick={() => requestDeleteTransaction(tx)}
                              className="p-1.5 rounded-xl text-slate-300 hover:text-rose-500 hover:bg-rose-50 transition"
                              aria-label="Hapus transaksi"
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

          {/* ==================== TAB 2 (TENGAH +): CATAT CEPAT ==================== */}
          {activeTab === 'add' && (
            <section className="bg-white rounded-3xl border border-slate-200/70 shadow-sm p-5 animate-fade">
              <h2 className="text-base font-extrabold text-slate-900 mb-3.5">Catat Transaksi</h2>

              <div className="grid grid-cols-3 gap-1.5 bg-slate-100 p-1 rounded-2xl mb-5 text-xs font-bold">
                <button
                  type="button"
                  onClick={() => {
                    setTxType('expense');
                    setTxCategoryId('');
                  }}
                  className={`py-2.5 rounded-xl transition ${
                    txType === 'expense' ? 'bg-rose-600 text-white shadow-sm' : 'text-slate-500'
                  }`}
                >
                  Keluar
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setTxType('income');
                    setTxCategoryId('');
                  }}
                  className={`py-2.5 rounded-xl transition ${
                    txType === 'income' ? 'bg-emerald-600 text-white shadow-sm' : 'text-slate-500'
                  }`}
                >
                  Tambahan
                </button>
                <button
                  type="button"
                  onClick={() => setTxType('transfer')}
                  className={`py-2.5 rounded-xl transition ${
                    txType === 'transfer' ? 'bg-blue-600 text-white shadow-sm' : 'text-slate-500'
                  }`}
                >
                  Tarik/Pindah
                </button>
              </div>

              <form onSubmit={handleAddTransaction} className="space-y-4">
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
                    {[50000, 100000, 250000, 500000].map((val) => (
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
                        ? 'Masuk Dompet'
                        : txType === 'transfer'
                        ? 'Dari Dompet'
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
                      <ArrowRightLeft className="w-3.5 h-3.5" /> Pindah ke Dompet Tujuan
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
                ) : (
                  <div>
                    <label className="text-xs font-semibold text-slate-500">Pilih Kategori</label>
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
                    placeholder={
                      txType === 'income'
                        ? 'Misal: Freelance proyek harian'
                        : txType === 'transfer'
                        ? 'Misal: Tarik tunai ATM untuk belanja'
                        : 'Misal: Belanja sayur, bayar token listrik'
                    }
                    value={txNote}
                    onChange={(e) => setTxNote(e.target.value)}
                    className="w-full mt-1.5 px-4 py-3 text-xs rounded-2xl bg-slate-50 border border-slate-200 focus:bg-white focus:outline-none focus:ring-2 focus:ring-slate-900"
                  />
                </div>

                <button
                  type="submit"
                  disabled={savingTx}
                  className="w-full py-3.5 rounded-2xl bg-slate-900 text-white text-sm font-bold shadow-lg shadow-slate-900/20 active:scale-[0.98] transition disabled:opacity-50"
                >
                  {savingTx ? 'Menyimpan...' : 'Simpan Transaksi'}
                </button>
              </form>
            </section>
          )}

          {/* ==================== TAB 3: RUTIN, GAJI & CICILAN ==================== */}
          {activeTab === 'recurring' && (
            <div className="space-y-5 animate-fade">
              <section className="bg-white rounded-3xl border border-slate-200/70 shadow-sm p-5">
                <h2 className="text-base font-extrabold text-slate-900">
                  Tambah Gaji, Tagihan, atau Cicilan
                </h2>
                <p className="text-[11px] text-slate-500 mt-0.5 mb-4">
                  Otomatis masuk Checklist Bulanan & hitungan proyeksi 12 bulan ke depan.
                </p>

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

                <form onSubmit={handleAddRecurring} className="space-y-3.5">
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
                          ? 'Contoh: Gaji Company A / Company B'
                          : recType === 'installment'
                          ? 'Contoh: Cicilan Motor / Kartu Kredit'
                          : 'Contoh: WiFi Rumah / Listrik / Iuran'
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

              <section className="space-y-2.5">
                <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500 px-0.5">
                  Daftar Aktif ({recurringItems.length})
                </h3>
                {recurringItems.map((item) => {
                  const statusNow = getItemStatusForMonth(item, currentPeriodMonth);
                  return (
                    <div
                      key={item.id}
                      className="bg-white p-4 rounded-3xl border border-slate-200/70 shadow-sm flex items-center justify-between gap-3"
                    >
                      <div className="min-w-0">
                        <span
                          className={`text-[10px] font-bold uppercase px-2.5 py-0.5 rounded-full ${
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
                        <p className="text-sm font-bold text-slate-900 mt-1.5 truncate">{item.name}</p>
                        <p className="text-[11px] text-slate-500">
                          {formatRupiah(item.amount)}/bln • Tgl {item.due_day} • Mulai{' '}
                          {formatMonthLabel(item.start_month)}
                        </p>
                        {statusNow && item.item_type === 'installment' && (
                          <p className="text-[11px] font-bold text-blue-600 mt-1">
                            Bulan ini: {statusNow.label}
                          </p>
                        )}
                      </div>

                      <div className="flex items-center gap-1 shrink-0">
                        <button
                          type="button"
                          onClick={() => openEditRecurringSheet(item)}
                          className="p-2.5 rounded-2xl bg-slate-100 text-slate-600 hover:bg-slate-200 hover:text-slate-900 active:scale-95 transition"
                          aria-label="Edit item rutin"
                        >
                          <Pencil className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => requestDeleteRecurring(item)}
                          className="p-2.5 rounded-2xl text-slate-400 hover:text-rose-600 hover:bg-rose-50 active:scale-95 transition"
                          aria-label="Hapus item rutin"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </div>
                  );
                })}
              </section>
            </div>
          )}

          {/* ==================== TAB 4: PROYEKSI 12 BULAN ==================== */}
          {activeTab === 'forecast' && (
            <section className="space-y-3 animate-fade">
              <div className="bg-white p-5 rounded-3xl border border-slate-200/70 shadow-sm">
                <h2 className="text-base font-extrabold text-slate-900">Proyeksi 12 Bulan</h2>
                <p className="text-[11px] text-slate-500 mt-0.5">
                  Perkiraan otomatis total gaji, tagihan rutin, dan cicilan sampai lunas.
                </p>

                <div className="mt-3.5 pt-3.5 border-t border-slate-100">
                  <label className="text-[11px] font-bold text-slate-600">
                    Estimasi Belanja Harian Keluarga / Bulan
                  </label>
                  <div className="relative mt-1.5">
                    <span className="absolute left-3.5 top-1/2 -translate-y-1/2 text-xs font-bold text-slate-400">
                      Rp
                    </span>
                    <input
                      type="text"
                      inputMode="numeric"
                      value={formatInputRibuan(dailyBudgetEst)}
                      onChange={(e) => {
                        const clean = cleanNumericInput(e.target.value);
                        setDailyBudgetEst(clean);
                        localStorage.setItem('est_daily_budget', clean || '0');
                      }}
                      placeholder="3.000.000"
                      className="w-full pl-9 pr-3.5 py-2.5 text-xs font-bold rounded-2xl bg-slate-50 border border-slate-200"
                    />
                  </div>
                </div>
              </div>

              {forecastList.map((m) => {
                const estDaily = parseInputRibuan(dailyBudgetEst);
                const netAfterDaily = m.estimatedRemaining - estDaily;
                const isExpanded = expandedMonth === m.periodMonth;

                return (
                  <div
                    key={m.periodMonth}
                    className="bg-white rounded-3xl border border-slate-200/70 shadow-sm overflow-hidden"
                  >
                    <button
                      type="button"
                      onClick={() => setExpandedMonth(isExpanded ? null : m.periodMonth)}
                      className="w-full p-4 text-left"
                    >
                      <div className="flex items-center justify-between">
                        <h3 className="text-sm font-extrabold text-slate-900">{m.label}</h3>
                        <div className="w-7 h-7 rounded-full bg-slate-100 flex items-center justify-center text-slate-500">
                          {isExpanded ? (
                            <ChevronUp className="w-4 h-4" />
                          ) : (
                            <ChevronDown className="w-4 h-4" />
                          )}
                        </div>
                      </div>

                      <div className="grid grid-cols-3 gap-2 mt-3.5 text-[11px]">
                        <div className="bg-emerald-50/70 rounded-2xl p-2.5">
                          <p className="text-emerald-700/70 font-medium">Est. Gaji</p>
                          <p className="font-extrabold text-emerald-700 mt-0.5 truncate">
                            {formatRupiah(m.totalSalary)}
                          </p>
                        </div>
                        <div className="bg-rose-50/70 rounded-2xl p-2.5">
                          <p className="text-rose-700/70 font-medium">Komitmen</p>
                          <p className="font-extrabold text-rose-600 mt-0.5 truncate">
                            {formatRupiah(m.totalCommitment)}
                          </p>
                        </div>
                        <div className="bg-slate-100/80 rounded-2xl p-2.5">
                          <p className="text-slate-500 font-medium">
                            {estDaily > 0 ? 'Sisa Bersih' : 'Sisa Dana'}
                          </p>
                          <p
                            className={`font-extrabold mt-0.5 truncate ${
                              netAfterDaily >= 0 ? 'text-slate-900' : 'text-rose-700'
                            }`}
                          >
                            {formatRupiah(netAfterDaily)}
                          </p>
                        </div>
                      </div>

                      {m.endingInstallments.length > 0 && (
                        <div className="mt-3 flex items-center gap-1.5 bg-emerald-50 border border-emerald-200/80 text-emerald-800 px-3 py-2 rounded-2xl text-[11px] font-bold">
                          <Sparkles className="w-3.5 h-3.5 shrink-0 text-emerald-600" />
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
                              className="flex items-center justify-between text-[11px] py-1.5"
                            >
                              <div className="min-w-0 pr-2">
                                <span className="font-bold text-slate-800">{it.name}</span>
                                <span className="text-slate-500 ml-1.5">({it.status.label})</span>
                              </div>
                              <span
                                className={`font-extrabold shrink-0 ${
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

          {/* ==================== TAB 5: KELUARGA & KELOLA AKUN ==================== */}
          {activeTab === 'family' && (
            <section className="space-y-4 animate-fade">
              {/* Kartu Nama Buku Keuangan */}
              <div className="bg-white p-5 rounded-3xl border border-slate-200/70 shadow-sm">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                      Buku Keuangan Aktif
                    </p>
                    <h2 className="text-lg font-extrabold text-slate-900 mt-0.5 truncate">
                      {family?.name}
                    </h2>
                  </div>
                  <button
                    type="button"
                    onClick={openEditFamilySheet}
                    className="p-2.5 rounded-2xl bg-slate-100 text-slate-600 hover:bg-slate-200 hover:text-slate-900 active:scale-95 transition shrink-0"
                    aria-label="Edit nama buku keuangan"
                  >
                    <Pencil className="w-4 h-4" />
                  </button>
                </div>

                <button
                  type="button"
                  onClick={() => setInviteSheetOpen(true)}
                  className="mt-4 w-full py-3 rounded-2xl bg-emerald-50 text-emerald-700 border border-emerald-200 text-xs font-bold flex items-center justify-center gap-2 active:scale-[0.98] transition"
                >
                  <Copy className="w-4 h-4" /> Lihat & Salin Kode Undangan Pasangan
                </button>
              </div>

              {/* Daftar Akun Terdaftar (Edit & Hapus) */}
              <div className="space-y-2.5">
                <div className="flex items-center justify-between px-0.5">
                  <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500">
                    Akun Terdaftar ({members.length})
                  </h3>
                </div>

                <div className="bg-white rounded-3xl border border-slate-200/70 shadow-sm divide-y divide-slate-100 overflow-hidden">
                  {members.map((m) => {
                    const isSelf = m.id === profile?.id;
                    const displayUsername =
                      m.username ||
                      (isSelf && session?.user?.email ? session.user.email.split('@')[0] : '');

                    return (
                      <div
                        key={m.id}
                        className="p-3.5 flex items-center justify-between gap-3"
                      >
                        <div className="flex items-center gap-3 min-w-0">
                          <div
                            className={`w-10 h-10 rounded-2xl flex items-center justify-center text-xs font-extrabold shrink-0 ${
                              isSelf
                                ? 'bg-slate-900 text-white'
                                : 'bg-emerald-50 text-emerald-700'
                            }`}
                          >
                            {getInitials(m.display_name)}
                          </div>
                          <div className="min-w-0">
                            <div className="flex items-center gap-1.5">
                              <p className="text-sm font-bold text-slate-900 truncate">
                                {m.display_name}
                              </p>
                              {isSelf && (
                                <span className="shrink-0 text-[10px] font-bold bg-slate-100 text-slate-600 px-2 py-0.5 rounded-full">
                                  Anda
                                </span>
                              )}
                            </div>
                            {displayUsername && (
                              <p className="text-[11px] text-slate-400 truncate">
                                @{displayUsername}
                              </p>
                            )}
                          </div>
                        </div>

                        <div className="flex items-center gap-1 shrink-0">
                          <button
                            type="button"
                            onClick={() => openEditMemberSheet(m)}
                            className="p-2.5 rounded-2xl bg-slate-100 text-slate-600 hover:bg-slate-200 hover:text-slate-900 active:scale-95 transition"
                            aria-label="Edit akun"
                          >
                            <Pencil className="w-4 h-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => requestDeleteMember(m)}
                            className="p-2.5 rounded-2xl text-slate-400 hover:text-rose-600 hover:bg-rose-50 active:scale-95 transition"
                            aria-label="Hapus akun"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Pengaturan Lainnya */}
              <div className="bg-white p-4 rounded-3xl border border-slate-200/70 shadow-sm space-y-2">
                <button
                  type="button"
                  onClick={openNewWalletSheet}
                  className="w-full p-3 rounded-2xl hover:bg-slate-50 flex items-center justify-between text-xs font-bold text-slate-700 transition"
                >
                  <span className="flex items-center gap-2.5">
                    <Wallet className="w-4 h-4 text-slate-400" /> Tambah Dompet / Rekening Baru
                  </span>
                  <Plus className="w-4 h-4 text-slate-400" />
                </button>

                {deferredPrompt && (
                  <button
                    type="button"
                    onClick={handleInstallPWA}
                    className="w-full p-3 rounded-2xl hover:bg-emerald-50 flex items-center justify-between text-xs font-bold text-emerald-700 transition"
                  >
                    <span className="flex items-center gap-2.5">
                      <Download className="w-4 h-4" /> Instal Aplikasi ke Layar Utama
                    </span>
                  </button>
                )}

                <button
                  type="button"
                  onClick={requestLogout}
                  className="w-full p-3 rounded-2xl hover:bg-rose-50 flex items-center justify-between text-xs font-bold text-rose-600 transition"
                >
                  <span className="flex items-center gap-2.5">
                    <LogOut className="w-4 h-4" /> Keluar dari Akun
                  </span>
                </button>
              </div>
            </section>
          )}
        </main>

        {/* ==================== BOTTOM SHEET: EDIT NAMA BUKU KELUARGA ==================== */}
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
                    placeholder="Contoh: Keuangan Keluarga Imanto"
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

        {/* ==================== BOTTOM SHEET: EDIT AKUN ANGGOTA ==================== */}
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
                    placeholder="Contoh: Ayah / Bunda"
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
                    Untuk keamanan, username dan password hanya bisa diubah saat login menggunakan akun
                    tersebut, atau hapus akun ini lalu buat akun baru.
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

        {/* ==================== BOTTOM SHEET: EDIT GAJI / CICILAN / TAGIHAN ==================== */}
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

              <div className="grid grid-cols-3 gap-1.5 bg-slate-100 p-1 rounded-2xl text-xs font-bold">
                <button
                  type="button"
                  onClick={() => setEditRecType('salary')}
                  className={`py-2.5 rounded-xl transition ${
                    editRecType === 'salary' ? 'bg-emerald-600 text-white shadow-sm' : 'text-slate-500'
                  }`}
                >
                  Gaji Rutin
                </button>
                <button
                  type="button"
                  onClick={() => setEditRecType('installment')}
                  className={`py-2.5 rounded-xl transition ${
                    editRecType === 'installment' ? 'bg-slate-900 text-white shadow-sm' : 'text-slate-500'
                  }`}
                >
                  Cicilan
                </button>
                <button
                  type="button"
                  onClick={() => setEditRecType('fixed_bill')}
                  className={`py-2.5 rounded-xl transition ${
                    editRecType === 'fixed_bill' ? 'bg-amber-600 text-white shadow-sm' : 'text-slate-500'
                  }`}
                >
                  Tagihan
                </button>
              </div>

              <form onSubmit={handleUpdateRecurring} className="space-y-3.5">
                <div>
                  <label className="text-xs font-semibold text-slate-500">
                    {editRecType === 'salary'
                      ? 'Nama Perusahaan / Sumber Gaji'
                      : editRecType === 'installment'
                      ? 'Nama Cicilan Kredit'
                      : 'Nama Tagihan Bulanan'}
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
                    <label className="text-xs font-semibold text-slate-500">Nominal / Bln</label>
                    <div className="relative mt-1.5">
                      <span className="absolute left-3.5 top-1/2 -translate-y-1/2 text-xs font-bold text-slate-400">
                        Rp
                      </span>
                      <input
                        type="text"
                        inputMode="numeric"
                        required
                        value={formatInputRibuan(editRecAmount)}
                        onChange={(e) => setEditRecAmount(cleanNumericInput(e.target.value))}
                        className="w-full pl-9 pr-3 py-3 text-xs font-bold rounded-2xl bg-slate-50 border border-slate-200"
                      />
                    </div>
                  </div>
                  <div>
                    <label className="text-xs font-semibold text-slate-500">
                      {editRecType === 'salary' ? 'Tgl Cair' : 'Tgl Jatuh Tempo'}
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

                  {editRecType === 'installment' ? (
                    <div>
                      <label className="text-xs font-semibold text-slate-500">Total Tenor (Bln)</label>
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

                {editRecType === 'installment' && (
                  <div>
                    <label className="text-xs font-semibold text-slate-500">Dompet Pembayaran</label>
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

                {editRecType === 'installment' && editPreviewPayoffLabel && (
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

        {/* ==================== BOTTOM SHEET: TAMBAH / EDIT DOMPET ==================== */}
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

        {/* ==================== BOTTOM SHEET: KONFIRMASI GAJI / CICILAN ==================== */}
        {confirmItem && (
          <div className="fixed inset-0 bg-slate-900/50 backdrop-blur-sm z-40 flex items-end justify-center animate-fade">
            <div className="w-full max-w-md bg-white rounded-t-[32px] p-6 pb-8 space-y-4 animate-sheet shadow-2xl">
              <div className="w-10 h-1 bg-slate-200 rounded-full mx-auto -mt-2 mb-1" />
              <div className="flex items-center justify-between">
                <div>
                  <h3 className="text-base font-extrabold text-slate-900">
                    {confirmItem.item_type === 'salary'
                      ? 'Konfirmasi Gaji Masuk'
                      : 'Konfirmasi Pembayaran'}
                  </h3>
                  <p className="text-xs text-slate-500 mt-0.5">
                    {confirmItem.name} • {confirmItem.status.label}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setConfirmItem(null)}
                  className="p-2 rounded-full bg-slate-100 text-slate-500"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <form onSubmit={handleConfirmRecurring} className="space-y-3.5">
                <div>
                  <label className="text-xs font-semibold text-slate-500">
                    Nominal Aktual (bisa ubah jika ada lembur/denda)
                  </label>
                  <div className="relative mt-1.5">
                    <span className="absolute left-4 top-1/2 -translate-y-1/2 text-sm font-bold text-slate-400">
                      Rp
                    </span>
                    <input
                      type="text"
                      inputMode="numeric"
                      required
                      value={formatInputRibuan(confirmAmount)}
                      onChange={(e) => setConfirmAmount(cleanNumericInput(e.target.value))}
                      className="w-full pl-11 pr-4 py-3 text-lg font-extrabold rounded-2xl bg-slate-50 border border-slate-200"
                    />
                  </div>
                </div>
                <div>
                  <label className="text-xs font-semibold text-slate-500">
                    {confirmItem.item_type === 'salary' ? 'Masuk ke Dompet' : 'Bayar dari Dompet'}
                  </label>
                  <select
                    value={confirmWalletId}
                    onChange={(e) => setConfirmWalletId(e.target.value)}
                    className="w-full mt-1.5 px-3.5 py-3 text-xs font-semibold rounded-2xl bg-slate-50 border border-slate-200"
                  >
                    {wallets.map((w) => (
                      <option key={w.id} value={w.id}>
                        {w.name} ({formatRupiah(w.balance)})
                      </option>
                    ))}
                  </select>
                </div>
                <button
                  type="submit"
                  className={`w-full py-3.5 rounded-2xl text-white text-sm font-bold shadow-md active:scale-[0.98] transition ${
                    confirmItem.item_type === 'salary' ? 'bg-emerald-600' : 'bg-slate-900'
                  }`}
                >
                  {confirmItem.item_type === 'salary' ? 'Catat Gaji Masuk' : 'Konfirmasi Bayar'}
                </button>
              </form>
            </div>
          </div>
        )}

        {/* ==================== BOTTOM SHEET: UNDANG PASANGAN ==================== */}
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
                <strong>Gabung Pasangan</strong> lalu tempel kode ini agar kalian berbagi buku keuangan
                yang sama.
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

        {/* ==================== IN-APP POP-UP DIALOG ==================== */}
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

        {/* ==================== NAVIGASI BAWAH MODERN + TOMBOL (+) TENGAH ==================== */}
        <nav
          style={{ paddingBottom: 'calc(0.55rem + env(safe-area-inset-bottom))' }}
          className="fixed bottom-0 left-1/2 -translate-x-1/2 w-full max-w-md bg-white/95 backdrop-blur-md border-t border-slate-200/80 px-2 pt-2 grid grid-cols-5 items-end z-30 shadow-[0_-8px_30px_rgba(15,23,42,0.06)]"
        >
          {[
            { id: 'home', label: 'Beranda', icon: Home },
            { id: 'recurring', label: 'Rutin', icon: Repeat },
            { id: 'add', label: 'Catat', icon: Plus, isCenter: true },
            { id: 'forecast', label: 'Proyeksi', icon: TrendingUp },
            { id: 'family', label: 'Keluarga', icon: Users },
          ].map((tab) => {
            const Icon = tab.icon;
            const active = activeTab === tab.id;

            if (tab.isCenter) {
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setActiveTab('add')}
                  className="flex flex-col items-center -mt-6 group"
                >
                  <div
                    className={`w-14 h-14 rounded-full shadow-lg flex items-center justify-center transition active:scale-90 ${
                      active
                        ? 'bg-emerald-600 text-white shadow-emerald-600/35 ring-4 ring-emerald-100'
                        : 'bg-slate-900 text-white shadow-slate-900/30 ring-4 ring-white'
                    }`}
                  >
                    <Plus className="w-6 h-6 stroke-[2.5]" />
                  </div>
                  <span
                    className={`text-[10px] mt-1 font-bold ${
                      active ? 'text-emerald-600' : 'text-slate-500'
                    }`}
                  >
                    {tab.label}
                  </span>
                </button>
              );
            }

            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                className={`flex flex-col items-center gap-0.5 py-1 rounded-2xl transition ${
                  active ? 'text-slate-900 font-bold' : 'text-slate-400 font-medium'
                }`}
              >
                <Icon className={`w-5 h-5 ${active ? 'stroke-[2.4]' : 'stroke-[1.9]'}`} />
                <span className="text-[10px]">{tab.label}</span>
              </button>
            );
          })}
        </nav>
      </div>
    </div>
  );
}