import { describe, expect, it } from 'vitest';
import type { Note, NoteQueryFilter } from '../../types';
import {
  computeNoteCounts,
  filterAndSortNotes,
  findDueReminders,
  isNoteOverdue,
  isNoteToday,
  isNoteUpcoming,
  matchesSearchQuery,
  sortNotes,
} from '../notesFilter';

function makeNote(overrides: Partial<Note> = {}): Note {
  return {
    id: overrides.id ?? 'n1',
    ownerId: 'u1',
    title: 'Ghi chú mặc định',
    content: '',
    tags: [],
    isPinned: false,
    status: 'todo',
    priority: 'medium',
    dueDate: null,
    reminderAt: null,
    reminded: false,
    checklist: [],
    deletedAt: null,
    createdAt: new Date(2026, 5, 1, 10, 0),
    updatedAt: new Date(2026, 5, 1, 10, 0),
    ...overrides,
  };
}

describe('Bộ lọc ngày & ranh giới nửa đêm', () => {
  // 2026-06-15 12:00:00 giờ địa phương
  const now = new Date(2026, 5, 15, 12, 0, 0, 0);

  it('xác định Hôm nay chính xác ở ranh giới 00:00:00 và 23:59:59.999', () => {
    const startToday = makeNote({ dueDate: new Date(2026, 5, 15, 0, 0, 0, 0) });
    const endToday = makeNote({ dueDate: new Date(2026, 5, 15, 23, 59, 59, 999) });
    const endYesterday = makeNote({ dueDate: new Date(2026, 5, 14, 23, 59, 59, 999) });
    const startTomorrow = makeNote({ dueDate: new Date(2026, 5, 16, 0, 0, 0, 0) });
    const doneToday = makeNote({
      dueDate: new Date(2026, 5, 15, 15, 0),
      status: 'done',
    });

    expect(isNoteToday(startToday, now)).toBe(true);
    expect(isNoteToday(endToday, now)).toBe(true);
    expect(isNoteToday(endYesterday, now)).toBe(false);
    expect(isNoteToday(startTomorrow, now)).toBe(false);
    expect(isNoteToday(doneToday, now)).toBe(false);
  });

  it('xác định Sắp tới từ 00:00 ngày mai đến hết 23:59:59.999 ngày thứ 7', () => {
    const endToday = makeNote({ dueDate: new Date(2026, 5, 15, 23, 59, 59, 999) });
    const startTomorrow = makeNote({ dueDate: new Date(2026, 5, 16, 0, 0, 0, 0) });
    const endDay7 = makeNote({ dueDate: new Date(2026, 5, 22, 23, 59, 59, 999) });
    const startDay8 = makeNote({ dueDate: new Date(2026, 5, 23, 0, 0, 0, 0) });

    expect(isNoteUpcoming(endToday, now)).toBe(false);
    expect(isNoteUpcoming(startTomorrow, now)).toBe(true);
    expect(isNoteUpcoming(endDay7, now)).toBe(true);
    expect(isNoteUpcoming(startDay8, now)).toBe(false);
  });

  it('xác định Quá hạn chính xác và loại trừ việc đã xong / thùng rác', () => {
    const oneMsBefore = makeNote({ dueDate: new Date(now.getTime() - 1) });
    const exactNow = makeNote({ dueDate: new Date(now.getTime()) });
    const donePast = makeNote({
      dueDate: new Date(now.getTime() - 60_000),
      status: 'done',
    });
    const trashedPast = makeNote({
      dueDate: new Date(now.getTime() - 60_000),
      deletedAt: new Date(2026, 5, 15, 10, 0),
    });

    expect(isNoteOverdue(oneMsBefore, now)).toBe(true);
    expect(isNoteOverdue(exactNow, now)).toBe(false);
    expect(isNoteOverdue(donePast, now)).toBe(false);
    expect(isNoteOverdue(trashedPast, now)).toBe(false);
  });

  it('tách riêng Thùng rác khỏi mọi bộ lọc khác', () => {
    const active = makeNote({ id: 'a', tags: ['work'], priority: 'high' });
    const trashed = makeNote({
      id: 't',
      tags: ['work'],
      priority: 'high',
      deletedAt: new Date(2026, 5, 15, 9, 0),
    });

    const allFilter: NoteQueryFilter = {
      section: 'all',
      tag: 'work',
      priority: 'high',
      search: '',
      sortBy: 'updatedAt',
    };
    expect(filterAndSortNotes([active, trashed], allFilter, now).map((n) => n.id)).toEqual(['a']);

    const trashFilter: NoteQueryFilter = {
      section: 'trash',
      tag: null,
      priority: null,
      search: '',
      sortBy: 'updatedAt',
    };
    expect(filterAndSortNotes([active, trashed], trashFilter, now).map((n) => n.id)).toEqual(['t']);

    const counts = computeNoteCounts([active, trashed], now);
    expect(counts.all).toBe(1);
    expect(counts.trash).toBe(1);
    expect(counts.byTag.work).toBe(1);
  });
});

