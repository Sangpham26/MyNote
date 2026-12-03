import { memo } from 'react';
import {
  Bell,
  Calendar,
  CheckCircle2,
  Circle,
  Clock,
  Pin,
  RotateCcw,
  Trash2,
} from 'lucide-react';
import type { Note, NotePriority, NoteStatus } from '../../types';
import { formatDateTime } from '../../lib/date';
import { isNoteOverdue } from '../../lib/notesFilter';
import { Badge, type BadgeVariant } from '../../components/ui/Badge';
import { Button } from '../../components/ui/Button';
import { Card } from '../../components/ui/Card';

const STATUS_LABEL: Record<NoteStatus, string> = {
  todo: 'Chưa làm',
  in_progress: 'Đang làm',
  done: 'Hoàn thành',
};

const NEXT_STATUS: Record<NoteStatus, NoteStatus> = {
  todo: 'in_progress',
  in_progress: 'done',
  done: 'todo',
};

const PRIORITY_META: Record<NotePriority, { label: string; variant: BadgeVariant; next: NotePriority }> = {
  high: { label: 'Cao', variant: 'danger', next: 'low' },
  medium: { label: 'Trung bình', variant: 'warning', next: 'high' },
  low: { label: 'Thấp', variant: 'default', next: 'medium' },
};

interface NoteCardProps {
  note: Note;
  layout: 'grid' | 'list';
  isTrashView: boolean;
  onOpen: (note: Note) => void;
  onTogglePin: (note: Note) => void;
  onCycleStatus: (note: Note, nextStatus: NoteStatus) => void;
  onCyclePriority: (note: Note, nextPriority: NotePriority) => void;
  onDelete: (note: Note) => void;
  onRestore: (note: Note) => void;
  onPermanentDelete: (note: Note) => void;
  onSelectTag?: (tag: string) => void;
}

