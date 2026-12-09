import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import { Note, Task, Transaction, TransactionBucket } from '../types';

let supabaseInstance: SupabaseClient | null = null;

export function getSupabaseClient(): SupabaseClient | null {
  const url = import.meta.env.VITE_SUPABASE_URL?.trim() || '';
  const anonKey = import.meta.env.VITE_SUPABASE_ANON_KEY?.trim() || '';
  if (!url || !anonKey) {
    return null;
  }
  if (!supabaseInstance) {
    try {
      supabaseInstance = createClient(url, anonKey, {
        auth: {
          persistSession: true,
          autoRefreshToken: true,
          detectSessionInUrl: true,
        },
      });
    } catch (e) {
      console.error('Failed to initialize Supabase client:', e);
      return null;
    }
  }
  return supabaseInstance;
}

export interface ChatMessageRecord {
  id: string;
  user_id: string;
  role: 'user' | 'assistant';
  content: string;
  created_at: string;
}

export async function fetchUserChatMessagesFromSupabase(userId: string): Promise<ChatMessageRecord[] | null> {
  const supabase = getSupabaseClient();
  if (!supabase || !userId) return null;
  const { data, error } = await supabase
    .from('chat_messages')
    .select('id, user_id, role, content, created_at')
    .eq('user_id', userId)
    .order('created_at', { ascending: true })
    .order('id', { ascending: true });
  if (error) {
    console.error('Error fetching chat history from Supabase:', error);
    return null;
  }
  return (data || []).filter((row) => row.user_id === userId) as ChatMessageRecord[];
}

export async function saveChatMessageToSupabase(
  userId: string,
  message: Pick<ChatMessageRecord, 'id' | 'role' | 'content'> & { created_at?: string },
): Promise<boolean> {
  const supabase = getSupabaseClient();
  if (!supabase || !userId) return false;
  const { error } = await supabase.from('chat_messages').upsert({
    id: message.id,
    user_id: userId,
    role: message.role,
    content: message.content,
    created_at: message.created_at || new Date().toISOString(),
  });
  if (error) {
    console.error('Error saving chat message to Supabase:', error);
    return false;
  }
  return true;
}

// Fetch all transactions for a user
export async function fetchUserTransactionsFromSupabase(userId: string): Promise<Transaction[] | null> {
  const supabase = getSupabaseClient();
  if (!supabase) return null;

  try {
    const pageSize = 1000;
    const rows: any[] = [];
    for (let offset = 0; ; offset += pageSize) {
      const { data, error } = await supabase
        .from('transactions')
        .select('*')
        .eq('user_id', userId)
        .order('date', { ascending: true })
        .order('time', { ascending: true })
        .order('created_at', { ascending: true })
        .order('id', { ascending: true })
        .range(offset, offset + pageSize - 1);

      if (error) {
        console.error('Error fetching transactions from Supabase:', error);
        return null;
      }

      const page = data || [];
      rows.push(...page);
      if (page.length < pageSize) break;
    }

    return rows.map((row: any) => ({
      id: row.id,
      type: row.type,
      bucket_type: (['OPERATIONAL', 'EMERGENCY', 'INVESTMENT'].includes(row.bucket_type)
        ? row.bucket_type
        : 'OPERATIONAL') as TransactionBucket,
      is_locked: Boolean(row.is_locked),
      title: row.title,
      amount: Number(row.amount),
      category: row.category,
      date: row.date,
      time: row.time,
      notes: row.notes || '',
      paymentMethod: row.payment_method,
      receiptImage: row.receipt_image || undefined,
      items: row.items ? (typeof row.items === 'string' ? JSON.parse(row.items) : row.items) : undefined,
      createdAt: row.created_at ? new Date(row.created_at).getTime() : Date.now(),
    }));
  } catch (e) {
    console.error('Supabase fetch exception:', e);
    return null;
  }
}

export interface TransactionSaveResult {
  success: boolean;
  error?: string;
}

