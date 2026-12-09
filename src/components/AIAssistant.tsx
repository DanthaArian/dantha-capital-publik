import { useEffect, useRef, useState } from 'react';
import type {
  ChangeEvent,
  FormEvent,
  MouseEvent as ReactMouseEvent,
  PointerEvent as ReactPointerEvent,
} from 'react';
import {
  Check,
  CircleAlert,
  LoaderCircle,
  MessageCircle,
  ArrowLeftRight,
  Paperclip,
  Reply,
  Send,
  ShieldAlert,
  Sparkles,
  WalletCards,
  X,
  KeyRound,
} from 'lucide-react';
import type { Task, Transaction } from '../types';
import {
  askFinancialAdvisor,
  detectSpendingAnomaly,
  getAdvisorOpeningMessage,
  parseQuickTransactions,
  sanitizeAdvisorResponse,
} from '../utils/aiAssistant';
import type { AdvisorImage, AdvisorMessage, AdvisorPersona, QuickEntryDraft, SpendingAnomaly } from '../utils/aiAssistant';
import { getCategoryById } from '../utils/categories';
import { formatRupiah, generateId, getCurrentTimeString, getTodayDateString } from '../utils/formatters';
import { fetchUserChatMessagesFromSupabase, getSupabaseClient, saveChatMessageToSupabase } from '../utils/supabase';
import type { TransferRequest } from './TransferModal';

type AssistantMode = 'quick' | 'advisor';
type TransactionStatus = 'saving' | 'saved' | 'undoing' | 'undone' | 'failed';
type AnomalyNotificationStatus = 'permission-needed' | 'requesting' | 'sent' | 'denied' | 'unsupported' | 'failed';
type SuggestionStatus = 'pending' | 'saving' | 'saved' | 'ignored' | 'failed';

interface AdvisorTransactionSuggestion {
  id: string;
  entry: QuickEntryDraft;
  status: SuggestionStatus;
  transactionId: string;
  transferId: string;
  error?: string;
  warning?: string;
}

interface SelectedAdvisorImage {
  image: AdvisorImage;
  previewUrl: string;
}

interface MessageReply {
  id: string;
  senderName: string;
  text: string;
}

interface MessageSwipeGesture {
  messageId: string;
  pointerId: number;
  startX: number;
  startY: number;
  deltaX: number;
  isHorizontal: boolean;
}

interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  text: string;
  timestamp?: string;
  replyTo?: MessageReply;
  entry?: QuickEntryDraft;
  transactionIds?: string[];
  transactionStatus?: TransactionStatus;
  saveError?: string;
  saveWarning?: string;
  undoError?: string;
  anomaly?: SpendingAnomaly;
  anomalyNotificationStatus?: AnomalyNotificationStatus;
  anomalyNotificationError?: string;
  transactionSuggestions?: AdvisorTransactionSuggestion[];
  transactionSuggestionWarnings?: string[];
}

const PERSONA_INFO: Record<AdvisorPersona, { name: string }> = {
  masacika: { name: 'Masacika' },
};

const PERSONA_ORDER: AdvisorPersona[] = ['masacika'];
const ADVISOR_HISTORY_LIMIT = 5;

function isStoredAdvisorMessage(
  value: unknown,
): value is Pick<ChatMessage, 'id' | 'role' | 'text' | 'timestamp' | 'replyTo'> {
  if (!value || typeof value !== 'object') return false;
  const message = value as Record<string, unknown>;
  return typeof message.id === 'string'
    && (message.role === 'user' || message.role === 'assistant')
    && typeof message.text === 'string'
    && (message.timestamp === undefined || typeof message.timestamp === 'string')
    && (message.replyTo === undefined
      || (typeof message.replyTo === 'object'
        && message.replyTo !== null
        && typeof (message.replyTo as Record<string, unknown>).id === 'string'
        && typeof (message.replyTo as Record<string, unknown>).senderName === 'string'
        && typeof (message.replyTo as Record<string, unknown>).text === 'string'));
}

function getWibTimestamp(): string {
  const time = new Intl.DateTimeFormat('en-GB', {
    timeZone: 'Asia/Jakarta',
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
  }).format(new Date());
  return `${time} WIB`;
}

function getStoredChatTimestamp(createdAt: string): string {
  return new Intl.DateTimeFormat('id-ID', {
    timeZone: 'Asia/Jakarta', hour: '2-digit', minute: '2-digit', hourCycle: 'h23',
  }).format(new Date(createdAt)) + ' WIB';
}

function getReplyContext(replyTo: MessageReply | undefined, text: string): string {
  if (!replyTo) return text;
  return `[Membalas pesan ${replyTo.senderName}: "${replyTo.text}"]\n${text}`;
}

function loadAdvisorHistories(context: {
  userId: string;
  operationalBalance: number;
  emergencyBalance: number;
  investmentBalance: number;
  totalNetWorth: number;
  transactions: Transaction[];
  tasks: Task[];
}): {
  messages: Record<AdvisorPersona, ChatMessage[]>;
  errors: Record<AdvisorPersona, string | null>;
} {
  const messages = {} as Record<AdvisorPersona, ChatMessage[]>;
  const errors: Record<AdvisorPersona, string | null> = {
    masacika: null,
  };

  for (const persona of PERSONA_ORDER) {
    const openingMessage: ChatMessage = {
      id: generateId(),
      role: 'assistant',
      text: getAdvisorOpeningMessage(context),
      timestamp: getWibTimestamp(),
    };

    try {
      const historyKey = `advisor_chat_history_${context.userId}_${persona}`;
      const saved = window.localStorage.getItem(historyKey);
      if (!saved) {
        messages[persona] = [openingMessage];
        window.localStorage.setItem(
          historyKey,
          JSON.stringify(messages[persona]),
        );
        continue;
      }

      const parsed: unknown = JSON.parse(saved);
      if (!Array.isArray(parsed)) {
        throw new Error(`Riwayat ${PERSONA_INFO[persona].name} tidak memiliki format yang valid.`);
      }

      const recentMessages = parsed
        .filter(isStoredAdvisorMessage)
        .map(({ id, role, text, timestamp, replyTo }) => ({
          id,
          role,
          text,
          timestamp,
          replyTo,
        }))
        .slice(-ADVISOR_HISTORY_LIMIT);
      messages[persona] = recentMessages.length ? recentMessages : [openingMessage];
      window.localStorage.setItem(
        historyKey,
        JSON.stringify(messages[persona]),
      );
    } catch (loadError) {
      errors[persona] = loadError instanceof Error
        ? loadError.message
        : `Riwayat ${PERSONA_INFO[persona].name} gagal dimuat.`;
      messages[persona] = [openingMessage];
    }
  }

  return { messages, errors };
}

function splitAdvisorResponseIntoBubbles(response: string): string[] {
  const paragraphs = response.trim().split(/\n\s*\n/).map((paragraph) => paragraph.trim()).filter(Boolean);
  const bubbles: Array<{ text: string; isList: boolean }> = [];
  for (const paragraph of paragraphs) {
    const isList = /^\s*(?:[-•]|\d+[.)])\s/m.test(paragraph);
    if (!isList) {
      bubbles.push(...paragraph.split('\n').map((line) => line.trim()).filter(Boolean)
        .map((line) => ({ text: line, isList: false })));
      continue;
    }

    const previous = bubbles[bubbles.length - 1];
    if (previous?.isList) {
      previous.text = `${previous.text}\n\n${paragraph}`;
    } else {
      bubbles.push({ text: paragraph, isList });
    }
  }
  return bubbles.map(({ text }) => text);
}

function waitForAdvisorBubble(): Promise<void> {
  const delay = 900 + Math.floor(Math.random() * 701);
  return new Promise((resolve) => window.setTimeout(resolve, delay));
}

