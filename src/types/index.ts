export type UserRole = 'user' | 'admin';
export type UserStatus = 'active' | 'disabled';

export interface UserProfile {
  uid: string;
  email: string;
  displayName: string;
  photoURL: string | null;
  role: UserRole;
  status: UserStatus;
  createdAt: Date | null;
  lastLoginAt: Date | null;
}

export type NoteStatus = 'todo' | 'in_progress' | 'done';
export type NotePriority = 'low' | 'medium' | 'high';

export interface ChecklistItem {
  id: string;
  text: string;
  done: boolean;
}

export interface Note {
  id: string;
  ownerId: string;
  title: string;
  content: string;
  tags: string[];
  isPinned: boolean;
  status: NoteStatus;
  priority: NotePriority;
  dueDate: Date | null;
  reminderAt: Date | null;
  reminded: boolean;
  checklist: ChecklistItem[];
  deletedAt: Date | null;
  createdAt: Date | null;
  updatedAt: Date | null;
}

export interface NoteInput {
  title: string;
  content?: string;
  tags?: string[];
  isPinned?: boolean;
  status?: NoteStatus;
  priority?: NotePriority;
  dueDate?: Date | null;
  reminderAt?: Date | null;
  reminded?: boolean;
  checklist?: ChecklistItem[];
}

export type NoteFilterType =
  | 'all'
  | 'today'
  | 'upcoming'
  | 'overdue'
  | 'pinned'
  | 'done'
  | 'trash';

export type NoteSortOption = 'updatedAt' | 'dueDate' | 'priority';
export type ViewMode = 'grid' | 'list' | 'calendar';

export interface NoteQueryFilter {
  section: NoteFilterType;
  tag: string | null;
  priority: NotePriority | null;
  search: string;
  sortBy: NoteSortOption;
}

export interface ToastAction {
  label: string;
  onClick: () => void;
}

export interface ToastItem {
  id: string;
  type: 'info' | 'success' | 'warning' | 'error';
  title: string;
  description?: string;
  action?: ToastAction;
  duration?: number;
}

export interface ReminderNotification {
  id: string;
  noteId: string;
  noteTitle: string;
  reminderAt: Date;
  triggeredAt: Date;
  read: boolean;
}

export const NOTE_LIMITS = {
  MAX_TITLE_LENGTH: 200,
  MAX_CONTENT_LENGTH: 50_000,
  MAX_TAGS: 20,
  MAX_CHECKLIST_ITEMS: 100,
} as const;
