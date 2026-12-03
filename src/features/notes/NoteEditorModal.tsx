import {
  lazy,
  Suspense,
  useCallback,
  useEffect,
  useRef,
  useState,
} from 'react';
import {
  AlertCircle,
  Bell,
  Bold,
  Check,
  Code,
  Columns2,
  Eye,
  Heading2,
  Italic,
  Link as LinkIcon,
  List,
  Loader2,
  Pencil,
  Pin,
  Quote,
  Strikethrough,
  Trash2,
  X,
} from 'lucide-react';
import {
  NOTE_LIMITS,
  type ChecklistItem,
  type Note,
  type NoteInput,
  type NotePriority,
  type NoteStatus,
} from '../../types';
import {
  getQuickReminderOneHour,
  getQuickReminderTomorrowMorning,
  parseDateTimeLocal,
  parseDueDateParts,
  toDateInputValue,
  toDateTimeLocalValue,
  toTimeInputValue,
} from '../../lib/date';
import { normalizeTags, validateNoteInput } from '../../lib/text';
import { Button } from '../../components/ui/Button';
import { Badge } from '../../components/ui/Badge';
import { Modal } from '../../components/ui/Modal';
import { Select } from '../../components/ui/Input';
import { ChecklistEditor } from './ChecklistEditor';

const MarkdownPreview = lazy(() => import('./MarkdownPreview'));

type EditorTab = 'write' | 'preview' | 'split';
type SaveState = 'idle' | 'saving' | 'saved' | 'error';

interface NoteEditorModalProps {
  open: boolean;
  note: Note | null;
  defaultDueDate?: Date | null;
  onClose: () => void;
  onCreate: (input: NoteInput) => Promise<string>;
  onUpdate: (noteId: string, patch: Partial<NoteInput>) => Promise<void>;
  onSoftDelete?: (note: Note) => void;
}

export function NoteEditorModal(props: NoteEditorModalProps) {
  if (!props.open) return null;
  const editorKey = props.note
    ? `edit:${props.note.id}`
    : `new:${props.defaultDueDate?.getTime() ?? 'none'}`;
  return <NoteEditorModalInner key={editorKey} {...props} />;
}

