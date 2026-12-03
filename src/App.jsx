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
  Search,
  Moon,
  Sun,
  Tag,
  Target,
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
import AddTransactionTab from './components/AddTransactionTab';
import RecurringTab from './components/RecurringTab';
import GoalsDebtsView from './components/GoalsDebtsView';
import SearchAndCategoryModals from './components/SearchAndCategoryModals';
import AppModals from './components/AppModals';

const SCHEDULE_GROUP_DEFS = [
  { key: 'salary', title: 'Gaji & Pemasukan Rutin', doneLabel: 'Masuk' },
  { key: 'paylater', title: 'Paylater & Pinjol', doneLabel: 'Lunas' },
  { key: 'credit_card', title: 'Kartu Kredit (CC)', doneLabel: 'Lunas' },
  { key: 'fixed_bill', title: 'Tagihan Wajib & Rumah Tangga', doneLabel: 'Lunas' },
  { key: 'family_debt', title: 'Keluarga, Utang & Arisan', doneLabel: 'Lunas' },
  { key: 'savings_edu', title: 'Tabungan & Pendidikan', doneLabel: 'Lunas' },
];

function resolveGroupKey(item) {
  if (item.item_type === 'salary') return 'salary';
  if (item.checklist_group && SCHEDULE_GROUP_DEFS.some((g) => g.key === item.checklist_group)) {
    return item.checklist_group;
  }
  return item.item_type === 'installment' ? 'paylater' : 'fixed_bill';
}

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
  const [spendingTags, setSpendingTags] = useState([]);
  const [recurringItems, setRecurringItems] = useState([]);
  const [recurringSkips, setRecurringSkips] = useState([]);
  const [recurringPriorities, setRecurringPriorities] = useState([]);
  const [transactions, setTransactions] = useState([]);
  const [prevMonthTx, setPrevMonthTx] = useState([]);
  const [savingsGoals, setSavingsGoals] = useState([]);
  const [debts, setDebts] = useState([]);
  const [quickPresets, setQuickPresets] = useState([]);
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

  const prevDateObj = new Date(selectedYear, selectedMonthIndex - 1, 1);
  const prevMonthLabel = formatMonthLabel(
    toPeriodMonth(prevDateObj.getFullYear(), prevDateObj.getMonth())
  ).split(' ')[0];

  // Navigasi, Dark Mode & UI
  const [activeTab, setActiveTab] = useState('home');
  const [planSubTab, setPlanSubTab] = useState('forecast');
  const [hideBalance, setHideBalance] = useState(false);
  const [darkMode, setDarkMode] = useState(() => localStorage.getItem('dark_mode') === 'true');
  const [toast, setToast] = useState({ message: '', type: 'success' });
  const [copiedCode, setCopiedCode] = useState(false);
  const [deferredPrompt, setDeferredPrompt] = useState(null);

  // Modal Pencarian, Kategori Custom & Daftar Orang ("Untuk Siapa")
  const [searchOpen, setSearchOpen] = useState(false);
  const [categorySheetOpen, setCategorySheetOpen] = useState(false);
  const [tagSheetOpen, setTagSheetOpen] = useState(false);

  // Grouping & Filter Beranda
  const [openScheduleGroups, setOpenScheduleGroups] = useState({
    salary: false,
    paylater: false,
    credit_card: false,
    fixed_bill: false,
    family_debt: false,
    savings_edu: false,
  });
  const [insightMode, setInsightMode] = useState('chart');
  const [tagFilter, setTagFilter] = useState('all');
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
  const [editTxTagId, setEditTxTagId] = useState('');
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
  const [txTagId, setTxTagId] = useState('');
  const [txNote, setTxNote] = useState('');
  const [savingTx, setSavingTx] = useState(false);

  // Konfirmasi Bayar / Terima Satuan
  const [confirmItem, setConfirmItem] = useState(null);
  const [confirmAmount, setConfirmAmount] = useState('');
  const [confirmDate, setConfirmDate] = useState(getTodayString());
  const [confirmWalletId, setConfirmWalletId] = useState('');
  const [confirmNote, setConfirmNote] = useState('');
  const [savingConfirm, setSavingConfirm] = useState(false);

  // Konfirmasi Bayar Sekaligus (Induk Paylater / Pinjol)
  const [confirmBatchProvider, setConfirmBatchProvider] = useState(null);
  const [confirmBatchDate, setConfirmBatchDate] = useState(getTodayString());
  const [confirmBatchWalletId, setConfirmBatchWalletId] = useState('');
  const [confirmBatchNote, setConfirmBatchNote] = useState('');
  const [savingConfirmBatch, setSavingConfirmBatch] = useState(false);

  // Form Edit Rutin
  const [editingRec, setEditingRec] = useState(null);
  const [editRecGroup, setEditRecGroup] = useState('paylater');
  const [editRecType, setEditRecType] = useState('installment');
  const [editRecProvider, setEditRecProvider] = useState('');
  const [editRecName, setEditRecName] = useState('');
  const [editRecAmount, setEditRecAmount] = useState('');
  const [editRecDueDay, setEditRecDueDay] = useState('5');
  const [editRecStartMonth, setEditRecStartMonth] = useState(getCurrentMonthInput());
  const [editRecTenor, setEditRecTenor] = useState('6');
  const [editRecWalletId, setEditRecWalletId] = useState('');
  const [editRecCategoryId, setEditRecCategoryId] = useState('');
  const [editRecTagId, setEditRecTagId] = useState('');
  const [editRecSourceNote, setEditRecSourceNote] = useState('');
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

  useEffect(() => {
    document.documentElement.classList.toggle('dark', darkMode);
    localStorage.setItem('dark_mode', String(darkMode));
    const metaTheme = document.querySelector('meta[name="theme-color"]');
    if (metaTheme) metaTheme.setAttribute('content', darkMode ? '#020617' : '#0f172a');
  }, [darkMode]);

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

  function openGoalsTab() {
    setPlanSubTab('goals');
    setActiveTab('forecast');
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
      const monthEnd = `${targetYear}-${String(targetMonthIdx + 1).padStart(2, '0')}-${String(
        lastDay
      ).padStart(2, '0')}`;

      const prevDate = new Date(targetYear, targetMonthIdx - 1, 1);
      const prevStart = toPeriodMonth(prevDate.getFullYear(), prevDate.getMonth());
      const prevLastDay = new Date(prevDate.getFullYear(), prevDate.getMonth() + 1, 0).getDate();
      const prevEnd = `${prevDate.getFullYear()}-${String(prevDate.getMonth() + 1).padStart(
        2,
        '0'
      )}-${String(prevLastDay).padStart(2, '0')}`;

      const [
        famRes,
        memRpcRes,
        walRes,
        catRes,
        tagRes,
        recRes,
        skipRes,
        prioRes,
        txRes,
        prevTxRes,
        goalRes,
        debtRes,
        presetRes,
      ] = await Promise.all([
        supabase.from('families').select('*').eq('id', prof.family_id).single(),
        supabase.rpc('get_family_members'),
        supabase.from('wallets').select('*').order('created_at', { ascending: true }),
        supabase.from('categories').select('*').order('name', { ascending: true }),
        supabase
          .from('spending_tags')
          .select('*')
          .order('sort_order', { ascending: true })
          .order('created_at', { ascending: true }),
        supabase.from('recurring_items').select('*').order('due_day', { ascending: true }),
        supabase.from('recurring_skips').select('*').eq('period_month', monthStart),
        supabase.from('recurring_priorities').select('*').eq('period_month', monthStart),
        supabase
          .from('transactions')
          .select('*')
          .gte('tx_date', monthStart)
          .lte('tx_date', monthEnd)
          .order('tx_date', { ascending: false })
          .order('created_at', { ascending: false }),
        supabase
          .from('transactions')
          .select('type, amount')
          .gte('tx_date', prevStart)
          .lte('tx_date', prevEnd),
        supabase.from('savings_goals').select('*').order('created_at', { ascending: true }),
        supabase.from('debts').select('*').order('created_at', { ascending: false }),
        supabase.from('quick_presets').select('*').order('created_at', { ascending: true }),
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
      const tList = tagRes.error ? [] : tagRes.data || [];
      setWallets(wList);
      setCategories(catRes.data || []);
      setSpendingTags(tList);
      setRecurringItems(recRes.data || []);
      setRecurringSkips(skipRes.error ? [] : skipRes.data || []);
      setRecurringPriorities(prioRes.error ? [] : prioRes.data || []);
      setTransactions(txRes.data || []);
      setPrevMonthTx(prevTxRes.error ? [] : prevTxRes.data || []);
      setSavingsGoals(goalRes.error ? [] : goalRes.data || []);
      setDebts(debtRes.error ? [] : debtRes.data || []);
      setQuickPresets(presetRes.error ? [] : presetRes.data || []);

      if (wList.length > 0) {
        setTxWalletId((prev) => prev || wList[0].id);
        if (wList.length > 1) {
          setTxTargetWalletId((prev) => prev || wList[1].id);
        }
      }
      if (tList.length > 0) {
        const famTag = tList.find((t) => t.name.toLowerCase() === 'keluarga') || tList[0];
        setTxTagId((prev) => prev || famTag.id);
      }
    } finally {
      setLoadingData(false);
    }
  }

  const refreshData = () => {
    if (session?.user) return loadUserAndData(session.user.id);
  };

  // ==================== COMPUTED DATA ====================
  const walletMap = useMemo(() => Object.fromEntries(wallets.map((w) => [w.id, w])), [wallets]);
  const categoryMap = useMemo(
    () => Object.fromEntries(categories.map((c) => [c.id, c])),
    [categories]
  );
  const tagMap = useMemo(
    () => Object.fromEntries(spendingTags.map((t) => [t.id, t])),
    [spendingTags]
  );
  const memberMap = useMemo(
    () => Object.fromEntries(members.map((m) => [m.id, m.display_name])),
    [members]
  );

  const defaultTagId = useMemo(
    () =>
      spendingTags.find((t) => t.name.toLowerCase() === 'keluarga')?.id ||
      spendingTags[0]?.id ||
      '',
    [spendingTags]
  );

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

  const prevMonthSummary = useMemo(() => {
    let income = 0;
    let expense = 0;
    for (const t of prevMonthTx) {
      if (t.type === 'income') income += Number(t.amount);
      if (t.type === 'expense') expense += Number(t.amount);
    }
    return { income, expense };
  }, [prevMonthTx]);

  const spendingByTag = useMemo(() => {
    const map = {};
    for (const tx of transactions) {
      if (tx.type !== 'expense' || !tx.tag_id) continue;
      map[tx.tag_id] = (map[tx.tag_id] || 0) + Number(tx.amount || 0);
    }
    return map;
  }, [transactions]);

  const savingsSummary = useMemo(() => {
    const totalSaved = savingsGoals.reduce((sum, g) => sum + Number(g.current_amount || 0), 0);
    return { count: savingsGoals.length, totalSaved };
  }, [savingsGoals]);

  const debtSummary = useMemo(() => {
    let activeCount = 0;
    let receivable = 0;
    let payable = 0;
    for (const d of debts) {
      if (d.is_settled) continue;
      activeCount += 1;
      const rem = Math.max(0, Number(d.amount || 0) - Number(d.paid_amount || 0));
      if (d.debt_type === 'receivable') receivable += rem;
      else payable += rem;
    }
    return { activeCount, receivable, payable };
  }, [debts]);

  const selectedMonthSchedule = useMemo(() => {
    const paidIds = new Set(
      transactions
        .filter((t) => t.recurring_item_id && t.period_month === selectedPeriodMonth)
        .map((t) => t.recurring_item_id)
    );
    const skipMap = Object.fromEntries(recurringSkips.map((s) => [s.recurring_item_id, s]));
    const prioMap = Object.fromEntries(recurringPriorities.map((p) => [p.recurring_item_id, p]));

    return recurringItems
      .map((item) => {
        const status = getItemStatusForMonth(item, selectedPeriodMonth);
        if (!status) return null;
        const isDone = paidIds.has(item.id);
        const skipRecord = skipMap[item.id] || null;
        const isSkipped = !isDone && Boolean(skipRecord);
        const priorityRecord = prioMap[item.id] || null;
        const isSoon = !isDone && !isSkipped && Boolean(priorityRecord);
        const isOverdue =
          !isDone &&
          !isSkipped &&
          item.item_type !== 'salary' &&
          isCurrentRealMonth &&
          realDay > Number(item.due_day || 31);

        return {
          ...item,
          groupKey: resolveGroupKey(item),
          status,
          isDone,
          isSkipped,
          skipRecord,
          isSoon,
          priorityRecord,
          isOverdue,
        };
      })
      .filter(Boolean);
  }, [
    recurringItems,
    transactions,
    recurringSkips,
    recurringPriorities,
    selectedPeriodMonth,
    isCurrentRealMonth,
    realDay,
  ]);

  const groupedSchedule = useMemo(() => {
    const sortItems = (arr) =>
      [...arr].sort((a, b) => {
        const aSettled = a.isDone || a.isSkipped ? 1 : 0;
        const bSettled = b.isDone || b.isSkipped ? 1 : 0;
        if (aSettled !== bSettled) return aSettled - bSettled;
        const aSoon = a.isSoon ? 1 : 0;
        const bSoon = b.isSoon ? 1 : 0;
        if (aSoon !== bSoon) return bSoon - aSoon;
        return Number(a.due_day || 1) - Number(b.due_day || 1);
      });

    return SCHEDULE_GROUP_DEFS.map((def) => {
      const items = sortItems(selectedMonthSchedule.filter((i) => i.groupKey === def.key));
      const settledCount = items.filter((i) => i.isDone || i.isSkipped).length;
      const unpaidAmount = items
        .filter((i) => !i.isDone && !i.isSkipped)
        .reduce((sum, i) => sum + Number(i.amount || 0), 0);

      let providers = null;
      if (def.key === 'paylater' && items.length > 0) {
        const pMap = {};
        for (const it of items) {
          const pName = it.provider_name?.trim() || 'Lainnya';
          if (!pMap[pName]) pMap[pName] = { provider: pName, items: [] };
          pMap[pName].items.push(it);
        }

        providers = Object.values(pMap)
          .map((p) => {
            const sortedSub = sortItems(p.items);
            const unpaidItems = sortedSub.filter((i) => !i.isDone && !i.isSkipped);
            const pSettled = sortedSub.length - unpaidItems.length;
            return {
              provider: p.provider,
              items: sortedSub,
              unpaidItems,
              settledCount: pSettled,
              allSettled: unpaidItems.length === 0,
              hasSoon: unpaidItems.some((i) => i.isSoon),
              totalAmount: sortedSub.reduce((s, i) => s + Number(i.amount || 0), 0),
              unpaidAmount: unpaidItems.reduce((s, i) => s + Number(i.amount || 0), 0),
            };
          })
          .sort((a, b) => {
            if (a.allSettled !== b.allSettled) return a.allSettled ? 1 : -1;
            if (a.hasSoon !== b.hasSoon) return a.hasSoon ? -1 : 1;
            if (b.unpaidAmount !== a.unpaidAmount) return b.unpaidAmount - a.unpaidAmount;
            return b.totalAmount - a.totalAmount;
          });
      }

      return { ...def, items, settledCount, unpaidAmount, providers };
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
      const cat = categoryMap[tx.category_id];
      if (!map[key]) {
        map[key] = {
          id: key,
          name: cat?.name || 'Lainnya',
          icon: cat?.icon || '',
          budget: Number(cat?.monthly_budget || 0),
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
        icon: '',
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
    return transactions.filter((t) => {
      if (txFilter !== 'all' && t.type !== txFilter) return false;
      if (tagFilter !== 'all' && t.tag_id !== tagFilter) return false;
      return true;
    });
  }, [transactions, txFilter, tagFilter]);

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
          icon: tx.type === 'transfer' ? '' : cat?.icon || '',
          name:
            tx.type === 'transfer'
              ? 'Pindah Saldo'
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
      await refreshData();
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
      await refreshData();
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
      await refreshData();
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
      await refreshData();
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
          await refreshData();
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
    await refreshData();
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
          await refreshData();
          showToast('Dompet berhasil dihapus');
        }
      },
    });
  }

  async function handleAddTransaction(e, opts = {}) {
    e.preventDefault();
    const amountNum = parseInputRibuan(txAmount);
    if (!amountNum || amountNum <= 0) return showToast('Masukkan nominal yang valid', 'error');
    if (!txWalletId) return showToast('Pilih dompet terlebih dahulu', 'error');

    const finalType = opts.isCashWithdrawal ? 'expense' : txType;
    if (finalType === 'transfer' && (!txTargetWalletId || txWalletId === txTargetWalletId)) {
      return showToast('Dompet asal dan tujuan harus berbeda', 'error');
    }

    const finalCategoryId = opts.isCashWithdrawal
      ? opts.cashCategoryId || txCategoryId || null
      : finalType === 'transfer'
      ? null
      : txCategoryId || null;

    const finalNote = opts.isCashWithdrawal
      ? txNote.trim() || 'Ambil Uang Cash'
      : txNote.trim() || null;

    setSavingTx(true);
    try {
      const { error } = await supabase.from('transactions').insert({
        family_id: profile.family_id,
        tx_date: txDate,
        type: finalType,
        amount: amountNum,
        wallet_id: txWalletId,
        target_wallet_id: finalType === 'transfer' ? txTargetWalletId : null,
        category_id: finalCategoryId,
        tag_id: finalType === 'transfer' ? null : txTagId || defaultTagId || null,
        note: finalNote,
        created_by: profile.id,
      });
      if (error) throw error;

      setTxAmount('');
      setTxNote('');
      setTxCategoryId('');
      await refreshData();
      showToast(
        opts.isCashWithdrawal
          ? 'Ambil Uang Cash dicatat & saldo terupdate'
          : 'Transaksi tersimpan & saldo terupdate'
      );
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
    setEditTxTagId(tx.tag_id || '');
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
          tag_id: editTxType === 'transfer' ? null : editTxTagId || null,
          note: editTxNote.trim() || null,
        })
        .eq('id', editingTx.id);

      if (error) throw error;

      setEditingTx(null);
      await refreshData();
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
        await refreshData();
        showToast('Transaksi dihapus & saldo dikembalikan');
      },
    });
  }

  async function handleToggleSoon(item) {
    if (!item || !profile) return;
    if (item.isSoon && item.priorityRecord) {
      const { error } = await supabase
        .from('recurring_priorities')
        .delete()
        .eq('id', item.priorityRecord.id);
      if (error) return showToast('Gagal menghapus tanda Segera', 'error');
      await refreshData();
      showToast(`Tanda Segera pada "${item.name}" dilepas`);
    } else {
      const { error } = await supabase.from('recurring_priorities').insert({
        family_id: profile.family_id,
        recurring_item_id: item.id,
        period_month: selectedPeriodMonth,
      });
      if (error) return showToast('Gagal menandai Segera', 'error');
      await refreshData();
      showToast(`"${item.name}" ditandai 🔜 Segera`);
    }
  }

  function openConfirmRecurringSheet(item) {
    const rounded = Math.round(Number(item.amount || 0));
    setConfirmItem(item);
    setConfirmAmount(rounded > 0 ? String(rounded) : '');
    setConfirmDate(getDefaultDateForPeriod(selectedYear, selectedMonthIndex, item.due_day));
    setConfirmWalletId(item.default_wallet_id || wallets[0]?.id || '');
    setConfirmNote('');
  }

  async function handleConfirmRecurring(e) {
    e.preventDefault();
    if (!confirmItem) return;
    const amt = parseInputRibuan(confirmAmount);
    if (!amt || amt <= 0) return showToast('Masukkan nominal yang valid', 'error');

    const isSalary = confirmItem.item_type === 'salary';
    const autoCategory = categories.find((c) =>
      isSalary
        ? c.name.toLowerCase().includes('gaji')
        : confirmItem.groupKey === 'paylater'
        ? c.name.toLowerCase().includes('paylater')
        : confirmItem.groupKey === 'credit_card'
        ? c.name.toLowerCase().includes('kartu kredit')
        : c.name.toLowerCase().includes('tagihan')
    );

    const prefix = confirmItem.provider_name ? `${confirmItem.provider_name} — ` : '';
    const baseNote = `${prefix}${confirmItem.name} (${confirmItem.status.label})`;
    const finalNote = confirmNote.trim() ? `${baseNote} • ${confirmNote.trim()}` : baseNote;

    setSavingConfirm(true);
    try {
      const { error } = await supabase.from('transactions').insert({
        family_id: profile.family_id,
        tx_date: confirmDate || getTodayString(),
        type: isSalary ? 'income' : 'expense',
        amount: amt,
        wallet_id: confirmWalletId || wallets[0]?.id,
        category_id: confirmItem.category_id || autoCategory?.id || null,
        tag_id: confirmItem.tag_id || defaultTagId || null,
        recurring_item_id: confirmItem.id,
        period_month: selectedPeriodMonth,
        note: finalNote,
        created_by: profile.id,
      });
      if (error) throw error;

      // Hapus tanda 🔜 Segera otomatis saat sudah dibayar
      if (confirmItem.priorityRecord) {
        await supabase
          .from('recurring_priorities')
          .delete()
          .eq('id', confirmItem.priorityRecord.id);
      }

      setConfirmItem(null);
      await refreshData();
      showToast(isSalary ? 'Gaji bulan ini dicatat!' : '✅ Pembayaran berhasil dicatat!');
    } catch (err) {
      showToast(err.message || 'Gagal mencatat pembayaran', 'error');
    } finally {
      setSavingConfirm(false);
    }
  }

  function openConfirmBatchProviderSheet(prov) {
    const firstItem = prov.unpaidItems[0];
    setConfirmBatchProvider(prov);
    setConfirmBatchDate(
      getDefaultDateForPeriod(selectedYear, selectedMonthIndex, firstItem?.due_day || 5)
    );
    setConfirmBatchWalletId(firstItem?.default_wallet_id || wallets[0]?.id || '');
    setConfirmBatchNote('');
  }

  async function handleConfirmBatchProvider(e) {
    e.preventDefault();
    if (!confirmBatchProvider || confirmBatchProvider.unpaidItems.length === 0) return;

    const chosenWallet = confirmBatchWalletId || wallets[0]?.id;
    if (!chosenWallet) return showToast('Pilih dompet pembayaran terlebih dahulu', 'error');

    const fallbackCat = categories.find((c) => c.name.toLowerCase().includes('paylater'));
    const extraNote = confirmBatchNote.trim();

    const rows = confirmBatchProvider.unpaidItems
      .filter((it) => Number(it.amount || 0) > 0)
      .map((it) => {
        const base = `${confirmBatchProvider.provider} — ${it.name} (${it.status.label})`;
        return {
          family_id: profile.family_id,
          tx_date: confirmBatchDate || getTodayString(),
          type: 'expense',
          amount: Number(it.amount),
          wallet_id: chosenWallet,
          category_id: it.category_id || fallbackCat?.id || null,
          tag_id: it.tag_id || defaultTagId || null,
          recurring_item_id: it.id,
          period_month: selectedPeriodMonth,
          note: extraNote ? `${base} • ${extraNote}` : base,
          created_by: profile.id,
        };
      });

    if (rows.length === 0) {
      return showToast('Nominal sub-cicilan masih Rp 0, bayar satuan untuk mengisi nominal', 'error');
    }

    setSavingConfirmBatch(true);
    try {
      const { error } = await supabase.from('transactions').insert(rows);
      if (error) throw error;

      const prioIds = confirmBatchProvider.unpaidItems
        .filter((it) => it.priorityRecord)
        .map((it) => it.priorityRecord.id);
      if (prioIds.length > 0) {
        await supabase.from('recurring_priorities').delete().in('id', prioIds);
      }

      setConfirmBatchProvider(null);
      await refreshData();
      showToast(
        `✅ ${confirmBatchProvider.provider} (${rows.length} rincian) lunas dicatat!`
      );
    } catch (err) {
      showToast(err.message || 'Gagal mencatat pelunasan sekaligus', 'error');
    } finally {
      setSavingConfirmBatch(false);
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
      if (item.priorityRecord) {
        await supabase.from('recurring_priorities').delete().eq('id', item.priorityRecord.id);
      }
      setConfirmItem(null);
      await refreshData();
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
    await refreshData();
    showToast('Jadwal bulan ini diaktifkan kembali');
  }

  function openEditRecurringSheet(item) {
    const gKey = resolveGroupKey(item);
    const rounded = Math.round(Number(item.amount || 0));
    setEditingRec(item);
    setEditRecGroup(gKey);
    setEditRecType(item.item_type);
    setEditRecProvider(item.provider_name || '');
    setEditRecName(item.name || '');
    setEditRecAmount(rounded > 0 ? String(rounded) : '');
    setEditRecDueDay(String(item.due_day || 5));
    setEditRecStartMonth((item.start_month || selectedPeriodMonth).slice(0, 7));
    setEditRecTenor(String(item.total_tenor || 6));
    setEditRecWalletId(item.default_wallet_id || wallets[0]?.id || '');
    setEditRecCategoryId(item.category_id || '');
    setEditRecTagId(item.tag_id || defaultTagId || '');
    setEditRecSourceNote(item.source_note || '');
  }

  async function handleUpdateRecurring(e) {
    e.preventDefault();
    if (!editingRec) return;
    if (!editRecName.trim()) return showToast('Nama item tidak boleh kosong', 'error');

    const amt = parseInputRibuan(editRecAmount);
    const finalType = editRecGroup === 'salary' ? 'salary' : editRecType;

    setSavingEditRec(true);
    try {
      const payload = {
        name: editRecName.trim(),
        item_type: finalType,
        checklist_group: editRecGroup,
        provider_name:
          editRecGroup === 'paylater' && editRecProvider.trim() ? editRecProvider.trim() : null,
        amount: amt,
        due_day: Math.min(31, Math.max(1, Number(editRecDueDay) || 1)),
        default_wallet_id: editRecWalletId || wallets[0]?.id || null,
        category_id: editRecCategoryId || null,
        tag_id: editRecTagId || null,
        source_note: editRecSourceNote.trim() || null,
        start_month: `${editRecStartMonth}-01`,
        total_tenor: finalType === 'installment' ? Math.max(1, Number(editRecTenor) || 1) : null,
      };

      const { error } = await supabase
        .from('recurring_items')
        .update(payload)
        .eq('id', editingRec.id);
      if (error) throw error;

      setEditingRec(null);
      await refreshData();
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
      message: 'Aturan ini akan dihapus dari checklist bulanan dan proyeksi ke depan.',
      confirmText: 'Ya, Hapus',
      tone: 'danger',
      onConfirm: async () => {
        const { error } = await supabase.from('recurring_items').delete().eq('id', item.id);
        if (error) return showToast('Gagal menghapus item rutin', 'error');
        await refreshData();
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
                placeholder="Contoh: daddy / mommy"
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
                placeholder="Contoh: Daddy / Mommy"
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

        {/* Header Saldo + Aksi Cepat + Dana Aman */}
        <header className="relative overflow-hidden bg-gradient-to-br from-slate-900 via-[#131d36] to-[#0f2928] text-white px-5 pt-5 pb-6 rounded-b-[32px] shadow-lg shadow-slate-900/15">
          <div className="absolute -top-12 -right-10 w-40 h-40 rounded-full bg-emerald-400/15 blur-2xl pointer-events-none" />
          <div className="absolute -bottom-16 -left-10 w-40 h-40 rounded-full bg-blue-500/15 blur-2xl pointer-events-none" />

          <div className="relative flex items-start justify-between gap-2">
            <div className="min-w-0">
              <p className="text-[11px] font-medium text-slate-300 flex items-center gap-1.5 truncate">
                <span className="w-2 h-2 rounded-full bg-emerald-400 inline-block shrink-0" />
                <span className="truncate">
                  {family?.name || 'Keuangan Keluarga'} • {profile.display_name}
                </span>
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

            <div className="flex items-center gap-1.5 shrink-0">
              <button
                type="button"
                onClick={() => setSearchOpen(true)}
                className="p-2 rounded-2xl bg-white/10 hover:bg-white/20 border border-white/10 text-white active:scale-95 transition"
                aria-label="Cari transaksi lintas bulan"
                title="Cari transaksi"
              >
                <Search className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => setDarkMode((prev) => !prev)}
                className="p-2 rounded-2xl bg-white/10 hover:bg-white/20 border border-white/10 text-white active:scale-95 transition"
                aria-label="Ganti tema terang/gelap"
                title={darkMode ? 'Mode Terang' : 'Mode Gelap'}
              >
                {darkMode ? (
                  <Sun className="w-4 h-4 text-amber-300" />
                ) : (
                  <Moon className="w-4 h-4 text-slate-200" />
                )}
              </button>
              <button
                type="button"
                onClick={() => setInviteSheetOpen(true)}
                className="p-2 rounded-2xl bg-white/10 hover:bg-white/20 border border-white/10 text-emerald-300 active:scale-95 transition"
                aria-label="Undang pasangan"
                title="Undang pasangan"
              >
                <Users className="w-4 h-4" />
              </button>
            </div>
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
              monthSummary={monthSummary}
              prevMonthSummary={prevMonthSummary}
              prevMonthLabel={prevMonthLabel}
              savingsSummary={savingsSummary}
              debtSummary={debtSummary}
              openGoalsTab={openGoalsTab}
              openSearchModal={() => setSearchOpen(true)}
              wallets={wallets}
              hideBalance={hideBalance}
              openNewWalletSheet={openNewWalletSheet}
              openEditWalletSheet={openEditWalletSheet}
              selectedMonthSchedule={selectedMonthSchedule}
              groupedSchedule={groupedSchedule}
              openScheduleGroups={openScheduleGroups}
              setOpenScheduleGroups={setOpenScheduleGroups}
              openConfirmRecurringSheet={openConfirmRecurringSheet}
              openConfirmBatchProviderSheet={openConfirmBatchProviderSheet}
              handleToggleSoon={handleToggleSoon}
              handleUnskipRecurring={handleUnskipRecurring}
              setActiveTab={setActiveTab}
              spendingTags={spendingTags}
              tagMap={tagMap}
              spendingByTag={spendingByTag}
              tagFilter={tagFilter}
              setTagFilter={setTagFilter}
              openTagManagerSheet={() => setTagSheetOpen(true)}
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

          {/* TAB 2 (TENGAH +): CATAT CEPAT, AMBIL CASH & PINTASAN 1-KLIK */}
          {activeTab === 'add' && (
            <AddTransactionTab
              profile={profile}
              wallets={wallets}
              categories={categories}
              quickPresets={quickPresets}
              spendingTags={spendingTags}
              tagMap={tagMap}
              txType={txType}
              setTxType={setTxType}
              txAmount={txAmount}
              setTxAmount={setTxAmount}
              txDate={txDate}
              setTxDate={setTxDate}
              txWalletId={txWalletId}
              setTxWalletId={setTxWalletId}
              txTargetWalletId={txTargetWalletId}
              setTxTargetWalletId={setTxTargetWalletId}
              txCategoryId={txCategoryId}
              setTxCategoryId={setTxCategoryId}
              txTagId={txTagId}
              setTxTagId={setTxTagId}
              txNote={txNote}
              setTxNote={setTxNote}
              savingTx={savingTx}
              handleAddTransaction={handleAddTransaction}
              openCategorySheet={() => setCategorySheetOpen(true)}
              openTagManagerSheet={() => setTagSheetOpen(true)}
              onRefresh={refreshData}
              showToast={showToast}
              setDialog={setDialog}
            />
          )}

          {/* TAB 3: RUTIN, PAYLATER/PINJOL, CC & TAGIHAN (6 GRUP) */}
          {activeTab === 'recurring' && (
            <RecurringTab
              profile={profile}
              recurringItems={recurringItems}
              wallets={wallets}
              walletMap={walletMap}
              categories={categories}
              spendingTags={spendingTags}
              tagMap={tagMap}
              realYear={realYear}
              realMonthIndex={realMonthIndex}
              onRefresh={refreshData}
              showToast={showToast}
              openEditRecurringSheet={openEditRecurringSheet}
              requestDeleteRecurring={requestDeleteRecurring}
            />
          )}

          {/* TAB 4: RENCANA (PROYEKSI 12 BULAN + TABUNGAN & UTANG/PIUTANG) */}
          {activeTab === 'forecast' && (
            <div className="space-y-4 animate-fade">
              <div className="grid grid-cols-2 gap-1.5 bg-white p-1.5 rounded-2xl border border-slate-200/70 shadow-sm text-xs font-bold">
                <button
                  type="button"
                  onClick={() => setPlanSubTab('forecast')}
                  className={`py-2.5 rounded-xl flex items-center justify-center gap-1.5 transition ${
                    planSubTab === 'forecast'
                      ? 'bg-slate-900 text-white shadow-sm'
                      : 'text-slate-500'
                  }`}
                >
                  <TrendingUp className="w-3.5 h-3.5" /> Proyeksi 12 Bln
                </button>
                <button
                  type="button"
                  onClick={() => setPlanSubTab('goals')}
                  className={`py-2.5 rounded-xl flex items-center justify-center gap-1.5 transition ${
                    planSubTab === 'goals' ? 'bg-slate-900 text-white shadow-sm' : 'text-slate-500'
                  }`}
                >
                  <Target className="w-3.5 h-3.5" /> Tabungan & Utang
                </button>
              </div>

              {planSubTab === 'goals' ? (
                <GoalsDebtsView
                  profile={profile}
                  wallets={wallets}
                  savingsGoals={savingsGoals}
                  debts={debts}
                  hideBalance={hideBalance}
                  onRefresh={refreshData}
                  showToast={showToast}
                  setDialog={setDialog}
                />
              ) : (
                <section className="space-y-3">
                  <div className="bg-white p-5 rounded-3xl border border-slate-200/70 shadow-sm">
                    <h2 className="text-base font-extrabold text-slate-900">Proyeksi 12 Bulan</h2>
                    <p className="text-[11px] text-slate-500 mt-0.5">
                      Perkiraan otomatis total pemasukan, pengeluaran rutin, dan cicilan sampai lunas.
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
                              <p className="text-emerald-700/70 font-medium">Pemasukan</p>
                              <p className="font-extrabold text-emerald-700 mt-0.5 truncate">
                                {formatRupiah(m.totalSalary)}
                              </p>
                            </div>
                            <div className="bg-rose-50/70 rounded-2xl p-2.5">
                              <p className="text-rose-700/70 font-medium">Pengeluaran</p>
                              <p className="font-extrabold text-rose-600 mt-0.5 truncate">
                                {formatRupiah(m.totalCommitment)}
                              </p>
                            </div>
                            <div className="bg-slate-100/80 rounded-2xl p-2.5">
                              <p className="text-slate-500 font-medium">
                                {estDaily > 0 ? 'Sisa Bersih' : 'Sisa Uang'}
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
                                    <span className="font-bold text-slate-800">
                                      {it.provider_name ? `${it.provider_name} — ` : ''}
                                      {it.name}
                                    </span>
                                    <span className="text-slate-500 ml-1.5">
                                      ({it.status.label})
                                    </span>
                                  </div>
                                  <span
                                    className={`font-extrabold shrink-0 ${
                                      it.item_type === 'salary'
                                        ? 'text-emerald-600'
                                        : 'text-rose-600'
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
            </div>
          )}

          {/* TAB 5: KELUARGA, PENGATURAN & MODE GELAP */}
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

              <div className="bg-white p-4 rounded-3xl border border-slate-200/70 shadow-sm space-y-1.5">
                <button
                  type="button"
                  onClick={() => setDarkMode((prev) => !prev)}
                  className="w-full p-3 rounded-2xl hover:bg-slate-50 flex items-center justify-between text-xs font-bold text-slate-700 transition"
                >
                  <span className="flex items-center gap-2.5">
                    {darkMode ? (
                      <Sun className="w-4 h-4 text-amber-500" />
                    ) : (
                      <Moon className="w-4 h-4 text-slate-400" />
                    )}
                    Mode Gelap (Dark Mode)
                  </span>
                  <span
                    className={`text-[10px] font-bold px-2.5 py-1 rounded-full ${
                      darkMode ? 'bg-emerald-50 text-emerald-700' : 'bg-slate-100 text-slate-500'
                    }`}
                  >
                    {darkMode ? 'Aktif' : 'Nonaktif'}
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => setTagSheetOpen(true)}
                  className="w-full p-3 rounded-2xl hover:bg-slate-50 flex items-center justify-between text-xs font-bold text-slate-700 transition"
                >
                  <span className="flex items-center gap-2.5">
                    <Users className="w-4 h-4 text-slate-400" /> Kelola Daftar "Untuk Siapa" (Orang)
                  </span>
                  <ChevronRight className="w-4 h-4 text-slate-400" />
                </button>

                <button
                  type="button"
                  onClick={() => setCategorySheetOpen(true)}
                  className="w-full p-3 rounded-2xl hover:bg-slate-50 flex items-center justify-between text-xs font-bold text-slate-700 transition"
                >
                  <span className="flex items-center gap-2.5">
                    <Tag className="w-4 h-4 text-slate-400" /> Kelola Kategori Custom (Emoji)
                  </span>
                  <ChevronRight className="w-4 h-4 text-slate-400" />
                </button>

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

        {/* MODAL PENCARIAN LINTAS BULAN, KATEGORI CUSTOM & DAFTAR ORANG */}
        <SearchAndCategoryModals
          profile={profile}
          categories={categories}
          spendingTags={spendingTags}
          walletMap={walletMap}
          categoryMap={categoryMap}
          tagMap={tagMap}
          memberMap={memberMap}
          searchOpen={searchOpen}
          setSearchOpen={setSearchOpen}
          openEditTxSheet={openEditTxSheet}
          categorySheetOpen={categorySheetOpen}
          setCategorySheetOpen={setCategorySheetOpen}
          tagSheetOpen={tagSheetOpen}
          setTagSheetOpen={setTagSheetOpen}
          onRefresh={refreshData}
          showToast={showToast}
          setDialog={setDialog}
        />

        {/* SEMUA POP-UP & BOTTOM SHEET IN-APP */}
        <AppModals
          profile={profile}
          family={family}
          wallets={wallets}
          categories={categories}
          expenseCategories={expenseCategories}
          editTxFilteredCategories={editTxFilteredCategories}
          spendingTags={spendingTags}
          tagMap={tagMap}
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
          confirmBatchProvider={confirmBatchProvider}
          setConfirmBatchProvider={setConfirmBatchProvider}
          confirmBatchDate={confirmBatchDate}
          setConfirmBatchDate={setConfirmBatchDate}
          confirmBatchWalletId={confirmBatchWalletId}
          setConfirmBatchWalletId={setConfirmBatchWalletId}
          confirmBatchNote={confirmBatchNote}
          setConfirmBatchNote={setConfirmBatchNote}
          savingConfirmBatch={savingConfirmBatch}
          handleConfirmBatchProvider={handleConfirmBatchProvider}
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
          editTxTagId={editTxTagId}
          setEditTxTagId={setEditTxTagId}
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
          editRecGroup={editRecGroup}
          setEditRecGroup={setEditRecGroup}
          editRecType={editRecType}
          setEditRecType={setEditRecType}
          editRecProvider={editRecProvider}
          setEditRecProvider={setEditRecProvider}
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
          editRecCategoryId={editRecCategoryId}
          setEditRecCategoryId={setEditRecCategoryId}
          editRecTagId={editRecTagId}
          setEditRecTagId={setEditRecTagId}
          editRecSourceNote={editRecSourceNote}
          setEditRecSourceNote={setEditRecSourceNote}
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
            { id: 'forecast', label: 'Rencana', icon: TrendingUp },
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