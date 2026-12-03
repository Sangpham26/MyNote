import { NOTE_LIMITS, type ChecklistItem, type NoteInput } from '../types';

/**
 * Chuẩn hóa chuỗi tiếng Việt: chuyển về chữ thường và bỏ toàn bộ dấu
 * (kể cả ký tự đ / Đ).
 */
export function normalizeVietnamese(input: string): string {
  return input
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd')
    .replace(/Đ/g, 'd')
    .toLowerCase()
    .trim();
}

/**
 * Chuẩn hóa danh sách tag: chữ thường, cắt khoảng trắng, loại bỏ rỗng và trùng,
 * giới hạn tối đa NOTE_LIMITS.MAX_TAGS.
 */
export function normalizeTags(tags: string[]): string[] {
  const seen = new Set<string>();
  const result: string[] = [];

  for (const raw of tags) {
    const cleaned = raw.trim().toLowerCase().replace(/^#+/, '').slice(0, 50);
    if (!cleaned || seen.has(cleaned)) continue;
    seen.add(cleaned);
    result.push(cleaned);
    if (result.length >= NOTE_LIMITS.MAX_TAGS) break;
  }

  return result;
}

/**
 * Đảm bảo danh sách checklist hợp lệ và không vượt quá giới hạn.
 */
export function sanitizeChecklist(items: ChecklistItem[]): ChecklistItem[] {
  const seenIds = new Set<string>();
  const result: ChecklistItem[] = [];

  for (const item of items) {
    if (result.length >= NOTE_LIMITS.MAX_CHECKLIST_ITEMS) break;
    const text = item.text.trim().slice(0, 500);
    const id = item.id && !seenIds.has(item.id) ? item.id : createId();
    seenIds.add(id);
    result.push({
      id,
      text,
      done: Boolean(item.done),
    });
  }

  return result;
}

export function createId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
}

export interface NoteValidationError {
  field: string;
  message: string;
}

export function validateNoteInput(input: NoteInput): NoteValidationError[] {
  const errors: NoteValidationError[] = [];
  const title = input.title.trim();

  if (!title) {
    errors.push({ field: 'title', message: 'Tiêu đề không được để trống.' });
  } else if (title.length > NOTE_LIMITS.MAX_TITLE_LENGTH) {
    errors.push({
      field: 'title',
      message: `Tiêu đề tối đa ${NOTE_LIMITS.MAX_TITLE_LENGTH} ký tự.`,
    });
  }

  if (input.content && input.content.length > NOTE_LIMITS.MAX_CONTENT_LENGTH) {
    errors.push({
      field: 'content',
      message: `Nội dung tối đa ${NOTE_LIMITS.MAX_CONTENT_LENGTH.toLocaleString('vi-VN')} ký tự.`,
    });
  }

  if (input.tags && input.tags.length > NOTE_LIMITS.MAX_TAGS) {
    errors.push({
      field: 'tags',
      message: `Tối đa ${NOTE_LIMITS.MAX_TAGS} thẻ (tag).`,
    });
  }

  if (input.checklist && input.checklist.length > NOTE_LIMITS.MAX_CHECKLIST_ITEMS) {
    errors.push({
      field: 'checklist',
      message: `Checklist tối đa ${NOTE_LIMITS.MAX_CHECKLIST_ITEMS} mục.`,
    });
  }

  return errors;
}