export const NoteCard = memo(function NoteCard({
  note,
  layout,
  isTrashView,
  onOpen,
  onTogglePin,
  onCycleStatus,
  onCyclePriority,
  onDelete,
  onRestore,
  onPermanentDelete,
  onSelectTag,
}: NoteCardProps) {
  const overdue = isNoteOverdue(note);
  const completedChecklist = note.checklist.filter((c) => c.done).length;
  const totalChecklist = note.checklist.length;
  const checklistPct =
    totalChecklist > 0 ? Math.round((completedChecklist / totalChecklist) * 100) : 0;

  const snippet = note.content
    .replace(/[#*_`>[\]()-]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();

  const priorityMeta = PRIORITY_META[note.priority];

  return (
    <Card
      interactive={!isTrashView}
      onClick={() => {
        if (!isTrashView) onOpen(note);
      }}
      className={`group flex flex-col justify-between p-4 gap-3 ${
        note.isPinned && !isTrashView ? 'ring-1 ring-primary/35' : ''
      } ${layout === 'list' ? 'sm:flex-row sm:items-center sm:gap-4' : ''}`}
    >
      <div className={`min-w-0 flex-1 space-y-2.5 ${layout === 'list' ? 'sm:space-y-1.5' : ''}`}>
        <div className="flex items-start justify-between gap-2">
          <div className="flex items-start gap-2 min-w-0">
            {!isTrashView && (
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  onCycleStatus(note, NEXT_STATUS[note.status]);
                }}
                aria-label={`Đổi trạng thái (hiện tại: ${STATUS_LABEL[note.status]})`}
                title={`Trạng thái: ${STATUS_LABEL[note.status]} (bấm để đổi)`}
                className="mt-0.5 shrink-0 rounded-full p-0.5 text-muted-fg hover:text-primary transition-colors"
              >
                {note.status === 'done' ? (
                  <CheckCircle2 className="h-4.5 w-4.5 text-success" aria-hidden="true" />
                ) : note.status === 'in_progress' ? (
                  <Clock className="h-4.5 w-4.5 text-info" aria-hidden="true" />
                ) : (
                  <Circle className="h-4.5 w-4.5" aria-hidden="true" />
                )}
              </button>
            )}
            <h3
              className={`text-sm sm:text-base font-semibold leading-snug line-clamp-2 ${
                note.status === 'done' ? 'line-through text-muted-fg' : 'text-fg'
              }`}
            >
              {note.title}
            </h3>
          </div>

          {!isTrashView && (
            <Button
              variant="ghost"
              size="icon"
              className={`h-8 w-8 shrink-0 ${
                note.isPinned ? 'text-primary bg-secondary' : 'text-muted-fg'
              }`}
              onClick={(e) => {
                e.stopPropagation();
                onTogglePin(note);
              }}
              aria-label={note.isPinned ? 'Bỏ ghim ghi chú' : 'Ghim ghi chú'}
              aria-pressed={note.isPinned}
            >
              <Pin className="h-4 w-4" aria-hidden="true" />
            </Button>
          )}
        </div>

        {snippet && (
          <p className="text-xs sm:text-sm text-muted-fg line-clamp-2 leading-relaxed">
            {snippet}
          </p>
        )}

        {totalChecklist > 0 && (
          <div className="space-y-1">
            <div className="flex items-center justify-between text-xs text-muted-fg">
              <span>
                Checklist: {completedChecklist}/{totalChecklist}
              </span>
              <span>{checklistPct}%</span>
            </div>
            <div className="h-1.5 w-full rounded-full bg-muted overflow-hidden">
              <div
                className="h-full rounded-full bg-primary transition-all duration-200"
                style={{ width: `${checklistPct}%` }}
              />
            </div>
          </div>
        )}

        <div className="flex flex-wrap items-center gap-1.5">
          {!isTrashView ? (
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onCyclePriority(note, priorityMeta.next);
              }}
              title="Bấm để đổi mức ưu tiên"
              aria-label={`Ưu tiên: ${priorityMeta.label}. Bấm để đổi`}
              className="rounded-full"
            >
              <Badge variant={priorityMeta.variant}>{priorityMeta.label}</Badge>
            </button>
          ) : (
            <Badge variant={priorityMeta.variant}>{priorityMeta.label}</Badge>
          )}

          <Badge
            variant={
              note.status === 'done'
                ? 'success'
                : note.status === 'in_progress'
                  ? 'info'
                  : 'default'
            }
          >
            {STATUS_LABEL[note.status]}
          </Badge>

          {note.dueDate && (
            <Badge variant={overdue ? 'danger' : 'primary'}>
              <Calendar className="h-3 w-3" aria-hidden="true" />
              {formatDateTime(note.dueDate)}
            </Badge>
          )}

          {note.reminderAt && !note.reminded && !isTrashView && note.status !== 'done' && (
            <Badge variant="warning">
              <Bell className="h-3 w-3" aria-hidden="true" />
              {formatDateTime(note.reminderAt)}
            </Badge>
          )}

          {note.tags.slice(0, 4).map((tag) => (
            <button
              key={tag}
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onSelectTag?.(tag);
              }}
              className="rounded-full"
            >
              <Badge variant="default">#{tag}</Badge>
            </button>
          ))}
          {note.tags.length > 4 && (
            <Badge variant="default">+{note.tags.length - 4}</Badge>
          )}
        </div>
      </div>

      <div
        className={`flex items-center justify-between gap-2 pt-2 border-t border-border/70 ${
          layout === 'list' ? 'sm:border-t-0 sm:pt-0 sm:shrink-0 sm:flex-col sm:items-end' : ''
        }`}
      >
        <span className="text-[11px] text-muted-fg whitespace-nowrap">
          {isTrashView && note.deletedAt
            ? `Đã xóa: ${formatDateTime(note.deletedAt)}`
            : `Cập nhật: ${formatDateTime(note.updatedAt)}`}
        </span>

        {isTrashView ? (
          <div className="flex items-center gap-1.5">
            <Button
              variant="secondary"
              size="sm"
              onClick={(e) => {
                e.stopPropagation();
                onRestore(note);
              }}
            >
              <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
              Khôi phục
            </Button>
            <Button
              variant="danger"
              size="sm"
              onClick={(e) => {
                e.stopPropagation();
                onPermanentDelete(note);
              }}
            >
              <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
              Xóa vĩnh viễn
            </Button>
          </div>
        ) : (
          <Button
            variant="ghost"
            size="icon"
            className="h-8 w-8 text-muted-fg hover:text-destructive hover:bg-destructive-soft"
            onClick={(e) => {
              e.stopPropagation();
              onDelete(note);
            }}
            aria-label={`Chuyển "${note.title}" vào thùng rác`}
          >
            <Trash2 className="h-4 w-4" aria-hidden="true" />
          </Button>
        )}
      </div>
    </Card>
  );
});
