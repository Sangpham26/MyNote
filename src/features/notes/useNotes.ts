import { useCallback, useEffect, useState } from 'react';
import type { Note, NoteInput } from '../../types';
import {
  createNote,
  importNotesBatch,
  permanentlyDeleteNote,
  restoreNote,
  softDeleteNote,
  subscribeToUserNotes,
  updateNote,
} from '../../services/noteService';
import { useToast } from '../../hooks/useToast';

export function useNotes(uid: string | null) {
  const [notes, setNotes] = useState<Note[]>([]);
  const [loadedUid, setLoadedUid] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [retryCount, setRetryCount] = useState(0);
  const { addToast } = useToast();

  useEffect(() => {
    if (!uid) return;

    const unsubscribe = subscribeToUserNotes(
      uid,
      (data) => {
        setNotes(data);
        setLoadedUid(uid);
        setError(null);
      },
      (err) => {
        console.error('subscribeToUserNotes error:', err);
        setError('Không thể tải danh sách ghi chú. Vui lòng thử lại.');
        setLoadedUid(uid);
      },
    );

    return () => {
      unsubscribe();
    };
  }, [uid, retryCount]);

  const loading = Boolean(uid && loadedUid !== uid);
  const effectiveNotes = uid ? notes : [];
  const effectiveError = uid ? error : null;

  const retry = useCallback(() => {
    setLoadedUid(null);
    setError(null);
    setRetryCount((c) => c + 1);
  }, []);

  const handleCreate = useCallback(
    async (input: NoteInput) => {
      if (!uid) throw new Error('Chưa đăng nhập');
      return createNote(uid, input);
    },
    [uid],
  );

  const handleUpdate = useCallback(async (noteId: string, patch: Partial<NoteInput>) => {
    await updateNote(noteId, patch);
  }, []);

  const handleSoftDelete = useCallback(
    async (note: Note) => {
      try {
        await softDeleteNote(note.id);
        addToast({
          type: 'info',
          title: 'Đã chuyển vào thùng rác',
          description: note.title,
          duration: 7000,
          action: {
            label: 'Hoàn tác',
            onClick: () => {
              void restoreNote(note.id).then(() => {
                addToast({ type: 'success', title: 'Đã khôi phục ghi chú' });
              });
            },
          },
        });
      } catch {
        addToast({ type: 'error', title: 'Không thể xóa ghi chú' });
      }
    },
    [addToast],
  );

  const handleRestore = useCallback(
    async (note: Note) => {
      try {
        await restoreNote(note.id);
        addToast({ type: 'success', title: 'Đã khôi phục ghi chú', description: note.title });
      } catch {
        addToast({ type: 'error', title: 'Không thể khôi phục ghi chú' });
      }
    },
    [addToast],
  );

  const handlePermanentDelete = useCallback(
    async (note: Note) => {
      try {
        await permanentlyDeleteNote(note.id);
        addToast({ type: 'success', title: 'Đã xóa vĩnh viễn ghi chú' });
      } catch {
        addToast({ type: 'error', title: 'Không thể xóa vĩnh viễn ghi chú' });
      }
    },
    [addToast],
  );

  const handleImport = useCallback(
    async (items: NoteInput[]) => {
      if (!uid) return 0;
      return importNotesBatch(uid, items);
    },
    [uid],
  );

  return {
    notes: effectiveNotes,
    loading,
    error: effectiveError,
    retry,
    createNote: handleCreate,
    updateNote: handleUpdate,
    softDeleteNote: handleSoftDelete,
    restoreNote: handleRestore,
    permanentlyDeleteNote: handlePermanentDelete,
    importNotes: handleImport,
  };
}
