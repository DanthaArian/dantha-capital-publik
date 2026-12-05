import { useEffect, useRef, useState } from 'react';
import { ChevronDown, Disc3, Music2, Pause, Play, Repeat, Repeat1, Shuffle, SkipBack, SkipForward, Timer, Trash2, Upload } from 'lucide-react';

interface LocalTrack {
  file: File;
  url: string;
}

interface SavedTrack {
  name: string;
  type: string;
  lastModified: number;
  data: Blob;
}

const MUSIC_DATABASE = 'finstruk-local-music';
const MUSIC_STORE = 'playlist';
const PLAYLIST_KEY = 'selected-tracks';
const ACTIVE_TRACK_KEY = 'active-track-index';
type RepeatMode = 'off' | 'all' | 'one';

function getAudioMimeType(file: File): string {
  if (file.type) return file.type;

  const extension = file.name.split('.').pop()?.toLowerCase();
  const mimeTypes: Record<string, string> = {
    aac: 'audio/aac',
    aiff: 'audio/aiff',
    flac: 'audio/flac',
    m4a: 'audio/mp4',
    mid: 'audio/midi',
    mp3: 'audio/mpeg',
    oga: 'audio/ogg',
    ogg: 'audio/ogg',
    opus: 'audio/opus',
    wav: 'audio/wav',
    webm: 'audio/webm',
    wma: 'audio/x-ms-wma',
  };

  return extension ? mimeTypes[extension] ?? '' : '';
}

function withAudioMimeType(file: File): File {
  const type = getAudioMimeType(file);
  return type && type !== file.type
    ? new File([file], file.name, { type, lastModified: file.lastModified })
    : file;
}

function getFileFormat(file: File): string {
  const extension = file.name.match(/\.([^.]+)$/)?.[1];
  const mimeFormats: Record<string, string> = {
    'audio/mpeg': 'MP3',
    'audio/mp4': 'M4A',
    'audio/wav': 'WAV',
  };
  return extension?.toUpperCase() ?? mimeFormats[file.type] ?? file.type.split('/')[1]?.toUpperCase() ?? 'AUDIO';
}

function getMediaErrorMessage(code: number | undefined): string {
  if (code === 3) return 'Audio gagal didekode. File mungkin rusak atau codec-nya tidak didukung browser.';
  if (code === 4) return 'Format atau codec audio ini tidak didukung browser. Coba MP3 atau WAV.';
  if (code === 2) return 'Audio gagal dibaca. Coba pilih ulang file dari perangkat.';
  return 'Audio gagal diputar. Coba pilih ulang file atau gunakan MP3/WAV.';
}

function getPlayErrorMessage(error: unknown): string {
  if (error instanceof DOMException && error.name === 'NotAllowedError') {
    return 'Browser memblokir pemutaran otomatis. Tekan tombol putar untuk mencoba lagi.';
  }
  if (error instanceof DOMException && error.name === 'NotSupportedError') {
    return getMediaErrorMessage(4);
  }
  return 'Lagu tidak dapat diputar. Coba pilih ulang file atau gunakan MP3/WAV.';
}

function openMusicDatabase(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(MUSIC_DATABASE, 1);
    request.onupgradeneeded = () => {
      request.result.createObjectStore(MUSIC_STORE);
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error ?? new Error('Tidak dapat membuka penyimpanan musik lokal.'));
  });
}

async function readSavedTracks(): Promise<{ tracks: SavedTrack[]; activeIndex: number }> {
  const database = await openMusicDatabase();
  return new Promise((resolve, reject) => {
    const transaction = database.transaction(MUSIC_STORE, 'readonly');
    const store = transaction.objectStore(MUSIC_STORE);
    const tracksRequest = store.get(PLAYLIST_KEY);
    const activeIndexRequest = store.get(ACTIVE_TRACK_KEY);
    let savedTracks: SavedTrack[] = [];
    let activeIndex = 0;
    tracksRequest.onsuccess = () => {
      if (Array.isArray(tracksRequest.result)) savedTracks = tracksRequest.result as SavedTrack[];
    };
    activeIndexRequest.onsuccess = () => {
      if (Number.isInteger(activeIndexRequest.result) && activeIndexRequest.result >= 0) {
        activeIndex = activeIndexRequest.result as number;
      }
    };
    transaction.oncomplete = () => {
      database.close();
      resolve({ tracks: savedTracks, activeIndex });
    };
    transaction.onerror = () => {
      database.close();
      reject(transaction.error ?? new Error('Tidak dapat membaca playlist lokal.'));
    };
  });
}