// Upsert a transaction and retain the Supabase error detail for user-facing flows.
export async function saveTransactionToSupabaseWithDetails(
  userId: string,
  tx: Transaction,
): Promise<TransactionSaveResult> {
  let supabase: SupabaseClient | null;
  try {
    supabase = getSupabaseClient();
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Tidak dapat menginisialisasi Supabase.';
    return { success: false, error: message };
  }
  if (!supabase) {
    return {
      success: false,
      error: 'Supabase belum dikonfigurasi. Periksa URL dan anon key di Pengaturan.',
    };
  }

  try {
    const payload = {
      id: tx.id,
      user_id: userId,
      type: tx.type,
      bucket_type: tx.bucket_type || 'OPERATIONAL',
      is_locked: tx.is_locked ?? false,
      title: tx.title,
      amount: tx.amount,
      category: tx.category,
      date: tx.date,
      time: tx.time,
      notes: tx.notes || null,
      payment_method: tx.paymentMethod,
      receipt_image: tx.receiptImage || null,
      items: tx.items || null,
      created_at: new Date(tx.createdAt).toISOString(),
    };

    const { error } = await supabase.from('transactions').upsert(payload);
    if (error) {
      console.error('Error saving transaction to Supabase:', error);
      const details = [error.message, error.details, error.hint].filter(Boolean).join(' ');
      return { success: false, error: details || 'Supabase menolak penyimpanan transaksi.' };
    }
    return { success: true };
  } catch (e) {
    console.error('Supabase save exception:', e);
    return {
      success: false,
      error: e instanceof Error ? e.message : 'Terjadi kesalahan saat menyimpan ke Supabase.',
    };
  }
}

// Boolean wrapper retained for existing save flows that do not display errors inline.
export async function saveTransactionToSupabase(userId: string, tx: Transaction): Promise<boolean> {
  const result = await saveTransactionToSupabaseWithDetails(userId, tx);
  return result.success;
}

export async function deleteTransactionsFromSupabaseWithDetails(
  userId: string,
  txIds: string[],
): Promise<TransactionSaveResult> {
  const supabase = getSupabaseClient();
  if (!supabase) {
    return { success: false, error: 'Supabase belum dikonfigurasi.' };
  }
  if (txIds.length === 0) return { success: true };

  try {
    const { error } = await supabase
      .from('transactions')
      .delete()
      .in('id', txIds)
      .eq('user_id', userId);

    if (error) {
      console.error('Error deleting transaction from Supabase:', error);
      return { success: false, error: error.message || 'Supabase menolak penghapusan transaksi.' };
    }
    return { success: true };
  } catch (e) {
    console.error('Supabase delete exception:', e);
    return {
      success: false,
      error: e instanceof Error ? e.message : 'Terjadi kesalahan saat menghapus transaksi dari Supabase.',
    };
  }
}

// Delete transaction from Supabase
export async function deleteTransactionFromSupabase(userId: string, txId: string): Promise<boolean> {
  const result = await deleteTransactionsFromSupabaseWithDetails(userId, [txId]);
  return result.success;
}

// Push local transactions to Supabase if missing
export async function syncAllLocalToSupabase(userId: string, localTxList: Transaction[]): Promise<boolean> {
  const supabase = getSupabaseClient();
  if (!supabase || localTxList.length === 0) return false;

  try {
    const payloadList = localTxList.map((tx) => ({
      id: tx.id,
      user_id: userId,
      type: tx.type,
      bucket_type: tx.bucket_type || 'OPERATIONAL',
      is_locked: tx.is_locked ?? false,
      title: tx.title,
      amount: tx.amount,
      category: tx.category,
      date: tx.date,
      time: tx.time,
      notes: tx.notes || null,
      payment_method: tx.paymentMethod,
      receipt_image: tx.receiptImage || null,
      items: tx.items || null,
      created_at: new Date(tx.createdAt).toISOString(),
    }));

    const { error } = await supabase.from('transactions').upsert(payloadList);
    if (error) {
      console.error('Error syncing local transactions to Supabase:', error);
      return false;
    }
    return true;
  } catch (e) {
    console.error('Supabase bulk sync exception:', e);
    return false;
  }
}

export async function fetchUserTasksFromSupabase(userId: string): Promise<Task[] | null> {
  const supabase = getSupabaseClient();
  if (!supabase) return null;

  try {
    const pageSize = 1000;
    const rows: any[] = [];
    for (let offset = 0; ; offset += pageSize) {
      const { data, error } = await supabase
        .from('tasks')
        .select('*')
        .eq('user_id', userId)
        .order('created_at', { ascending: false })
        .order('id', { ascending: true })
        .range(offset, offset + pageSize - 1);

      if (error) {
        console.error('Error fetching tasks from Supabase:', error);
        return null;
      }

      const page = data || [];
      rows.push(...page);
      if (page.length < pageSize) break;
    }

    return rows.map((row: any) => ({
      id: row.id,
      title: row.title,
      description: row.description || '',
      dueDate: row.due_date || undefined,
      dueTime: row.due_time ? String(row.due_time).slice(0, 5) : undefined,
      isCompleted: Boolean(row.is_completed),
      priority: ['low', 'medium', 'high'].includes(row.priority) ? row.priority : 'medium',
      completedAt: row.completed_at === null || row.completed_at === undefined
        ? undefined
        : Number(row.completed_at),
      createdAt: row.created_at ? new Date(row.created_at).getTime() : Date.now(),
      updatedAt: row.updated_at ? new Date(row.updated_at).getTime() : Date.now(),
    }));
  } catch (error) {
    console.error('Supabase task fetch exception:', error);
    return null;
  }
}

