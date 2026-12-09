import { FormEvent, useMemo, useState } from 'react';
import {
  CalendarDays,
  Check,
  ChevronLeft,
  ChevronRight,
  Circle,
  ClipboardList,
  FileText,
  Pin,
  Plus,
  Search,
  Pencil,
  Trash2,
} from 'lucide-react';
import type { Note, NoteCategory, Task, TaskPriority } from '../types';

interface TasksNotesProps {
  tasks: Task[];
  notes: Note[];
  onSaveTask: (task: Task) => void;
  onToggleTask: (task: Task) => void;
  onDeleteTask: (id: string) => void;
  onSaveNote: (note: Note) => void;
  onDeleteNote: (id: string) => void;
  initialTab?: PlannerTab;
}

type PlannerTab = 'tasks' | 'notes';
type TaskStatusFilter = 'all' | 'active' | 'completed';

const taskPriorities: { value: TaskPriority; label: string }[] = [
  { value: 'low', label: 'Rendah' },
  { value: 'medium', label: 'Sedang' },
  { value: 'high', label: 'Tinggi' },
];

const noteCategories: NoteCategory[] = ['Keuangan', 'Kuliah/Kerja', 'Ide', 'Pribadi'];

function createId(prefix: string): string {
  return `${prefix}_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
}

function toDateKey(date: Date): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

function getPriorityLabel(priority: TaskPriority | undefined): string {
  return taskPriorities.find((item) => item.value === priority)?.label ?? 'Sedang';
}

function getPriorityStyle(priority: TaskPriority | undefined): string {
  if (priority === 'high') return 'border-amber-400/30 bg-amber-400/10 text-amber-700 dark:text-amber-300';
  if (priority === 'low') return 'border-slate-300 bg-slate-100 text-slate-600 dark:border-white/10 dark:bg-white/[0.04] dark:text-slate-400';
  return 'border-yellow-500/25 bg-yellow-500/10 text-yellow-700 dark:text-yellow-300';
}

function getCategoryStyle(category: NoteCategory | undefined): string {
  if (category === 'Keuangan') return 'border-amber-400/25 bg-amber-400/10 text-amber-700 dark:text-amber-300';
  if (category === 'Kuliah/Kerja') return 'border-sky-400/25 bg-sky-400/10 text-sky-700 dark:text-sky-300';
  if (category === 'Ide') return 'border-zinc-400/30 bg-zinc-400/10 text-zinc-700 dark:text-zinc-300';
  return 'border-slate-300 bg-slate-100 text-slate-600 dark:border-white/10 dark:bg-white/[0.04] dark:text-slate-300';
}

function formatUpdatedAt(timestamp: number): string {
  return new Intl.DateTimeFormat('id-ID', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  }).format(new Date(timestamp));
}

export function TasksNotes({ tasks, notes, onSaveTask, onToggleTask, onDeleteTask, onSaveNote, onDeleteNote, initialTab = 'tasks' }: TasksNotesProps) {
  const [activeTab, setActiveTab] = useState<PlannerTab>(initialTab);
  const [taskTitle, setTaskTitle] = useState('');
  const [taskDescription, setTaskDescription] = useState('');
  const [taskDueDate, setTaskDueDate] = useState('');
  const [taskDueTime, setTaskDueTime] = useState('');
  const [taskPriority, setTaskPriority] = useState<TaskPriority>('medium');
  const [taskStatusFilter, setTaskStatusFilter] = useState<TaskStatusFilter>('all');
  const [priorityFilter, setPriorityFilter] = useState<TaskPriority | 'all'>('all');
  const [taskDateFilter, setTaskDateFilter] = useState<string | null>(null);
  const [calendarMonth, setCalendarMonth] = useState(() => {
    const now = new Date();
    return { year: now.getFullYear(), month: now.getMonth() + 1 };
  });
  const [editingTaskId, setEditingTaskId] = useState<string | null>(null);
  const [noteTitle, setNoteTitle] = useState('');
  const [noteContent, setNoteContent] = useState('');
  const [noteCategory, setNoteCategory] = useState<NoteCategory>('Pribadi');
  const [noteSearch, setNoteSearch] = useState('');
  const [editingNoteId, setEditingNoteId] = useState<string | null>(null);

  const resetTaskForm = () => {
    setTaskTitle('');
    setTaskDescription('');
    setTaskDueDate('');
    setTaskDueTime('');
    setTaskPriority('medium');
    setEditingTaskId(null);
  };

  const resetNoteForm = () => {
    setNoteTitle('');
    setNoteContent('');
    setNoteCategory('Pribadi');
    setEditingNoteId(null);
  };

  const handleSaveTask = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const existingTask = tasks.find((task) => task.id === editingTaskId);
    const now = Date.now();
    onSaveTask({
      id: existingTask?.id || createId('task'),
      title: taskTitle.trim(),
      description: taskDescription.trim(),
      dueDate: taskDueDate || undefined,
      dueTime: taskDueTime || undefined,
      isCompleted: existingTask?.isCompleted || false,
      priority: taskPriority,
      completedAt: existingTask?.completedAt,
      createdAt: existingTask?.createdAt || now,
      updatedAt: now,
    });
    resetTaskForm();
  };

  const handleSaveNote = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const existingNote = notes.find((note) => note.id === editingNoteId);
    const now = Date.now();
    onSaveNote({
      id: existingNote?.id || createId('note'),
      title: noteTitle.trim(),
      content: noteContent.trim(),
      category: noteCategory,
      isPinned: existingNote?.isPinned ?? false,
      createdAt: existingNote?.createdAt || now,
      updatedAt: now,
    });
    resetNoteForm();
  };

  const startEditingTask = (task: Task) => {
    setTaskTitle(task.title);
    setTaskDescription(task.description);
    setTaskDueDate(task.dueDate || '');
    setTaskDueTime(task.dueTime || '');
    setTaskPriority(task.priority || 'medium');
    setEditingTaskId(task.id);
  };

  const startEditingNote = (note: Note) => {
    setNoteTitle(note.title);
    setNoteContent(note.content);
    setNoteCategory(note.category || 'Pribadi');
    setEditingNoteId(note.id);
  };

  const today = new Date();
  const todayKey = toDateKey(today);
  const nextWeek = new Date(today);
  nextWeek.setDate(nextWeek.getDate() + 7);
  const nextWeekKey = toDateKey(nextWeek);
  const activeCount = tasks.filter((task) => !task.isCompleted).length;
  const completedTodayCount = tasks.filter((task) => {
    if (!task.isCompleted) return false;
    return toDateKey(new Date(task.completedAt ?? task.updatedAt)) === todayKey;
  }).length;
  const dueSoonCount = tasks.filter((task) => (
    !task.isCompleted && Boolean(task.dueDate) && task.dueDate! <= nextWeekKey
  )).length;

  const priorityRank: Record<TaskPriority, number> = { high: 0, medium: 1, low: 2 };
  const visibleTasks = [...tasks]
    .filter((task) => {
      if (taskStatusFilter === 'active' && task.isCompleted) return false;
      if (taskStatusFilter === 'completed' && !task.isCompleted) return false;
      if (taskDateFilter && task.dueDate !== taskDateFilter) return false;
      return priorityFilter === 'all' || (task.priority || 'medium') === priorityFilter;
    })
    .sort((a, b) => (
      Number(a.isCompleted) - Number(b.isCompleted)
      || priorityRank[a.priority || 'medium'] - priorityRank[b.priority || 'medium']
      || (a.dueDate || '9999-12-31').localeCompare(b.dueDate || '9999-12-31')
    ));

  const searchTerm = noteSearch.trim().toLocaleLowerCase('id-ID');
  const visibleNotes = [...notes]
    .filter((note) => !searchTerm || `${note.title} ${note.content} ${note.category || 'Pribadi'}`.toLocaleLowerCase('id-ID').includes(searchTerm))
    .sort((a, b) => Number(Boolean(b.isPinned)) - Number(Boolean(a.isPinned)) || b.updatedAt - a.updatedAt);

  const taskStatusFilters: { value: TaskStatusFilter; label: string }[] = [
    { value: 'all', label: 'Semua' },
    { value: 'active', label: 'Aktif' },
    { value: 'completed', label: 'Selesai' },
  ];

  const tasksByDate = useMemo(() => tasks.reduce<Record<string, number>>((counts, task) => {
    if (task.dueDate) counts[task.dueDate] = (counts[task.dueDate] || 0) + 1;
    return counts;
  }, {}), [tasks]);

  const taskCalendarDays = useMemo(() => {
    const { year, month } = calendarMonth;
    const firstDay = new Date(year, month - 1, 1);
    const offset = (firstDay.getDay() + 6) % 7;
    const daysInMonth = new Date(year, month, 0).getDate();
    return Array.from({ length: Math.ceil((offset + daysInMonth) / 7) * 7 }, (_, index) => {
      const day = index - offset + 1;
      if (day < 1 || day > daysInMonth) return null;
      return `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
    });
  }, [calendarMonth]);

  const shiftCalendarMonth = (delta: number) => {
    setCalendarMonth(({ year, month }) => {
      const next = new Date(year, month - 1 + delta, 1);
      return { year: next.getFullYear(), month: next.getMonth() + 1 };
    });
  };

  return (
    <section className="space-y-5 sm:space-y-6">
      <header className="relative overflow-hidden rounded-3xl border border-amber-400/20 bg-gradient-to-br from-white via-amber-50/40 to-white p-5 shadow-sm dark:from-[#1c1b19] dark:via-[#191817] dark:to-[#151413] sm:p-6">
        <div className="pointer-events-none absolute -right-10 -top-20 h-48 w-48 rounded-full bg-amber-400/10 blur-3xl" />
        <div className="relative flex flex-col gap-5 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <p className="text-[11px] font-bold uppercase tracking-[0.2em] text-amber-700 dark:text-amber-300">Ruang pribadi</p>
            <h1 className="mt-1 text-2xl font-bold tracking-tight text-slate-900 dark:text-white">Rencana & Catatan</h1>
            <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">Atur langkah kecil dan simpan ide pentingmu.</p>
          </div>
          <div className="grid w-full grid-cols-2 rounded-xl border border-slate-200 bg-white/70 p-1 dark:border-white/10 dark:bg-black/20 sm:w-auto" role="tablist" aria-label="Rencana dan catatan">
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'tasks'}
              onClick={() => setActiveTab('tasks')}
              className={`inline-flex items-center justify-center gap-2 rounded-lg px-4 py-2.5 text-sm font-semibold transition-colors ${activeTab === 'tasks' ? 'bg-amber-400/15 text-amber-800 shadow-sm dark:text-amber-200' : 'text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-white'}`}
            >
              <ClipboardList className="h-4 w-4" /> To-do <span className="rounded-full bg-black/[0.05] px-1.5 py-0.5 text-[10px] dark:bg-white/[0.08]">{activeCount}</span>
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'notes'}
              onClick={() => setActiveTab('notes')}
              className={`inline-flex items-center justify-center gap-2 rounded-lg px-4 py-2.5 text-sm font-semibold transition-colors ${activeTab === 'notes' ? 'bg-amber-400/15 text-amber-800 shadow-sm dark:text-amber-200' : 'text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-white'}`}
            >
              <FileText className="h-4 w-4" /> Catatan <span className="rounded-full bg-black/[0.05] px-1.5 py-0.5 text-[10px] dark:bg-white/[0.08]">{notes.length}</span>
            </button>
          </div>
        </div>
      </header>

      <div className="grid grid-cols-3 gap-2.5 sm:gap-3">
        <article className="rounded-2xl border border-amber-400/20 bg-white p-3 dark:bg-[#1C1C1E] sm:p-4">
          <p className="text-[10px] font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400 sm:text-xs">Tugas aktif</p>
          <p className="mt-1 text-xl font-bold text-slate-900 dark:text-white sm:text-2xl">{activeCount}</p>
        </article>
        <article className="rounded-2xl border border-emerald-500/15 bg-white p-3 dark:bg-[#1C1C1E] sm:p-4">
          <p className="text-[10px] font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400 sm:text-xs">Selesai hari ini</p>
          <p className="mt-1 text-xl font-bold text-emerald-700 dark:text-emerald-300 sm:text-2xl">{completedTodayCount}</p>
        </article>
        <article className="rounded-2xl border border-rose-400/15 bg-white p-3 dark:bg-[#1C1C1E] sm:p-4">
          <p className="text-[10px] font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400 sm:text-xs">Tenggat dekat</p>
          <p className="mt-1 text-xl font-bold text-rose-600 dark:text-rose-300 sm:text-2xl">{dueSoonCount}</p>
        </article>
      </div>

      {activeTab === 'tasks' ? (
        <div className="space-y-4">
          <section className="rounded-2xl border border-black/[0.06] bg-white p-4 dark:border-white/[0.08] dark:bg-[#1C1C1E] sm:p-5" aria-labelledby="task-calendar-title">
            <div className="flex items-center justify-between gap-3">
              <div>
                <p className="text-[10px] font-bold uppercase tracking-[0.16em] text-amber-700 dark:text-amber-300">Target tanggal</p>
                <h2 id="task-calendar-title" className="mt-1 text-base font-bold text-slate-900 dark:text-white">Kalender agenda</h2>
              </div>
              <div className="flex items-center gap-1">
                <button type="button" onClick={() => shiftCalendarMonth(-1)} aria-label="Bulan sebelumnya" className="rounded-lg p-2 text-slate-500 hover:bg-slate-100 dark:hover:bg-white/[0.06]"><ChevronLeft className="h-4 w-4" /></button>
                <span className="min-w-28 text-center text-xs font-semibold text-slate-700 dark:text-slate-200">{new Intl.DateTimeFormat('id-ID', { month: 'long', year: 'numeric' }).format(new Date(calendarMonth.year, calendarMonth.month - 1, 1))}</span>
                <button type="button" onClick={() => shiftCalendarMonth(1)} aria-label="Bulan berikutnya" className="rounded-lg p-2 text-slate-500 hover:bg-slate-100 dark:hover:bg-white/[0.06]"><ChevronRight className="h-4 w-4" /></button>
              </div>
            </div>
            <div className="mt-3 grid grid-cols-7 gap-1 text-center text-[10px] font-semibold text-slate-400"><span>Sen</span><span>Sel</span><span>Rab</span><span>Kam</span><span>Jum</span><span>Sab</span><span>Min</span></div>
            <div className="mt-1 grid grid-cols-7 gap-1">
              {taskCalendarDays.map((date, index) => date ? (
                <button key={date} type="button" onClick={() => setTaskDateFilter(taskDateFilter === date ? null : date)} className={`relative min-h-10 rounded-lg border p-1 text-xs transition ${taskDateFilter === date ? 'border-amber-400 bg-amber-400/15 text-amber-800 dark:text-amber-200' : 'border-transparent text-slate-700 hover:border-slate-200 dark:text-slate-300 dark:hover:border-white/10'}`}>
                  {Number(date.slice(-2))}
                  {tasksByDate[date] && <span className="absolute bottom-1 left-1/2 h-1 w-1 -translate-x-1/2 rounded-full bg-amber-500" aria-label={`${tasksByDate[date]} target`} />}
                </button>
              ) : <span key={`empty-${index}`} className="min-h-10" />)}
            </div>
            {taskDateFilter && <button type="button" onClick={() => setTaskDateFilter(null)} className="mt-3 text-xs font-semibold text-amber-700 hover:underline dark:text-amber-300">Tampilkan semua target</button>}
          </section>
          <div className="flex flex-col gap-3 rounded-2xl border border-black/[0.06] bg-white p-3 dark:border-white/[0.08] dark:bg-[#1C1C1E] sm:flex-row sm:items-center sm:justify-between sm:p-4">
            <div className="flex flex-wrap gap-1.5" aria-label="Filter status tugas">
              {taskStatusFilters.map((filter) => (
                <button
                  key={filter.value}
                  type="button"
                  aria-pressed={taskStatusFilter === filter.value}
                  onClick={() => setTaskStatusFilter(filter.value)}
                  className={`rounded-lg px-3 py-2 text-xs font-semibold transition-colors ${taskStatusFilter === filter.value ? 'bg-amber-400/15 text-amber-800 dark:text-amber-200' : 'text-slate-500 hover:bg-slate-100 dark:text-slate-400 dark:hover:bg-white/[0.05]'}`}
                >
                  {filter.label}
                </button>
              ))}
            </div>
            <label className="flex items-center gap-2 text-xs font-medium text-slate-500 dark:text-slate-400">
              Prioritas
              <select
                value={priorityFilter}
                onChange={(event) => setPriorityFilter(event.target.value as TaskPriority | 'all')}
                className="rounded-lg border border-slate-200 bg-transparent px-3 py-2 text-xs text-slate-700 outline-none focus:border-amber-400 dark:border-white/10 dark:text-slate-200"
              >
                <option value="all">Semua</option>
                {taskPriorities.map((priority) => <option key={priority.value} value={priority.value}>{priority.label}</option>)}
              </select>
            </label>
          </div>

          <div className="grid gap-4 lg:grid-cols-[minmax(0,1.25fr)_minmax(280px,0.75fr)]">
            <div className="space-y-3">
              {visibleTasks.length === 0 ? (
                <div className="rounded-2xl border border-dashed border-slate-300 p-8 text-center dark:border-white/10">
                  <ClipboardList className="mx-auto h-8 w-8 text-amber-500/70" />
                  <p className="mt-3 text-sm font-semibold text-slate-700 dark:text-slate-200">{tasks.length === 0 ? 'Belum ada to-do' : 'Tidak ada tugas yang cocok'}</p>
                  <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">{tasks.length === 0 ? 'Tambahkan hal yang ingin kamu selesaikan.' : 'Coba ubah filter status atau prioritas.'}</p>
                </div>
              ) : visibleTasks.map((task) => (
                <article key={task.id} className={`flex items-start gap-3 rounded-2xl border border-black/[0.06] bg-white p-3.5 dark:border-white/[0.08] dark:bg-[#1C1C1E] sm:p-4 ${task.isCompleted ? 'opacity-65' : ''}`}>
                  <button
                    type="button"
                    onClick={() => {
                      const completed = !task.isCompleted;
                      onToggleTask({ ...task, isCompleted: completed, completedAt: completed ? Date.now() : undefined, updatedAt: Date.now() });
                    }}
                    aria-label={task.isCompleted ? 'Tandai belum selesai' : 'Tandai selesai'}
                    className="mt-0.5 shrink-0 cursor-pointer rounded-full text-amber-600 transition-colors hover:text-amber-500 dark:text-amber-300"
                  >
                    {task.isCompleted ? <Check className="h-5 w-5 rounded-full bg-amber-400/15 p-0.5" /> : <Circle className="h-5 w-5" />}
                  </button>
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <h3 className={`break-words text-sm font-semibold text-slate-900 dark:text-white ${task.isCompleted ? 'line-through' : ''}`}>{task.title}</h3>
                      <span className={`rounded-full border px-2 py-0.5 text-[10px] font-semibold ${getPriorityStyle(task.priority)}`}>{getPriorityLabel(task.priority)}</span>
                    </div>
                    {task.description && <p className="mt-1 whitespace-pre-wrap break-words text-xs leading-relaxed text-slate-500 dark:text-slate-400">{task.description}</p>}
                    {task.dueDate && <p className="mt-2 inline-flex items-center gap-1.5 text-[11px] text-slate-500 dark:text-slate-400"><CalendarDays className="h-3.5 w-3.5 text-amber-500" />{task.dueDate}{task.dueTime ? ` · ${task.dueTime}` : ''}</p>}
                  </div>
                  <div className="flex shrink-0 items-center gap-0.5">
                    <button type="button" onClick={() => startEditingTask(task)} title="Edit to-do" aria-label="Edit to-do" className="rounded-lg p-2 text-slate-500 transition-colors hover:bg-amber-400/10 hover:text-amber-600 dark:hover:text-amber-300"><Pencil className="h-4 w-4" /></button>
                    <button type="button" onClick={() => onDeleteTask(task.id)} title="Hapus to-do" aria-label="Hapus to-do" className="rounded-lg p-2 text-slate-500 transition-colors hover:bg-rose-500/10 hover:text-rose-500"><Trash2 className="h-4 w-4" /></button>
                  </div>
                </article>
              ))}
            </div>

            <form onSubmit={handleSaveTask} className="h-fit space-y-3 rounded-2xl border border-amber-400/15 bg-white p-4 dark:bg-[#1C1C1E] sm:p-5">
              <div>
                <p className="text-[10px] font-bold uppercase tracking-[0.16em] text-amber-700 dark:text-amber-300">Daftar tugas</p>
                <h2 className="mt-1 text-base font-bold text-slate-900 dark:text-white">{editingTaskId ? 'Edit to-do' : 'Tambah to-do'}</h2>
              </div>
              <input required maxLength={120} value={taskTitle} onChange={(event) => setTaskTitle(event.target.value)} placeholder="Apa yang perlu dilakukan?" className="w-full rounded-xl border border-slate-200 bg-transparent px-3 py-2.5 text-sm outline-none transition focus:border-amber-400 focus:ring-2 focus:ring-amber-400/10 dark:border-white/10 dark:text-white" />
              <textarea rows={3} maxLength={1000} value={taskDescription} onChange={(event) => setTaskDescription(event.target.value)} placeholder="Detail (opsional)" className="w-full resize-y rounded-xl border border-slate-200 bg-transparent px-3 py-2.5 text-sm outline-none transition focus:border-amber-400 focus:ring-2 focus:ring-amber-400/10 dark:border-white/10 dark:text-white" />
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-400">Prioritas
                <select value={taskPriority} onChange={(event) => setTaskPriority(event.target.value as TaskPriority)} className="mt-1.5 block w-full rounded-xl border border-slate-200 bg-transparent px-3 py-2.5 text-sm outline-none focus:border-amber-400 dark:border-white/10 dark:text-white">
                  {taskPriorities.map((priority) => <option key={priority.value} value={priority.value}>{priority.label}</option>)}
                </select>
              </label>
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-400">Tenggat (opsional)
                <input type="date" value={taskDueDate} onChange={(event) => setTaskDueDate(event.target.value)} className="mt-1.5 block w-full rounded-xl border border-slate-200 bg-transparent px-3 py-2.5 text-sm outline-none focus:border-amber-400 dark:border-white/10 dark:text-white" />
              </label>
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-400">Jam tenggat (opsional)
                <input type="time" value={taskDueTime} onChange={(event) => setTaskDueTime(event.target.value)} className="mt-1.5 block w-full rounded-xl border border-slate-200 bg-transparent px-3 py-2.5 text-sm outline-none focus:border-amber-400 dark:border-white/10 dark:text-white" />
              </label>
              <div className="flex gap-2 pt-1">
                <button type="submit" className="inline-flex flex-1 items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-amber-400 to-yellow-500 px-4 py-2.5 text-sm font-bold text-zinc-950 shadow-sm transition hover:brightness-105"><Plus className="h-4 w-4" />{editingTaskId ? 'Simpan perubahan' : 'Tambah to-do'}</button>
                {editingTaskId && <button type="button" onClick={resetTaskForm} className="rounded-xl border border-slate-200 px-3 text-sm font-medium text-slate-600 dark:border-white/10 dark:text-slate-300">Batal</button>}
              </div>
            </form>
          </div>
        </div>
      ) : (
        <div className="grid gap-4 lg:grid-cols-[minmax(0,1.25fr)_minmax(280px,0.75fr)]">
          <div className="space-y-3">
            <label className="relative block">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                type="search"
                value={noteSearch}
                onChange={(event) => setNoteSearch(event.target.value)}
                placeholder="Cari judul, isi, atau kategori..."
                aria-label="Cari catatan"
                className="w-full rounded-xl border border-slate-200 bg-white py-3 pl-10 pr-3 text-sm outline-none transition focus:border-amber-400 focus:ring-2 focus:ring-amber-400/10 dark:border-white/10 dark:bg-[#1C1C1E] dark:text-white"
              />
            </label>
            {visibleNotes.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-slate-300 p-8 text-center dark:border-white/10">
                <FileText className="mx-auto h-8 w-8 text-amber-500/70" />
                <p className="mt-3 text-sm font-semibold text-slate-700 dark:text-slate-200">{notes.length === 0 ? 'Belum ada catatan' : 'Catatan tidak ditemukan'}</p>
                <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">{notes.length === 0 ? 'Simpan ide atau pengingat singkat di sini.' : 'Coba kata kunci yang berbeda.'}</p>
              </div>
            ) : (
              <div className="grid content-start gap-3 sm:grid-cols-2">
                {visibleNotes.map((note) => (
                  <article key={note.id} className={`min-w-0 rounded-2xl border bg-white p-4 dark:bg-[#1C1C1E] ${note.isPinned ? 'border-amber-400/35 shadow-[0_0_18px_rgba(251,191,36,0.06)]' : 'border-black/[0.06] dark:border-white/[0.08]'}`}>
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <div className="mb-2 flex flex-wrap items-center gap-1.5">
                          <span className={`rounded-full border px-2 py-0.5 text-[10px] font-semibold ${getCategoryStyle(note.category)}`}>{note.category || 'Pribadi'}</span>
                          {note.isPinned && <span className="inline-flex items-center gap-1 text-[10px] font-semibold text-amber-700 dark:text-amber-300"><Pin className="h-3 w-3" />Disematkan</span>}
                        </div>
                        <h3 className="break-words text-sm font-bold text-slate-900 dark:text-white">{note.title}</h3>
                      </div>
                      <div className="flex shrink-0 items-center gap-0.5">
                        <button
                          type="button"
                          onClick={() => onSaveNote({ ...note, isPinned: !note.isPinned, updatedAt: Date.now() })}
                          title={note.isPinned ? 'Lepas sematan' : 'Sematkan catatan'}
                          aria-label={note.isPinned ? 'Lepas sematan catatan' : 'Sematkan catatan'}
                          aria-pressed={Boolean(note.isPinned)}
                          className={`rounded-lg p-2 transition-colors ${note.isPinned ? 'text-amber-600 dark:text-amber-300' : 'text-slate-500 hover:bg-amber-400/10 hover:text-amber-600 dark:hover:text-amber-300'}`}
                        >
                          <Pin className="h-4 w-4" />
                        </button>
                        <button type="button" onClick={() => startEditingNote(note)} title="Edit catatan" aria-label="Edit catatan" className="rounded-lg p-2 text-slate-500 transition-colors hover:bg-amber-400/10 hover:text-amber-600 dark:hover:text-amber-300"><Pencil className="h-4 w-4" /></button>
                        <button type="button" onClick={() => onDeleteNote(note.id)} title="Hapus catatan" aria-label="Hapus catatan" className="rounded-lg p-2 text-slate-500 transition-colors hover:bg-rose-500/10 hover:text-rose-500"><Trash2 className="h-4 w-4" /></button>
                      </div>
                    </div>
                    <p className="mt-3 line-clamp-4 whitespace-pre-wrap break-words text-xs leading-relaxed text-slate-600 dark:text-slate-300">{note.content || 'Catatan kosong'}</p>
                    <p className="mt-4 border-t border-slate-100 pt-3 text-[10px] text-slate-400 dark:border-white/[0.06]">Diperbarui {formatUpdatedAt(note.updatedAt)}</p>
                  </article>
                ))}
              </div>
            )}
          </div>

          <form onSubmit={handleSaveNote} className="h-fit space-y-3 rounded-2xl border border-amber-400/15 bg-white p-4 dark:bg-[#1C1C1E] sm:p-5">
            <div>
              <p className="text-[10px] font-bold uppercase tracking-[0.16em] text-amber-700 dark:text-amber-300">Jurnal pribadi</p>
              <h2 className="mt-1 text-base font-bold text-slate-900 dark:text-white">{editingNoteId ? 'Edit catatan' : 'Catatan baru'}</h2>
            </div>
            <input required maxLength={120} value={noteTitle} onChange={(event) => setNoteTitle(event.target.value)} placeholder="Judul catatan" className="w-full rounded-xl border border-slate-200 bg-transparent px-3 py-2.5 text-sm outline-none transition focus:border-amber-400 focus:ring-2 focus:ring-amber-400/10 dark:border-white/10 dark:text-white" />
            <label className="block text-xs font-medium text-slate-600 dark:text-slate-400">Kategori
              <select value={noteCategory} onChange={(event) => setNoteCategory(event.target.value as NoteCategory)} className="mt-1.5 block w-full rounded-xl border border-slate-200 bg-transparent px-3 py-2.5 text-sm outline-none focus:border-amber-400 dark:border-white/10 dark:text-white">
                {noteCategories.map((category) => <option key={category} value={category}>{category}</option>)}
              </select>
            </label>
            <textarea rows={8} maxLength={5000} value={noteContent} onChange={(event) => setNoteContent(event.target.value)} placeholder="Tulis catatan..." className="w-full resize-y rounded-xl border border-slate-200 bg-transparent px-3 py-2.5 text-sm outline-none transition focus:border-amber-400 focus:ring-2 focus:ring-amber-400/10 dark:border-white/10 dark:text-white" />
            <div className="flex gap-2 pt-1">
              <button type="submit" className="inline-flex flex-1 items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-amber-400 to-yellow-500 px-4 py-2.5 text-sm font-bold text-zinc-950 shadow-sm transition hover:brightness-105"><Check className="h-4 w-4" />{editingNoteId ? 'Simpan perubahan' : 'Simpan catatan'}</button>
              {editingNoteId && <button type="button" onClick={resetNoteForm} className="rounded-xl border border-slate-200 px-3 text-sm font-medium text-slate-600 dark:border-white/10 dark:text-slate-300">Batal</button>}
            </div>
          </form>
        </div>
      )}
    </section>
  );
}
