import { useState, useEffect, useRef } from 'react';
import type { Session } from '@supabase/supabase-js';
import type { Note, Task, Transaction, TransactionBucket, ReceiptScanResult } from './types';
import {
  getStoredTransactions,
  saveTransactionsToStorage,
  getStoredTasks,
  saveTasksToStorage,
  getStoredNotes,
  saveNotesToStorage,
  getGeminiApiKey,
} from './utils/storage';
import { getStoredTheme, applyTheme, ThemeMode } from './utils/theme';
import { Header } from './components/Header';
import { AuthScreen } from './components/AuthScreen';
import { SummaryCards } from './components/SummaryCards';
import { ChartsSection } from './components/ChartsSection';
import { TransactionList } from './components/TransactionList';
import { FinancialCalendar } from './components/FinancialCalendar';
import { MonthlyStats } from './components/MonthlyStats';
import { MobileTabBar } from './components/MobileTabBar';
import { ReceiptScannerModal } from './components/ReceiptScannerModal';
import { TransactionModal } from './components/TransactionModal';
import { ReceiptPreviewModal } from './components/ReceiptPreviewModal';
import { ExportModal } from './components/ExportModal';
import { SettingsModal } from './components/SettingsModal';
import { AIAssistant } from './components/AIAssistant';
import { TransferModal } from './components/TransferModal';
import { WeeklyFinancialRecap } from './components/WeeklyFinancialRecap';
import { MonthlyExpenseChart } from './components/MonthlyExpenseChart';
import type { TransferRequest } from './components/TransferModal';
import type { AdvisorPersona } from './utils/aiAssistant';
import {
  getSupabaseClient,
  fetchUserTransactionsFromSupabase,
  saveTransactionToSupabase,
  saveTransactionToSupabaseWithDetails,
  deleteTransactionFromSupabase,
  deleteTransactionsFromSupabaseWithDetails,
  syncAllLocalToSupabase,
  fetchUserTasksFromSupabase,
  saveTaskToSupabase,
  deleteTaskFromSupabase,
  syncAllLocalTasksToSupabase,
  fetchUserNotesFromSupabase,
  saveNoteToSupabase,
  deleteNoteFromSupabase,
  syncAllLocalNotesToSupabase,
} from './utils/supabase';
import { Camera, Download, Sparkles, LayoutDashboard, Calendar as CalendarIcon, BarChart3, ClipboardList, Music2, ArrowLeftRight, ReceiptText, MessageCircle, Settings, LogOut } from 'lucide-react';
import { TasksNotes } from './components/TasksNotes';
import { MusicPlayer } from './components/MusicPlayer';
import { isTransactionLocked } from './utils/transactions';
import { formatRupiah, getCurrentTimeString, getTodayDateString } from './utils/formatters';

function prepareTransactionForSave(transaction: Transaction): Transaction {
  const bucketType = transaction.bucket_type || 'OPERATIONAL';
  return {
    ...transaction,
    bucket_type: bucketType,
    is_locked: bucketType === 'INVESTMENT' || Boolean(transaction.is_locked),
    date: transaction.date || getTodayDateString(),
    time: transaction.time || getCurrentTimeString(),
    paymentMethod: transaction.paymentMethod || 'cash',
    createdAt: Number.isFinite(transaction.createdAt) ? transaction.createdAt : Date.now(),
  };
}

function mergeLocalTaskMetadata(remoteTasks: Task[], localTasks: Task[]): Task[] {
  const localTasksById = new Map(localTasks.map((task) => [task.id, task]));
  return remoteTasks.map((task) => {
    const localTask = localTasksById.get(task.id);
    return {
      ...task,
      priority: localTask?.priority ?? 'medium',
      completedAt: localTask?.completedAt,
      dueTime: localTask?.dueTime,
    };
  });
}

function mergeLocalNoteMetadata(remoteNotes: Note[], localNotes: Note[]): Note[] {
  const localNotesById = new Map(localNotes.map((note) => [note.id, note]));
  return remoteNotes.map((note) => {
    const localNote = localNotesById.get(note.id);
    return {
      ...note,
      category: localNote?.category ?? 'Pribadi',
      isPinned: localNote?.isPinned ?? false,
    };
  });
}

