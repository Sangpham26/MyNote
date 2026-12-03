import { useMemo, useState } from 'react';
import { addMonths, format, isSameDay, isSameMonth, subMonths } from 'date-fns';
import { vi } from 'date-fns/locale';
import {
  Calendar as CalendarIcon,
  ChevronLeft,
  ChevronRight,
  Plus,
} from 'lucide-react';
import type { Note } from '../../types';
import { formatTimeOnly, getCalendarMonthDays, getDateKey } from '../../lib/date';
import { isNoteOverdue } from '../../lib/notesFilter';
import { Button } from '../../components/ui/Button';
import { Badge } from '../../components/ui/Badge';
import { Card } from '../../components/ui/Card';

const WEEKDAYS = ['T2', 'T3', 'T4', 'T5', 'T6', 'T7', 'CN'];

interface CalendarViewProps {
  notes: Note[];
  onOpenNote: (note: Note) => void;
  onCreateNoteForDate: (date: Date) => void;
}

function getNoteColorClass(note: Note, now: Date): string {
  if (note.status === 'done') {
    return 'bg-success-soft text-success border-success/30 line-through';
  }
  if (isNoteOverdue(note, now)) {
    return 'bg-destructive-soft text-destructive border-destructive/30';
  }
  if (note.priority === 'high') {
    return 'bg-warning-soft text-warning border-warning/30';
  }
  if (note.priority === 'medium') {
    return 'bg-secondary text-on-secondary border-primary/25';
  }
  return 'bg-muted text-muted-fg border-border';
}

function getDotColorClass(note: Note, now: Date): string {
  if (note.status === 'done') return 'bg-success';
  if (isNoteOverdue(note, now)) return 'bg-destructive';
  if (note.priority === 'high') return 'bg-warning';
  if (note.priority === 'medium') return 'bg-primary';
  return 'bg-muted-fg';
}