async function compressAdvisorImage(file: File): Promise<SelectedAdvisorImage> {
  if (!file.type.startsWith('image/')) {
    throw new Error('Pilih file gambar untuk dilampirkan.');
  }

  const bitmap = await createImageBitmap(file);
  const scale = Math.min(1, 1024 / bitmap.width);
  const canvas = document.createElement('canvas');
  canvas.width = Math.max(1, Math.round(bitmap.width * scale));
  canvas.height = Math.max(1, Math.round(bitmap.height * scale));
  const context = canvas.getContext('2d');
  if (!context) {
    bitmap.close();
    throw new Error('Browser tidak dapat memproses gambar ini.');
  }
  context.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  bitmap.close();

  const compressedBlob = await new Promise<Blob>((resolve, reject) => {
    canvas.toBlob((blob) => {
      if (blob) resolve(blob);
      else reject(new Error('Gambar gagal dikompres.'));
    }, 'image/jpeg', 0.75);
  });
  const dataUrl = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => typeof reader.result === 'string'
      ? resolve(reader.result)
      : reject(new Error('Gambar gagal dibaca.'));
    reader.onerror = () => reject(new Error('Gambar gagal dibaca.'));
    reader.readAsDataURL(compressedBlob);
  });
  const data = dataUrl.split(',')[1];
  if (!data) throw new Error('Hasil kompresi gambar tidak valid.');

  return {
    image: { mimeType: 'image/jpeg', data },
    previewUrl: URL.createObjectURL(compressedBlob),
  };
}

interface AIAssistantProps {
  isOpen: boolean;
  onOpen: () => void;
  onClose: () => void;
  onSaveTransaction: (transaction: Transaction) => Promise<string | void>;
  onTransfer: (request: TransferRequest) => Promise<string | null>;
  onUndoTransactions: (transactionIds: string[]) => Promise<string | void>;
  operationalBalance: number;
  emergencyBalance: number;
  investmentBalance: number;
  totalNetWorth: number;
  transactions: Transaction[];
  tasks: Task[];
  transactionsSource: 'supabase' | 'device';
  userId: string;
  geminiApiKey: string;
  persona: AdvisorPersona;
  onOpenSettings: () => void;
  initialAdvisorPrompt: string | null;
  onAdvisorPromptConsumed: () => void;
}

function getErrorMessage(error: unknown): string {
  return error instanceof Error ? error.message : 'Terjadi kesalahan yang tidak diketahui.';
}

function getDeviceNotificationPermission(): NotificationPermission | 'unsupported' {
  if (typeof window === 'undefined' || !('Notification' in window)) return 'unsupported';
  return Notification.permission;
}

function showDeviceAnomalyNotification(transactionId: string): string | null {
  try {
    new Notification('Masacika · Dantha Capital', {
      body: 'Pengeluaran ini jauh di atas pola biasanya. Cek detailnya di Dantha Capital.',
      tag: `spending-anomaly-${transactionId}`,
    });
    return null;
  } catch (error) {
    return getErrorMessage(error);
  }
}

