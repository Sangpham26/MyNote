import {
  Timestamp,
  collection,
  deleteDoc,
  doc,
  onSnapshot,
  query,
  runTransaction,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
  type Unsubscribe,
} from 'firebase/firestore';
import { getFirebaseDb } from '../lib/firebase';
import { normalizeTags, sanitizeChecklist } from '../lib/text';
import { NOTE_LIMITS, type Note, type NoteInput } from '../types';
import { noteConverter } from './converters';

/**
 * Truy vấn notes chỉ dùng where('ownerId', '==', uid) — không cần composite index.
 * Mọi lọc và sắp xếp thực hiện ở client.
 */
export function subscribeToUserNotes(
  uid: string,
  onData: (notes: Note[]) => void,
  onError: (error: Error) => void,
): Unsubscribe {
  const db = getFirebaseDb();
  const notesRef = collection(db, 'notes').withConverter(noteConverter);
  const q = query(notesRef, where('ownerId', '==', uid));

  return onSnapshot(
    q,
    (snap) => {
      const items = snap.docs.map((d) => d.data());
      onData(items);
    },
    (err) => {
      onError(err);
    },
  );
}

export async function createNote(ownerId: string, input: NoteInput): Promise<string> {
  const db = getFirebaseDb();
  const noteRef = doc(collection(db, 'notes'));
  const title = input.title.trim().slice(0, NOTE_LIMITS.MAX_TITLE_LENGTH) || 'Ghi chú chưa đặt tên';
  const content = (input.content ?? '').slice(0, NOTE_LIMITS.MAX_CONTENT_LENGTH);

  await setDoc(noteRef, {
    id: noteRef.id,
    ownerId,
    title,
    content,
    tags: normalizeTags(input.tags ?? []),
    isPinned: Boolean(input.isPinned),
    status: input.status ?? 'todo',
    priority: input.priority ?? 'medium',
    dueDate: input.dueDate ? Timestamp.fromDate(input.dueDate) : null,
    reminderAt: input.reminderAt ? Timestamp.fromDate(input.reminderAt) : null,
    reminded: Boolean(input.reminded ?? false),
    checklist: sanitizeChecklist(input.checklist ?? []),
    deletedAt: null,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });

  return noteRef.id;
}

export async function updateNote(
  noteId: string,
  patch: Partial<NoteInput>,
): Promise<void> {
  const db = getFirebaseDb();
  const noteRef = doc(db, 'notes', noteId);
  const payload: Record<string, unknown> = {
    updatedAt: serverTimestamp(),
  };

  if (patch.title !== undefined) {
    payload.title =
      patch.title.trim().slice(0, NOTE_LIMITS.MAX_TITLE_LENGTH) || 'Ghi chú chưa đặt tên';
  }
  if (patch.content !== undefined) {
    payload.content = patch.content.slice(0, NOTE_LIMITS.MAX_CONTENT_LENGTH);
  }
  if (patch.tags !== undefined) {
    payload.tags = normalizeTags(patch.tags);
  }
  if (patch.isPinned !== undefined) {
    payload.isPinned = Boolean(patch.isPinned);
  }
  if (patch.status !== undefined) {
    payload.status = patch.status;
  }
  if (patch.priority !== undefined) {
    payload.priority = patch.priority;
  }
  if (patch.dueDate !== undefined) {
    payload.dueDate = patch.dueDate ? Timestamp.fromDate(patch.dueDate) : null;
  }
  if (patch.reminderAt !== undefined) {
    payload.reminderAt = patch.reminderAt ? Timestamp.fromDate(patch.reminderAt) : null;
    // Khi đổi reminderAt -> đặt lại reminded = false (trừ khi patch chỉ định rõ)
    if (patch.reminded === undefined) {
      payload.reminded = false;
    }
  }
  if (patch.reminded !== undefined) {
    payload.reminded = Boolean(patch.reminded);
  }
  if (patch.checklist !== undefined) {
    payload.checklist = sanitizeChecklist(patch.checklist);
  }

  await updateDoc(noteRef, payload);
}

export async function softDeleteNote(noteId: string): Promise<void> {
  const db = getFirebaseDb();
  const noteRef = doc(db, 'notes', noteId);
  await updateDoc(noteRef, {
    deletedAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });
}

export async function restoreNote(noteId: string): Promise<void> {
  const db = getFirebaseDb();
  const noteRef = doc(db, 'notes', noteId);
  await updateDoc(noteRef, {
    deletedAt: null,
    updatedAt: serverTimestamp(),
  });
}

export async function permanentlyDeleteNote(noteId: string): Promise<void> {
  const db = getFirebaseDb();
  const noteRef = doc(db, 'notes', noteId);
  await deleteDoc(noteRef);
}

/**
 * Dùng transaction đặt reminded = true để nhiều tab/thiết bị không báo trùng.
 * Trả về true nếu tab hiện tại là tab đã claim thành công nhắc nhở này.
 */
export async function claimReminderTransaction(noteId: string): Promise<boolean> {
  const db = getFirebaseDb();
  const noteRef = doc(db, 'notes', noteId);

  return runTransaction(db, async (tx) => {
    const snap = await tx.get(noteRef);
    if (!snap.exists()) return false;
    const data = snap.data();

    if (
      data.deletedAt !== null ||
      data.status === 'done' ||
      data.reminded === true ||
      !(data.reminderAt instanceof Timestamp)
    ) {
      return false;
    }

    if (data.reminderAt.toDate().getTime() > Date.now()) {
      return false;
    }

    tx.update(noteRef, {
      reminded: true,
      updatedAt: serverTimestamp(),
    });
    return true;
  });
}

export async function importNotesBatch(
  ownerId: string,
  notes: NoteInput[],
): Promise<number> {
  const db = getFirebaseDb();
  const CHUNK_SIZE = 400;
  let imported = 0;

  for (let i = 0; i < notes.length; i += CHUNK_SIZE) {
    const chunk = notes.slice(i, i + CHUNK_SIZE);
    const batch = writeBatch(db);

    for (const input of chunk) {
      const noteRef = doc(collection(db, 'notes'));
      const title =
        input.title.trim().slice(0, NOTE_LIMITS.MAX_TITLE_LENGTH) || 'Ghi chú chưa đặt tên';
      batch.set(noteRef, {
        id: noteRef.id,
        ownerId,
        title,
        content: (input.content ?? '').slice(0, NOTE_LIMITS.MAX_CONTENT_LENGTH),
        tags: normalizeTags(input.tags ?? []),
        isPinned: Boolean(input.isPinned),
        status: input.status ?? 'todo',
        priority: input.priority ?? 'medium',
        dueDate: input.dueDate ? Timestamp.fromDate(input.dueDate) : null,
        reminderAt: input.reminderAt ? Timestamp.fromDate(input.reminderAt) : null,
        reminded: false,
        checklist: sanitizeChecklist(input.checklist ?? []),
        deletedAt: null,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      imported += 1;
    }

    await batch.commit();
  }

  return imported;
}