export function App() {
  const [session, setSession] = useState<Session | null>(null);
  const [isAuthLoading, setIsAuthLoading] = useState(true);
  const [loadedUserId, setLoadedUserId] = useState('');
  const [dataLoadError, setDataLoadError] = useState('');
  const [transactions, setTransactions] = useState<Transaction[]>([]);
  const transactionsRef = useRef<Transaction[]>([]);
  const [transactionsSource, setTransactionsSource] = useState<'supabase' | 'device'>('device');
  const [tasks, setTasks] = useState<Task[]>([]);
  const [notes, setNotes] = useState<Note[]>([]);
  const [geminiApiKey, setGeminiApiKey] = useState<string>('');
  const [activeTab, setActiveTab] = useState<'overview' | 'transactions' | 'calendar' | 'monthly' | 'planner' | 'notes' | 'music' | 'chat'>('overview');
  const [theme, setTheme] = useState<ThemeMode>(() => getStoredTheme());

  // Modals state
  const [isScannerOpen, setIsScannerOpen] = useState<boolean>(false);
  const [isTransactionModalOpen, setIsTransactionModalOpen] = useState<boolean>(false);
  const [isReceiptPreviewOpen, setIsReceiptPreviewOpen] = useState<boolean>(false);
  const [isExportOpen, setIsExportOpen] = useState<boolean>(false);
  const [isSettingsOpen, setIsSettingsOpen] = useState<boolean>(false);
  const [isAIAssistantOpen, setIsAIAssistantOpen] = useState<boolean>(false);
  const activeAdvisorPersona: AdvisorPersona = 'masacika';
  const [advisorEvaluationPrompt, setAdvisorEvaluationPrompt] = useState<string | null>(null);
  const [isTransferOpen, setIsTransferOpen] = useState<boolean>(false);

  // Selected item states
  const [editingTransaction, setEditingTransaction] = useState<Transaction | null>(null);
  const [viewingTransaction, setViewingTransaction] = useState<Transaction | null>(null);
  const [prefilledData, setPrefilledData] = useState<Partial<Transaction> | null>(null);
  const userId = session?.user.id || '';

  // Apply theme on mount and when it changes
  useEffect(() => {
    applyTheme(theme);
  }, [theme]);

  const handleToggleTheme = () => {
    setTheme((prev) => (prev === 'dark' ? 'light' : 'dark'));
  };

  // Resolve the authenticated account before loading account-scoped data.
  useEffect(() => {
    const supabase = getSupabaseClient();
    if (!supabase) {
      setIsAuthLoading(false);
      return;
    }

    let isMounted = true;
    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, nextSession) => {
      if (isMounted) {
        setSession(nextSession);
        setIsAuthLoading(false);
      }
    });
    void supabase.auth.getSession().then(({ data, error }) => {
      if (!isMounted) return;
      if (error) {
        setDataLoadError(`Sesi akun gagal dimuat: ${error.message}`);
      }
      setSession(data.session);
      setIsAuthLoading(false);
    }).catch((error: unknown) => {
      if (!isMounted) return;
      setDataLoadError(error instanceof Error ? error.message : 'Sesi akun gagal dimuat.');
      setIsAuthLoading(false);
    });

    return () => {
      isMounted = false;
      subscription.unsubscribe();
    };
  }, []);

  useEffect(() => {
    if (!userId) {
      setLoadedUserId('');
      setTransactions([]);
      transactionsRef.current = [];
      setTasks([]);
      setNotes([]);
      setTransactionsSource('device');
      setDataLoadError('');
      return;
    }

    let isCurrentAccount = true;
    const loadedTx = getStoredTransactions(userId);
    const loadedTasks = getStoredTasks(userId);
    const loadedNotes = getStoredNotes(userId);
    setTransactions(loadedTx);
    transactionsRef.current = loadedTx;
    setTasks(loadedTasks);
    setNotes(loadedNotes);
    setLoadedUserId(userId);
    setGeminiApiKey(getGeminiApiKey());
    setDataLoadError('');

    void (async () => {
      const [remoteTx, remoteTasks, remoteNotes] = await Promise.all([
        fetchUserTransactionsFromSupabase(userId),
        fetchUserTasksFromSupabase(userId),
        fetchUserNotesFromSupabase(userId),
      ]);
      if (!isCurrentAccount) return;
      if (remoteTx === null || remoteTasks === null || remoteNotes === null) {
        setDataLoadError('Sebagian data cloud belum dapat dimuat. Periksa konfigurasi tabel dan kebijakan Row Level Security Supabase.');
      }
      if (remoteTx !== null) {
        setTransactionsSource('supabase');
        const nextTransactions = remoteTx.length ? remoteTx : loadedTx;
        setTransactions(nextTransactions);
        transactionsRef.current = nextTransactions;
        saveTransactionsToStorage(nextTransactions, userId);
        if (!remoteTx.length && loadedTx.length) void syncAllLocalToSupabase(userId, loadedTx);
      }
      if (remoteTasks !== null) {
        const nextTasks = remoteTasks.length ? mergeLocalTaskMetadata(remoteTasks, loadedTasks) : loadedTasks;
        setTasks(nextTasks);
        saveTasksToStorage(nextTasks, userId);
        if (!remoteTasks.length && loadedTasks.length) void syncAllLocalTasksToSupabase(userId, loadedTasks);
      }
      if (remoteNotes !== null) {
        const nextNotes = remoteNotes.length ? mergeLocalNoteMetadata(remoteNotes, loadedNotes) : loadedNotes;
        setNotes(nextNotes);
        saveNotesToStorage(nextNotes, userId);
        if (!remoteNotes.length && loadedNotes.length) void syncAllLocalNotesToSupabase(userId, loadedNotes);
      }
    })().catch((error: unknown) => {
      if (isCurrentAccount) {
        setDataLoadError(error instanceof Error ? error.message : 'Data akun gagal dimuat.');
      }
    });

    return () => {
      isCurrentAccount = false;
    };
  }, [userId]);

  // Update storage & cloud whenever transactions change
  const updateTransactions = (newTransactions: Transaction[]) => {
    transactionsRef.current = newTransactions;
    setTransactions(newTransactions);
    if (userId) saveTransactionsToStorage(newTransactions, userId);
  };

  const updateTasks = (newTasks: Task[]) => {
    setTasks(newTasks);
    if (userId) saveTasksToStorage(newTasks, userId);
  };

  const updateNotes = (newNotes: Note[]) => {
    setNotes(newNotes);
    if (userId) saveNotesToStorage(newNotes, userId);
  };

  // Calculations
  const getBucketBalance = (bucket: TransactionBucket) => transactions.reduce((balance, transaction) => {
    if ((transaction.bucket_type || 'OPERATIONAL') !== bucket) return balance;
    return balance + (transaction.type === 'income' ? transaction.amount : -transaction.amount);
  }, 0);

  const operationalBalance = getBucketBalance('OPERATIONAL');
  const emergencyBalance = getBucketBalance('EMERGENCY');
  const investmentBalance = getBucketBalance('INVESTMENT');
  const totalNetWorth = operationalBalance + emergencyBalance + investmentBalance;

  // Handlers
  const handleOpenScanner = () => {
    setIsScannerOpen(true);
  };

  const handleScanComplete = (result: ReceiptScanResult, imageBase64: string) => {
    setPrefilledData({
      type: 'expense',
      title: result.merchantName || 'Belanja Toko',
      amount: result.totalAmount > 0 ? result.totalAmount : 0,
      category: result.detectedCategory || 'groceries',
      date: result.date,
      paymentMethod: result.paymentMethod || 'cash',
      receiptImage: imageBase64,
      items: result.items,
      notes: `Struk ${result.merchantName} dipindai otomatis`,
    });
    setEditingTransaction(null);
    setIsTransactionModalOpen(true);
  };

  const handleOpenAddManual = () => {
    setPrefilledData(null);
    setEditingTransaction(null);
    setIsTransactionModalOpen(true);
  };

  const handleAddForDate = (dateStr: string) => {
    setPrefilledData({
      date: dateStr,
      type: 'expense',
      paymentMethod: 'cash',
    });
    setEditingTransaction(null);
    setIsTransactionModalOpen(true);
  };

  const handleEditTransaction = (tx: Transaction) => {
    if (isTransactionLocked(tx)) return;
    setEditingTransaction(tx);
    setPrefilledData(tx);
    setIsTransactionModalOpen(true);
  };

  // Handlers with Supabase sync
  const handleDeleteTransaction = (id: string) => {
    if (!userId) return;
    const transaction = transactions.find((item) => item.id === id);
    if (!transaction || isTransactionLocked(transaction)) return;
    const updated = transactions.filter((t) => t.id !== id);
    updateTransactions(updated);
    void deleteTransactionFromSupabase(userId, id);
  };

  const handleSaveTransaction = (savedTx: Transaction) => {
    if (!userId) return;
    const existingTransaction = editingTransaction
      ? transactions.find((transaction) => transaction.id === editingTransaction.id)
      : undefined;
    if (existingTransaction && isTransactionLocked(existingTransaction)) return;
    if (savedTx.type === 'expense' && savedTx.bucket_type === 'INVESTMENT') return;

    const transactionToSave = prepareTransactionForSave(savedTx);
    let updated: Transaction[];
    if (editingTransaction) {
      updated = transactions.map((t) => (t.id === transactionToSave.id ? transactionToSave : t));
    } else {
      updated = [transactionToSave, ...transactions];
    }
    updateTransactions(updated);
    void saveTransactionToSupabase(userId, transactionToSave);
  };

  const handleQuickEntryTransaction = async (savedTx: Transaction) => {
    if (!userId) throw new Error('Silakan masuk kembali sebelum menyimpan transaksi.');
    const transactionToSave = prepareTransactionForSave(savedTx);
    const updated = [transactionToSave, ...transactionsRef.current.filter((transaction) => transaction.id !== transactionToSave.id)];
    updateTransactions(updated);
    const saveResult = await saveTransactionToSupabaseWithDetails(userId, transactionToSave);
    if (!saveResult.success) {
      return `Tersimpan di perangkat, tetapi gagal disinkronkan ke Supabase: ${saveResult.error || 'Penyebab tidak diketahui.'}`;
    }
  };

  const handleUndoQuickTransactions = async (transactionIds: string[]) => {
    if (!userId) throw new Error('Silakan masuk kembali sebelum membatalkan transaksi.');
    const ids = [...new Set(transactionIds)];
    if (!ids.length) return;

    const hasSupabase = Boolean(getSupabaseClient());
    if (hasSupabase) {
      const deleteResult = await deleteTransactionsFromSupabaseWithDetails(userId, ids);
      if (!deleteResult.success) {
        throw new Error(`Gagal membatalkan transaksi di Supabase: ${deleteResult.error || 'Penyebab tidak diketahui.'}`);
      }
    }

    updateTransactions(transactionsRef.current.filter((transaction) => !ids.includes(transaction.id)));
    if (!hasSupabase) {
      return 'Dibatalkan di perangkat ini; Supabase belum dikonfigurasi.';
    }
  };

  const handleTransfer = async (request: TransferRequest): Promise<string | null> => {
    if (!userId) throw new Error('Silakan masuk kembali sebelum melakukan transfer.');
    if (request.sourceBucket === request.destinationBucket) {
      throw new Error('Kantong asal dan tujuan harus berbeda.');
    }
    if (!Number.isSafeInteger(request.amount) || request.amount <= 0) {
      throw new Error('Nominal transfer harus berupa angka positif yang valid.');
    }
    if (!/^\d{4}-\d{2}-\d{2}$/.test(request.date)) {
      throw new Error('Tanggal transfer tidak valid.');
    }

    const currentTransactions = transactionsRef.current;
    const outgoingId = `${request.transferId}_out`;
    const incomingId = `${request.transferId}_in`;
    const existingOutgoing = currentTransactions.find((transaction) => transaction.id === outgoingId);
    const existingIncoming = currentTransactions.find((transaction) => transaction.id === incomingId);
    if (
      Boolean(existingOutgoing) !== Boolean(existingIncoming)
      || (existingOutgoing && (
        existingOutgoing.category !== 'transfer'
        || existingOutgoing.type !== 'expense'
        || existingOutgoing.bucket_type !== request.sourceBucket
        || existingOutgoing.amount !== request.amount
      ))
      || (existingIncoming && (
        existingIncoming.category !== 'transfer'
        || existingIncoming.type !== 'income'
        || existingIncoming.bucket_type !== request.destinationBucket
        || existingIncoming.amount !== request.amount
      ))
    ) {
      throw new Error('Pasangan transfer sebelumnya tidak lengkap. Periksa transaksi sebelum mencoba lagi.');
    }

    let outgoing: Transaction;
    let incoming: Transaction;
    if (existingOutgoing && existingIncoming) {
      outgoing = existingOutgoing;
      incoming = existingIncoming;
    } else {
      const availableBalance = currentTransactions.reduce((balance, transaction) => {
        if ((transaction.bucket_type || 'OPERATIONAL') !== request.sourceBucket) return balance;
        return balance + (transaction.type === 'income' ? transaction.amount : -transaction.amount);
      }, 0);
      if (request.amount > availableBalance) {
        throw new Error(`Saldo kantong asal tidak mencukupi. Saldo tersedia ${formatRupiah(availableBalance)}.`);
      }

      const bucketLabels: Record<TransactionBucket, string> = {
        OPERATIONAL: 'Uang Operasional',
        EMERGENCY: 'Dana Darurat',
        INVESTMENT: 'Saham/Kripto',
      };
      const createdAt = Date.now();
      const time = getCurrentTimeString();
      const transferNotes = `transfer:${request.transferId}${request.note ? ` · ${request.note}` : ''}`;
      const sharedFields = {
        amount: request.amount,
        category: 'transfer',
        date: request.date,
        time,
        notes: transferNotes,
        paymentMethod: 'bank_transfer' as const,
        createdAt,
      };

      outgoing = {
        ...sharedFields,
        id: outgoingId,
        type: 'expense',
        bucket_type: request.sourceBucket,
        is_locked: request.sourceBucket === 'INVESTMENT',
        title: `Transfer ke ${bucketLabels[request.destinationBucket]}`,
      };
      incoming = {
        ...sharedFields,
        id: incomingId,
        type: 'income',
        bucket_type: request.destinationBucket,
        is_locked: request.destinationBucket === 'INVESTMENT',
        title: `Transfer dari ${bucketLabels[request.sourceBucket]}`,
      };
    }

    const updated = [
      outgoing,
      incoming,
      ...currentTransactions.filter((transaction) => transaction.id !== outgoingId && transaction.id !== incomingId),
    ];
    updateTransactions(updated);

    if (!getSupabaseClient()) return 'Transfer tersimpan di perangkat; Supabase belum dikonfigurasi.';

    const [outgoingSynced, incomingSynced] = await Promise.all([
      saveTransactionToSupabase(userId, outgoing),
      saveTransactionToSupabase(userId, incoming),
    ]);
    if (!outgoingSynced || !incomingSynced) {
      return 'Transfer sudah dicatat di perangkat, tetapi sinkronisasi ke Supabase belum lengkap. Jangan catat ulang agar saldo tidak terduplikasi; hubungkan kembali dan pastikan kedua transaksi transfer tersinkron.';
    }
    return null;
  };

  const handleSaveTask = (savedTask: Task) => {
    if (!userId) return;
    const updated = [savedTask, ...tasks.filter((task) => task.id !== savedTask.id)];
    updateTasks(updated);
    void saveTaskToSupabase(userId, savedTask);
  };

  const handleToggleTask = (updatedTask: Task) => {
    if (!userId) return;
    updateTasks(tasks.map((task) => task.id === updatedTask.id ? updatedTask : task));
    void saveTaskToSupabase(userId, updatedTask);
  };

  const handleDeleteTask = (id: string) => {
    if (!userId) return;
    updateTasks(tasks.filter((task) => task.id !== id));
    void deleteTaskFromSupabase(userId, id);
  };

  const handleSaveNote = (savedNote: Note) => {
    if (!userId) return;
    const updated = [savedNote, ...notes.filter((note) => note.id !== savedNote.id)];
    updateNotes(updated);
    void saveNoteToSupabase(userId, savedNote);
  };

  const handleDeleteNote = (id: string) => {
    if (!userId) return;
    updateNotes(notes.filter((note) => note.id !== id));
    void deleteNoteFromSupabase(userId, id);
  };

  const handleViewReceipt = (tx: Transaction) => {
    setViewingTransaction(tx);
    setIsReceiptPreviewOpen(true);
  };

  const handleLogout = async () => {
    const supabase = getSupabaseClient();
    if (!supabase) {
      setDataLoadError('Supabase belum dikonfigurasi.');
      return;
    }
    try {
      const { error } = await supabase.auth.signOut();
      if (error) setDataLoadError(`Gagal keluar: ${error.message}`);
    } catch (error) {
      setDataLoadError(error instanceof Error ? `Gagal keluar: ${error.message}` : 'Gagal keluar dari akun.');
    }
  };

  if (isAuthLoading) {
    return (
      <main className="flex min-h-screen items-center justify-center bg-black text-sm text-zinc-400">
        Memuat Dantha Capital…
      </main>
    );
  }

  if (!session) return <AuthScreen />;
  if (loadedUserId !== userId) {
    return (
      <main className="flex min-h-screen items-center justify-center bg-black text-sm text-zinc-400">
        Memuat data akun Dantha Capital…
      </main>
    );
  }

  return (
    <div className="min-h-screen bg-black flex flex-col text-zinc-100 selection:bg-pink-500 selection:text-white transition-colors duration-200">
      {/* Sticky Top Header */}
      <Header
        theme={theme}
        onToggleTheme={handleToggleTheme}
        onOpenScanner={handleOpenScanner}
        onOpenAssistant={() => { setActiveTab('chat'); setIsAIAssistantOpen(true); }}
        onOpenAddTransaction={handleOpenAddManual}
        onOpenExport={() => setIsExportOpen(true)}
        onOpenSettings={() => setIsSettingsOpen(true)}
      />

      <aside className="fixed bottom-0 left-0 top-[65px] z-20 hidden w-64 flex-col border-r border-white/10 bg-zinc-950/75 px-3 py-5 backdrop-blur-xl md:flex">
        <div className="rounded-2xl border border-white/10 bg-[#1C1C1E] p-4">
          <p className="text-[11px] font-medium text-zinc-500">Saldo gabungan</p>
          <p className="mt-1 truncate text-lg font-semibold tabular-nums">{formatRupiah(totalNetWorth)}</p>
          <div className="mt-3 space-y-1.5 border-t border-white/10 pt-3 text-xs">
            <div className="flex justify-between gap-2 text-zinc-400"><span>Operasional</span><span className="tabular-nums">{formatRupiah(operationalBalance)}</span></div>
            <div className="flex justify-between gap-2 text-zinc-400"><span>Dana Darurat</span><span className="tabular-nums">{formatRupiah(emergencyBalance)}</span></div>
            <div className="flex justify-between gap-2 text-zinc-400"><span>Investasi</span><span className="tabular-nums">{formatRupiah(investmentBalance)}</span></div>
          </div>
        </div>
        <nav aria-label="Navigasi desktop" className="mt-5 flex-1 space-y-1">
          {[
            { id: 'overview' as const, label: 'Ringkasan', Icon: LayoutDashboard },
            { id: 'transactions' as const, label: 'Transaksi', Icon: ReceiptText },
            { id: 'planner' as const, label: 'Agenda & To-do', Icon: ClipboardList },
            { id: 'calendar' as const, label: 'Kalender', Icon: CalendarIcon },
            { id: 'monthly' as const, label: 'Statistik Bulanan', Icon: BarChart3 },
            { id: 'music' as const, label: 'Musik', Icon: Music2 },
          ].map(({ id, label, Icon }) => (
            <button
              key={id}
              type="button"
              onClick={() => setActiveTab(id)}
              aria-current={activeTab === id ? 'page' : undefined}
              className={`flex min-h-11 w-full items-center gap-3 rounded-xl px-3 text-left text-sm transition ${activeTab === id ? 'bg-pink-500/15 text-pink-300' : 'text-zinc-400 hover:bg-white/5 hover:text-white'}`}
            >
              <Icon className="h-4 w-4" strokeWidth={1.75} />
              {label}
            </button>
          ))}
          <button
            type="button"
            onClick={() => { setActiveTab('chat'); setIsAIAssistantOpen(true); }}
            className="flex min-h-11 w-full items-center gap-3 rounded-xl px-3 text-left text-sm text-pink-300 transition hover:bg-pink-500/10"
          >
            <MessageCircle className="h-4 w-4" strokeWidth={1.75} />
            Tanya Masacika
          </button>
        </nav>
        <div className="space-y-1 border-t border-white/10 pt-3">
          <button
            type="button"
            onClick={() => setIsExportOpen(true)}
            className="flex min-h-11 w-full items-center gap-3 rounded-xl px-3 text-sm text-pink-300 transition hover:bg-pink-500/10"
          >
            <Download className="h-4 w-4" strokeWidth={1.75} />
            Ekspor Data
          </button>
          <button
            type="button"
            onClick={() => setIsSettingsOpen(true)}
            className="flex min-h-11 w-full items-center gap-3 rounded-xl px-3 text-sm text-zinc-300 transition hover:bg-white/5"
          >
            <Settings className="h-4 w-4" strokeWidth={1.75} />
            Pengaturan API Key
          </button>
          <button
            type="button"
            onClick={() => void handleLogout()}
            className="flex min-h-11 w-full items-center gap-3 rounded-xl px-3 text-sm text-rose-300 transition hover:bg-rose-500/10"
          >
            <LogOut className="h-4 w-4" strokeWidth={1.75} />
            Keluar
          </button>
        </div>
      </aside>

      {/* Main Container — extra bottom padding on mobile for tab bar */}
      <main className="mx-auto w-full max-w-[1600px] flex-1 space-y-5 px-3 pb-24 pt-5 sm:space-y-6 sm:px-6 sm:pt-6 md:ml-64 md:max-w-[calc(100%-16rem)] md:px-8 md:pb-6">
        {dataLoadError && (
          <p role="status" className="rounded-xl border border-rose-400/20 bg-rose-400/10 px-4 py-3 text-sm text-rose-200">
            {dataLoadError}
          </p>
        )}
        {(activeTab === 'overview' || activeTab === 'transactions') && (
          <div className="flex justify-end md:hidden">
            <button
              type="button"
              onClick={() => setIsExportOpen(true)}
              className="inline-flex min-h-11 items-center gap-2 rounded-xl border border-pink-500/30 bg-pink-500/10 px-4 text-sm font-medium text-pink-200 transition hover:bg-pink-500/15"
            >
              <Download className="h-4 w-4" strokeWidth={1.75} />
              Ekspor Data
            </button>
          </div>
        )}
        {/* Apple Segmented Control for Views — hidden on mobile (using bottom tab bar instead) */}
        <div className="hidden sm:flex items-center justify-between flex-wrap gap-3">
          <div className="inline-flex p-1 bg-[#E5E5EA] dark:bg-[#2C2C2E] rounded-2xl gap-1">
            <button
              onClick={() => setActiveTab('overview')}
              className={`flex items-center gap-2 px-3.5 sm:px-4 py-2 rounded-xl text-xs sm:text-sm font-semibold transition-all cursor-pointer ${activeTab === 'overview'
                  ? 'bg-white dark:bg-[#3A3A3C] text-slate-900 dark:text-white shadow-xs'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                }`}
            >
              <LayoutDashboard className="w-4 h-4 text-[#ec4899]" />
              <span>Ikhtisar</span>
            </button>

            <button
              onClick={() => setActiveTab('calendar')}
              className={`flex items-center gap-2 px-3.5 sm:px-4 py-2 rounded-xl text-xs sm:text-sm font-semibold transition-all cursor-pointer ${activeTab === 'calendar'
                  ? 'bg-white dark:bg-[#3A3A3C] text-slate-900 dark:text-white shadow-xs'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                }`}
            >
              <CalendarIcon className="w-4 h-4 text-[#FF9500]" />
              <span>Kalender Keuangan</span>
            </button>

            <button
              onClick={() => setActiveTab('monthly')}
              className={`flex items-center gap-2 px-3.5 sm:px-4 py-2 rounded-xl text-xs sm:text-sm font-semibold transition-all cursor-pointer ${activeTab === 'monthly'
                  ? 'bg-white dark:bg-[#3A3A3C] text-slate-900 dark:text-white shadow-xs'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                }`}
            >
              <BarChart3 className="w-4 h-4 text-[#D6AE52]" />
              <span>Statistik Bulanan</span>
            </button>

            <button
              onClick={() => setActiveTab('planner')}
              className={`flex items-center gap-2 px-3.5 sm:px-4 py-2 rounded-xl text-xs sm:text-sm font-semibold transition-all cursor-pointer ${activeTab === 'planner'
                  ? 'bg-white dark:bg-[#3A3A3C] text-slate-900 dark:text-white shadow-xs'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                }`}
            >
              <ClipboardList className="w-4 h-4 text-[#34C759]" />
              <span>To-do & Catatan</span>
            </button>

            <button
              onClick={() => setActiveTab('music')}
              className={`flex items-center gap-2 px-3.5 sm:px-4 py-2 rounded-xl text-xs sm:text-sm font-semibold transition-all cursor-pointer ${activeTab === 'music'
                  ? 'bg-white dark:bg-[#3A3A3C] text-slate-900 dark:text-white shadow-xs'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                }`}
            >
              <Music2 className="w-4 h-4 text-[#FF2D55]" />
              <span>Pemutar Musik</span>
            </button>
          </div>

          <span className="text-xs text-slate-500 dark:text-slate-400 font-medium hidden md:inline">
            Total {transactions.length} transaksi tercatat
          </span>
        </div>

        {/* Tab 1: Overview */}
        {activeTab === 'overview' && (
          <div className="space-y-5 sm:space-y-6">
            {/* Apple Solid Dark Banner for Smart OCR */}
            <div className="bg-[#1C1C1E] dark:bg-[#1C1C1E] text-white rounded-3xl p-5 sm:p-7 shadow-[0_4px_16px_rgba(0,0,0,0.06)] border border-black/[0.08] dark:border-white/[0.06] relative overflow-hidden">
              <div className="max-w-2xl relative z-10">
                <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-amber-500/10 border border-amber-400/30 text-xs font-semibold mb-2.5 shadow-[0_0_15px_rgba(251,191,36,0.15)]">
                  <Sparkles className="w-3.5 h-3.5 text-amber-300" />
                  <span className="bg-gradient-to-r from-amber-200 via-yellow-400 to-amber-500 bg-clip-text text-transparent">
                    Focus.
                  </span>
                </div>
                <h2 className="text-lg sm:text-2xl font-bold tracking-tight mb-2">
                  Pindai Struk Belanja Otomatis Tanpa Ribet
                </h2>
                <p className="text-xs sm:text-sm text-slate-300 mb-4 sm:mb-5 leading-relaxed">
                  Cukup jepret atau upload foto struk belanjaan Indomaret, Alfamart, restoran, atau SPBU. Sistem membaca otomatis nominal, tanggal, dan nama toko.
                </p>
                <div className="flex flex-wrap items-center gap-2.5">
                  <button
                    onClick={handleOpenScanner}
                    className="inline-flex items-center gap-2 px-4 py-2.5 rounded-2xl bg-[#ec4899] hover:bg-[#db2777] text-white font-semibold text-xs sm:text-sm shadow-xs transition-all active:scale-95 cursor-pointer"
                  >
                    <Camera className="w-4 h-4" />
                    <span>Foto Struk Sekarang</span>
                  </button>
                  <button
                    onClick={handleOpenAddManual}
                    className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-2xl bg-white/10 hover:bg-white/15 text-white font-medium text-xs sm:text-sm transition-all cursor-pointer"
                  >
                    <span>+ Catat Manual</span>
                  </button>
                  <button
                    onClick={() => setIsTransferOpen(true)}
                    className="inline-flex items-center gap-2 px-4 py-2.5 rounded-2xl border border-amber-300/25 bg-amber-300/10 text-amber-100 hover:bg-amber-300/15 font-semibold text-xs sm:text-sm transition-all cursor-pointer"
                  >
                    <ArrowLeftRight className="w-4 h-4" />
                    <span>Transfer Kantong</span>
                  </button>
                </div>
              </div>
            </div>

            {/* 3 Summary Cards */}
            <SummaryCards
              operationalBalance={operationalBalance}
              emergencyBalance={emergencyBalance}
              investmentBalance={investmentBalance}
            />

            <WeeklyFinancialRecap
              key={activeAdvisorPersona}
              transactions={transactions}
              tasks={tasks}
              operationalBalance={operationalBalance}
              emergencyBalance={emergencyBalance}
              investmentBalance={investmentBalance}
              totalNetWorth={totalNetWorth}
              persona={activeAdvisorPersona}
              userId={userId}
            />

            <MonthlyExpenseChart
              transactions={transactions}
              persona={activeAdvisorPersona}
              onEvaluate={(prompt) => {
                setAdvisorEvaluationPrompt(prompt);
                setIsAIAssistantOpen(true);
              }}
            />

            {/* Interactive Charts: Category Donut & Cash Flow Bar */}
            <ChartsSection transactions={transactions} />

          </div>
        )}

        {activeTab === 'transactions' && (
          <TransactionList
            transactions={transactions}
            onEdit={handleEditTransaction}
            onDelete={handleDeleteTransaction}
            onViewReceipt={handleViewReceipt}
            onOpenScanner={handleOpenScanner}
            onOpenAdd={handleOpenAddManual}
          />
        )}

        {/* Tab 2: Financial Calendar */}
        {activeTab === 'calendar' && (
          <FinancialCalendar
            transactions={transactions}
            onEdit={handleEditTransaction}
            onDelete={handleDeleteTransaction}
            onViewReceipt={handleViewReceipt}
            onAddForDate={handleAddForDate}
          />
        )}

        {/* Tab 3: Monthly Statistics */}
        {activeTab === 'monthly' && (
          <MonthlyStats transactions={transactions} />
        )}

        {(activeTab === 'planner' || activeTab === 'notes') && (
          <TasksNotes
            key={activeTab}
            tasks={tasks}
            notes={notes}
            onSaveTask={handleSaveTask}
            onToggleTask={handleToggleTask}
            onDeleteTask={handleDeleteTask}
            onSaveNote={handleSaveNote}
            onDeleteNote={handleDeleteNote}
            initialTab={activeTab === 'notes' ? 'notes' : 'tasks'}
          />
        )}

        {activeTab === 'music' && <MusicPlayer />}
      </main>

      {/* Footer — hidden on mobile */}
      <footer className="hidden border-t border-white/10 bg-[#1C1C1E] py-6 md:ml-64 sm:block">
        <div className="mx-auto max-w-[1600px] space-y-1 px-4 text-center text-xs text-zinc-500 sm:px-6">
          <p className="font-semibold text-zinc-200">
            Dantha Capital — Aplikasi Keuangan Pribadi & Pemindai Struk
          </p>
          <p>
            Mendukung sinkronisasi Cloud Supabase, Tesseract OCR lokal, dan Google Gemini AI.
          </p>
        </div>
      </footer>

      {/* Mobile Bottom Tab Bar */}
      <MobileTabBar
        activeTab={activeTab}
        onTabChange={setActiveTab}
        onOpenScanner={handleOpenScanner}
        onOpenAddTransaction={handleOpenAddManual}
        onOpenAssistant={() => { setActiveTab('chat'); setIsAIAssistantOpen(true); }}
      />

      {/* Modals */}
      <ReceiptScannerModal
        isOpen={isScannerOpen}
        onClose={() => setIsScannerOpen(false)}
        onScanComplete={handleScanComplete}
        geminiApiKey={geminiApiKey}
      />

      <TransactionModal
        isOpen={isTransactionModalOpen}
        onClose={() => {
          setIsTransactionModalOpen(false);
          setEditingTransaction(null);
          setPrefilledData(null);
        }}
        onSave={handleSaveTransaction}
        initialData={prefilledData}
      />

      <TransferModal
        isOpen={isTransferOpen}
        onClose={() => setIsTransferOpen(false)}
        balances={{
          OPERATIONAL: operationalBalance,
          EMERGENCY: emergencyBalance,
          INVESTMENT: investmentBalance,
        }}
        onTransfer={handleTransfer}
      />

      <ReceiptPreviewModal
        isOpen={isReceiptPreviewOpen}
        transaction={viewingTransaction}
        onClose={() => {
          setIsReceiptPreviewOpen(false);
          setViewingTransaction(null);
        }}
      />

      <ExportModal
        isOpen={isExportOpen}
        onClose={() => setIsExportOpen(false)}
        transactions={transactions}
      />

      <SettingsModal
        isOpen={isSettingsOpen}
        onClose={() => setIsSettingsOpen(false)}
        geminiApiKey={geminiApiKey}
        onUpdateApiKey={() => setGeminiApiKey(getGeminiApiKey())}
        userEmail={session.user.email || ''}
        onLogout={handleLogout}
      />

      <AIAssistant
        isOpen={isAIAssistantOpen}
        onOpen={() => setIsAIAssistantOpen(true)}
        onClose={() => setIsAIAssistantOpen(false)}
        onSaveTransaction={handleQuickEntryTransaction}
        onTransfer={handleTransfer}
        onUndoTransactions={handleUndoQuickTransactions}
        operationalBalance={operationalBalance}
        emergencyBalance={emergencyBalance}
        investmentBalance={investmentBalance}
        totalNetWorth={totalNetWorth}
        transactions={transactions}
        tasks={tasks}
        transactionsSource={transactionsSource}
        userId={userId}
        geminiApiKey={geminiApiKey}
        persona={activeAdvisorPersona}
        onOpenSettings={() => setIsSettingsOpen(true)}
        initialAdvisorPrompt={advisorEvaluationPrompt}
        onAdvisorPromptConsumed={() => setAdvisorEvaluationPrompt(null)}
      />
    </div>
  );
}

export default App;
