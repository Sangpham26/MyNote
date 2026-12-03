import {
  addDays,
  addHours,
  endOfMonth,
  endOfWeek,
  format,
  isValid,
  setHours,
  setMilliseconds,
  setMinutes,
  setSeconds,
  startOfMonth,
  startOfWeek,
} from 'date-fns';

/**
 * Định dạng ngày giờ chuẩn theo yêu cầu: dd/MM/yyyy HH:mm (múi giờ trình duyệt).
 */
export function formatDateTime(date: Date | null | undefined): string {
  if (!date || !isValid(date)) return '—';
  return format(date, 'dd/MM/yyyy HH:mm');
}

export function formatDateOnly(date: Date | null | undefined): string {
  if (!date || !isValid(date)) return '—';
  return format(date, 'dd/MM/yyyy');
}

export function formatTimeOnly(date: Date | null | undefined): string {
  if (!date || !isValid(date)) return '';
  return format(date, 'HH:mm');
}

export function toDateInputValue(date: Date | null | undefined): string {
  if (!date || !isValid(date)) return '';
  return format(date, 'yyyy-MM-dd');
}

export function toTimeInputValue(date: Date | null | undefined): string {
  if (!date || !isValid(date)) return '';
  return format(date, 'HH:mm');
}

export function toDateTimeLocalValue(date: Date | null | undefined): string {
  if (!date || !isValid(date)) return '';
  return format(date, "yyyy-MM-dd'T'HH:mm");
}

/**
 * Ghép ngày (yyyy-MM-dd) và giờ tùy chọn (HH:mm).
 * Nếu chỉ chọn ngày mà không chọn giờ -> mặc định 23:59 theo yêu cầu.
 */
export function parseDueDateParts(dateStr: string, timeStr?: string): Date | null {
  const trimmedDate = dateStr.trim();
  if (!trimmedDate) return null;

  const [y, m, d] = trimmedDate.split('-').map(Number);
  if (!y || !m || !d) return null;

  let hours = 23;
  let minutes = 59;

  if (timeStr && timeStr.trim()) {
    const [h, min] = timeStr.trim().split(':').map(Number);
    if (!Number.isNaN(h) && !Number.isNaN(min)) {
      hours = h;
      minutes = min;
    }
  }

  const parsed = new Date(y, m - 1, d, hours, minutes, 0, 0);
  return isValid(parsed) ? parsed : null;
}

export function parseDateTimeLocal(value: string): Date | null {
  if (!value.trim()) return null;
  const parsed = new Date(value);
  return isValid(parsed) ? parsed : null;
}

export function getQuickReminderOneHour(now: Date = new Date()): Date {
  return setMilliseconds(setSeconds(addHours(now, 1), 0), 0);
}

export function getQuickReminderTomorrowMorning(now: Date = new Date()): Date {
  const tomorrow = addDays(now, 1);
  return setMilliseconds(setSeconds(setMinutes(setHours(tomorrow, 9), 0), 0), 0);
}

/**
 * Tạo lưới các ngày trong tháng cho Lịch, tuần bắt đầu từ thứ Hai (weekStartsOn: 1).
 */
export function getCalendarMonthDays(monthDate: Date): Date[] {
  const monthStart = startOfMonth(monthDate);
  const monthEnd = endOfMonth(monthDate);
  const gridStart = startOfWeek(monthStart, { weekStartsOn: 1 });
  const gridEnd = endOfWeek(monthEnd, { weekStartsOn: 1 });

  const days: Date[] = [];
  let cursor = gridStart;
  while (cursor <= gridEnd) {
    days.push(cursor);
    cursor = addDays(cursor, 1);
  }
  return days;
}

export function getDateKey(date: Date): string {
  return format(date, 'yyyy-MM-dd');
}