export function AIAssistant({
  isOpen,
  onOpen,
  onClose,
  onSaveTransaction,
  onTransfer,
  onUndoTransactions,
  operationalBalance,
  emergencyBalance,
  investmentBalance,
  totalNetWorth,
  transactions,
  tasks,
  transactionsSource,
  userId,
  geminiApiKey,
  persona,
  onOpenSettings,
  initialAdvisorPrompt,
  onAdvisorPromptConsumed,
}: AIAssistantProps) {
  const activeUserId = userId.trim();
  const activeUserIdRef = useRef(activeUserId);
  const [mode, setMode] = useState<AssistantMode>('advisor');
  const [draft, setDraft] = useState('');
  const [replyingTo, setReplyingTo] = useState<MessageReply | null>(null);
  const [selectedImage, setSelectedImage] = useState<SelectedAdvisorImage | null>(null);
  const [imageError, setImageError] = useState<string | null>(null);
  const [isCompressingImage, setIsCompressingImage] = useState(false);
  const [quickMessages, setQuickMessages] = useState<ChatMessage[]>([]);
  const [swipeState, setSwipeState] = useState<{ messageId: string; deltaX: number; isDragging: boolean } | null>(null);
  const [initialAdvisorHistories] = useState(() => loadAdvisorHistories({
    userId: activeUserId,
    operationalBalance,
    emergencyBalance,
    investmentBalance,
    totalNetWorth,
    transactions,
    tasks,
  }));
  const [advisorMessages, setAdvisorMessages] = useState(initialAdvisorHistories.messages);
  const [advisorHistoryErrors, setAdvisorHistoryErrors] = useState(initialAdvisorHistories.errors);
  const [isAskingAdvisor, setIsAskingAdvisor] = useState(false);
  const [isProcessingQuick, setIsProcessingQuick] = useState(false);
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const imageInputRef = useRef<HTMLInputElement>(null);
  const messageListRef = useRef<HTMLDivElement>(null);
  const swipeGestureRef = useRef<MessageSwipeGesture | null>(null);
  const advisorMessagesRef = useRef(advisorMessages);
  const activeAdvisorMessages = advisorMessages[persona];
  const personaName = PERSONA_INFO[persona].name;
  const activeMode = initialAdvisorPrompt ? 'advisor' : mode;
  const activeDraft = initialAdvisorPrompt ?? draft;
  const visibleMessages = activeMode === 'quick' ? quickMessages : activeAdvisorMessages;
  const isCurrentModeLoading = activeMode === 'advisor' ? isAskingAdvisor : isProcessingQuick;

  const clearSelectedImage = () => {
    setSelectedImage(null);
    setImageError(null);
  };

  const replyToMessage = (message: ChatMessage) => {
    setReplyingTo({
      id: message.id,
      senderName: message.role === 'user' ? 'Kamu' : personaName,
      text: message.text,
    });
    window.requestAnimationFrame(() => textareaRef.current?.focus());
  };

  const handleMessagePointerDown = (event: ReactPointerEvent<HTMLDivElement>, message: ChatMessage) => {
    if (activeMode !== 'advisor' || !event.isPrimary || event.button !== 0) return;
    if (event.target instanceof Element && event.target.closest('button, input, textarea, a')) return;
    swipeGestureRef.current = {
      messageId: message.id,
      pointerId: event.pointerId,
      startX: event.clientX,
      startY: event.clientY,
      deltaX: 0,
      isHorizontal: false,
    };
    event.currentTarget.setPointerCapture(event.pointerId);
  };

  const handleMessagePointerMove = (event: ReactPointerEvent<HTMLDivElement>, message: ChatMessage) => {
    const gesture = swipeGestureRef.current;
    if (!gesture || gesture.messageId !== message.id || gesture.pointerId !== event.pointerId) return;

    const rawDeltaX = event.clientX - gesture.startX;
    const deltaY = event.clientY - gesture.startY;
    if (!gesture.isHorizontal && Math.abs(deltaY) > Math.abs(rawDeltaX) && Math.abs(deltaY) > 4) {
      swipeGestureRef.current = null;
      setSwipeState(null);
      return;
    }
    if (rawDeltaX < -4 && !gesture.isHorizontal) {
      swipeGestureRef.current = null;
      setSwipeState(null);
      return;
    }

    gesture.isHorizontal ||= Math.abs(rawDeltaX) > Math.abs(deltaY);
    gesture.deltaX = Math.max(0, Math.min(64, rawDeltaX));
    setSwipeState({ messageId: message.id, deltaX: gesture.deltaX, isDragging: true });
  };

  const handleMessagePointerUp = (event: ReactPointerEvent<HTMLDivElement>, message: ChatMessage) => {
    const gesture = swipeGestureRef.current;
    if (!gesture || gesture.messageId !== message.id || gesture.pointerId !== event.pointerId) return;
    if (gesture.deltaX >= 48) replyToMessage(message);
    swipeGestureRef.current = null;
    setSwipeState(null);
  };

  const handleMessagePointerCancel = (event: ReactPointerEvent<HTMLDivElement>) => {
    if (swipeGestureRef.current?.pointerId !== event.pointerId) return;
    swipeGestureRef.current = null;
    setSwipeState(null);
  };

  const handleMessageDoubleClick = (event: ReactMouseEvent<HTMLDivElement>, message: ChatMessage) => {
    if (activeMode !== 'advisor') return;
    if (event.target instanceof Element && event.target.closest('button, input, textarea, a')) return;
    replyToMessage(message);
  };

  const switchMode = (nextMode: AssistantMode) => {
    if (nextMode === 'quick' && selectedImage) clearSelectedImage();
    if (nextMode === 'quick') setReplyingTo(null);
    if (nextMode === 'quick' && initialAdvisorPrompt) onAdvisorPromptConsumed();
    setMode(nextMode);
  };

  const handleImageSelection = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.currentTarget.files?.[0];
    event.currentTarget.value = '';
    if (!file) return;

    setImageError(null);
    setIsCompressingImage(true);
    try {
      const compressedImage = await compressAdvisorImage(file);
      setSelectedImage(compressedImage);
    } catch (error) {
      setImageError(getErrorMessage(error));
    } finally {
      setIsCompressingImage(false);
    }
  };

  const updateAdvisorHistory = (
    targetPersona: AdvisorPersona,
    update: (messages: ChatMessage[]) => ChatMessage[],
  ) => {
    const updatedMessages = update(advisorMessagesRef.current[targetPersona]);
    const updatedState = { ...advisorMessagesRef.current, [targetPersona]: updatedMessages };
    advisorMessagesRef.current = updatedState;
    setAdvisorMessages(updatedState);

    try {
      window.localStorage.setItem(
        `advisor_chat_history_${userId}_${targetPersona}`,
        JSON.stringify(updatedMessages),
      );
      setAdvisorHistoryErrors((current) => (
        current[targetPersona] ? { ...current, [targetPersona]: null } : current
      ));
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : 'penyimpanan browser tidak tersedia';
      setAdvisorHistoryErrors((current) => ({
        ...current,
        [targetPersona]: `Riwayat ${PERSONA_INFO[targetPersona].name} gagal disimpan: ${errorMessage}`,
      }));
      console.error(`Failed saving ${targetPersona} advisor chat history:`, error);
    }
  };

  const appendAdvisorMessage = (targetPersona: AdvisorPersona, message: ChatMessage) => {
    if (!activeUserIdRef.current || activeUserIdRef.current !== activeUserId) return;
    updateAdvisorHistory(targetPersona, (messages) => [...messages, message]);
    if (targetPersona === 'masacika') {
      void saveChatMessageToSupabase(activeUserId, {
        id: message.id,
        role: message.role,
        content: message.text,
        created_at: message.timestamp && !message.timestamp.endsWith(' WIB') ? message.timestamp : undefined,
      });
    }
  };

  useEffect(() => {
    activeUserIdRef.current = activeUserId;
    // Clear immediately, before any request or subscription for the next account starts.
    advisorMessagesRef.current = { masacika: [] };
    setAdvisorMessages({ masacika: [] });
    if (!activeUserId) {
      return undefined;
    }

    let active = true;
    const mergeRemoteHistory = async () => {
      const remote = await fetchUserChatMessagesFromSupabase(activeUserId);
      if (!active || activeUserIdRef.current !== activeUserId || !remote) return;
      const remoteMessages: ChatMessage[] = remote.slice(-100).map((message) => ({
        id: message.id,
        role: message.role,
        text: message.content,
        timestamp: getStoredChatTimestamp(message.created_at),
      }));
      if (!remoteMessages.length) return;
      const current = advisorMessagesRef.current.masacika;
      const byId = new Map(current.map((message) => [message.id, message]));
      remoteMessages.forEach((message) => byId.set(message.id, message));
      const merged = [...byId.values()].slice(-100);
      const next = { ...advisorMessagesRef.current, masacika: merged };
      advisorMessagesRef.current = next;
      setAdvisorMessages(next);
      window.localStorage.setItem(`advisor_chat_history_${activeUserId}_masacika`, JSON.stringify(merged));
    };
    void mergeRemoteHistory();

    const supabase = getSupabaseClient();
    const channel = supabase?.channel(`chat-messages-${activeUserId}`)
      .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'chat_messages', filter: `user_id=eq.${activeUserId}` }, (payload) => {
        const row = payload.new as { id?: string; user_id?: string; role?: 'user' | 'assistant'; content?: string; created_at?: string };
        if (activeUserIdRef.current !== activeUserId || row.user_id !== activeUserId || !row.id || !row.content || !row.role) return;
        const current = advisorMessagesRef.current.masacika;
        if (current.some((message) => message.id === row.id)) return;
        const next = { ...advisorMessagesRef.current, masacika: [...current, { id: row.id, role: row.role, text: row.content, timestamp: row.created_at ? getStoredChatTimestamp(row.created_at) : getWibTimestamp() }] };
        advisorMessagesRef.current = next;
        setAdvisorMessages(next);
      })
      .subscribe();

    const refresh = () => { if (document.visibilityState === 'visible') void mergeRemoteHistory(); };
    document.addEventListener('visibilitychange', refresh);
    window.addEventListener('focus', refresh);
    return () => {
      active = false;
      if (activeUserIdRef.current === activeUserId) activeUserIdRef.current = '';
      document.removeEventListener('visibilitychange', refresh);
      window.removeEventListener('focus', refresh);
      if (channel) void supabase?.removeChannel(channel);
    };
  }, [activeUserId]);

  useEffect(() => {
    if (isOpen) textareaRef.current?.focus();
  }, [isOpen, activeMode]);

  useEffect(() => {
    const textarea = textareaRef.current;
    if (!textarea) return;
    textarea.style.height = 'auto';
    textarea.style.height = `${Math.min(textarea.scrollHeight, 128)}px`;
  }, [activeDraft, activeMode]);

  useEffect(() => {
    if (!selectedImage) return undefined;
    return () => URL.revokeObjectURL(selectedImage.previewUrl);
  }, [selectedImage]);

  useEffect(() => {
    messageListRef.current?.scrollTo({
      top: messageListRef.current.scrollHeight,
      behavior: 'smooth',
    });
  }, [mode, quickMessages, advisorMessages, isAskingAdvisor, isProcessingQuick]);

  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose();
    };
    document.addEventListener('keydown', handleKeyDown);
    return () => document.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  const handleQuickSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const text = draft.trim();
    if (!text || isProcessingQuick) return;

    const userMessage: ChatMessage = { id: generateId(), role: 'user', text, timestamp: getWibTimestamp() };
    setQuickMessages((current) => [...current, userMessage]);
    setDraft('');
    setIsProcessingQuick(true);
    let analysisTransactions = transactions;

    try {
      const parsed = await parseQuickTransactions(text);
      if (parsed.kind !== 'ready') {
        setQuickMessages((current) => [
          ...current,
          { id: generateId(), role: 'assistant', text: parsed.message, timestamp: getWibTimestamp() },
        ]);
        return;
      }

      if (parsed.warnings.length) {
        setQuickMessages((current) => [
          ...current,
          {
            id: generateId(),
            role: 'assistant',
            text: `Sebagian input belum dicatat:\n${parsed.warnings.join('\n')}`,
            timestamp: getWibTimestamp(),
          },
        ]);
      }

      for (const entry of parsed.items) {
        const messageId = generateId();
        const transferId = entry.kind === 'transfer' ? generateId() : null;
        const transactionIds = entry.kind === 'transfer'
          ? [`${transferId}_out`, `${transferId}_in`]
          : [generateId()];
        setQuickMessages((current) => [
          ...current,
          {
            id: messageId,
            role: 'assistant',
            text: 'Menyimpan transaksi…',
            timestamp: getWibTimestamp(),
            entry,
            transactionIds,
            transactionStatus: 'saving',
          },
        ]);

        try {
          let syncWarning: string | null | void;
          let savedTransaction: Transaction | undefined;
          if (entry.kind === 'transfer' && transferId) {
            syncWarning = await onTransfer({
              transferId,
              sourceBucket: entry.sourceBucket,
              destinationBucket: entry.destinationBucket,
              amount: entry.amount,
              date: getTodayDateString(),
              note: entry.notes,
            });
          } else if (entry.kind === 'transaction') {
            const transaction: Transaction = {
              id: transactionIds[0],
              title: entry.title,
              amount: entry.amount,
              type: entry.type,
              bucket_type: entry.bucket_type,
              is_locked: entry.bucket_type === 'INVESTMENT',
              category: entry.category,
              date: getTodayDateString(),
              time: getCurrentTimeString(),
              notes: entry.notes,
              paymentMethod: 'cash',
              createdAt: Date.now(),
            };
            savedTransaction = transaction;
            syncWarning = await onSaveTransaction(transaction);
          }

          let anomaly: SpendingAnomaly | undefined;
          let anomalyNotificationStatus: AnomalyNotificationStatus | undefined;
          let anomalyNotificationError: string | undefined;
          if (savedTransaction) {
            analysisTransactions = [...analysisTransactions, savedTransaction];
            anomaly = detectSpendingAnomaly(analysisTransactions, savedTransaction.id) || undefined;
            if (anomaly) {
              const permission = getDeviceNotificationPermission();
              if (permission === 'granted') {
                anomalyNotificationError = showDeviceAnomalyNotification(savedTransaction.id) || undefined;
                anomalyNotificationStatus = anomalyNotificationError ? 'failed' : 'sent';
              } else if (permission === 'unsupported') {
                anomalyNotificationStatus = 'unsupported';
              } else if (permission === 'denied') {
                anomalyNotificationStatus = 'denied';
              } else {
                anomalyNotificationStatus = 'permission-needed';
              }
            }
          }

          setQuickMessages((current) => current.map((message) => message.id === messageId
            ? {
              ...message,
              text: entry.kind === 'transfer' ? 'Transfer berhasil dicatat.' : 'Transaksi berhasil dicatat.',
              transactionStatus: 'saved',
              saveWarning: syncWarning || undefined,
              anomaly,
              anomalyNotificationStatus,
              anomalyNotificationError,
            }
            : message));
        } catch (error) {
          setQuickMessages((current) => current.map((message) => message.id === messageId
            ? {
              ...message,
              text: 'Transaksi gagal dicatat.',
              transactionStatus: 'failed',
              saveError: getErrorMessage(error),
              transactionIds: entry.kind === 'transfer' ? undefined : message.transactionIds,
            }
            : message));
        }
      }
    } catch (error) {
      setQuickMessages((current) => [
        ...current,
        {
          id: generateId(),
          role: 'assistant',
          text: `Gagal memproses transaksi: ${getErrorMessage(error)}`,
          timestamp: getWibTimestamp(),
        },
      ]);
    } finally {
      setIsProcessingQuick(false);
      window.requestAnimationFrame(() => textareaRef.current?.focus());
    }
  };

  const handleSaveSuggestedTransactions = async (targetPersona: AdvisorPersona, messageId: string) => {
    const message = advisorMessagesRef.current[targetPersona].find((item) => item.id === messageId);
    if (!message?.transactionSuggestions) return;

    const pendingSuggestions = message.transactionSuggestions.filter(
      (suggestion) => suggestion.status === 'pending' || suggestion.status === 'failed',
    );
    if (!pendingSuggestions.length) return;

    updateAdvisorHistory(targetPersona, (messages) => messages.map((item) => item.id === messageId
      ? {
        ...item,
        transactionSuggestions: item.transactionSuggestions?.map((suggestion) => (
          pendingSuggestions.some((pending) => pending.id === suggestion.id)
            ? { ...suggestion, status: 'saving', error: undefined }
            : suggestion
        )),
      }
      : item));

    for (const suggestion of pendingSuggestions) {
      try {
        let warning: string | null | void;
        if (suggestion.entry.kind === 'transfer') {
          warning = await onTransfer({
            transferId: suggestion.transferId,
            sourceBucket: suggestion.entry.sourceBucket,
            destinationBucket: suggestion.entry.destinationBucket,
            amount: suggestion.entry.amount,
            date: getTodayDateString(),
            note: suggestion.entry.notes,
          });
        } else {
          const transactionDate = getTodayDateString();
          const transactionTime = getCurrentTimeString();
          const transaction: Transaction = {
            id: suggestion.transactionId,
            title: suggestion.entry.title,
            amount: suggestion.entry.amount,
            type: suggestion.entry.type,
            bucket_type: suggestion.entry.bucket_type,
            is_locked: suggestion.entry.bucket_type === 'INVESTMENT',
            category: suggestion.entry.category,
            date: transactionDate,
            time: transactionTime,
            notes: suggestion.entry.notes,
            paymentMethod: 'cash',
            createdAt: new Date(`${transactionDate}T${transactionTime}:00`).getTime(),
          };
          warning = await onSaveTransaction(transaction);
        }

        updateAdvisorHistory(targetPersona, (messages) => messages.map((item) => item.id === messageId
          ? {
            ...item,
            transactionSuggestions: item.transactionSuggestions?.map((candidate) => (
              candidate.id === suggestion.id
                ? { ...candidate, status: 'saved', warning: warning || undefined, error: undefined }
                : candidate
            )),
          }
          : item));
      } catch (error) {
        updateAdvisorHistory(targetPersona, (messages) => messages.map((item) => item.id === messageId
          ? {
            ...item,
            transactionSuggestions: item.transactionSuggestions?.map((candidate) => (
              candidate.id === suggestion.id
                ? { ...candidate, status: 'failed', error: getErrorMessage(error) }
                : candidate
            )),
          }
          : item));
      }
    }
  };

  const handleIgnoreSuggestedTransactions = (targetPersona: AdvisorPersona, messageId: string) => {
    updateAdvisorHistory(targetPersona, (messages) => messages.map((item) => item.id === messageId
      ? {
        ...item,
        transactionSuggestions: item.transactionSuggestions?.map((suggestion) => (
          suggestion.status === 'pending'
            ? { ...suggestion, status: 'ignored' }
            : suggestion
        )),
      }
      : item));
  };

  const handleAdvisorSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const text = activeDraft.trim();
    let imageData = selectedImage?.image;
    if ((!text && !imageData) || isAskingAdvisor) return;
    setMode('advisor');
    if (initialAdvisorPrompt) onAdvisorPromptConsumed();

    const activePersona = persona;
    const replyTo = replyingTo || undefined;
    const displayText = imageData
      ? text ? `${text}\n[Mengirim gambar]` : '[Mengirim gambar]'
      : text;
    const promptText = imageData
      ? `${text || 'Tolong analisis gambar yang saya lampirkan.'}\n[Mengirim gambar]`
      : text;
    const userMessage: ChatMessage = {
      id: generateId(),
      role: 'user',
      text: displayText,
      timestamp: getWibTimestamp(),
      replyTo,
    };
    const history: AdvisorMessage[] = [
      ...advisorMessagesRef.current[activePersona].map(({ role, text: messageText, timestamp, replyTo: previousReply }) => ({
        role,
        text: getReplyContext(previousReply, messageText),
        timestamp,
      })),
      { role: 'user', text: getReplyContext(replyTo, promptText), timestamp: userMessage.timestamp },
    ];
    appendAdvisorMessage(activePersona, userMessage);
    setDraft('');
    setReplyingTo(null);
    setIsAskingAdvisor(true);
    setImageError(null);
    const parsePromise = text
      ? parseQuickTransactions(text).catch((error: unknown) => {
        console.error('Failed parsing an Advisor transaction suggestion:', error);
        return null;
      })
      : Promise.resolve(null);
    let finalResponseMessageId: string | null = null;

    try {
      const request = askFinancialAdvisor(history, {
        operationalBalance,
        emergencyBalance,
        investmentBalance,
        totalNetWorth,
        transactions,
        tasks,
      }, imageData);
      imageData = undefined;
      clearSelectedImage();
      const answer = await request;
      const responseBubbles = splitAdvisorResponseIntoBubbles(sanitizeAdvisorResponse(answer));
      if (!responseBubbles.length) {
        const emptyReply: ChatMessage = {
          id: generateId(),
          role: 'assistant',
          text: 'Aku belum menerima jawaban yang bisa ditampilkan.',
          timestamp: getWibTimestamp(),
        };
        appendAdvisorMessage(activePersona, emptyReply);
        finalResponseMessageId = emptyReply.id;
      }
      for (const bubble of responseBubbles) {
        await waitForAdvisorBubble();
        const reply: ChatMessage = {
          id: generateId(),
          role: 'assistant',
          text: bubble,
          timestamp: getWibTimestamp(),
        };
        appendAdvisorMessage(activePersona, reply);
        finalResponseMessageId = reply.id;
      }
    } catch (error) {
      const errorReply: ChatMessage = {
        id: generateId(),
        role: 'assistant',
        text: `Gagal meminta analisis: ${getErrorMessage(error)}`,
        timestamp: getWibTimestamp(),
      };
      appendAdvisorMessage(activePersona, errorReply);
      finalResponseMessageId = errorReply.id;
    } finally {
      setIsAskingAdvisor(false);
      window.requestAnimationFrame(() => textareaRef.current?.focus());
    }

    const parsed = await parsePromise;
    if (parsed?.kind === 'ready' && parsed.items.length && finalResponseMessageId) {
      const suggestions: AdvisorTransactionSuggestion[] = parsed.items.map((entry) => ({
        id: generateId(),
        entry,
        status: 'pending',
        transactionId: generateId(),
        transferId: generateId(),
      }));
      updateAdvisorHistory(activePersona, (messages) => messages.map((message) => (
        message.id === finalResponseMessageId
          ? {
            ...message,
            transactionSuggestions: suggestions,
            transactionSuggestionWarnings: parsed.warnings,
          }
          : message
      )));
    }
  };

  const handleRequestAnomalyNotifications = async (messageId: string) => {
    const message = quickMessages.find((item) => item.id === messageId);
    if (!message?.anomaly) return;
    if (getDeviceNotificationPermission() === 'unsupported') {
      setQuickMessages((current) => current.map((item) => item.id === messageId
        ? { ...item, anomalyNotificationStatus: 'unsupported' }
        : item));
      return;
    }

    setQuickMessages((current) => current.map((item) => item.id === messageId
      ? { ...item, anomalyNotificationStatus: 'requesting', anomalyNotificationError: undefined }
      : item));
    try {
      const permission = await Notification.requestPermission();
      if (permission === 'granted') {
        const notificationError = showDeviceAnomalyNotification(message.transactionIds?.[0] || messageId);
        setQuickMessages((current) => current.map((item) => item.id === messageId
          ? {
            ...item,
            anomalyNotificationStatus: notificationError ? 'failed' : 'sent',
            anomalyNotificationError: notificationError || undefined,
          }
          : item));
      } else {
        setQuickMessages((current) => current.map((item) => item.id === messageId
          ? {
            ...item,
            anomalyNotificationStatus: permission === 'denied' ? 'denied' : 'permission-needed',
          }
          : item));
      }
    } catch (error) {
      setQuickMessages((current) => current.map((item) => item.id === messageId
        ? {
          ...item,
          anomalyNotificationStatus: 'failed',
          anomalyNotificationError: getErrorMessage(error),
        }
        : item));
    }
  };

  const handleUndoEntry = async (messageId: string, transactionIds: string[]) => {
    try {
      setQuickMessages((current) => current.map((message) => message.id === messageId
        ? { ...message, transactionStatus: 'undoing', undoError: undefined }
        : message));
      const warning = await onUndoTransactions(transactionIds);
      setQuickMessages((current) => current.map((message) => message.id === messageId
        ? {
          ...message,
          transactionStatus: 'undone',
          text: 'Pencatatan dibatalkan.',
          saveWarning: warning || message.saveWarning,
          anomaly: undefined,
          anomalyNotificationStatus: undefined,
          anomalyNotificationError: undefined,
        }
        : message));
    } catch (error) {
      setQuickMessages((current) => current.map((message) => message.id === messageId
        ? {
          ...message,
          transactionStatus: 'saved',
          undoError: getErrorMessage(error),
        }
        : message));
    }
  };

  return (
    <>
      {!isOpen && (
        <button
          type="button"
          onClick={onOpen}
          aria-label={`Buka ${personaName}`}
          title={personaName}
          className="fixed right-4 bottom-[calc(5.5rem+env(safe-area-inset-bottom))] z-[45] inline-flex h-14 items-center gap-2 rounded-full border border-rose-500/30 bg-[#151315] px-4 text-rose-200 shadow-[0_8px_28px_rgba(0,0,0,0.4),0_0_18px_rgba(244,63,94,0.12)] transition hover:border-pink-400/50 hover:bg-[#21181B] active:scale-95 sm:bottom-6 sm:right-6 cursor-pointer"
        >
          <Sparkles className="h-5 w-5 text-pink-400" />
          <span className="text-sm font-semibold">{personaName}</span>
        </button>
      )}

      {isOpen && (
        <div
          className="fixed inset-0 z-[60] flex items-end justify-center bg-black/70 backdrop-blur-sm sm:items-center sm:justify-end sm:p-5"
          onClick={(event) => {
            if (event.target === event.currentTarget) onClose();
          }}
        >
          <section
            role="dialog"
            aria-modal="true"
            aria-label={`${personaName}, asisten AI Dantha Capital`}
            className="flex h-[min(90dvh,780px)] max-h-[92dvh] w-full max-w-xl flex-col overflow-hidden rounded-t-[28px] border border-rose-500/20 bg-zinc-950/95 text-white sm:rounded-[28px]"
          >
            <div className="mx-auto mt-3 h-1 w-10 shrink-0 rounded-full bg-white/25 sm:hidden" />
            <header className="flex shrink-0 items-center justify-between border-b border-rose-500/10 bg-[#151216] px-4 py-3 sm:px-5">
              <div className="flex min-w-0 items-center gap-3">
                <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full border border-pink-400/40 bg-gradient-to-br from-pink-500/25 to-rose-600/25 text-lg font-bold text-pink-200 shadow-[0_0_18px_rgba(236,72,153,0.16)]">
                  {personaName.charAt(0)}
                </span>
                <div className="min-w-0">
                  <h2 className="truncate text-sm font-bold text-zinc-100">{personaName}</h2>
                  <p className="flex items-center gap-1.5 text-[11px] text-pink-300">
                    <span className={`h-1.5 w-1.5 rounded-full ${isAskingAdvisor ? 'animate-pulse bg-pink-400' : 'bg-rose-400'}`} />
                    {isAskingAdvisor ? `${personaName} sedang mengetik...` : 'Online'}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={onClose}
                aria-label={`Tutup ${personaName}`}
                className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl text-zinc-300 transition hover:bg-white/10 hover:text-white active:scale-95 cursor-pointer"
              >
                <X className="h-5 w-5" />
              </button>
            </header>

            {activeMode === 'advisor' && !geminiApiKey.trim() && (
              <div className="flex shrink-0 items-center gap-3 border-b border-pink-500/15 bg-pink-500/5 px-4 py-3 sm:px-5">
                <KeyRound className="h-4 w-4 shrink-0 text-pink-300" strokeWidth={1.75} />
                <p className="min-w-0 flex-1 text-xs leading-relaxed text-zinc-300">
                  Aku belum terhubung ke Gemini. Tambahkan API Key di Pengaturan supaya aku bisa menjawab.
                </p>
                <button
                  type="button"
                  onClick={onOpenSettings}
                  className="min-h-11 shrink-0 rounded-xl bg-pink-500 px-3 text-xs font-semibold text-white transition hover:bg-pink-400"
                >
                  Atur Key
                </button>
              </div>
            )}

            <div role="tablist" aria-label="Mode Masacika" className="grid shrink-0 grid-cols-2 gap-2 border-b border-white/10 bg-[#111014] px-3 pb-2 sm:px-4">
              <button
                type="button"
                role="tab"
                aria-selected={activeMode === 'quick'}
                onClick={() => switchMode('quick')}
                className={`flex min-h-11 items-center justify-center gap-2 rounded-xl border px-3 text-xs font-semibold transition-colors cursor-pointer ${
                  activeMode === 'quick'
                    ? 'border-pink-400/35 bg-rose-500/10 text-pink-200'
                    : 'border-white/10 text-zinc-400 hover:bg-white/5 hover:text-zinc-200'
                }`}
              >
                <WalletCards className="h-4 w-4" />
                Catat Cepat
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={activeMode === 'advisor'}
                onClick={() => switchMode('advisor')}
                className={`flex min-h-11 items-center justify-center gap-2 rounded-xl border px-3 text-xs font-semibold transition-colors cursor-pointer ${
                  activeMode === 'advisor'
                    ? 'border-pink-400/35 bg-rose-500/10 text-pink-200'
                    : 'border-white/10 text-zinc-400 hover:bg-white/5 hover:text-zinc-200'
                }`}
              >
                <MessageCircle className="h-4 w-4" />
                Tanya Masacika
              </button>
            </div>

            <p className="shrink-0 border-b border-white/5 bg-[#111014] px-4 py-1.5 text-[10px] leading-relaxed text-zinc-500 sm:px-5">
              {activeMode === 'quick'
                ? 'Bahasa alami · langsung dicatat.'
                : `${transactionsSource === 'supabase' ? 'Seluruh data transaksi' : 'Data transaksi di perangkat'} (${transactions.length} transaksi)${transactionsSource === 'supabase' ? ' tersinkron di akunmu' : ' tersimpan di perangkat ini'} · Ringkasan saja.`}
            </p>
            {activeMode === 'advisor' && advisorHistoryErrors[persona] && (
              <p role="status" className="shrink-0 border-b border-rose-300/10 px-4 py-2 text-[10px] text-rose-200 sm:px-5">
                {advisorHistoryErrors[persona]}
              </p>
            )}

            <div
              ref={messageListRef}
              role="tabpanel"
              className="flex min-h-0 min-w-0 flex-1 flex-col gap-3 overflow-y-auto overscroll-contain bg-[#100E11] px-4 py-4 sm:px-5"
              style={{ backgroundImage: 'radial-gradient(rgba(244,63,94,0.07) 0.7px, transparent 0.7px)', backgroundSize: '18px 18px' }}
            >
              {visibleMessages.length === 0 && (
                <div className="m-auto max-w-sm px-2 text-center">
                  <span className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl border border-rose-500/20 bg-rose-500/10 text-rose-200">
                    {activeMode === 'quick' ? <WalletCards className="h-6 w-6" /> : <Sparkles className="h-6 w-6" />}
                  </span>
                  <p className="mt-3 text-sm font-semibold text-zinc-100">
                    {activeMode === 'quick' ? 'Catat transaksi dengan bahasa sehari-hari' : 'Tanya tentang kondisi keuanganmu'}
                  </p>
                  <p className="mt-1 text-xs leading-relaxed text-zinc-400">
                    {activeMode === 'quick'
                      ? 'Contoh: “beli makan 30rb operasional”, “gajian masuk 5jt”, atau “nabung darurat 500rb”.'
                      : 'Tanyakan pola pengeluaran, saldo kantong, atau rencana keuanganmu.'}
                  </p>
                  {activeMode === 'advisor' && (
                    <p className="mt-2 text-[11px] text-rose-200/70">
                      Read-only — asisten tidak dapat mengubah atau menghapus transaksi.
                    </p>
                  )}
                </div>
              )}

              {visibleMessages.map((message) => {
                const swipeOffset = swipeState?.messageId === message.id ? swipeState.deltaX : 0;
                const isSwipeDragging = swipeState?.messageId === message.id && swipeState.isDragging;
                return (
                <div
                  key={message.id}
                  className={`flex min-w-0 touch-pan-y ${message.role === 'user' ? 'justify-end' : 'justify-start'}`}
                  onPointerDown={(event) => handleMessagePointerDown(event, message)}
                  onPointerMove={(event) => handleMessagePointerMove(event, message)}
                  onPointerUp={(event) => handleMessagePointerUp(event, message)}
                  onPointerCancel={handleMessagePointerCancel}
                  onDoubleClick={(event) => handleMessageDoubleClick(event, message)}
                >
                  <div className="group relative min-w-0 max-w-[85%]">
                    {activeMode === 'advisor' && (
                      <span
                        aria-hidden="true"
                        className="pointer-events-none absolute -left-8 top-1/2 z-0 flex h-7 w-7 -translate-y-1/2 items-center justify-center rounded-full bg-rose-500/10 text-pink-300"
                        style={{
                          opacity: Math.min(swipeOffset / 48, 1),
                          transform: `translateY(-50%) scale(${0.7 + Math.min(swipeOffset / 64, 1) * 0.3})`,
                        }}
                      >
                        <Reply className="h-4 w-4" />
                      </span>
                    )}
                    <div
                      className={`relative z-10 min-w-0 whitespace-pre-wrap break-words rounded-2xl px-3.5 py-2.5 text-sm leading-relaxed [overflow-wrap:anywhere] ${
                        isSwipeDragging
                          ? 'transition-none'
                          : 'transition-transform duration-300 ease-[cubic-bezier(0.22,1,0.36,1)]'
                      } ${
                      message.role === 'user'
                        ? 'rounded-tr-sm border border-rose-500/30 bg-rose-950/65 text-rose-50'
                        : 'rounded-tl-sm border border-rose-500/15 bg-zinc-900/95 text-zinc-100'
                      }`}
                      style={{ transform: `translateX(${swipeOffset}px)` }}
                    >
                      {message.replyTo && (
                        <div className="mb-2 rounded-lg border-l-2 border-pink-400 bg-black/25 px-2.5 py-1.5">
                          <p className="text-[11px] font-semibold text-pink-200">{message.replyTo.senderName}</p>
                          <p className="mt-0.5 max-h-10 overflow-hidden whitespace-pre-wrap break-words text-xs leading-5 text-zinc-300 [overflow-wrap:anywhere]">
                            {message.replyTo.text}
                          </p>
                        </div>
                      )}
                      <p className="whitespace-pre-wrap break-words [overflow-wrap:anywhere]">{message.text}</p>

                      {message.transactionSuggestions && (
                        <div className="mt-3 rounded-xl border border-rose-300/20 bg-[#111014] p-3">
                        <div className="flex items-center justify-between gap-2">
                          <p className="text-xs font-semibold text-rose-100">
                            {message.transactionSuggestions.every((item) => item.status === 'saved')
                              ? 'Tersimpan'
                              : message.transactionSuggestions.every((item) => item.status === 'ignored' || item.status === 'saved')
                                ? 'Usulan diabaikan'
                                : 'Konfirmasi transaksi'}
                          </p>
                          <span className="text-[10px] text-zinc-500">
                            {message.transactionSuggestions.length} item
                          </span>
                        </div>
                        <div className="mt-2 space-y-2">
                          {message.transactionSuggestions.map((suggestion) => {
                            const entry = suggestion.entry;
                            const bucketLabels = {
                              OPERATIONAL: 'Operasional',
                              EMERGENCY: 'Dana Darurat',
                              INVESTMENT: 'Saham/Kripto',
                            };
                            const detail = entry.kind === 'transfer'
                              ? `Transfer · ${bucketLabels[entry.sourceBucket]} → ${bucketLabels[entry.destinationBucket]}`
                              : `${entry.type === 'income' ? 'Pemasukan' : 'Pengeluaran'} · ${getCategoryById(entry.category).name} · ${bucketLabels[entry.bucket_type]}`;
                            return (
                              <div key={suggestion.id} className="flex min-w-0 items-start justify-between gap-3 border-t border-white/5 pt-2">
                                <div className="min-w-0">
                                  <p className="break-words text-xs font-medium text-white [overflow-wrap:anywhere]">{entry.title}</p>
                                  <p className="mt-0.5 text-[10px] text-zinc-400">{detail}</p>
                                  {suggestion.error && (
                                    <p className="mt-1 text-[10px] text-rose-300">{suggestion.error}</p>
                                  )}
                                  {suggestion.warning && (
                                    <p className="mt-1 text-[10px] text-rose-200">{suggestion.warning}</p>
                                  )}
                                  {suggestion.status === 'saved' && (
                                    <p className="mt-1 text-[10px] text-emerald-300">Tersimpan</p>
                                  )}
                                  {suggestion.status === 'ignored' && (
                                    <p className="mt-1 text-[10px] text-zinc-500">Diabaikan</p>
                                  )}
                                  {suggestion.status === 'saving' && (
                                    <p className="mt-1 text-[10px] text-rose-200">Menyimpan…</p>
                                  )}
                                </div>
                                <span className="shrink-0 text-right text-xs font-semibold text-rose-100">
                                  {formatRupiah(entry.amount)}
                                </span>
                              </div>
                            );
                          })}
                        </div>
                        {message.transactionSuggestionWarnings?.map((warning) => (
                          <p key={warning} className="mt-2 text-[10px] text-rose-200">{warning}</p>
                        ))}
                        {message.transactionSuggestions.some(
                          (item) => item.status === 'pending' || item.status === 'failed',
                        ) && (
                          <div className="mt-3 flex gap-2">
                            <button
                              type="button"
                              onClick={() => void handleSaveSuggestedTransactions(persona, message.id)}
                              disabled={message.transactionSuggestions.some((item) => item.status === 'saving')}
                              className="min-h-10 flex-1 rounded-xl bg-pink-500 px-3 text-xs font-bold text-white transition hover:bg-pink-400 disabled:opacity-50"
                            >
                              Simpan ke Catatan
                            </button>
                            <button
                              type="button"
                              onClick={() => handleIgnoreSuggestedTransactions(persona, message.id)}
                              disabled={message.transactionSuggestions.some((item) => item.status === 'saving')}
                              className="min-h-10 rounded-xl border border-white/10 px-3 text-xs font-semibold text-zinc-300 transition hover:bg-white/5 disabled:opacity-50"
                            >
                              Abaikan
                            </button>
                            </div>
                          )}
                      </div>
                    )}

                      {message.entry && (
                        <div className="mt-3 w-full min-w-0 rounded-2xl border border-rose-500/15 bg-[#111014] p-3.5">
                        <div className="flex items-start justify-between gap-3">
                          <div className="min-w-0">
                            <p className="break-words font-semibold text-white">{message.entry.title}</p>
                            <p className="mt-1 text-xs text-zinc-400">
                              {message.entry.kind === 'transfer'
                                ? `${message.entry.sourceBucket === 'OPERATIONAL' ? 'Operasional' : message.entry.sourceBucket === 'EMERGENCY' ? 'Dana Darurat' : 'Saham/Kripto'} → ${message.entry.destinationBucket === 'OPERATIONAL' ? 'Operasional' : message.entry.destinationBucket === 'EMERGENCY' ? 'Dana Darurat' : 'Saham/Kripto'}`
                                : `${message.entry.type === 'income' ? 'Pemasukan' : 'Pengeluaran'} · ${message.entry.bucket_type === 'EMERGENCY' ? 'Dana Darurat' : message.entry.bucket_type === 'INVESTMENT' ? 'Saham/Kripto' : 'Operasional'} · ${getCategoryById(message.entry.category).name}`}
                            </p>
                          </div>
                          <span className="shrink-0 text-right font-bold text-rose-200">
                            {formatRupiah(message.entry.amount)}
                          </span>
                        </div>

                        {message.entry.kind === 'transaction'
                          && message.entry.type === 'expense'
                          && message.entry.bucket_type === 'EMERGENCY' && (
                          <div className="mt-3 flex gap-2 rounded-xl border border-rose-400/25 bg-rose-400/10 p-2.5 text-xs leading-relaxed text-rose-100">
                            <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0" />
                            Pengeluaran dari Dana Darurat. Pastikan kebutuhan ini bersifat mendesak.
                          </div>
                        )}

                        {message.anomaly && (
                          <div role="alert" aria-live="assertive" className="mt-3 rounded-xl border border-rose-300/25 bg-rose-400/10 p-3 text-xs leading-relaxed text-rose-100">
                            <div className="flex items-start gap-2">
                              <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-rose-300" />
                              <div>
                                {message.anomaly.kind === 'single'
                                  ? `Pengeluaran ${getCategoryById(message.anomaly.category).name} kali ini jauh di atas biasanya.`
                                    : `Total ${getCategoryById(message.anomaly.category).name} hari ini kelihatan lebih tinggi dari biasanya.`}
                                <p className="mt-1 text-rose-100/80">
                                  {message.anomaly.kind === 'single' ? 'Tercatat' : 'Totalnya'}
                                  {' '}
                                  {formatRupiah(message.anomaly.amount)} dibanding median
                                  {' '}
                                  {formatRupiah(message.anomaly.baseline)}
                                  {' '}
                                  dari {message.anomaly.comparisonCount}
                                  {message.anomaly.kind === 'single' ? ' transaksi sebelumnya' : ' hari pembanding'}
                                  <br />
                                  Coba cek dulu, ini memang sudah direncanakan atau ada yang keinput dua kali?
                                </p>
                              </div>
                            </div>

                            {message.anomalyNotificationStatus === 'permission-needed' && (
                              <div className="mt-3 border-t border-rose-300/15 pt-3">
                                <button
                                  type="button"
                                  onClick={() => void handleRequestAnomalyNotifications(message.id)}
                                  className="min-h-10 rounded-xl border border-rose-300/30 px-3 text-xs font-semibold text-rose-100 transition hover:bg-rose-300/10 cursor-pointer"
                                >
                                  Aktifkan notifikasi perangkat
                                </button>
                                <p className="mt-1.5 text-[10px] text-rose-100/65">
                                  Opsional; notifikasi browser tampil saat aplikasi atau browser aktif.
                                </p>
                              </div>
                            )}
                            {message.anomalyNotificationStatus === 'requesting' && (
                              <p className="mt-2 flex items-center gap-1.5 text-[11px] text-rose-100/80">
                                <LoaderCircle className="h-3.5 w-3.5 animate-spin" />
                                Menunggu izin browser…
                              </p>
                            )}
                            {message.anomalyNotificationStatus === 'sent' && (
                              <p className="mt-2 text-[10px] text-rose-100/65">
                                Notifikasi browser ditampilkan; bukan notifikasi push server.
                              </p>
                            )}
                            {message.anomalyNotificationStatus === 'denied' && (
                              <p className="mt-2 text-[10px] text-rose-100/65">
                                Izin notifikasi browser ditolak. Peringatan tetap tersedia di chat ini.
                              </p>
                            )}
                            {message.anomalyNotificationStatus === 'unsupported' && (
                              <p className="mt-2 text-[10px] text-rose-100/65">
                                Browser ini tidak mendukung notifikasi. Peringatan tetap tersedia di chat ini.
                              </p>
                            )}
                            {message.anomalyNotificationStatus === 'failed' && (
                              <p className="mt-2 text-[10px] text-rose-100/75">
                                Notifikasi browser gagal ditampilkan: {message.anomalyNotificationError}
                              </p>
                            )}
                          </div>
                        )}

                        {message.entry.kind === 'transfer' && (
                          <p className="mt-2 flex items-center gap-1.5 text-[11px] text-zinc-400">
                            <ArrowLeftRight className="h-3.5 w-3.5" />
                            Saldo berpindah antar-kantong tanpa menambah pengeluaran konsumsi.
                          </p>
                        )}
                        {message.entry.kind === 'transfer' && message.entry.sourceBucket === 'INVESTMENT' && (
                          <div className="mt-3 flex gap-2 rounded-xl border border-rose-400/25 bg-rose-400/10 p-2.5 text-xs leading-relaxed text-rose-100">
                            <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0" />
                            Transfer ini menarik dana dari kantong Saham/Kripto yang diproteksi.
                          </div>
                        )}
                        {message.entry.kind === 'transfer' && message.entry.sourceBucket === 'EMERGENCY' && (
                          <div className="mt-3 flex gap-2 rounded-xl border border-rose-400/25 bg-rose-400/10 p-2.5 text-xs leading-relaxed text-rose-100">
                            <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0" />
                            Pastikan transfer dari Dana Darurat memang diperlukan.
                          </div>
                        )}

                        {message.entry.notes && (
                          <p className="mt-2 break-words text-[11px] text-zinc-500">
                            Catatan: {message.entry.notes}
                          </p>
                        )}

                        {message.transactionStatus === 'saved' && (
                          <p className="mt-3 flex items-center gap-1.5 text-xs font-medium text-emerald-300">
                            <Check className="h-4 w-4" />
                            Tercatat
                          </p>
                        )}
                        {message.transactionStatus === 'undone' && (
                          <p className="mt-3 text-xs text-zinc-400">Pencatatan dibatalkan.</p>
                        )}
                        {message.transactionStatus === 'failed' && (
                          <p className="mt-3 flex items-start gap-1.5 text-xs text-rose-300">
                            <CircleAlert className="mt-0.5 h-4 w-4 shrink-0" />
                            {message.saveError}
                          </p>
                        )}
                        {message.saveWarning && (
                          <p className="mt-2 flex items-start gap-1.5 text-xs leading-relaxed text-rose-200" role="status">
                            <CircleAlert className="mt-0.5 h-4 w-4 shrink-0" />
                            {message.saveWarning}
                          </p>
                        )}
                        {message.undoError && (
                          <p className="mt-2 flex items-start gap-1.5 text-xs leading-relaxed text-rose-300" role="alert">
                            <CircleAlert className="mt-0.5 h-4 w-4 shrink-0" />
                            Gagal membatalkan: {message.undoError}
                          </p>
                        )}
                        {(message.transactionStatus === 'saving' || message.transactionStatus === 'undoing') && (
                          <p className="mt-3 flex items-center gap-1.5 text-xs text-zinc-300">
                            <LoaderCircle className="h-4 w-4 animate-spin text-pink-400" />
                            {message.transactionStatus === 'saving' ? 'Menyimpan…' : 'Membatalkan…'}
                          </p>
                        )}
                        {message.transactionStatus === 'saved' && message.transactionIds && (
                          <button
                            type="button"
                            onClick={() => void handleUndoEntry(message.id, message.transactionIds!)}
                            className="mt-3 inline-flex min-h-10 w-full items-center justify-center gap-1.5 rounded-xl border border-rose-300/25 px-3 text-xs font-semibold text-rose-100 transition hover:bg-rose-300/10 cursor-pointer"
                          >
                            Batalkan
                          </button>
                        )}
                        </div>
                      )}

                      {message.timestamp && (
                        <p className={`mt-2 flex items-center justify-end gap-1 text-right text-[10px] ${message.role === 'user' ? 'text-pink-200/65' : 'text-zinc-500'}`}>
                          {message.timestamp}
                          {message.role === 'user' && <span aria-label="Terkirim" className="font-bold text-pink-300">✓✓</span>}
                        </p>
                      )}
                    </div>
                  </div>
                </div>
                );
              })}

              {isCurrentModeLoading && (
                <div className="flex min-w-0 max-w-[85%] items-center gap-2 self-start break-words [overflow-wrap:anywhere] rounded-2xl border border-white/10 bg-[#191919] px-3.5 py-3 text-xs text-zinc-300">
                  <LoaderCircle className="h-4 w-4 animate-spin text-pink-400" />
                  {activeMode === 'quick' ? 'Memahami transaksi…' : `${personaName} sedang mengetik...`}
                </div>
              )}
            </div>

            <form
              onSubmit={activeMode === 'quick' ? handleQuickSubmit : handleAdvisorSubmit}
              className="flex shrink-0 flex-col gap-2 border-t border-rose-500/10 bg-[#151216] p-3 sm:p-4"
              style={{ paddingBottom: 'max(0.75rem, env(safe-area-inset-bottom))' }}
            >
              {activeMode === 'advisor' && replyingTo && (
                <div className="flex min-w-0 items-center gap-3 rounded-xl border-l-2 border-pink-400 bg-white/[0.04] px-3 py-2">
                  <div className="min-w-0 flex-1">
                    <p className="text-xs font-semibold text-pink-200">Membalas {replyingTo.senderName}</p>
                    <p className="mt-0.5 max-h-10 overflow-hidden whitespace-pre-wrap break-words text-xs leading-5 text-zinc-300 [overflow-wrap:anywhere]">
                      {replyingTo.text}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setReplyingTo(null)}
                    aria-label="Batalkan balasan"
                    className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg text-zinc-300 transition hover:bg-white/10"
                  >
                    <X className="h-4 w-4" />
                  </button>
                </div>
              )}
              {activeMode === 'advisor' && selectedImage && (
                <div className="flex items-center gap-3 self-start rounded-xl border border-white/10 bg-white/5 p-2">
                  <img
                    src={selectedImage.previewUrl}
                    alt="Pratinjau gambar terkompresi"
                    className="h-16 w-16 rounded-lg object-cover"
                  />
                  <span className="text-xs text-zinc-300">Gambar siap dikirim</span>
                  <button
                    type="button"
                    onClick={clearSelectedImage}
                    aria-label="Hapus lampiran gambar"
                    className="flex h-9 w-9 items-center justify-center rounded-lg text-zinc-300 hover:bg-white/10"
                  >
                    <X className="h-4 w-4" />
                  </button>
                </div>
              )}
              {imageError && activeMode === 'advisor' && (
                <p role="alert" className="text-xs text-rose-300">{imageError}</p>
              )}
              {isCompressingImage && activeMode === 'advisor' && (
                <p className="text-xs text-zinc-400">Mengompres gambar…</p>
              )}
              <div className="flex min-w-0 items-end gap-2">
                {activeMode === 'advisor' && (
                  <>
                    <input
                      ref={imageInputRef}
                      type="file"
                      accept="image/*"
                      onChange={(event) => void handleImageSelection(event)}
                      className="hidden"
                      aria-label="Pilih gambar untuk Advisor"
                    />
                  </>
                )}
                <div className="flex min-h-12 min-w-0 flex-1 items-end rounded-[26px] border border-rose-500/20 bg-[#211C21] px-1.5 transition focus-within:border-pink-400/60 focus-within:ring-2 focus-within:ring-pink-500/10">
                  {activeMode === 'advisor' && (
                    <button
                      type="button"
                      onClick={() => imageInputRef.current?.click()}
                      disabled={isCurrentModeLoading || isCompressingImage}
                      aria-label="Lampirkan gambar"
                      className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-rose-300 transition hover:bg-rose-500/10 disabled:opacity-40"
                    >
                      <Paperclip className="h-5 w-5" />
                    </button>
                  )}
                  <textarea
                    ref={textareaRef}
                    value={activeDraft}
                    onChange={(event) => {
                      setDraft(event.currentTarget.value);
                      if (initialAdvisorPrompt) {
                        setMode('advisor');
                        onAdvisorPromptConsumed();
                      }
                    }}
                    onKeyDown={(event) => {
                      if (event.key === 'Enter' && !event.shiftKey && !event.nativeEvent.isComposing) {
                        event.preventDefault();
                        event.currentTarget.form?.requestSubmit();
                      }
                    }}
                    rows={1}
                    placeholder={activeMode === 'quick' ? 'Tulis transaksi…' : 'Tanyakan kondisi keuangan…'}
                    aria-label={activeMode === 'quick' ? 'Tulis transaksi untuk dicatat' : 'Tulis pertanyaan ke advisor'}
                    disabled={isCurrentModeLoading}
                    className="min-h-11 max-h-32 min-w-0 flex-1 resize-none overflow-y-auto whitespace-pre-wrap break-words bg-transparent px-2 py-2.5 text-sm leading-6 text-white outline-none placeholder:text-zinc-500 disabled:opacity-60"
                  />
                </div>
                <button
                  type="submit"
                  disabled={(!activeDraft.trim() && !(activeMode === 'advisor' && selectedImage)) || isCurrentModeLoading || isCompressingImage}
                  aria-label={activeMode === 'quick' ? 'Proses transaksi' : 'Tanyakan kepada advisor'}
                  className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-pink-500 to-rose-600 text-white shadow-[0_4px_14px_rgba(236,72,153,0.22)] transition hover:brightness-110 disabled:cursor-not-allowed disabled:opacity-40 cursor-pointer"
                >
                  <Send className="h-5 w-5" />
                </button>
              </div>
            </form>
          </section>
        </div>
      )}
    </>
  );
}
