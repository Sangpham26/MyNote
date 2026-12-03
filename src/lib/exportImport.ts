import {
  NOTE_LIMITS,
  type ChecklistItem,
  type Note,
  type NoteInput,
  type NotePriority,
  type NoteStatus,
} from '../types';
import { createId, normalizeTags, sanitizeChecklist } from './text';

const VALID_STATUSES = new Set<NoteStatus>(['todo', 'in_progress', 'done']);
const VALID_PRIORITIES = new Set<NotePriority>(['low', 'medium', 'high']);

export interface ExportedNotePayload {
  version: 1;
  exportedAt: string;
  notes: Array<{
    title: string;
    content: string;
    tags: string[];
    isPinned: boolean;
    status: NoteStatus;
    priority: NotePriority;
    dueDate: string | null;
    reminderAt: string | null;
    checklist: ChecklistItem[];
  }>;
}

export function serializeNotesToJson(notes: Note[]): string {
  const activeNotes = notes.filter((n) => n.deletedAt === null);
  const payload: ExportedNotePayload = {
    version: 1,
    exportedAt: new Date().toISOString(),
    notes: activeNotes.map((n) => ({
      title: n.title,
      content: n.content,
      tags: n.tags,
      isPinned: n.isPinned,
      status: n.status,
      priority: n.priority,
      dueDate: n.dueDate ? n.dueDate.toISOString() : null,
      reminderAt: n.reminderAt ? n.reminderAt.toISOString() : null,
      checklist: n.checklist,
    })),
  };
  return JSON.stringify(payload, null, 2);
}

export interface ImportResult {
  validNotes: NoteInput[];
  errors: string[];
}

export function parseImportedNotesJson(rawJson: string): ImportResult {
  let parsed: unknown;
  try {
    parsed = JSON.parse(rawJson);
  } catch {
    return { validNotes: [], errors: ['Tệp JSON không đúng cú pháp.'] };
  }

  let rawList: unknown[];
  if (Array.isArray(parsed)) {
    rawList = parsed;
  } else if (
    typeof parsed === 'object' &&
    parsed !== null &&
    'notes' in parsed &&
    Array.isArray((parsed as { notes: unknown }).notes)
  ) {
    rawList = (parsed as { notes: unknown[] }).notes;
  } else {
    return {
      validNotes: [],
      errors: ['Định dạng JSON không hợp lệ. Cần mảng ghi chú hoặc đối tượng chứa trường "notes".'],
    };
  }

  if (rawList.length === 0) {
    return { validNotes: [], errors: ['Tệp không chứa ghi chú nào.'] };
  }

  if (rawList.length > 500) {
    return { validNotes: [], errors: ['Mỗi lần chỉ nhập tối đa 500 ghi chú.'] };
  }

  const validNotes: NoteInput[] = [];
  const errors: string[] = [];

  rawList.forEach((item, index) => {
    if (typeof item !== 'object' || item === null) {
      errors.push(`Mục #${index + 1}: không phải đối tượng hợp lệ.`);
      return;
    }

    const rec = item as Record<string, unknown>;
    if (typeof rec.title !== 'string' || !rec.title.trim()) {
      errors.push(`Mục #${index + 1}: thiếu tiêu đề hợp lệ.`);
      return;
    }

    const title = rec.title.trim().slice(0, NOTE_LIMITS.MAX_TITLE_LENGTH);
    const content =
      typeof rec.content === 'string'
        ? rec.content.slice(0, NOTE_LIMITS.MAX_CONTENT_LENGTH)
        : '';

    const tags = Array.isArray(rec.tags)
      ? normalizeTags(rec.tags.filter((t): t is string => typeof t === 'string'))
      : [];

    const status: NoteStatus =
      typeof rec.status === 'string' && VALID_STATUSES.has(rec.status as NoteStatus)
        ? (rec.status as NoteStatus)
        : 'todo';

    const priority: NotePriority =
      typeof rec.priority === 'string' && VALID_PRIORITIES.has(rec.priority as NotePriority)
        ? (rec.priority as NotePriority)
        : 'medium';

    const dueDate = parseIsoOrNull(rec.dueDate);
    const reminderAt = parseIsoOrNull(rec.reminderAt);

    const rawChecklist: ChecklistItem[] = Array.isArray(rec.checklist)
      ? rec.checklist
          .filter(
            (c): c is Record<string, unknown> =>
              typeof c === 'object' && c !== null && typeof (c as Record<string, unknown>).text === 'string',
          )
          .map((c) => ({
            id: typeof c.id === 'string' && c.id.trim() ? c.id : createId(),
            text: String(c.text),
            done: Boolean(c.done),
          }))
      : [];

    validNotes.push({
      title,
      content,
      tags,
      isPinned: Boolean(rec.isPinned),
      status,
      priority,
      dueDate,
      reminderAt,
      reminded: false,
      checklist: sanitizeChecklist(rawChecklist),
    });
  });

  return { validNotes, errors };
}

function parseIsoOrNull(value: unknown): Date | null {
  if (typeof value !== 'string' || !value.trim()) return null;
  const d = new Date(value);
  return Number.isNaN(d.getTime()) ? null : d;
}
