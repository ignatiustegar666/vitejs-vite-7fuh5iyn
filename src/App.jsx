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
  ArrowRightLeft,
  ArrowDownLeft,
  ArrowUpRight,
  ChevronDown,
  ChevronUp,
  ChevronRight,
  Sparkles,
  Eye,
  EyeOff,
  AlertTriangle,
  Download,
  Pencil,
  SlidersHorizontal,
  ShieldCheck,
} from 'lucide-react';
import { supabase } from './lib/supabase';
import {
  formatRupiah,
  formatInputRibuan,
  cleanNumericInput,
  parseInputRibuan,
  toPeriodMonth,
  formatMonthLabel,
  formatFriendlyDate,
  CHART_COLORS,
  exportTransactionsToCSV,
  getItemStatusForMonth,
  buildMonthlyForecast,
} from './utils/projection';
import HomeDashboard from './components/HomeDashboard';
import AppModals from './components/AppModals';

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

function getDefaultDateForPeriod(year, monthIndex, dueDay) {
  const now = new Date();
  if (year === now.getFullYear() && monthIndex === now.getMonth()) {
    return getTodayString();
  }
  const lastDay = new Date(year, monthIndex + 1, 0).getDate();
  const day = Math.min(lastDay, Math.max(1, Number(dueDay) || 1));
  return `${year}-${String(monthIndex + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
}

function getInitials(name) {
  if (!name) return '?';
  const parts = name.trim().split(/\s+/);
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[1][0]).toUpperCase();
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
  const [recurringSkips, setRecurringSkips] = useState([]);
  const [transactions, setTransactions] = useState([]);
  const [loadingData, setLoadingData] = useState(false);

  // Pemilih bulan aktif di Beranda
  const todayObj = new Date();
  const realYear = todayObj.getFullYear();
  const realMonthIndex = todayObj.getMonth();
  const realDay = todayObj.getDate();

  const [selectedYear, setSelectedYear] = useState(realYear);
  const [selectedMonthIndex, setSelectedMonthIndex] = useState(realMonthIndex);

  const selectedPeriodMonth = toPeriodMonth(selectedYear, selectedMonthIndex);
  const isCurrentRealMonth = selectedYear === realYear && selectedMonthIndex === realMonthIndex;

  // Navigasi & UI
  const [activeTab, setActiveTab] = useState('home');
  const [hideBalance, setHideBalance] = useState(false);
  const [toast, setToast] = useState({ message: '', type: 'success' });
  const [copiedCode, setCopiedCode] = useState(false);
  const [deferredPrompt, setDeferredPrompt] = useState(null);

  // Grouping & Filter Beranda
  const [openScheduleGroups, setOpenScheduleGroups] = useState({
    salary: true,
    installment: true,
    fixed_bill: true,
  });
  const [insightMode, setInsightMode] = useState('chart');
  const [txFilter, setTxFilter] = useState('all');
  const [txViewMode, setTxViewMode] = useState('category');
  const [expandedTxGroup, setExpandedTxGroup] = useState(null);

  // Dialog & Bottom Sheets
  const [dialog, setDialog] = useState(null);
  const [walletSheetOpen, setWalletSheetOpen] = useState(false);
  const [editingWallet, setEditingWallet] = useState(null);
  const [inviteSheetOpen, setInviteSheetOpen] = useState(false);

  const [familySheetOpen, setFamilySheetOpen] = useState(false);
  const [editFamilyNameInput, setEditFamilyNameInput] = useState('');
  const [savingFamily, setSavingFamily] = useState(false);

  const [budgetSheetOpen, setBudgetSheetOpen] = useState(false);
  const [budgetDrafts, setBudgetDrafts] = useState({});
  const [savingBudgets, setSavingBudgets] = useState(false);

  const [editingMember, setEditingMember] = useState(null);
  const [editMemberName, setEditMemberName] = useState('');
  const [editMemberUsername, setEditMemberUsername] = useState('');
  const [editMemberPassword, setEditMemberPassword] = useState('');
  const [savingMember, setSavingMember] = useState(false);

  const [editingTx, setEditingTx] = useState(null);
  const [editTxType, setEditTxType] = useState('expense');
  const [editTxAmount, setEditTxAmount] = useState('');
  const [editTxDate, setEditTxDate] = useState(getTodayString());
  const [editTxWalletId, setEditTxWalletId] = useState('');
  const [editTxTargetWalletId, setEditTxTargetWalletId] = useState('');
  const [editTxCategoryId, setEditTxCategoryId] = useState('');
  const [editTxNote, setEditTxNote] = useState('');
  const [savingEditTx, setSavingEditTx] = useState(false);

  // Auth & Onboarding
  const [authMode, setAuthMode] = useState('login');
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [authError, setAuthError] = useState('');
  const [authSubmitting, setAuthSubmitting] = useState(false);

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

  // Konfirmasi Bayar / Terima (khusus bulan terpilih)
  const [confirmItem, setConfirmItem] = useState(null);
  const [confirmAmount, setConfirmAmount] = useState('');
  const [confirmDate, setConfirmDate] = useState(getTodayString());
  const [confirmWalletId, setConfirmWalletId] = useState('');
  const [confirmNote, setConfirmNote] = useState('');
  const [savingConfirm, setSavingConfirm] = useState(false);

  // Form Tambah & Edit Rutin
  const [recType, setRecType] = useState('installment');
  const [recName, setRecName] = useState('');
  const [recAmount, setRecAmount] = useState('');
  const [recDueDay, setRecDueDay] = useState('25');
  const [recStartMonth, setRecStartMonth] = useState(getCurrentMonthInput());
  const [recTenor, setRecTenor] = useState('12');
  const [recWalletId, setRecWalletId] = useState('');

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

  const showToast = (message, type = 'success') => {
    setToast({ message, type });
    setTimeout(() => setToast({ message: '', type: 'success' }), 2800);
  };

  function shiftMonth(delta) {
    const next = new Date(selectedYear, selectedMonthIndex + delta, 1);
    setSelectedYear(next.getFullYear());
    setSelectedMonthIndex(next.getMonth());
    setExpandedTxGroup(null);
  }

  function resetToCurrentMonth() {
    setSelectedYear(realYear);
    setSelectedMonthIndex(realMonthIndex);
    setExpandedTxGroup(null);
  }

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
    if (outcome === 'accepted') setDeferredPrompt(null);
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
      loadUserAndData(session.user.id, selectedYear, selectedMonthIndex);
    }
  }, [session, selectedYear, selectedMonthIndex]);

  async function loadUserAndData(
    userId,
    targetYear = selectedYear,
    targetMonthIdx = selectedMonthIndex
  ) {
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

      const monthStart = toPeriodMonth(targetYear, targetMonthIdx);
      const lastDay = new Date(targetYear, targetMonthIdx + 1, 0).getDate();
      const monthEnd = `${targetYear}-${String(targetMonthIdx + 1).padStart(2, '0')}-${String(lastDay).padStart(2, '0')}`;

      const [famRes, memRpcRes, walRes, catRes, recRes, skipRes, txRes] = await Promise.all([
        supabase.from('families').select('*').eq('id', prof.family_id).single(),
        supabase.rpc('get_family_members'),
        supabase.from('wallets').select('*').order('created_at', { ascending: true }),
        supabase.from('categories').select('*').order('name', { ascending: true }),
        supabase.from('recurring_items').select('*').order('due_day', { ascending: true }),
        supabase.from('recurring_skips').select('*').eq('period_month', monthStart),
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
      setRecurringSkips(skipRes.error ? [] : skipRes.data || []);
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

  // ==================== COMPUTED DATA ====================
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

  const selectedMonthSchedule = useMemo(() => {
    const paidIds = new Set(
      transactions
        .filter((t) => t.recurring_item_id && t.period_month === selectedPeriodMonth)
        .map((t) => t.recurring_item_id)
    );
    const skipMap = Object.fromEntries(recurringSkips.map((s) => [s.recurring_item_id, s]));

    return recurringItems
      .map((item) => {
        const status = getItemStatusForMonth(item, selectedPeriodMonth);
        if (!status) return null;
        const isDone = paidIds.has(item.id);
        const skipRecord = skipMap[item.id] || null;
        const isSkipped = !isDone && Boolean(skipRecord);
        const isOverdue =
          !isDone &&
          !isSkipped &&
          item.item_type !== 'salary' &&
          isCurrentRealMonth &&
          realDay > Number(item.due_day || 31);

        return { ...item, status, isDone, isSkipped, skipRecord, isOverdue };
      })
      .filter(Boolean);
  }, [recurringItems, transactions, recurringSkips, selectedPeriodMonth, isCurrentRealMonth, realDay]);

  const groupedSchedule = useMemo(() => {
    const defs = [
      { key: 'salary', title: 'Pemasukan Rutin', doneLabel: 'Masuk', accent: 'emerald' },
      { key: 'installment', title: 'Cicilan (Tenor)', doneLabel: 'Lunas', accent: 'rose' },
      { key: 'fixed_bill', title: 'Tagihan Tetap', doneLabel: 'Lunas', accent: 'amber' },
    ];

    return defs.map((def) => {
      const items = selectedMonthSchedule
        .filter((i) => i.item_type === def.key)
        .sort((a, b) => {
          const aSettled = a.isDone || a.isSkipped ? 1 : 0;
          const bSettled = b.isDone || b.isSkipped ? 1 : 0;
          if (aSettled !== bSettled) return aSettled - bSettled;
          return Number(a.due_day || 1) - Number(b.due_day || 1);
        });

      const settledCount = items.filter((i) => i.isDone || i.isSkipped).length;
      const unpaidAmount = items
        .filter((i) => !i.isDone && !i.isSkipped)
        .reduce((sum, i) => sum + Number(i.amount || 0), 0);

      return { ...def, items, settledCount, unpaidAmount };
    });
  }, [selectedMonthSchedule]);

  const unpaidCommitment = useMemo(() => {
    return selectedMonthSchedule
      .filter((i) => i.item_type !== 'salary' && !i.isDone && !i.isSkipped)
      .reduce((sum, i) => sum + Number(i.amount || 0), 0);
  }, [selectedMonthSchedule]);

  const safeToSpend = totalBalance - unpaidCommitment;

  const expenseByCategory = useMemo(() => {
    const map = {};
    let total = 0;

    for (const tx of transactions) {
      if (tx.type !== 'expense') continue;
      const amt = Number(tx.amount || 0);
      total += amt;
      const key = tx.category_id || '__uncategorized__';
      if (!map[key]) {
        map[key] = {
          id: key,
          name: categoryMap[tx.category_id]?.name || 'Lainnya',
          budget: Number(categoryMap[tx.category_id]?.monthly_budget || 0),
          amount: 0,
          count: 0,
        };
      }
      map[key].amount += amt;
      map[key].count += 1;
    }

    const list = Object.values(map).sort((a, b) => b.amount - a.amount);
    return { list, total };
  }, [transactions, categoryMap]);

  const donutSlices = useMemo(() => {
    if (expenseByCategory.total <= 0) return [];
    const top = expenseByCategory.list.slice(0, 5);
    const rest = expenseByCategory.list.slice(5);
    const slices = top.map((item, idx) => ({
      ...item,
      color: CHART_COLORS[idx % CHART_COLORS.length],
      pct: (item.amount / expenseByCategory.total) * 100,
    }));

    if (rest.length > 0) {
      const restAmt = rest.reduce((s, i) => s + i.amount, 0);
      slices.push({
        id: '__other_slices__',
        name: 'Kategori Lainnya',
        amount: restAmt,
        color: '#94a3b8',
        pct: (restAmt / expenseByCategory.total) * 100,
      });
    }
    return slices;
  }, [expenseByCategory]);

  const expenseCategories = useMemo(
    () => categories.filter((c) => c.type === 'expense'),
    [categories]
  );

  const budgetedCategories = useMemo(() => {
    const spentMap = Object.fromEntries(expenseByCategory.list.map((c) => [c.id, c.amount]));
    return expenseCategories
      .filter((c) => Number(c.monthly_budget || 0) > 0)
      .map((c) => {
        const budget = Number(c.monthly_budget || 0);
        const spent = Number(spentMap[c.id] || 0);
        const pct = budget > 0 ? Math.round((spent / budget) * 100) : 0;
        return { ...c, budget, spent, pct };
      })
      .sort((a, b) => b.pct - a.pct);
  }, [expenseCategories, expenseByCategory]);

  const filteredTransactions = useMemo(() => {
    if (txFilter === 'all') return transactions;
    return transactions.filter((t) => t.type === txFilter);
  }, [transactions, txFilter]);

  const groupedTxByCategory = useMemo(() => {
    const groups = {};
    let totalAbs = 0;

    for (const tx of filteredTransactions) {
      const amt = Number(tx.amount || 0);
      totalAbs += amt;

      const key =
        tx.type === 'transfer' ? 'transfer:__all__' : `${tx.type}:${tx.category_id || '__none__'}`;

      if (!groups[key]) {
        const cat = categoryMap[tx.category_id];
        groups[key] = {
          key,
          type: tx.type,
          name:
            tx.type === 'transfer'
              ? 'Tarik Tunai / Pindah Saldo'
              : cat?.name || (tx.type === 'income' ? 'Pemasukan Lainnya' : 'Pengeluaran Lainnya'),
          budget: tx.type === 'expense' ? Number(cat?.monthly_budget || 0) : 0,
          total: 0,
          items: [],
        };
      }
      groups[key].total += amt;
      groups[key].items.push(tx);
    }

    return Object.values(groups)
      .map((g) => ({
        ...g,
        pct: totalAbs > 0 ? Math.round((g.total / totalAbs) * 100) : 0,
      }))
      .sort((a, b) => b.total - a.total);
  }, [filteredTransactions, categoryMap]);

  const groupedTxByDate = useMemo(() => {
    const map = {};
    for (const tx of filteredTransactions) {
      const d = tx.tx_date || 'Tanpa Tanggal';
      if (!map[d]) {
        map[d] = { date: d, label: formatFriendlyDate(d), income: 0, expense: 0, items: [] };
      }
      if (tx.type === 'income') map[d].income += Number(tx.amount || 0);
      if (tx.type === 'expense') map[d].expense += Number(tx.amount || 0);
      map[d].items.push(tx);
    }
    return Object.values(map).sort((a, b) => (a.date < b.date ? 1 : -1));
  }, [filteredTransactions]);

  const forecastList = useMemo(
    () => buildMonthlyForecast(recurringItems, realYear, realMonthIndex, 12),
    [recurringItems, realYear, realMonthIndex]
  );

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

  const confirmDiffInfo = useMemo(() => {
    if (!confirmItem) return null;
    const actual = parseInputRibuan(confirmAmount);
    const normal = Math.round(Number(confirmItem.amount || 0));
    const diff = actual - normal;
    const isSalary = confirmItem.item_type === 'salary';

    if (diff === 0) {
      return { text: `Sesuai nominal rutin (${formatRupiah(normal)})`, tone: 'neutral' };
    }
    if (diff > 0) {
      return {
        text: `+${formatRupiah(diff)} lebih tinggi dari rutin (${formatRupiah(normal)})`,
        tone: isSalary ? 'good' : 'warn',
      };
    }
    return {
      text: isSalary
        ? `${formatRupiah(Math.abs(diff))} lebih rendah dari rutin`
        : `Hemat ${formatRupiah(Math.abs(diff))} dari rutin (${formatRupiah(normal)})`,
      tone: isSalary ? 'warn' : 'good',
    };
  }, [confirmItem, confirmAmount]);

  // ==================== HANDLERS ====================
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

  function openBudgetSheet() {
    const initial = {};
    for (const c of expenseCategories) {
      const b = Math.round(Number(c.monthly_budget || 0));
      initial[c.id] = b > 0 ? String(b) : '';
    }
    setBudgetDrafts(initial);
    setBudgetSheetOpen(true);
  }

  async function handleSaveBudgets(e) {
    e.preventDefault();
    setSavingBudgets(true);
    try {
      const updates = expenseCategories.map((c) => {
        const nextBudget = parseInputRibuan(budgetDrafts[c.id]);
        return supabase.from('categories').update({ monthly_budget: nextBudget }).eq('id', c.id);
      });

      const results = await Promise.all(updates);
      const firstErr = results.find((r) => r.error)?.error;
      if (firstErr) throw firstErr;

      setBudgetSheetOpen(false);
      await loadUserAndData(session.user.id);
      showToast('Limit budget bulanan berhasil disimpan');
    } catch (err) {
      showToast(err.message || 'Gagal menyimpan budget', 'error');
    } finally {
      setSavingBudgets(false);
    }
  }

  function openEditMemberSheet(member) {
    const isSelf = member.id === profile?.id;
    const currentUsername =
      member.username || (isSelf && session?.user?.email ? session.user.email.split('@')[0] : '');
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
      const { error: profErr } = await supabase
        .from('profiles')
        .update({ display_name: editMemberName.trim() })
        .eq('id', editingMember.id);
      if (profErr) throw profErr;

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

  function requestDeleteMember(member) {
    const isSelf = member.id === profile?.id;
    setEditingMember(null);
    setDialog({
      title: isSelf ? 'Hapus Akun Anda Permanen?' : `Hapus Akun "${member.display_name}"?`,
      message: isSelf
        ? 'Akun Anda akan dihapus permanen dan otomatis keluar dari aplikasi. Riwayat transaksi keluarga tetap aman.'
        : `Akun "${member.display_name}" akan dikeluarkan dan tidak bisa login lagi. Seluruh riwayat transaksi tetap aman.`,
      confirmText: isSelf ? 'Ya, Hapus Akun Saya' : 'Hapus Akun',
      tone: 'danger',
      onConfirm: async () => {
        const { error } = await supabase.rpc('delete_family_member', {
          p_target_user_id: member.id,
        });
        if (error) return showToast(error.message, 'error');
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
        .update({ name: walletNameInput.trim(), type: walletTypeInput, balance: balanceNum })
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

  function openEditTxSheet(tx) {
    setEditingTx(tx);
    setEditTxType(tx.type);
    setEditTxAmount(String(Math.round(Number(tx.amount || 0))));
    setEditTxDate(tx.tx_date || getTodayString());
    setEditTxWalletId(tx.wallet_id || wallets[0]?.id || '');
    setEditTxTargetWalletId(
      tx.target_wallet_id || wallets.find((w) => w.id !== tx.wallet_id)?.id || wallets[0]?.id || ''
    );
    setEditTxCategoryId(tx.category_id || '');
    setEditTxNote(tx.note || '');
  }

  async function handleUpdateTransaction(e) {
    e.preventDefault();
    if (!editingTx) return;
    const amountNum = parseInputRibuan(editTxAmount);
    if (!amountNum || amountNum <= 0) return showToast('Masukkan nominal yang valid', 'error');
    if (!editTxWalletId) return showToast('Pilih dompet terlebih dahulu', 'error');
    if (
      editTxType === 'transfer' &&
      (!editTxTargetWalletId || editTxWalletId === editTxTargetWalletId)
    ) {
      return showToast('Dompet asal dan tujuan harus berbeda', 'error');
    }

    setSavingEditTx(true);
    try {
      const { error } = await supabase
        .from('transactions')
        .update({
          tx_date: editTxDate,
          type: editTxType,
          amount: amountNum,
          wallet_id: editTxWalletId,
          target_wallet_id: editTxType === 'transfer' ? editTxTargetWalletId : null,
          category_id: editTxType === 'transfer' ? null : editTxCategoryId || null,
          note: editTxNote.trim() || null,
        })
        .eq('id', editingTx.id);

      if (error) throw error;

      setEditingTx(null);
      await loadUserAndData(session.user.id);
      showToast('Transaksi diperbarui & saldo disesuaikan');
    } catch (err) {
      showToast(err.message || 'Gagal memperbarui transaksi', 'error');
    } finally {
      setSavingEditTx(false);
    }
  }

  function requestDeleteTransaction(tx) {
    setEditingTx(null);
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

  function openConfirmRecurringSheet(item) {
    setConfirmItem(item);
    setConfirmAmount(String(Math.round(Number(item.amount || 0))));
    setConfirmDate(getDefaultDateForPeriod(selectedYear, selectedMonthIndex, item.due_day));
    setConfirmWalletId(item.default_wallet_id || wallets[0]?.id || '');
    setConfirmNote('');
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

    const baseNote = `${confirmItem.name} — ${confirmItem.status.label}`;
    const finalNote = confirmNote.trim() ? `${baseNote} (${confirmNote.trim()})` : baseNote;

    setSavingConfirm(true);
    try {
      const { error } = await supabase.from('transactions').insert({
        family_id: profile.family_id,
        tx_date: confirmDate || getTodayString(),
        type: isSalary ? 'income' : 'expense',
        amount: amt,
        wallet_id: confirmWalletId || wallets[0]?.id,
        category_id: confirmItem.category_id || autoCategory?.id || null,
        recurring_item_id: confirmItem.id,
        period_month: selectedPeriodMonth,
        note: finalNote,
        created_by: profile.id,
      });

      if (error) throw error;
      setConfirmItem(null);
      await loadUserAndData(session.user.id);
      showToast(
        isSalary
          ? 'Gaji bulan ini dicatat (aturan rutin tetap aman)'
          : 'Pembayaran bulan ini dicatat!'
      );
    } catch (err) {
      showToast(err.message || 'Gagal mencatat pembayaran', 'error');
    } finally {
      setSavingConfirm(false);
    }
  }

  async function handleSkipRecurringForMonth(item) {
    if (!item || !profile) return;
    setSavingConfirm(true);
    try {
      const { error } = await supabase.from('recurring_skips').insert({
        family_id: profile.family_id,
        recurring_item_id: item.id,
        period_month: selectedPeriodMonth,
      });
      if (error) throw error;
      setConfirmItem(null);
      await loadUserAndData(session.user.id);
      showToast(`"${item.name}" dilewati khusus ${formatMonthLabel(selectedPeriodMonth)}`);
    } catch (err) {
      showToast(err.message || 'Gagal melewati jadwal bulan ini', 'error');
    } finally {
      setSavingConfirm(false);
    }
  }

  async function handleUnskipRecurring(skipRecord) {
    if (!skipRecord) return;
    const { error } = await supabase.from('recurring_skips').delete().eq('id', skipRecord.id);
    if (error) return showToast('Gagal mengaktifkan kembali', 'error');
    await loadUserAndData(session.user.id);
    showToast('Jadwal bulan ini diaktifkan kembali');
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
    setEditRecStartMonth((item.start_month || selectedPeriodMonth).slice(0, 7));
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

  function handleExportCSV() {
    if (transactions.length === 0) {
      return showToast('Belum ada transaksi di bulan ini untuk diekspor', 'error');
    }
    exportTransactionsToCSV({
      transactions,
      walletMap,
      categoryMap,
      memberMap,
      monthLabel: formatMonthLabel(selectedPeriodMonth),
      familyName: family?.name,
    });
    showToast('Laporan CSV (Excel) berhasil diunduh!');
  }

  // ==================== CONDITIONAL SCREENS ====================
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
                <label className="text-xs font-semibold text-slate-600">
                  Kode Keluarga dari Pasangan
                </label>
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
  const editTxFilteredCategories = categories.filter((c) => c.type === editTxType);

  // ==================== APLIKASI UTAMA ====================
  return (
    <div className="min-h-screen bg-slate-200/70 flex justify-center">
      <div className="w-full max-w-md min-h-screen bg-[#f6f8fb] relative pb-28 shadow-2xl">
        {/* In-App Floating Toast Pill */}
        {toast.message && (
          <div className="fixed top-4 left-1/2 -translate-x-1/2 z-50 w-[90%] max-w-sm flex justify-center pointer-events-none animate-pop">
            <div
              className={`flex items-center gap-2 px-4 py-3 rounded-2xl text-xs font-semibold shadow-xl ${
                toast.type === 'error' ? 'bg-rose-600 text-white' : 'bg-slate-900 text-white'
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

        {/* Header Saldo + Indikator Dana Aman Dibelanjakan */}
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

          {/* Dana Aman Dibelanjakan */}
          <div className="relative mt-4 bg-white/10 backdrop-blur-md border border-white/10 rounded-2xl px-3.5 py-2.5 flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 min-w-0">
              <div
                className={`w-7 h-7 rounded-xl flex items-center justify-center shrink-0 ${
                  safeToSpend >= 0
                    ? 'bg-emerald-400/20 text-emerald-300'
                    : 'bg-rose-400/20 text-rose-300'
                }`}
              >
                <ShieldCheck className="w-4 h-4" />
              </div>
              <div className="min-w-0">
                <p className="text-[10px] font-semibold uppercase tracking-wide text-slate-300">
                  Dana Aman Dibelanjakan
                </p>
                <p className="text-[10px] text-slate-400 truncate">
                  {unpaidCommitment > 0
                    ? `Dikurangi sisa tagihan/cicilan ${formatRupiah(unpaidCommitment)}`
                    : 'Semua tagihan & cicilan bulan ini aman'}
                </p>
              </div>
            </div>
            <p
              className={`text-sm font-extrabold shrink-0 ${
                safeToSpend >= 0 ? 'text-emerald-300' : 'text-rose-300'
              }`}
            >
              {hideBalance ? '••••••' : formatRupiah(safeToSpend)}
            </p>
          </div>

          <div className="relative grid grid-cols-2 gap-3 mt-3">
            <div className="bg-white/10 backdrop-blur-md border border-white/10 rounded-2xl p-3">
              <div className="flex items-center gap-1.5 text-[11px] font-medium text-emerald-300">
                <div className="w-5 h-5 rounded-full bg-emerald-400/20 flex items-center justify-center">
                  <ArrowDownLeft className="w-3 h-3" />
                </div>
                <span className="truncate">
                  Masuk {formatMonthLabel(selectedPeriodMonth).split(' ')[0]}
                </span>
              </div>
              <p className="text-sm font-bold mt-1.5">
                {hideBalance ? '••••••' : formatRupiah(monthSummary.income)}
              </p>
            </div>

            <div className="bg-white/10 backdrop-blur-md border border-white/10 rounded-2xl p-3">
              <div className="flex items-center gap-1.5 text-[11px] font-medium text-rose-300">
                <div className="w-5 h-5 rounded-full bg-rose-400/20 flex items-center justify-center">
                  <ArrowUpRight className="w-3 h-3" />
                </div>
                <span className="truncate">
                  Keluar {formatMonthLabel(selectedPeriodMonth).split(' ')[0]}
                </span>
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

          {/* TAB 1: BERANDA */}
          {activeTab === 'home' && (
            <HomeDashboard
              selectedPeriodMonth={selectedPeriodMonth}
              isCurrentRealMonth={isCurrentRealMonth}
              shiftMonth={shiftMonth}
              resetToCurrentMonth={resetToCurrentMonth}
              wallets={wallets}
              hideBalance={hideBalance}
              openNewWalletSheet={openNewWalletSheet}
              openEditWalletSheet={openEditWalletSheet}
              selectedMonthSchedule={selectedMonthSchedule}
              groupedSchedule={groupedSchedule}
              openScheduleGroups={openScheduleGroups}
              setOpenScheduleGroups={setOpenScheduleGroups}
              openConfirmRecurringSheet={openConfirmRecurringSheet}
              handleUnskipRecurring={handleUnskipRecurring}
              setActiveTab={setActiveTab}
              insightMode={insightMode}
              setInsightMode={setInsightMode}
              openBudgetSheet={openBudgetSheet}
              donutSlices={donutSlices}
              expenseByCategory={expenseByCategory}
              budgetedCategories={budgetedCategories}
              filteredTransactions={filteredTransactions}
              handleExportCSV={handleExportCSV}
              txViewMode={txViewMode}
              setTxViewMode={setTxViewMode}
              txFilter={txFilter}
              setTxFilter={setTxFilter}
              expandedTxGroup={expandedTxGroup}
              setExpandedTxGroup={setExpandedTxGroup}
              groupedTxByCategory={groupedTxByCategory}
              groupedTxByDate={groupedTxByDate}
              walletMap={walletMap}
              categoryMap={categoryMap}
              memberMap={memberMap}
              openEditTxSheet={openEditTxSheet}
            />
          )}

          {/* TAB 2 (TENGAH +): CATAT CEPAT */}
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

          {/* TAB 3: RUTIN, GAJI & CICILAN */}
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
                        <label className="text-xs font-semibold text-slate-500">
                          Total Tenor (Bln)
                        </label>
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
                      <label className="text-xs font-semibold text-slate-500">
                        Dompet Pembayaran
                      </label>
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
                  const statusNow = getItemStatusForMonth(
                    item,
                    toPeriodMonth(realYear, realMonthIndex)
                  );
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

          {/* TAB 4: PROYEKSI 12 BULAN */}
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
                          <p className="text-[11px] text-slate-400">
                            Tidak ada item rutin di bulan ini.
                          </p>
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

          {/* TAB 5: KELUARGA & KELOLA AKUN */}
          {activeTab === 'family' && (
            <section className="space-y-4 animate-fade">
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

              <div className="space-y-2.5">
                <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500 px-0.5">
                  Akun Terdaftar ({members.length})
                </h3>

                <div className="bg-white rounded-3xl border border-slate-200/70 shadow-sm divide-y divide-slate-100 overflow-hidden">
                  {members.map((m) => {
                    const isSelf = m.id === profile?.id;
                    const displayUsername =
                      m.username ||
                      (isSelf && session?.user?.email ? session.user.email.split('@')[0] : '');

                    return (
                      <div key={m.id} className="p-3.5 flex items-center justify-between gap-3">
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

              <div className="bg-white p-4 rounded-3xl border border-slate-200/70 shadow-sm space-y-2">
                <button
                  type="button"
                  onClick={openBudgetSheet}
                  className="w-full p-3 rounded-2xl hover:bg-slate-50 flex items-center justify-between text-xs font-bold text-slate-700 transition"
                >
                  <span className="flex items-center gap-2.5">
                    <SlidersHorizontal className="w-4 h-4 text-slate-400" /> Atur Limit Budget
                    Kategori
                  </span>
                  <ChevronRight className="w-4 h-4 text-slate-400" />
                </button>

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

        {/* SEMUA POP-UP & BOTTOM SHEET IN-APP */}
        <AppModals
          profile={profile}
          family={family}
          wallets={wallets}
          expenseCategories={expenseCategories}
          editTxFilteredCategories={editTxFilteredCategories}
          selectedPeriodMonth={selectedPeriodMonth}
          confirmItem={confirmItem}
          setConfirmItem={setConfirmItem}
          confirmAmount={confirmAmount}
          setConfirmAmount={setConfirmAmount}
          confirmDate={confirmDate}
          setConfirmDate={setConfirmDate}
          confirmWalletId={confirmWalletId}
          setConfirmWalletId={setConfirmWalletId}
          confirmNote={confirmNote}
          setConfirmNote={setConfirmNote}
          confirmDiffInfo={confirmDiffInfo}
          savingConfirm={savingConfirm}
          handleConfirmRecurring={handleConfirmRecurring}
          handleSkipRecurringForMonth={handleSkipRecurringForMonth}
          editingTx={editingTx}
          setEditingTx={setEditingTx}
          editTxType={editTxType}
          setEditTxType={setEditTxType}
          editTxAmount={editTxAmount}
          setEditTxAmount={setEditTxAmount}
          editTxDate={editTxDate}
          setEditTxDate={setEditTxDate}
          editTxWalletId={editTxWalletId}
          setEditTxWalletId={setEditTxWalletId}
          editTxTargetWalletId={editTxTargetWalletId}
          setEditTxTargetWalletId={setEditTxTargetWalletId}
          editTxCategoryId={editTxCategoryId}
          setEditTxCategoryId={setEditTxCategoryId}
          editTxNote={editTxNote}
          setEditTxNote={setEditTxNote}
          savingEditTx={savingEditTx}
          handleUpdateTransaction={handleUpdateTransaction}
          requestDeleteTransaction={requestDeleteTransaction}
          budgetSheetOpen={budgetSheetOpen}
          setBudgetSheetOpen={setBudgetSheetOpen}
          budgetDrafts={budgetDrafts}
          setBudgetDrafts={setBudgetDrafts}
          savingBudgets={savingBudgets}
          handleSaveBudgets={handleSaveBudgets}
          familySheetOpen={familySheetOpen}
          setFamilySheetOpen={setFamilySheetOpen}
          editFamilyNameInput={editFamilyNameInput}
          setEditFamilyNameInput={setEditFamilyNameInput}
          savingFamily={savingFamily}
          handleUpdateFamilyName={handleUpdateFamilyName}
          editingMember={editingMember}
          setEditingMember={setEditingMember}
          editMemberName={editMemberName}
          setEditMemberName={setEditMemberName}
          editMemberUsername={editMemberUsername}
          setEditMemberUsername={setEditMemberUsername}
          editMemberPassword={editMemberPassword}
          setEditMemberPassword={setEditMemberPassword}
          savingMember={savingMember}
          handleSaveMember={handleSaveMember}
          requestDeleteMember={requestDeleteMember}
          editingRec={editingRec}
          setEditingRec={setEditingRec}
          editRecType={editRecType}
          setEditRecType={setEditRecType}
          editRecName={editRecName}
          setEditRecName={setEditRecName}
          editRecAmount={editRecAmount}
          setEditRecAmount={setEditRecAmount}
          editRecDueDay={editRecDueDay}
          setEditRecDueDay={setEditRecDueDay}
          editRecStartMonth={editRecStartMonth}
          setEditRecStartMonth={setEditRecStartMonth}
          editRecTenor={editRecTenor}
          setEditRecTenor={setEditRecTenor}
          editRecWalletId={editRecWalletId}
          setEditRecWalletId={setEditRecWalletId}
          editPreviewPayoffLabel={editPreviewPayoffLabel}
          savingEditRec={savingEditRec}
          handleUpdateRecurring={handleUpdateRecurring}
          requestDeleteRecurring={requestDeleteRecurring}
          walletSheetOpen={walletSheetOpen}
          setWalletSheetOpen={setWalletSheetOpen}
          editingWallet={editingWallet}
          walletNameInput={walletNameInput}
          setWalletNameInput={setWalletNameInput}
          walletTypeInput={walletTypeInput}
          setWalletTypeInput={setWalletTypeInput}
          walletBalanceInput={walletBalanceInput}
          setWalletBalanceInput={setWalletBalanceInput}
          handleSaveWallet={handleSaveWallet}
          requestDeleteWallet={requestDeleteWallet}
          inviteSheetOpen={inviteSheetOpen}
          setInviteSheetOpen={setInviteSheetOpen}
          copiedCode={copiedCode}
          handleCopyFamilyCode={handleCopyFamilyCode}
          dialog={dialog}
          setDialog={setDialog}
        />

        {/* NAVIGASI BAWAH MODERN + TOMBOL (+) TENGAH */}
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