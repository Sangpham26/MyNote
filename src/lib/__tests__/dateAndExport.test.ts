import { describe, expect, it } from 'vitest';
import { formatDateTime, parseDueDateParts } from '../date';
import { parseImportedNotesJson, serializeNotesToJson } from '../exportImport';
import { normalizeTags } from '../text';
import type { Note } from '../../types';

describe('parseDueDateParts & formatDateTime', () => {
  it('mặc định 23:59 khi chỉ chọn ngày mà không chọn giờ', () => {
    const parsed = parseDueDateParts('2026-06-15');
    expect(parsed).not.toBeNull();
    expect(formatDateTime(parsed)).toBe('15/06/2026 23:59');
  });

  it('giữ đúng giờ khi người dùng nhập cả ngày và giờ', () => {
    const parsed = parseDueDateParts('2026-06-15', '08:30');
    expect(formatDateTime(parsed)).toBe('15/06/2026 08:30');
  });
});

describe('normalizeTags', () => {
  it('chuẩn hóa chữ thường, loại trùng và giới hạn 20 tag', () => {
    const tags = normalizeTags(['  Work ', '#WORK', 'Cá Nhân', '', 'cá nhân']);
    expect(tags).toEqual(['work', 'cá nhân']);

    const many = normalizeTags(Array.from({ length: 25 }, (_, i) => `Tag${i}`));
    expect(many).toHaveLength(20);
  });
});

describe('Xuất & Nhập JSON', () => {
  it('xuất chỉ các ghi chú đang hoạt động và nhập lại hợp lệ', () => {
    const notes: Note[] = [
      {
        id: '1',
        ownerId: 'u1',
        title: 'Ghi chú A',
        content: '# Xin chào',
        tags: ['work'],
        isPinned: true,
        status: 'in_progress',
        priority: 'high',
        dueDate: new Date('2026-06-20T16:59:00.000Z'),
        reminderAt: null,
        reminded: false,
        checklist: [{ id: 'c1', text: 'Việc 1', done: true }],
        deletedAt: null,
        createdAt: new Date(),
        updatedAt: new Date(),
      },
      {
        id: '2',
        ownerId: 'u1',
        title: 'Trong thùng rác',
        content: '',
        tags: [],
        isPinned: false,
        status: 'todo',
        priority: 'low',
        dueDate: null,
        reminderAt: null,
        reminded: false,
        checklist: [],
        deletedAt: new Date(),
        createdAt: new Date(),
        updatedAt: new Date(),
      },
    ];

    const json = serializeNotesToJson(notes);
    const { validNotes, errors } = parseImportedNotesJson(json);

    expect(errors).toEqual([]);
    expect(validNotes).toHaveLength(1);
    expect(validNotes[0].title).toBe('Ghi chú A');
    expect(validNotes[0].checklist).toHaveLength(1);
  });

  it('báo lỗi rõ ràng với JSON hỏng hoặc thiếu tiêu đề', () => {
    expect(parseImportedNotesJson('{invalid').errors.length).toBeGreaterThan(0);
    const bad = parseImportedNotesJson(JSON.stringify({ notes: [{ content: 'no title' }] }));
    expect(bad.validNotes).toHaveLength(0);
    expect(bad.errors.length).toBe(1);
  });
});