export default function CalendarView({
  notes,
  onOpenNote,
  onCreateNoteForDate,
}: CalendarViewProps) {
  const [currentMonth, setCurrentMonth] = useState<Date>(() => new Date());
  const [selectedDate, setSelectedDate] = useState<Date>(() => new Date());

  const now = new Date();
  const days = useMemo(() => getCalendarMonthDays(currentMonth), [currentMonth]);

  const notesByDate = useMemo(() => {
    const map = new Map<string, Note[]>();
    for (const note of notes) {
      if (note.deletedAt !== null || !note.dueDate) continue;
      const key = getDateKey(note.dueDate);
      const list = map.get(key) ?? [];
      list.push(note);
      map.set(key, list);
    }
    return map;
  }, [notes]);

  const selectedKey = getDateKey(selectedDate);
  const selectedDayNotes = notesByDate.get(selectedKey) ?? [];

  const handleGoToday = () => {
    const today = new Date();
    setCurrentMonth(today);
    setSelectedDate(today);
  };

  return (
    <div className="max-w-6xl mx-auto space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <Button
            variant="secondary"
            size="icon"
            onClick={() => setCurrentMonth((m) => subMonths(m, 1))}
            aria-label="Tháng trước"
          >
            <ChevronLeft className="h-4 w-4" aria-hidden="true" />
          </Button>
          <h2 className="text-base sm:text-lg font-bold capitalize min-w-[10rem] text-center text-fg">
            {format(currentMonth, 'MMMM yyyy', { locale: vi })}
          </h2>
          <Button
            variant="secondary"
            size="icon"
            onClick={() => setCurrentMonth((m) => addMonths(m, 1))}
            aria-label="Tháng sau"
          >
            <ChevronRight className="h-4 w-4" aria-hidden="true" />
          </Button>
          <Button variant="secondary" size="sm" onClick={handleGoToday}>
            Hôm nay
          </Button>
        </div>

        <div className="flex flex-wrap items-center gap-2 text-xs text-muted-fg">
          <span className="inline-flex items-center gap-1">
            <span className="h-2 w-2 rounded-full bg-destructive" aria-hidden="true" />
            Quá hạn
          </span>
          <span className="inline-flex items-center gap-1">
            <span className="h-2 w-2 rounded-full bg-warning" aria-hidden="true" />
            Ưu tiên cao
          </span>
          <span className="inline-flex items-center gap-1">
            <span className="h-2 w-2 rounded-full bg-primary" aria-hidden="true" />
            Trung bình
          </span>
          <span className="inline-flex items-center gap-1">
            <span className="h-2 w-2 rounded-full bg-success" aria-hidden="true" />
            Đã xong
          </span>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
        {/* Lưới lịch tháng */}
        <Card className="lg:col-span-8 overflow-hidden">
          <div className="grid grid-cols-7 border-b border-border bg-muted/60">
            {WEEKDAYS.map((day) => (
              <div
                key={day}
                className="py-2 text-center text-xs font-semibold text-muted-fg"
              >
                {day}
              </div>
            ))}
          </div>

          <div className="grid grid-cols-7">
            {days.map((day) => {
              const key = getDateKey(day);
              const dayNotes = notesByDate.get(key) ?? [];
              const inCurrentMonth = isSameMonth(day, currentMonth);
              const isTodayCell = isSameDay(day, now);
              const isSelected = isSameDay(day, selectedDate);

              return (
                <button
                  key={key}
                  type="button"
                  onClick={() => setSelectedDate(day)}
                  aria-label={`${format(day, 'dd/MM/yyyy')}, ${dayNotes.length} công việc`}
                  aria-pressed={isSelected}
                  className={`min-h-[3.75rem] sm:min-h-[5.75rem] border-b border-r border-border/60 p-1.5 text-left align-top transition-colors flex flex-col gap-1 ${
                    !inCurrentMonth ? 'bg-muted/30 text-muted-fg/60' : 'bg-surface text-fg'
                  } ${isSelected ? 'ring-2 ring-inset ring-primary bg-secondary/40' : 'hover:bg-muted/50'}`}
                >
                  <span
                    className={`inline-flex h-6 w-6 items-center justify-center rounded-full text-xs font-semibold ${
                      isTodayCell ? 'bg-primary text-on-primary' : ''
                    }`}
                  >
                    {format(day, 'd')}
                  </span>

                  {/* Desktop: hiển thị nhãn sự kiện */}
                  <div className="hidden sm:flex flex-col gap-0.5 w-full">
                    {dayNotes.slice(0, 2).map((n) => (
                      <span
                        key={n.id}
                        className={`block truncate rounded border px-1 py-0.5 text-[10px] font-medium leading-tight ${getNoteColorClass(n, now)}`}
                      >
                        {n.title}
                      </span>
                    ))}
                    {dayNotes.length > 2 && (
                      <span className="text-[10px] font-medium text-muted-fg pl-0.5">
                        +{dayNotes.length - 2} việc
                      </span>
                    )}
                  </div>

                  {/* Mobile: hiển thị chấm màu */}
                  {dayNotes.length > 0 && (
                    <div className="flex sm:hidden flex-wrap gap-1 mt-auto">
                      {dayNotes.slice(0, 4).map((n) => (
                        <span
                          key={n.id}
                          className={`h-1.5 w-1.5 rounded-full ${getDotColorClass(n, now)}`}
                          aria-hidden="true"
                        />
                      ))}
                    </div>
                  )}
                </button>
              );
            })}
          </div>
        </Card>

        {/* Danh sách việc trong ngày đã chọn */}
        <Card className="lg:col-span-4 p-4 space-y-3">
          <div className="flex items-center justify-between gap-2 border-b border-border pb-3">
            <div>
              <h3 className="text-sm font-bold text-fg flex items-center gap-1.5">
                <CalendarIcon className="h-4 w-4 text-primary" aria-hidden="true" />
                {format(selectedDate, 'dd/MM/yyyy')}
              </h3>
              <p className="text-xs text-muted-fg mt-0.5">
                {selectedDayNotes.length} công việc có hạn
              </p>
            </div>
            <Button
              variant="primary"
              size="sm"
              onClick={() => onCreateNoteForDate(selectedDate)}
            >
              <Plus className="h-3.5 w-3.5" aria-hidden="true" />
              Tạo việc
            </Button>
          </div>

          {selectedDayNotes.length === 0 ? (
            <div className="py-8 text-center space-y-2">
              <p className="text-sm text-muted-fg">Không có công việc nào trong ngày này.</p>
              <Button
                variant="secondary"
                size="sm"
                onClick={() => onCreateNoteForDate(selectedDate)}
              >
                Thêm công việc cho ngày {format(selectedDate, 'dd/MM')}
              </Button>
            </div>
          ) : (
            <ul className="space-y-2">
              {selectedDayNotes.map((note) => {
                const overdue = isNoteOverdue(note, now);
                return (
                  <li key={note.id}>
                    <button
                      type="button"
                      onClick={() => onOpenNote(note)}
                      className="w-full text-left rounded-lg border border-border bg-bg/50 p-3 hover:border-primary/60 transition-colors space-y-1.5"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <span
                          className={`text-sm font-semibold line-clamp-2 ${
                            note.status === 'done' ? 'line-through text-muted-fg' : 'text-fg'
                          }`}
                        >
                          {note.title}
                        </span>
                        {note.dueDate && (
                          <span className="text-xs font-mono text-muted-fg shrink-0">
                            {formatTimeOnly(note.dueDate)}
                          </span>
                        )}
                      </div>
                      <div className="flex flex-wrap gap-1">
                        {overdue && <Badge variant="danger">Quá hạn</Badge>}
                        {note.status === 'done' && <Badge variant="success">Đã xong</Badge>}
                        {note.priority === 'high' && <Badge variant="warning">Ưu tiên cao</Badge>}
                      </div>
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        </Card>
      </div>
    </div>
  );
}