async function writeSavedTracks(files: File[], activeIndex = 0): Promise<void> {
  const database = await openMusicDatabase();
  return new Promise((resolve, reject) => {
    const transaction = database.transaction(MUSIC_STORE, 'readwrite');
    const store = transaction.objectStore(MUSIC_STORE);
    const savedTracks: SavedTrack[] = files.map((file) => ({
      name: file.name,
      type: file.type,
      lastModified: file.lastModified,
      data: file,
    }));

    if (savedTracks.length > 0) {
      store.put(savedTracks, PLAYLIST_KEY);
      store.put(activeIndex, ACTIVE_TRACK_KEY);
    } else {
      store.delete(PLAYLIST_KEY);
      store.delete(ACTIVE_TRACK_KEY);
    }

    transaction.oncomplete = () => {
      database.close();
      resolve();
    };
    transaction.onerror = () => {
      database.close();
      reject(transaction.error ?? new Error('Tidak dapat menyimpan playlist lokal.'));
    };
  });
}

export function MusicPlayer() {
  const [tracks, setTracks] = useState<LocalTrack[]>([]);
  const [activeIndex, setActiveIndex] = useState(0);
  const [isPlaying, setIsPlaying] = useState(false);
  const [playbackError, setPlaybackError] = useState('');
  const [skipNotice, setSkipNotice] = useState('');
  const [isPlaylistLoaded, setIsPlaylistLoaded] = useState(false);
  const [storageMessage, setStorageMessage] = useState('Memuat playlist dari penyimpanan browser...');
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [repeatMode, setRepeatMode] = useState<RepeatMode>('off');
  const [isShuffleEnabled, setIsShuffleEnabled] = useState(false);
  const [sleepTimerMinutes, setSleepTimerMinutes] = useState(30);
  const [isSleepTimerMenuOpen, setIsSleepTimerMenuOpen] = useState(false);
  const [sleepTimerEndsAt, setSleepTimerEndsAt] = useState<number | null>(null);
  const [sleepTimerRemaining, setSleepTimerRemaining] = useState(0);
  const audioRef = useRef<HTMLAudioElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const shouldAutoplayRef = useRef(false);
  const tracksRef = useRef<LocalTrack[]>([]);
  const failedTrackUrlsRef = useRef(new Set<string>());
  const skipNoticeTimeoutRef = useRef<number | null>(null);
  const activeTrack = tracks[activeIndex];

  useEffect(() => {
    tracksRef.current = tracks;
  }, [tracks]);

  useEffect(() => () => {
    tracksRef.current.forEach((track) => URL.revokeObjectURL(track.url));
    if (skipNoticeTimeoutRef.current !== null) window.clearTimeout(skipNoticeTimeoutRef.current);
  }, []);

  useEffect(() => {
    let isCurrent = true;
    readSavedTracks()
      .then(({ tracks: savedTracks, activeIndex: savedActiveIndex }) => {
        if (!isCurrent) return;
        setTracks(savedTracks.map((savedTrack) => {
          const restoredFile = new File([savedTrack.data], savedTrack.name, {
            type: savedTrack.type,
            lastModified: savedTrack.lastModified,
          });
          const file = withAudioMimeType(restoredFile);
          return { file, url: URL.createObjectURL(file) };
        }));
        setActiveIndex(Math.min(savedActiveIndex, Math.max(0, savedTracks.length - 1)));
        setStorageMessage(savedTracks.length > 0
          ? 'Playlist dipulihkan dari penyimpanan browser di perangkat ini.'
          : 'Playlist akan disimpan di browser ini, bukan di Supabase.');
        setIsPlaylistLoaded(true);
      })
      .catch((error: unknown) => {
        console.error('Gagal memuat playlist musik lokal:', error);
        if (isCurrent) {
          setStorageMessage('Penyimpanan browser tidak tersedia. Lagu hanya tersedia sampai halaman ditutup.');
          setIsPlaylistLoaded(true);
        }
      });

    return () => {
      isCurrent = false;
    };
  }, []);

  useEffect(() => {
    if (!activeTrack || !audioRef.current || !shouldAutoplayRef.current) return;
    shouldAutoplayRef.current = false;
    audioRef.current.play().catch((error: unknown) => {
      if (error instanceof DOMException && error.name !== 'AbortError' && error.name !== 'NotSupportedError') {
        setPlaybackError(getPlayErrorMessage(error));
      }
    });
  }, [activeTrack]);

  useEffect(() => {
    if (sleepTimerEndsAt === null) return;

    const updateRemaining = () => {
      const remaining = Math.max(0, Math.ceil((sleepTimerEndsAt - Date.now()) / 1000));
      setSleepTimerRemaining(remaining);
      if (remaining === 0) {
        audioRef.current?.pause();
        setSleepTimerEndsAt(null);
      }
    };

    updateRemaining();
    const intervalId = window.setInterval(updateRemaining, 1000);
    return () => window.clearInterval(intervalId);
  }, [sleepTimerEndsAt]);

  const handleSelectFiles = (event: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(event.currentTarget.files ?? []);
    event.currentTarget.value = '';

    if (files.length === 0) return;

    const knownTracks = new Set(tracks.map(({ file }) => `${file.name}:${file.size}:${file.lastModified}`));
    const uniqueFiles = files.filter((file) => {
      const key = `${file.name}:${file.size}:${file.lastModified}`;
      if (knownTracks.has(key)) return false;
      knownTracks.add(key);
      return true;
    });
    const filesToAdd = uniqueFiles;

    if (filesToAdd.length === 0) {
      setStorageMessage('Lagu yang dipilih sudah ada di playlist.');
      return;
    }

    const addedTracks = filesToAdd.map((selectedFile) => {
      const file = withAudioMimeType(selectedFile);
      return { file, url: URL.createObjectURL(file) };
    });
    const updatedTracks = [...tracks, ...addedTracks];
    setTracks(updatedTracks);
    if (tracks.length === 0) setActiveIndex(0);
    setPlaybackError('');
    setStorageMessage('Menyimpan playlist hanya di perangkat ini...');
    writeSavedTracks(updatedTracks.map((track) => track.file), tracks.length === 0 ? 0 : activeIndex)
      .then(() => setStorageMessage(`Playlist disimpan di browser ini (${updatedTracks.length} lagu), bukan di Supabase.`))
      .catch((error: unknown) => {
        console.error('Gagal menyimpan playlist musik lokal:', error);
        setStorageMessage('Lagu bisa diputar sekarang, tetapi browser gagal menyimpannya untuk kunjungan berikutnya.');
      });
  };

  const handleRemoveTrack = (index: number) => {
    const removedTrack = tracks[index];
    if (!removedTrack) return;

    const wasActiveTrack = index === activeIndex;
    const shouldContinuePlayback = wasActiveTrack && isPlaying;
    if (wasActiveTrack) audioRef.current?.pause();

    const updatedTracks = tracks.filter((_, trackIndex) => trackIndex !== index);
    const nextActiveIndex = updatedTracks.length === 0
      ? 0
      : index < activeIndex
        ? activeIndex - 1
        : index === activeIndex
          ? Math.min(index, updatedTracks.length - 1)
          : activeIndex;

    URL.revokeObjectURL(removedTrack.url);
    failedTrackUrlsRef.current.delete(removedTrack.url);
    shouldAutoplayRef.current = shouldContinuePlayback && updatedTracks.length > 0;
    setTracks(updatedTracks);
    setActiveIndex(nextActiveIndex);
    setPlaybackError('');
    if (wasActiveTrack) {
      setIsPlaying(false);
      setCurrentTime(0);
      setDuration(0);
    }

    setStorageMessage('Memperbarui playlist lokal...');
    writeSavedTracks(updatedTracks.map((track) => track.file), nextActiveIndex)
      .then(() => setStorageMessage(`Playlist disimpan di browser ini (${updatedTracks.length} lagu), bukan di Supabase.`))
      .catch((error: unknown) => {
        console.error('Gagal memperbarui playlist musik lokal:', error);
        setStorageMessage('Lagu dihapus dari pemutar, tetapi browser gagal memperbarui playlist tersimpan.');
      });
  };

  const handleClearPlaylist = () => {
    audioRef.current?.pause();
    tracks.forEach((track) => URL.revokeObjectURL(track.url));
    setSleepTimerEndsAt(null);
    setSleepTimerRemaining(0);
    setTracks([]);
    setActiveIndex(0);
    setIsPlaying(false);
    setCurrentTime(0);
    setDuration(0);
    setPlaybackError('');
    setStorageMessage('Menghapus playlist dari penyimpanan browser...');
    writeSavedTracks([])
      .then(() => setStorageMessage('Playlist lokal sudah dihapus.'))
      .catch((error: unknown) => {
        console.error('Gagal menghapus playlist musik lokal:', error);
        setStorageMessage('Playlist dihapus dari pemutar, tetapi browser gagal menghapus salinannya yang tersimpan.');
      });
  };

  const handlePlay = async () => {
    if (!audioRef.current) return;
    setPlaybackError('');
    try {
      await audioRef.current.play();
    } catch (error: unknown) {
      handleTrackPlayRejection(error);
    }
  };

  const handlePause = () => {
    audioRef.current?.pause();
  };

  const getNextTrackIndex = (fromIndex: number, isAutomatic = false): number | null => {
    if (tracks.length < 1) return null;
    if (isShuffleEnabled && tracks.length > 1) {
      const candidates = tracks.map((_, index) => index).filter((index) => index !== fromIndex);
      return candidates[Math.floor(Math.random() * candidates.length)];
    }
    if (fromIndex < tracks.length - 1) return fromIndex + 1;
    if (repeatMode === 'all' || (isAutomatic && isShuffleEnabled)) return 0;
    return null;
  };

  const getPreviousTrackIndex = (): number | null => {
    if (tracks.length < 1) return null;
    if (isShuffleEnabled && tracks.length > 1) {
      const candidates = tracks.map((_, index) => index).filter((index) => index !== activeIndex);
      return candidates[Math.floor(Math.random() * candidates.length)];
    }
    if (activeIndex > 0) return activeIndex - 1;
    if (repeatMode === 'all') return tracks.length - 1;
    return null;
  };

  const getNextPlayableTrackIndex = (fromIndex: number): number | null => {
    const candidates = tracks
      .map((_, index) => index)
      .filter((index) => index !== fromIndex && !failedTrackUrlsRef.current.has(tracks[index].url));

    if (candidates.length === 0) return null;
    if (isShuffleEnabled) return candidates[Math.floor(Math.random() * candidates.length)];

    const nextInQueue = candidates.find((index) => index > fromIndex);
    if (nextInQueue !== undefined) return nextInQueue;
    if (repeatMode === 'all') return candidates.find((index) => index < fromIndex) ?? null;
    return null;
  };

  function handleTrackPlaybackFailure(message: string) {
    if (!activeTrack || failedTrackUrlsRef.current.has(activeTrack.url)) return;
    failedTrackUrlsRef.current.add(activeTrack.url);

    const nextIndex = getNextPlayableTrackIndex(activeIndex);
    if (nextIndex === null) {
      shouldAutoplayRef.current = false;
      setIsPlaying(false);
      setPlaybackError(message);
      return;
    }

    setPlaybackError('');
    setSkipNotice(`"${activeTrack.file.name}" gagal diputar, dilewati.`);
    if (skipNoticeTimeoutRef.current !== null) window.clearTimeout(skipNoticeTimeoutRef.current);
    skipNoticeTimeoutRef.current = window.setTimeout(() => setSkipNotice(''), 4000);
    shouldAutoplayRef.current = true;
    setActiveIndex(nextIndex);
    setCurrentTime(0);
    setDuration(0);
    void writeSavedTracks(tracks.map((track) => track.file), nextIndex).catch((error: unknown) => {
      console.error('Gagal menyimpan lagu aktif:', error);
    });
  }

  function handleTrackPlayRejection(error: unknown) {
    if (error instanceof DOMException && error.name === 'NotSupportedError') {
      handleTrackPlaybackFailure(getPlayErrorMessage(error));
      return;
    }
    if (error instanceof DOMException && error.name === 'AbortError') return;
    setPlaybackError(getPlayErrorMessage(error));
  }

  const selectTrack = (index: number) => {
    shouldAutoplayRef.current = false;
    failedTrackUrlsRef.current.delete(tracks[index]?.url);
    setSkipNotice('');
    setActiveIndex(index);
    setIsPlaying(false);
    setPlaybackError('');
    setCurrentTime(0);
    setDuration(0);
    void writeSavedTracks(tracks.map((track) => track.file), index).catch((error: unknown) => {
      console.error('Gagal menyimpan lagu aktif:', error);
    });
  };

  const handleTrackEnded = () => {
    if (repeatMode === 'one') {
      if (audioRef.current) {
        audioRef.current.currentTime = 0;
        void audioRef.current.play().catch(handleTrackPlayRejection);
      }
      return;
    }

    const nextIndex = getNextTrackIndex(activeIndex, true);
    if (nextIndex === null) {
      setIsPlaying(false);
      return;
    }
    if (nextIndex === activeIndex) {
      if (audioRef.current) {
        audioRef.current.currentTime = 0;
        void audioRef.current.play().catch(handleTrackPlayRejection);
      }
      return;
    }
    shouldAutoplayRef.current = true;
    setActiveIndex(nextIndex);
    setCurrentTime(0);
    setDuration(0);
  };

  const toggleRepeatMode = () => {
    setRepeatMode((current) => current === 'off' ? 'all' : current === 'all' ? 'one' : 'off');
  };

  const toggleSleepTimer = () => {
    if (sleepTimerEndsAt !== null) {
      setSleepTimerEndsAt(null);
      setSleepTimerRemaining(0);
      return;
    }
    setSleepTimerEndsAt(Date.now() + sleepTimerMinutes * 60 * 1000);
  };

  const formatTime = (seconds: number) => {
    if (!Number.isFinite(seconds)) return '0:00';
    const minutes = Math.floor(seconds / 60);
    const remainingSeconds = Math.floor(seconds % 60).toString().padStart(2, '0');
    return `${minutes}:${remainingSeconds}`;
  };

  const formatFileSize = (size: number) => {
    if (size < 1024 * 1024) return `${Math.max(1, Math.round(size / 1024))} KB`;
    return `${(size / (1024 * 1024)).toFixed(1)} MB`;
  };

  return (
    <section className="min-w-0 space-y-5" aria-labelledby="music-player-title">
      <div>
        <h2 id="music-player-title" className="text-xl sm:text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
          Pemutar Musik
        </h2>
        <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
          Putar lagu dari perangkatmu. Playlist tersimpan di browser ini; file tidak diunggah ke Supabase.
        </p>
      </div>

      <div className="grid min-w-0 gap-4 sm:gap-5 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.15fr)]">
        <div className="w-full min-w-0 overflow-hidden rounded-3xl border border-black/[0.06] dark:border-white/[0.08] bg-white dark:bg-[#1C1C1E] p-4 sm:p-7 shadow-sm">
          <div className="flex w-full min-w-0 flex-col items-center text-center">
            <div className="mb-4 flex h-28 w-28 shrink-0 items-center justify-center rounded-3xl bg-gradient-to-br from-amber-400/15 to-zinc-500/10 text-amber-500 sm:mb-5 sm:h-36 sm:w-36">
              <Disc3 className="h-20 w-20" strokeWidth={1.25} />
            </div>
            <p className="text-xs font-semibold uppercase tracking-wider text-slate-400 dark:text-slate-500">
              {activeTrack ? 'Sedang dipilih' : 'Belum ada lagu'}
            </p>
            <h3 className="mt-1 w-full min-w-0 overflow-hidden text-ellipsis whitespace-nowrap text-base font-bold text-slate-900 dark:text-white sm:text-lg">
              {activeTrack?.file.name ?? 'Pilih lagu dari perangkat'}
            </h3>
            {activeTrack && (
              <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                {formatFileSize(activeTrack.file.size)}
              </p>
            )}

            <div className="mt-4 flex items-center gap-5 sm:mt-5">
              <button
                type="button"
                onClick={() => {
                  const previousIndex = getPreviousTrackIndex();
                  if (previousIndex !== null) selectTrack(previousIndex);
                }}
                disabled={!activeTrack || (!isShuffleEnabled && repeatMode !== 'all' && activeIndex === 0)}
                aria-label="Lagu sebelumnya"
                className="rounded-full p-2 text-slate-500 transition-colors hover:bg-slate-100 hover:text-slate-900 disabled:cursor-not-allowed disabled:opacity-30 dark:hover:bg-zinc-800 dark:hover:text-white"
              >
                <SkipBack className="h-5 w-5" />
              </button>
              {isPlaying ? (
                <button
                  type="button"
                  onClick={handlePause}
                  aria-label="Jeda"
                  className="flex h-12 w-12 items-center justify-center rounded-full bg-[#ec4899] text-white shadow-md transition-transform active:scale-95"
                >
                  <Pause className="h-5 w-5" fill="currentColor" />
                </button>
              ) : (
                <button
                  type="button"
                  onClick={handlePlay}
                  disabled={!activeTrack}
                  aria-label="Putar"
                  className="flex h-12 w-12 items-center justify-center rounded-full bg-[#ec4899] text-white shadow-md transition-transform active:scale-95 disabled:cursor-not-allowed disabled:opacity-40"
                >
                  <Play className="h-5 w-5" fill="currentColor" />
                </button>
              )}
              <button
                type="button"
                onClick={() => {
                  const nextIndex = getNextTrackIndex(activeIndex);
                  if (nextIndex !== null) selectTrack(nextIndex);
                }}
                disabled={!activeTrack || (!isShuffleEnabled && repeatMode !== 'all' && activeIndex === tracks.length - 1)}
                aria-label="Lagu berikutnya"
                className="rounded-full p-2 text-slate-500 transition-colors hover:bg-slate-100 hover:text-slate-900 disabled:cursor-not-allowed disabled:opacity-30 dark:hover:bg-zinc-800 dark:hover:text-white"
              >
                <SkipForward className="h-5 w-5" />
              </button>
            </div>

            {activeTrack && (
              <audio
                ref={audioRef}
                key={activeTrack.url}
                src={activeTrack.url}
                className="sr-only"
                onPlay={() => setIsPlaying(true)}
                onPause={() => setIsPlaying(false)}
                onError={(event) => {
                  const errorCode = event.currentTarget.error?.code;
                  if (errorCode !== 1) handleTrackPlaybackFailure(getMediaErrorMessage(errorCode));
                }}
                onCanPlay={() => setPlaybackError('')}
                onTimeUpdate={() => setCurrentTime(audioRef.current?.currentTime ?? 0)}
                onLoadedMetadata={() => setDuration(audioRef.current?.duration ?? 0)}
                onEnded={handleTrackEnded}
              >
                Browser tidak mendukung pemutar audio.
              </audio>
            )}
            {activeTrack && (
              <div className="mt-4 w-full min-w-0 sm:mt-5">
                <input
                  type="range"
                  min={0}
                  max={duration || 1}
                  step={0.1}
                  value={Math.min(currentTime, duration || 1)}
                  disabled={!duration}
                  aria-label="Posisi lagu"
                  onChange={(event) => {
                    const nextTime = Number(event.currentTarget.value);
                    setCurrentTime(nextTime);
                    if (audioRef.current) audioRef.current.currentTime = nextTime;
                  }}
                  className="block h-2 w-full min-w-0 cursor-pointer accent-[#ec4899] disabled:cursor-not-allowed disabled:opacity-50"
                />
                <div className="mt-1.5 flex justify-between text-[11px] tabular-nums text-slate-500 dark:text-slate-400">
                  <span>{formatTime(currentTime)}</span>
                  <span>{formatTime(duration)}</span>
                </div>
              </div>
            )}
            <div className="mt-4 flex w-full min-w-0 flex-wrap items-center justify-center gap-2 sm:mt-5">
              <button
                type="button"
                onClick={toggleRepeatMode}
                disabled={!activeTrack}
                aria-label={`Mode repeat: ${repeatMode === 'off' ? 'mati' : repeatMode === 'all' ? 'ulang daftar' : 'ulang satu lagu'}`}
                aria-pressed={repeatMode !== 'off'}
                title={`Repeat: ${repeatMode === 'off' ? 'Mati' : repeatMode === 'all' ? 'Ulang daftar' : 'Ulang satu lagu'}`}
                className={`inline-flex h-9 items-center gap-1.5 rounded-xl px-2.5 text-xs font-semibold transition-colors disabled:cursor-not-allowed disabled:opacity-40 ${
                  repeatMode !== 'off'
                    ? 'bg-[#ec4899]/10 text-[#ec4899] dark:bg-[#ec4899]/20'
                    : 'bg-slate-100 text-slate-600 dark:bg-zinc-800 dark:text-slate-300'
                }`}
              >
                {repeatMode === 'one' ? <Repeat1 className="h-4 w-4" /> : <Repeat className="h-4 w-4" />}
                <span>{repeatMode === 'off' ? 'Repeat' : repeatMode === 'all' ? 'Ulang daftar' : 'Ulang satu'}</span>
              </button>
              <button
                type="button"
                onClick={() => setIsShuffleEnabled((enabled) => !enabled)}
                disabled={!activeTrack || tracks.length < 2}
                aria-label={isShuffleEnabled ? 'Matikan putar acak' : 'Aktifkan putar acak'}
                aria-pressed={isShuffleEnabled}
                className={`inline-flex h-9 items-center gap-1.5 rounded-xl px-2.5 text-xs font-semibold transition-colors disabled:cursor-not-allowed disabled:opacity-40 ${
                  isShuffleEnabled
                    ? 'bg-[#ec4899]/10 text-[#ec4899] dark:bg-[#ec4899]/20'
                    : 'bg-slate-100 text-slate-600 dark:bg-zinc-800 dark:text-slate-300'
                }`}
              >
                <Shuffle className="h-4 w-4" />
                <span>Acak</span>
              </button>
            </div>
            <div className="mt-3 flex w-full min-w-0 flex-wrap items-center justify-center gap-2">
              <span className="inline-flex items-center gap-1.5 text-xs text-slate-500 dark:text-slate-400">
                <Timer className="h-4 w-4" />
                Timer tidur
              </span>
              {sleepTimerEndsAt === null ? (
                <>
                  <button
                    type="button"
                    aria-expanded={isSleepTimerMenuOpen}
                    aria-controls="sleep-timer-options"
                    onClick={() => setIsSleepTimerMenuOpen((isOpen) => !isOpen)}
                    className="inline-flex h-9 items-center gap-2 rounded-xl border border-black/[0.08] bg-white px-3 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-50 dark:border-white/[0.1] dark:bg-zinc-800 dark:text-slate-200 dark:hover:bg-zinc-700"
                  >
                    {sleepTimerMinutes} menit
                    <ChevronDown className={`h-3.5 w-3.5 transition-transform ${isSleepTimerMenuOpen ? 'rotate-180' : ''}`} />
                  </button>
                  <button
                    type="button"
                    onClick={toggleSleepTimer}
                    disabled={!activeTrack}
                    className="h-9 rounded-xl bg-slate-100 px-3 text-xs font-semibold text-slate-700 transition-colors hover:bg-slate-200 disabled:cursor-not-allowed disabled:opacity-40 dark:bg-zinc-800 dark:text-slate-200 dark:hover:bg-zinc-700"
                  >
                    Mulai
                  </button>
                  {isSleepTimerMenuOpen && (
                    <div
                      id="sleep-timer-options"
                      role="group"
                      aria-label="Pilih durasi timer tidur"
                      className="grid w-full grid-cols-3 gap-2 rounded-2xl border border-black/[0.06] bg-slate-50 p-2 dark:border-white/[0.08] dark:bg-zinc-900"
                    >
                      {[15, 30, 45, 60, 90].map((minutes) => (
                        <button
                          key={minutes}
                          type="button"
                          aria-pressed={sleepTimerMinutes === minutes}
                          onClick={() => {
                            setSleepTimerMinutes(minutes);
                            setIsSleepTimerMenuOpen(false);
                          }}
                          className={`h-9 rounded-xl px-2 text-xs font-medium transition-colors ${
                            sleepTimerMinutes === minutes
                              ? 'bg-[#ec4899] text-white'
                              : 'bg-white text-slate-700 hover:bg-slate-100 dark:bg-zinc-800 dark:text-slate-200 dark:hover:bg-zinc-700'
                          }`}
                        >
                          {minutes} menit
                        </button>
                      ))}
                    </div>
                  )}
                </>
              ) : (
                <button
                  type="button"
                  onClick={toggleSleepTimer}
                  aria-label="Batalkan timer tidur"
                  className="h-9 rounded-xl bg-amber-500/10 px-3 text-xs font-semibold text-amber-700 dark:text-amber-300"
                >
                  Berhenti dalam {formatTime(sleepTimerRemaining)}
                  <span className="ml-1.5 underline underline-offset-2">Batalkan</span>
                </button>
              )}
            </div>
            {playbackError && (
              <p role="alert" className="mt-3 text-xs text-red-600 dark:text-red-400">
                {playbackError}
              </p>
            )}
            {skipNotice && (
              <p role="status" className="mt-3 text-xs text-amber-700 dark:text-amber-300">
                {skipNotice}
              </p>
            )}
          </div>
        </div>

        <div className="w-full min-w-0 rounded-3xl border border-black/[0.06] dark:border-white/[0.08] bg-white dark:bg-[#1C1C1E] p-4 sm:p-7 shadow-sm">
          <div className="flex items-center justify-between gap-3">
            <div className="min-w-0">
              <h3 className="truncate font-bold text-slate-900 dark:text-white">Antrean lagu</h3>
              <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                {tracks.length > 0 ? `${tracks.length} lagu` : 'Pilih satu atau beberapa file audio'}
              </p>
            </div>
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              disabled={!isPlaylistLoaded}
              className="inline-flex shrink-0 items-center gap-2 rounded-2xl bg-[#ec4899] px-3.5 py-2.5 text-xs font-semibold text-white transition-colors hover:bg-[#db2777] active:scale-95 disabled:cursor-wait disabled:opacity-50"
            >
              <Upload className="h-4 w-4" />
              Tambah lagu
            </button>
            <input
              ref={fileInputRef}
              type="file"
              accept="audio/*"
              multiple
              onChange={handleSelectFiles}
              disabled={!isPlaylistLoaded}
              className="hidden"
              aria-label="Pilih file lagu dari perangkat"
            />
          </div>
          <p className="mt-3 text-[11px] leading-relaxed text-slate-500 dark:text-slate-400" role="status">
            {storageMessage}
          </p>

          {tracks.length > 0 ? (
            <ol className="mt-5 max-h-[24rem] space-y-1 overflow-y-auto">
              {tracks.map((track, index) => (
                <li key={`${track.file.name}-${track.file.lastModified}-${index}`} className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => selectTrack(index)}
                    aria-current={index === activeIndex ? 'true' : undefined}
                    className={`flex min-w-0 flex-1 items-center gap-3 rounded-2xl p-3 text-left transition-colors ${
                      index === activeIndex
                        ? 'bg-[#ec4899]/10 text-[#ec4899] dark:bg-[#ec4899]/20'
                        : 'text-slate-700 hover:bg-slate-50 dark:text-slate-200 dark:hover:bg-zinc-800'
                    }`}
                  >
                    <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-slate-100 dark:bg-zinc-800">
                      <Music2 className="h-4 w-4" />
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="flex min-w-0 items-center gap-2">
                        <span className="block min-w-0 truncate text-sm font-semibold">{track.file.name}</span>
                        <span className="shrink-0 rounded-md bg-slate-100 px-1.5 py-0.5 text-[10px] font-bold text-slate-500 dark:bg-zinc-700 dark:text-slate-300">
                          {getFileFormat(track.file)}
                        </span>
                      </span>
                      <span className="mt-0.5 block text-[11px] text-slate-500 dark:text-slate-400">
                        {formatFileSize(track.file.size)}
                      </span>
                    </span>
                  </button>
                  <button
                    type="button"
                    onClick={() => handleRemoveTrack(index)}
                    aria-label={`Hapus ${track.file.name} dari antrean`}
                    title="Hapus dari antrean"
                    className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl text-slate-400 transition-colors hover:bg-red-50 hover:text-red-600 dark:hover:bg-red-950/40 dark:hover:text-red-400"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </li>
              ))}
            </ol>
          ) : (
            <div className="mt-5 flex min-h-48 flex-col items-center justify-center rounded-2xl border border-dashed border-slate-200 px-5 text-center dark:border-zinc-700">
              <Music2 className="h-8 w-8 text-slate-300 dark:text-zinc-600" />
              <p className="mt-3 text-sm font-semibold text-slate-700 dark:text-slate-200">
                Lagu pilihanmu akan muncul di sini
              </p>
              <p className="mt-1 max-w-xs text-xs leading-relaxed text-slate-500 dark:text-slate-400">
                Tekan “Pilih lagu”, buka folder musik di perangkat, lalu pilih file yang ingin diputar.
              </p>
            </div>
          )}
          {tracks.length > 0 && (
            <button
              type="button"
              onClick={handleClearPlaylist}
              className="mt-3 text-xs font-medium text-slate-500 underline underline-offset-2 hover:text-red-600 dark:text-slate-400 dark:hover:text-red-400"
            >
              Hapus playlist dari perangkat ini
            </button>
          )}
        </div>
      </div>
    </section>
  );
}
