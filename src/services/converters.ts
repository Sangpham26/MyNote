import {
  Timestamp,
  type DocumentData,
  type FirestoreDataConverter,
  type QueryDocumentSnapshot,
  type SnapshotOptions,
} from 'firebase/firestore';
import type {
  ChecklistItem,
  Note,
  NotePriority,
  NoteStatus,
  UserProfile,
  UserRole,
  UserStatus,
} from '../types';

function toDateOrNull(value: unknown): Date | null {
  if (value instanceof Timestamp) {
    return value.toDate();
  }
  return null;
}

export const userProfileConverter: FirestoreDataConverter<UserProfile> = {
  toFirestore(user: UserProfile): DocumentData {
    return {
      uid: user.uid,
      email: user.email,
      displayName: user.displayName,
      photoURL: user.photoURL,
      role: user.role,
      status: user.status,
      createdAt: user.createdAt ? Timestamp.fromDate(user.createdAt) : null,
      lastLoginAt: user.lastLoginAt ? Timestamp.fromDate(user.lastLoginAt) : null,
    };
  },
  fromFirestore(snapshot: QueryDocumentSnapshot, options?: SnapshotOptions): UserProfile {
    const data = snapshot.data(options);
    const role: UserRole = data.role === 'admin' ? 'admin' : 'user';
    const status: UserStatus = data.status === 'disabled' ? 'disabled' : 'active';

    return {
      uid: typeof data.uid === 'string' ? data.uid : snapshot.id,
      email: typeof data.email === 'string' ? data.email : '',
      displayName: typeof data.displayName === 'string' ? data.displayName : 'Người dùng',
      photoURL: typeof data.photoURL === 'string' ? data.photoURL : null,
      role,
      status,
      createdAt: toDateOrNull(data.createdAt),
      lastLoginAt: toDateOrNull(data.lastLoginAt),
    };
  },
};

export const noteConverter: FirestoreDataConverter<Note> = {
  toFirestore(note: Note): DocumentData {
    return {
      id: note.id,
      ownerId: note.ownerId,
      title: note.title,
      content: note.content,
      tags: note.tags,
      isPinned: note.isPinned,
      status: note.status,
      priority: note.priority,
      dueDate: note.dueDate ? Timestamp.fromDate(note.dueDate) : null,
      reminderAt: note.reminderAt ? Timestamp.fromDate(note.reminderAt) : null,
      reminded: note.reminded,
      checklist: note.checklist,
      deletedAt: note.deletedAt ? Timestamp.fromDate(note.deletedAt) : null,
      createdAt: note.createdAt ? Timestamp.fromDate(note.createdAt) : null,
      updatedAt: note.updatedAt ? Timestamp.fromDate(note.updatedAt) : null,
    };
  },
  fromFirestore(snapshot: QueryDocumentSnapshot, options?: SnapshotOptions): Note {
    const data = snapshot.data(options);
    const status: NoteStatus =
      data.status === 'in_progress' || data.status === 'done' ? data.status : 'todo';
    const priority: NotePriority =
      data.priority === 'low' || data.priority === 'high' ? data.priority : 'medium';

    const tags = Array.isArray(data.tags)
      ? data.tags.filter((t): t is string => typeof t === 'string')
      : [];

    const checklist: ChecklistItem[] = Array.isArray(data.checklist)
      ? data.checklist
          .filter(
            (item): item is Record<string, unknown> =>
              typeof item === 'object' && item !== null && typeof item.text === 'string',
          )
          .map((item, idx) => ({
            id: typeof item.id === 'string' ? item.id : `item-${idx}`,
            text: String(item.text),
            done: Boolean(item.done),
          }))
      : [];

    return {
      id: typeof data.id === 'string' ? data.id : snapshot.id,
      ownerId: typeof data.ownerId === 'string' ? data.ownerId : '',
      title: typeof data.title === 'string' ? data.title : '',
      content: typeof data.content === 'string' ? data.content : '',
      tags,
      isPinned: Boolean(data.isPinned),
      status,
      priority,
      dueDate: toDateOrNull(data.dueDate),
      reminderAt: toDateOrNull(data.reminderAt),
      reminded: Boolean(data.reminded),
      checklist,
      deletedAt: toDateOrNull(data.deletedAt),
      createdAt: toDateOrNull(data.createdAt),
      updatedAt: toDateOrNull(data.updatedAt),
    };
  },
};