export async function saveTaskToSupabase(userId: string, task: Task): Promise<boolean> {
  const supabase = getSupabaseClient();
  if (!supabase) return false;

  const { error } = await supabase.from('tasks').upsert({
    id: task.id,
    user_id: userId,
    title: task.title,
    description: task.description,
    due_date: task.dueDate || null,
    due_time: task.dueTime || null,
    is_completed: task.isCompleted,
    priority: task.priority || 'medium',
    completed_at: task.completedAt ?? null,
    created_at: new Date(task.createdAt).toISOString(),
    updated_at: new Date(task.updatedAt).toISOString(),
  });

  if (error) {
    console.error('Error saving task to Supabase:', error);
    return false;
  }
  return true;
}

export async function deleteTaskFromSupabase(userId: string, taskId: string): Promise<boolean> {
  const supabase = getSupabaseClient();
  if (!supabase) return false;

  const { error } = await supabase.from('tasks').delete().eq('id', taskId).eq('user_id', userId);
  if (error) {
    console.error('Error deleting task from Supabase:', error);
    return false;
  }
  return true;
}

export async function syncAllLocalTasksToSupabase(userId: string, tasks: Task[]): Promise<boolean> {
  if (tasks.length === 0) return true;
  const supabase = getSupabaseClient();
  if (!supabase) return false;

  const payload = tasks.map((task) => ({
    id: task.id,
    user_id: userId,
    title: task.title,
    description: task.description,
    due_date: task.dueDate || null,
    due_time: task.dueTime || null,
    is_completed: task.isCompleted,
    priority: task.priority || 'medium',
    completed_at: task.completedAt ?? null,
    created_at: new Date(task.createdAt).toISOString(),
    updated_at: new Date(task.updatedAt).toISOString(),
  }));
  const { error } = await supabase.from('tasks').upsert(payload);
  if (error) {
    console.error('Error syncing tasks to Supabase:', error);
    return false;
  }
  return true;
}

export async function fetchUserNotesFromSupabase(userId: string): Promise<Note[] | null> {
  const supabase = getSupabaseClient();
  if (!supabase) return null;

  try {
    const { data, error } = await supabase
      .from('notes')
      .select('*')
      .eq('user_id', userId)
      .order('updated_at', { ascending: false });

    if (error) {
      console.error('Error fetching notes from Supabase:', error);
      return null;
    }

    return (data || []).map((row: any) => ({
      id: row.id,
      title: row.title,
      content: row.content || '',
      category: row.category || undefined,
      isPinned: Boolean(row.is_pinned),
      createdAt: row.created_at ? new Date(row.created_at).getTime() : Date.now(),
      updatedAt: row.updated_at ? new Date(row.updated_at).getTime() : Date.now(),
    }));
  } catch (error) {
    console.error('Supabase note fetch exception:', error);
    return null;
  }
}

export async function saveNoteToSupabase(userId: string, note: Note): Promise<boolean> {
  const supabase = getSupabaseClient();
  if (!supabase) return false;

  const { error } = await supabase.from('notes').upsert({
    id: note.id,
    user_id: userId,
    title: note.title,
    content: note.content,
    category: note.category || null,
    is_pinned: note.isPinned ?? false,
    created_at: new Date(note.createdAt).toISOString(),
    updated_at: new Date(note.updatedAt).toISOString(),
  });

  if (error) {
    console.error('Error saving note to Supabase:', error);
    return false;
  }
  return true;
}

export async function deleteNoteFromSupabase(userId: string, noteId: string): Promise<boolean> {
  const supabase = getSupabaseClient();
  if (!supabase) return false;

  const { error } = await supabase.from('notes').delete().eq('id', noteId).eq('user_id', userId);
  if (error) {
    console.error('Error deleting note from Supabase:', error);
    return false;
  }
  return true;
}

export async function syncAllLocalNotesToSupabase(userId: string, notes: Note[]): Promise<boolean> {
  if (notes.length === 0) return true;
  const supabase = getSupabaseClient();
  if (!supabase) return false;

  const payload = notes.map((note) => ({
    id: note.id,
    user_id: userId,
    title: note.title,
    content: note.content,
    category: note.category || null,
    is_pinned: note.isPinned ?? false,
    created_at: new Date(note.createdAt).toISOString(),
    updated_at: new Date(note.updatedAt).toISOString(),
  }));
  const { error } = await supabase.from('notes').upsert(payload);
  if (error) {
    console.error('Error syncing notes to Supabase:', error);
    return false;
  }
  return true;
}
