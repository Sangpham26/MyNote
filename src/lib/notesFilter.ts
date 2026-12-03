import { addDays, endOfDay, startOfDay } from 'date-fns';
import type { Note, NotePriority, NoteQueryFilter, NoteSortOption } from '../types';
import { normalizeVietnamese } from './text';

const PRIORITY_WEIGHT: Record<NotePriority, number> = {
  high: 3,
  medium: 2,
  low: 1,
};

export function isNoteActive(note: Note): boolean {
  return note.deletedAt === null;
}

/**
 * Hôm nay = hạn trong ngày hiện tại (từ 00:00:00.000 đến 23:59:59.999).
 * Loại trừ việc đã xong và thùng rác.
 */
export function isNoteToday(note: Note, now: Date = new Date()): boolean {
  if (!isNoteActive(note) || note.status === 'done' || !note.dueDate) return false;
  const start = startOfDay(now).getTime();
  const end = endOfDay(now).getTime();
  const due = note.dueDate.getTime();
  return due >= start && due <= end;
}

/**
 * Sắp tới = từ ngày mai (00:00:00) đến hết ngày thứ 7 (23:59:59.999).
 * Loại trừ việc đã xong và thùng rác.
 */
export function isNoteUpcoming(note: Note, now: Date = new Date()): boolean {
  if (!isNoteActive(note) || note.status === 'done' || !note.dueDate) return false;
  const start = startOfDay(addDays(now, 1)).getTime();
  const end = endOfDay(addDays(now, 7)).getTime();
  const due = note.dueDate.getTime();
  return due >= start && due <= end;
}

/**
 * Quá hạn = dueDate < bây giờ.
 * Loại trừ việc đã xong và thùng rác.
 */
export function isNoteOverdue(note: Note, now: Date = new Date()): boolean {
  if (!isNoteActive(note) || note.status === 'done' || !note.dueDate) return false;
  return note.dueDate.getTime() < now.getTime();
}

export function matchesSearchQuery(note: Note, rawQuery: string): boolean {
  const query = normalizeVietnamese(rawQuery);
  if (!query) return true;

  const haystack = normalizeVietnamese(
    `${note.title} ${note.content} ${note.tags.join(' ')}`,
  );
  return haystack.includes(query);
}

export function sortNotes(notes: Note[], sortBy: NoteSortOption): Note[] {
  return [...notes].sort((a, b) => {
    // Ghi chú ghim luôn ở trên (trừ khi so sánh trong cùng nhóm ghim)
    if (a.isPinned !== b.isPinned) {
      return a.isPinned ? -1 : 1;
    }

    if (sortBy === 'dueDate') {
      const aTime = a.dueDate ? a.dueDate.getTime() : Number.POSITIVE_INFINITY;
      const bTime = b.dueDate ? b.dueDate.getTime() : Number.POSITIVE_INFINITY;
      if (aTime !== bTime) return aTime - bTime;
    } else if (sortBy === 'priority') {
      const diff = PRIORITY_WEIGHT[b.priority] - PRIORITY_WEIGHT[a.priority];
      if (diff !== 0) return diff;
    }

    // Mặc định & tie-breaker: mới cập nhật trước
    const aUpdated = a.updatedAt ? a.updatedAt.getTime() : 0;
    const bUpdated = b.updatedAt ? b.updatedAt.getTime() : 0;
    return bUpdated - aUpdated;
  });
}

export function filterAndSortNotes(
  notes: Note[],
  filter: NoteQueryFilter,
  now: Date = new Date(),
): Note[] {
  const filtered = notes.filter((note) => {
    // Thùng rác tách riêng hoàn toàn khỏi mọi bộ lọc khác
    if (filter.section === 'trash') {
      if (note.deletedAt === null) return false;
    } else {
      if (note.deletedAt !== null) return false;

      switch (filter.section) {
        case 'today':
          if (!isNoteToday(note, now)) return false;
          break;
        case 'upcoming':
          if (!isNoteUpcoming(note, now)) return false;
          break;
        case 'overdue':
          if (!isNoteOverdue(note, now)) return false;
          break;
        case 'pinned':
          if (!note.isPinned) return false;
          break;
        case 'done':
          if (note.status !== 'done') return false;
          break;
        case 'all':
        default:
          break;
      }

      if (filter.tag && !note.tags.includes(filter.tag)) {
        return false;
      }

      if (filter.priority && note.priority !== filter.priority) {
        return false;
      }
    }

    return matchesSearchQuery(note, filter.search);
  });

  return sortNotes(filtered, filter.sortBy);
}

export interface NoteCounts {
  all: number;
  today: number;
  upcoming: number;
  overdue: number;
  pinned: number;
  done: number;
  trash: number;
  byPriority: Record<NotePriority, number>;
  byTag: Record<string, number>;
}

export function computeNoteCounts(notes: Note[], now: Date = new Date()): NoteCounts {
  const counts: NoteCounts = {
    all: 0,
    today: 0,
    upcoming: 0,
    overdue: 0,
    pinned: 0,
    done: 0,
    trash: 0,
    byPriority: { high: 0, medium: 0, low: 0 },
    byTag: {},
  };

  for (const note of notes) {
    if (note.deletedAt !== null) {
      counts.trash += 1;
      continue;
    }

    counts.all += 1;
    if (isNoteToday(note, now)) counts.today += 1;
    if (isNoteUpcoming(note, now)) counts.upcoming += 1;
    if (isNoteOverdue(note, now)) counts.overdue += 1;
    if (note.isPinned) counts.pinned += 1;
    if (note.status === 'done') counts.done += 1;

    counts.byPriority[note.priority] += 1;

    for (const tag of note.tags) {
      counts.byTag[tag] = (counts.byTag[tag] ?? 0) + 1;
    }
  }

  return counts;
}

/**
 * Tìm các ghi chú đến hạn nhắc nhở:
 * - Không ở trong thùng rác
 * - Chưa hoàn thành
 * - Có reminderAt <= now
 * - Chưa được nhắc (reminded === false)
 */
export function findDueReminders(notes: Note[], now: Date = new Date()): Note[] {
  const nowMs = now.getTime();
  return notes
    .filter(
      (note) =>
        note.deletedAt === null &&
        note.status !== 'done' &&
        !note.reminded &&
        note.reminderAt !== null &&
        note.reminderAt.getTime() <= nowMs,
    )
    .sort((a, b) => (a.reminderAt?.getTime() ?? 0) - (b.reminderAt?.getTime() ?? 0));
}