function NoteEditorModalInner({
  open,
  note,
  defaultDueDate = null,
  onClose,
  onCreate,
  onUpdate,
  onSoftDelete,
}: NoteEditorModalProps) {
  const [activeNoteId, setActiveNoteId] = useState<string | null>(note?.id ?? null);
  const [title, setTitle] = useState(note?.title ?? '');
  const [content, setContent] = useState(note?.content ?? '');
  const [tags, setTags] = useState<string[]>(note?.tags ?? []);
  const [tagDraft, setTagDraft] = useState('');
  const [isPinned, setIsPinned] = useState(note?.isPinned ?? false);
  const [status, setStatus] = useState<NoteStatus>(note?.status ?? 'todo');
  const [priority, setPriority] = useState<NotePriority>(note?.priority ?? 'medium');
  const [dueDateStr, setDueDateStr] = useState(
    note ? toDateInputValue(note.dueDate) : toDateInputValue(defaultDueDate),
  );
  const [dueTimeStr, setDueTimeStr] = useState(
    note ? toTimeInputValue(note.dueDate) : defaultDueDate ? '23:59' : '',
  );
  const [reminderLocal, setReminderLocal] = useState(
    note ? toDateTimeLocalValue(note.reminderAt) : '',
  );
  const [checklist, setChecklist] = useState<ChecklistItem[]>(note?.checklist ?? []);

  const [tab, setTab] = useState<EditorTab>('write');
  const [saveState, setSaveState] = useState<SaveState>('idle');
  const [saveError, setSaveError] = useState<string | null>(null);
  const [validationErrors, setValidationErrors] = useState<string[]>([]);

  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const dirtyRef = useRef(false);
  const savingPromiseRef = useRef<Promise<void> | null>(null);
  const debounceRef = useRef<number | null>(null);

  const buildPayload = useCallback((): NoteInput => {
    const parsedDue = parseDueDateParts(dueDateStr, dueTimeStr);
    const parsedReminder = parseDateTimeLocal(reminderLocal);
    return {
      title: title.trim() || 'Ghi chú chưa đặt tên',
      content,
      tags: normalizeTags(tags),
      isPinned,
      status,
      priority,
      dueDate: parsedDue,
      reminderAt: parsedReminder,
      checklist,
    };
  }, [title, content, tags, isPinned, status, priority, dueDateStr, dueTimeStr, reminderLocal, checklist]);

  const persistNow = useCallback(async () => {
    if (!dirtyRef.current) return;

    const payload = buildPayload();
    const errors = validateNoteInput(payload);
    if (errors.length > 0) {
      setValidationErrors(errors.map((e) => e.message));
      setSaveState('error');
      return;
    }

    setValidationErrors([]);
    setSaveState('saving');
    setSaveError(null);

    const run = async () => {
      try {
        if (activeNoteId) {
          await onUpdate(activeNoteId, payload);
        } else {
          // Chỉ tạo mới nếu có tiêu đề hoặc nội dung hoặc checklist
          if (!title.trim() && !content.trim() && checklist.length === 0) {
            dirtyRef.current = false;
            setSaveState('idle');
            return;
          }
          const createdId = await onCreate(payload);
          setActiveNoteId(createdId);
        }
        dirtyRef.current = false;
        setSaveState('saved');
      } catch (err) {
        console.error('Autosave error:', err);
        setSaveState('error');
        setSaveError('Không thể lưu thay đổi. Kiểm tra kết nối rồi thử lại.');
      }
    };

    const p = run();
    savingPromiseRef.current = p;
    await p;
  }, [activeNoteId, buildPayload, checklist.length, content, onCreate, onUpdate, title]);

  // Tự động lưu debounce 800ms
  useEffect(() => {
    if (!open || !dirtyRef.current) return;

    if (debounceRef.current) {
      window.clearTimeout(debounceRef.current);
    }

    debounceRef.current = window.setTimeout(() => {
      void persistNow();
    }, 800);

    return () => {
      if (debounceRef.current) {
        window.clearTimeout(debounceRef.current);
      }
    };
  }, [
    open,
    title,
    content,
    tags,
    isPinned,
    status,
    priority,
    dueDateStr,
    dueTimeStr,
    reminderLocal,
    checklist,
    persistNow,
  ]);

  const markDirty = () => {
    dirtyRef.current = true;
    setSaveState('idle');
  };

  const handleClose = useCallback(async () => {
    if (debounceRef.current) {
      window.clearTimeout(debounceRef.current);
      debounceRef.current = null;
    }
    if (dirtyRef.current) {
      await persistNow();
    } else if (savingPromiseRef.current) {
      await savingPromiseRef.current;
    }
    onClose();
  }, [onClose, persistNow]);

  const insertMarkdown = (before: string, after = '', placeholder = 'nội dung') => {
    const el = textareaRef.current;
    if (!el) return;
    const start = el.selectionStart;
    const end = el.selectionEnd;
    const selected = content.slice(start, end) || placeholder;
    const next = content.slice(0, start) + before + selected + after + content.slice(end);
    markDirty();
    setContent(next);
    window.requestAnimationFrame(() => {
      el.focus();
      el.setSelectionRange(start + before.length, start + before.length + selected.length);
    });
  };

  const handleAddTag = () => {
    const cleaned = tagDraft.trim().toLowerCase().replace(/^#+/, '');
    if (!cleaned) return;
    const next = normalizeTags([...tags, cleaned]);
    markDirty();
    setTags(next);
    setTagDraft('');
  };

  const handleRemoveTag = (target: string) => {
    markDirty();
    setTags(tags.filter((t) => t !== target));
  };

  const saveIndicator = (
    <span className="inline-flex items-center gap-1.5 text-xs font-medium text-muted-fg whitespace-nowrap">
      {saveState === 'saving' && (
        <>
          <Loader2 className="h-3.5 w-3.5 animate-spin text-primary" aria-hidden="true" />
          Đang lưu...
        </>
      )}
      {saveState === 'saved' && (
        <>
          <Check className="h-3.5 w-3.5 text-success" aria-hidden="true" />
          Đã lưu
        </>
      )}
      {saveState === 'error' && (
        <>
          <AlertCircle className="h-3.5 w-3.5 text-destructive" aria-hidden="true" />
          Lỗi lưu
        </>
      )}
    </span>
  );

  return (
    <Modal
      open={open}
      onClose={() => void handleClose()}
      title={activeNoteId ? 'Chỉnh sửa ghi chú' : 'Tạo ghi chú mới'}
      size="full-mobile"
      headerExtra={
        <div className="flex items-center gap-2">
          {saveIndicator}
          <Button
            variant={isPinned ? 'primary' : 'ghost'}
            size="icon"
            onClick={() => {
              markDirty();
              setIsPinned((p) => !p);
            }}
            aria-label={isPinned ? 'Bỏ ghim ghi chú' : 'Ghim ghi chú'}
            aria-pressed={isPinned}
          >
            <Pin className="h-4 w-4" aria-hidden="true" />
          </Button>
          {note && onSoftDelete && (
            <Button
              variant="ghost"
              size="icon"
              className="text-destructive hover:bg-destructive-soft"
              onClick={() => {
                onSoftDelete(note);
                onClose();
              }}
              aria-label="Chuyển vào thùng rác"
            >
              <Trash2 className="h-4 w-4" aria-hidden="true" />
            </Button>
          )}
        </div>
      }
      footer={
        <div className="flex w-full items-center justify-between gap-2">
          <span className="text-xs text-muted-fg hidden sm:inline">
            Tự động lưu sau khi ngừng gõ • Nhấn Esc để đóng
          </span>
          <div className="flex items-center gap-2 ml-auto">
            {saveState === 'error' && (
              <Button variant="secondary" size="sm" onClick={() => void persistNow()}>
                Thử lưu lại
              </Button>
            )}
            <Button variant="primary" size="md" onClick={() => void handleClose()}>
              Hoàn tất
            </Button>
          </div>
        </div>
      }
    >
      <div className="space-y-5">
        {(validationErrors.length > 0 || saveError) && (
          <div
            role="alert"
            className="rounded-xl border border-destructive/30 bg-destructive-soft p-3 text-xs sm:text-sm text-destructive space-y-1"
          >
            {saveError && <p className="font-medium">{saveError}</p>}
            {validationErrors.map((err) => (
              <p key={err}>{err}</p>
            ))}
          </div>
        )}

        {/* Tiêu đề */}
        <div>
          <label htmlFor="note-title-input" className="sr-only">
            Tiêu đề ghi chú
          </label>
          <input
            id="note-title-input"
            type="text"
            value={title}
            maxLength={NOTE_LIMITS.MAX_TITLE_LENGTH}
            onChange={(e) => {
              markDirty();
              setTitle(e.target.value);
            }}
            placeholder="Nhập tiêu đề ghi chú..."
            className="w-full bg-transparent text-xl sm:text-2xl font-bold text-fg placeholder:text-muted-fg/70 focus:outline-none border-b border-border pb-2"
          />
        </div>

        {/* Thuộc tính: Trạng thái, Ưu tiên, Hạn chót */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          <div className="min-w-0">
            <Select
              label="Trạng thái"
              value={status}
              onChange={(e) => {
                markDirty();
                setStatus(e.target.value as NoteStatus);
              }}
              className="text-base sm:text-sm"
            >
              <option value="todo">Chưa làm</option>
              <option value="in_progress">Đang làm</option>
              <option value="done">Đã hoàn thành</option>
            </Select>
          </div>

          <div className="min-w-0">
            <Select
              label="Mức ưu tiên"
              value={priority}
              onChange={(e) => {
                markDirty();
                setPriority(e.target.value as NotePriority);
              }}
              className="text-base sm:text-sm"
            >
              <option value="low">Thấp</option>
              <option value="medium">Trung bình</option>
              <option value="high">Cao</option>
            </Select>
          </div>

          <div className="min-w-0 space-y-1.5">
            <label htmlFor="note-due-date" className="block text-sm font-medium text-fg">
              Ngày hạn
            </label>
            <input
              id="note-due-date"
              type="date"
              value={dueDateStr}
              onChange={(e) => {
                markDirty();
                setDueDateStr(e.target.value);
                if (!e.target.value) setDueTimeStr('');
              }}
              className="w-full min-w-0 max-w-full rounded-lg border border-input-border bg-input-bg px-3 py-2 text-base sm:text-sm text-fg focus:border-primary focus:outline-none focus:ring-2 focus:ring-ring/25"
            />
          </div>

          <div className="min-w-0 space-y-1.5">
            <label htmlFor="note-due-time" className="block text-sm font-medium text-fg">
              Giờ hạn (mặc định 23:59)
            </label>
            <input
              id="note-due-time"
              type="time"
              value={dueTimeStr}
              disabled={!dueDateStr}
              onChange={(e) => {
                markDirty();
                setDueTimeStr(e.target.value);
              }}
              className="w-full min-w-0 max-w-full rounded-lg border border-input-border bg-input-bg px-3 py-2 text-base sm:text-sm text-fg focus:border-primary focus:outline-none focus:ring-2 focus:ring-ring/25 disabled:opacity-50"
            />
          </div>
        </div>

        {/* Nhắc nhở */}
        <div className="rounded-xl border border-border bg-muted/40 p-3.5 space-y-2.5 overflow-hidden">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
            <label
              htmlFor="note-reminder-at"
              className="text-sm font-semibold text-fg flex items-center gap-1.5"
            >
              <Bell className="h-4 w-4 text-primary" aria-hidden="true" />
              Nhắc nhở
            </label>
            <div className="flex flex-wrap items-center gap-1.5">
              <Button
                variant="secondary"
                size="sm"
                onClick={() => {
                  markDirty();
                  setReminderLocal(toDateTimeLocalValue(getQuickReminderOneHour()));
                }}
              >
                Sau 1 giờ
              </Button>
              <Button
                variant="secondary"
                size="sm"
                onClick={() => {
                  markDirty();
                  setReminderLocal(toDateTimeLocalValue(getQuickReminderTomorrowMorning()));
                }}
              >
                9:00 sáng mai
              </Button>
              {reminderLocal && (
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => {
                    markDirty();
                    setReminderLocal('');
                  }}
                >
                  Xóa nhắc
                </Button>
              )}
            </div>
          </div>
          <div className="w-full sm:max-w-xs min-w-0">
            <input
              id="note-reminder-at"
              type="datetime-local"
              value={reminderLocal}
              onChange={(e) => {
                markDirty();
                setReminderLocal(e.target.value);
              }}
              className="w-full min-w-0 max-w-full rounded-lg border border-input-border bg-input-bg px-3 py-2 text-base sm:text-sm text-fg focus:border-primary focus:outline-none focus:ring-2 focus:ring-ring/25"
            />
          </div>
          <p className="text-xs text-muted-fg">
            Lưu ý: Nhắc nhở chỉ hoạt động khi ứng dụng MyNote đang mở trên trình duyệt.
          </p>
        </div>

        {/* Thẻ (Tags) */}
        <div className="space-y-2">
          <label htmlFor="note-tag-input" className="block text-sm font-medium text-fg">
            Thẻ (tối đa {NOTE_LIMITS.MAX_TAGS} thẻ)
          </label>
          <div className="flex flex-wrap items-center gap-1.5">
            {tags.map((tag) => (
              <Badge key={tag} variant="primary" className="pr-1">
                #{tag}
                <button
                  type="button"
                  onClick={() => handleRemoveTag(tag)}
                  aria-label={`Xóa thẻ ${tag}`}
                  className="ml-0.5 rounded-full p-0.5 hover:bg-primary/20"
                >
                  <X className="h-3 w-3" aria-hidden="true" />
                </button>
              </Badge>
            ))}
            {tags.length < NOTE_LIMITS.MAX_TAGS && (
              <div className="flex items-center gap-1.5">
                <input
                  id="note-tag-input"
                  type="text"
                  value={tagDraft}
                  onChange={(e) => setTagDraft(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ',') {
                      e.preventDefault();
                      handleAddTag();
                    }
                  }}
                  placeholder="Thêm thẻ rồi nhấn Enter..."
                  className="rounded-lg border border-input-border bg-input-bg px-2.5 py-1 text-xs text-fg placeholder:text-muted-fg focus:border-primary focus:outline-none"
                />
                <Button
                  variant="secondary"
                  size="sm"
                  onClick={handleAddTag}
                  disabled={!tagDraft.trim()}
                >
                  Thêm thẻ
                </Button>
              </div>
            )}
          </div>
        </div>

        {/* Trình soạn thảo Markdown */}
        <div className="space-y-2">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border pb-2">
            <div className="flex items-center gap-1" role="tablist" aria-label="Chế độ soạn thảo">
              <Button
                role="tab"
                aria-selected={tab === 'write'}
                variant={tab === 'write' ? 'primary' : 'ghost'}
                size="sm"
                onClick={() => setTab('write')}
              >
                <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                Soạn
              </Button>
              <Button
                role="tab"
                aria-selected={tab === 'preview'}
                variant={tab === 'preview' ? 'primary' : 'ghost'}
                size="sm"
                onClick={() => setTab('preview')}
              >
                <Eye className="h-3.5 w-3.5" aria-hidden="true" />
                Xem trước
              </Button>
              <Button
                role="tab"
                aria-selected={tab === 'split'}
                variant={tab === 'split' ? 'primary' : 'ghost'}
                size="sm"
                onClick={() => setTab('split')}
                className="hidden lg:inline-flex"
              >
                <Columns2 className="h-3.5 w-3.5" aria-hidden="true" />
                Chia đôi
              </Button>
            </div>

            {tab !== 'preview' && (
              <div className="flex flex-wrap items-center gap-0.5" aria-label="Thanh công cụ Markdown">
                <Button
                  variant="ghost"
                  size="icon"
                  className="h-8 w-8"
                  onClick={() => insertMarkdown('**', '**', 'chữ đậm')}
                  aria-label="In đậm"
                >
                  <Bold className="h-3.5 w-3.5" aria-hidden="true" />
                </Button>
                <Button
                  variant="ghost"
                  size="icon"
                  className="h-8 w-8"
                  onClick={() => insertMarkdown('*', '*', 'chữ nghiêng')}
                  aria-label="In nghiêng"
                >
                  <Italic className="h-3.5 w-3.5" aria-hidden="true" />
                </Button>
                <Button
                  variant="ghost"
                  size="icon"
                  className="h-8 w-8"
                  onClick={() => insertMarkdown('~~', '~~', 'gạch ngang')}
                  aria-label="Gạch ngang"
                >
                  <Strikethrough className="h-3.5 w-3.5" aria-hidden="true" />
                </Button>
                <Button
                  variant="ghost"
                  size="icon"
                  className="h-8 w-8"
                  onClick={() => insertMarkdown('## ', '', 'Tiêu đề')}
                  aria-label="Tiêu đề"
                >
                  <Heading2 className="h-3.5 w-3.5" aria-hidden="true" />
                </Button>
                <Button
                  variant="ghost"
                  size="icon"
                  className="h-8 w-8"
                  onClick={() => insertMarkdown('- ', '', 'Mục danh sách')}
                  aria-label="Danh sách"
                >
                  <List className="h-3.5 w-3.5" aria-hidden="true" />
                </Button>
                <Button
                  variant="ghost"
                  size="icon"
                  className="h-8 w-8"
                  onClick={() => insertMarkdown('> ', '', 'Trích dẫn')}
                  aria-label="Trích dẫn"
                >
                  <Quote className="h-3.5 w-3.5" aria-hidden="true" />
                </Button>
                <Button
                  variant="ghost"
                  size="icon"
                  className="h-8 w-8"
                  onClick={() => insertMarkdown('`', '`', 'code')}
                  aria-label="Mã nguồn"
                >
                  <Code className="h-3.5 w-3.5" aria-hidden="true" />
                </Button>
                <Button
                  variant="ghost"
                  size="icon"
                  className="h-8 w-8"
                  onClick={() => insertMarkdown('[', '](https://example.com)', 'liên kết')}
                  aria-label="Chèn liên kết"
                >
                  <LinkIcon className="h-3.5 w-3.5" aria-hidden="true" />
                </Button>
              </div>
            )}
          </div>

          <div className={tab === 'split' ? 'grid grid-cols-1 lg:grid-cols-2 gap-4' : ''}>
            {tab !== 'preview' && (
              <div>
                <label htmlFor="note-content-textarea" className="sr-only">
                  Nội dung Markdown
                </label>
                <textarea
                  ref={textareaRef}
                  id="note-content-textarea"
                  value={content}
                  maxLength={NOTE_LIMITS.MAX_CONTENT_LENGTH}
                  onChange={(e) => {
                    markDirty();
                    setContent(e.target.value);
                  }}
                  rows={10}
                  placeholder="Viết nội dung bằng Markdown..."
                  className="w-full rounded-xl border border-input-border bg-input-bg p-3.5 text-sm text-fg placeholder:text-muted-fg font-mono leading-relaxed focus:border-primary focus:outline-none focus:ring-2 focus:ring-ring/25 resize-y"
                />
              </div>
            )}

            {tab !== 'write' && (
              <div className="min-h-[15rem] rounded-xl border border-border bg-bg/50 p-4 overflow-y-auto">
                <Suspense
                  fallback={
                    <p className="text-sm text-muted-fg">Đang tải trình xem Markdown...</p>
                  }
                >
                  <MarkdownPreview content={content} />
                </Suspense>
              </div>
            )}
          </div>
        </div>

        {/* Checklist */}
        <div className="border-t border-border pt-4">
          <ChecklistEditor
            items={checklist}
            onChange={(next) => {
              markDirty();
              setChecklist(next);
            }}
          />
        </div>
      </div>
    </Modal>
  );
}