describe('Tìm kiếm không dấu tiếng Việt (kể cả đ/Đ)', () => {
  it('tìm khớp tiêu đề, nội dung và tag không phân biệt hoa thường và dấu', () => {
    const note = makeNote({
      title: 'Đăng ký khám định kỳ',
      content: 'Chuẩn bị giấy tờ đường sắt Việt Nam',
      tags: ['đời-sống', 'sức-khỏe'],
    });

    expect(matchesSearchQuery(note, 'dang ky kham dinh ky')).toBe(true);
    expect(matchesSearchQuery(note, 'DUONG SAT')).toBe(true);
    expect(matchesSearchQuery(note, 'doi-song')).toBe(true);
    expect(matchesSearchQuery(note, 'suc-khoe')).toBe(true);
    expect(matchesSearchQuery(note, 'không khớp')).toBe(false);
  });
});

describe('Sắp xếp ghi chú', () => {
  it('luôn giữ ghi chú ghim ở trên cùng', () => {
    const pinnedOld = makeNote({
      id: 'pinned-old',
      isPinned: true,
      priority: 'low',
      updatedAt: new Date(2026, 0, 1),
    });
    const unpinnedNew = makeNote({
      id: 'unpinned-new',
      isPinned: false,
      priority: 'high',
      updatedAt: new Date(2026, 5, 15),
    });

    expect(sortNotes([unpinnedNew, pinnedOld], 'updatedAt').map((n) => n.id)).toEqual([
      'pinned-old',
      'unpinned-new',
    ]);
    expect(sortNotes([unpinnedNew, pinnedOld], 'priority').map((n) => n.id)).toEqual([
      'pinned-old',
      'unpinned-new',
    ]);
  });

  it('sắp xếp theo hạn gần nhất và đưa ghi chú không có hạn xuống cuối', () => {
    const noDue = makeNote({ id: 'no-due', dueDate: null });
    const later = makeNote({ id: 'later', dueDate: new Date(2026, 5, 20) });
    const sooner = makeNote({ id: 'sooner', dueDate: new Date(2026, 5, 16) });

    expect(sortNotes([noDue, later, sooner], 'dueDate').map((n) => n.id)).toEqual([
      'sooner',
      'later',
      'no-due',
    ]);
  });

  it('sắp xếp theo ưu tiên cao → trung bình → thấp', () => {
    const low = makeNote({ id: 'low', priority: 'low' });
    const med = makeNote({ id: 'med', priority: 'medium' });
    const high = makeNote({ id: 'high', priority: 'high' });

    expect(sortNotes([low, med, high], 'priority').map((n) => n.id)).toEqual([
      'high',
      'med',
      'low',
    ]);
  });
});

describe('Logic nhắc nhở', () => {
  const now = new Date(2026, 5, 15, 12, 0, 0);

  it('chỉ trả về các ghi chú đến hạn nhắc, chưa nhắc, chưa xong và không ở thùng rác', () => {
    const due1 = makeNote({ id: 'due-1', reminderAt: new Date(2026, 5, 15, 11, 30) });
    const due2 = makeNote({ id: 'due-2', reminderAt: new Date(2026, 5, 15, 12, 0) });
    const future = makeNote({ id: 'future', reminderAt: new Date(2026, 5, 15, 12, 1) });
    const alreadyReminded = makeNote({
      id: 'reminded',
      reminderAt: new Date(2026, 5, 15, 10, 0),
      reminded: true,
    });
    const doneNote = makeNote({
      id: 'done',
      reminderAt: new Date(2026, 5, 15, 10, 0),
      status: 'done',
    });
    const trashedNote = makeNote({
      id: 'trash',
      reminderAt: new Date(2026, 5, 15, 10, 0),
      deletedAt: new Date(2026, 5, 15, 9, 0),
    });

    const result = findDueReminders(
      [due2, future, alreadyReminded, doneNote, trashedNote, due1],
      now,
    );

    expect(result.map((n) => n.id)).toEqual(['due-1', 'due-2']);
  });
});
