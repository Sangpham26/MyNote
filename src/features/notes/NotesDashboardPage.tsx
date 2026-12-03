import {
  lazy,
  Suspense,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ChangeEvent,
} from 'react';
import { Link, useParams } from 'react-router-dom';
import {
  CalendarDays,
  Download,
  FileText,
  LayoutGrid,
  List,
  LogOut,
  Menu,
  Moon,
  Plus,
  Search,
  ShieldCheck,
  Sun,
  Upload,
  X,
} from 'lucide-react';
import type {
  Note,
  NoteFilterType,
  NotePriority,
  NoteQueryFilter,
  NoteSortOption,
  NoteStatus,
  ViewMode,
} from '../../types';
import { computeNoteCounts, filterAndSortNotes } from '../../lib/notesFilter';
import { parseImportedNotesJson, serializeNotesToJson } from '../../lib/exportImport';
import { useAuth } from '../auth/AuthContext';
import { useTheme } from '../../hooks/useTheme';
import { useToast } from '../../hooks/useToast';
import { useNotes } from './useNotes';
import { useReminders } from '../reminders/useReminders';
import { NotificationBell } from '../reminders/NotificationBell';
import { NotesSidebar } from './NotesSidebar';
import { QuickAddNote } from './QuickAddNote';
import { NoteCard } from './NoteCard';
import { NoteEditorModal } from './NoteEditorModal';
import { Button } from '../../components/ui/Button';
import { Badge } from '../../components/ui/Badge';
import { Card } from '../../components/ui/Card';
import { ConfirmDialog } from '../../components/ui/ConfirmDialog';
import { NotesGridSkeleton } from '../../components/ui/Skeleton';

const CalendarView = lazy(() => import('../calendar/CalendarView'));

const VIEW_MODE_KEY = 'mynote-view-mode';

function getInitialViewMode(): ViewMode {
  if (typeof window === 'undefined') return 'grid';
  const saved = window.localStorage.getItem(VIEW_MODE_KEY);
  if (saved === 'grid' || saved === 'list' || saved === 'calendar') return saved;
  return 'grid';
}

const SECTION_TITLES: Record<NoteFilterType, string> = {
  all: 'Tất cả ghi chú',
  today: 'Hôm nay',
  upcoming: 'Sắp tới (7 ngày)',
  overdue: 'Quá hạn',
  pinned: 'Đã ghim',
  done: 'Đã hoàn thành',
  trash: 'Thùng rác',
};

export function NotesDashboardPage() {
  const { noteId: routeNoteId } = useParams<{ noteId?: string }>();
  const { profile, logout } = useAuth();
  const { theme, toggleTheme } = useTheme();
  const { addToast } = useToast();

  const {
    notes,
    loading,
    error,
    retry,
    createNote,
    updateNote,
    softDeleteNote,
    restoreNote,
    permanentlyDeleteNote,
    importNotes,
  } = useNotes(profile?.uid ?? null);

  const [viewMode, setViewMode] = useState<ViewMode>(getInitialViewMode);
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [filter, setFilter] = useState<NoteQueryFilter>({
    section: 'all',
    tag: null,
    priority: null,
    search: '',
    sortBy: 'updatedAt',
  });

  const [editorOpen, setEditorOpen] = useState(false);
  const [editingNoteId, setEditingNoteId] = useState<string | null>(null);
  const [dismissedRouteNoteId, setDismissedRouteNoteId] = useState<string | null>(null);
  const [newNoteDueDate, setNewNoteDueDate] = useState<Date | null>(null);
  const [permanentDeleteTarget, setPermanentDeleteTarget] = useState<Note | null>(null);
  const [deletingForever, setDeletingForever] = useState(false);

  const searchInputRef = useRef<HTMLInputElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const routeAutoOpenId =
    routeNoteId &&
    routeNoteId !== dismissedRouteNoteId &&
    notes.some((n) => n.id === routeNoteId)
      ? routeNoteId
      : null;

  const isEditorOpen = editorOpen || routeAutoOpenId !== null;
  const activeEditingId = editingNoteId ?? routeAutoOpenId;

  const editingNote = useMemo(
    () => (activeEditingId ? notes.find((n) => n.id === activeEditingId) ?? null : null),
    [activeEditingId, notes],
  );

  // Persist view mode
  useEffect(() => {
    try {
      window.localStorage.setItem(VIEW_MODE_KEY, viewMode);
    } catch {
      // ignore storage errors
    }
  }, [viewMode]);

  const openNoteById = useCallback((id: string) => {
    setEditingNoteId(id);
    setNewNoteDueDate(null);
    setEditorOpen(true);
  }, []);

  const reminders = useReminders(notes, openNoteById);

  // Phím tắt toàn cục: '/' focus ô tìm kiếm, 'n' tạo ghi chú mới
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      const target = e.target as HTMLElement | null;
      const isEditable =
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.tagName === 'SELECT' ||
          target.isContentEditable);

      if (isEditable || isEditorOpen) return;

      if (e.key === '/') {
        e.preventDefault();
        searchInputRef.current?.focus();
      } else if (e.key.toLowerCase() === 'n') {
        e.preventDefault();
        setEditingNoteId(null);
        setNewNoteDueDate(null);
        setEditorOpen(true);
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isEditorOpen]);

  const counts = useMemo(() => computeNoteCounts(notes), [notes]);
  const visibleNotes = useMemo(() => filterAndSortNotes(notes, filter), [notes, filter]);

  const handleOpenNote = useCallback((note: Note) => {
    setEditingNoteId(note.id);
    setNewNoteDueDate(null);
    setEditorOpen(true);
  }, []);

  const handleOpenNewEditor = useCallback((dueDate: Date | null = null) => {
    setEditingNoteId(null);
    setNewNoteDueDate(dueDate);
    setEditorOpen(true);
  }, []);

  const handleQuickCreate = useCallback(
    async (title: string) => {
      try {
        await createNote({
          title,
          tags: filter.tag ? [filter.tag] : [],
          priority: filter.priority ?? 'medium',
          isPinned: filter.section === 'pinned',
          dueDate:
            filter.section === 'today'
              ? new Date(new Date().setHours(23, 59, 0, 0))
              : null,
        });
        addToast({ type: 'success', title: 'Đã tạo ghi chú mới' });
      } catch {
        addToast({ type: 'error', title: 'Không thể tạo ghi chú' });
      }
    },
    [addToast, createNote, filter.priority, filter.section, filter.tag],
  );

  const handleTogglePin = useCallback(
    (note: Note) => {
      void updateNote(note.id, { isPinned: !note.isPinned }).catch(() => {
        addToast({ type: 'error', title: 'Không thể cập nhật trạng thái ghim' });
      });
    },
    [addToast, updateNote],
  );

  const handleCycleStatus = useCallback(
    (note: Note, nextStatus: NoteStatus) => {
      void updateNote(note.id, { status: nextStatus }).catch(() => {
        addToast({ type: 'error', title: 'Không thể đổi trạng thái' });
      });
    },
    [addToast, updateNote],
  );

  const handleCyclePriority = useCallback(
    (note: Note, nextPriority: NotePriority) => {
      void updateNote(note.id, { priority: nextPriority }).catch(() => {
        addToast({ type: 'error', title: 'Không thể đổi mức ưu tiên' });
      });
    },
    [addToast, updateNote],
  );

  const handleSelectTag = useCallback((tag: string | null) => {
    setFilter((prev) => ({
      ...prev,
      section: prev.section === 'trash' ? 'all' : prev.section,
      tag,
    }));
  }, []);

  const handleExportJson = () => {
    const json = serializeNotesToJson(notes);
    const blob = new Blob([json], { type: 'application/json;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `mynote-backup-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
    addToast({ type: 'success', title: 'Đã xuất ghi chú ra tệp JSON' });
  };

  const handleImportFile = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    try {
      const text = await file.text();
      const { validNotes, errors } = parseImportedNotesJson(text);
      if (validNotes.length === 0) {
        addToast({
          type: 'error',
          title: 'Nhập JSON thất bại',
          description: errors[0] ?? 'Không tìm thấy ghi chú hợp lệ nào.',
        });
        return;
      }

      const importedCount = await importNotes(validNotes);
      addToast({
        type: 'success',
        title: `Đã nhập ${importedCount} ghi chú`,
        description:
          errors.length > 0 ? `${errors.length} mục không hợp lệ đã bị bỏ qua.` : undefined,
      });
    } catch {
      addToast({ type: 'error', title: 'Không thể đọc hoặc nhập tệp JSON' });
    }
  };

  const confirmPermanentDelete = async () => {
    if (!permanentDeleteTarget) return;
    setDeletingForever(true);
    try {
      await permanentlyDeleteNote(permanentDeleteTarget);
      setPermanentDeleteTarget(null);
    } finally {
      setDeletingForever(false);
    }
  };

  const isTrashView = filter.section === 'trash';

  return (
    <div className="min-h-screen flex flex-col bg-bg text-fg">
      {/* Header */}
      <header className="sticky top-0 z-30 border-b border-border bg-surface/95 backdrop-blur">
        <div className="h-[var(--header-height)] px-3 sm:px-5 flex items-center justify-between gap-2 sm:gap-4">
          <div className="flex items-center gap-2 shrink-0">
            <div className="lg:hidden">
              <Button
                variant="ghost"
                size="icon"
                onClick={() => setSidebarOpen(true)}
                aria-label="Mở danh mục lọc"
              >
                <Menu className="h-5 w-5" aria-hidden="true" />
              </Button>
            </div>
            <div className="flex items-center gap-2">
              <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-primary text-on-primary font-bold text-sm shadow-token-sm">
                M
              </div>
              <span className="font-bold text-base tracking-tight text-fg">
                MyNote
              </span>
            </div>
          </div>

          {/* Ô tìm kiếm tức thì (Desktop & Tablet) */}
          <div className="hidden md:block relative flex-1 max-w-md">
            <Search
              className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-fg"
              aria-hidden="true"
            />
            <input
              ref={searchInputRef}
              type="search"
              value={filter.search}
              onChange={(e) => setFilter((prev) => ({ ...prev, search: e.target.value }))}
              placeholder="Tìm tiêu đề, nội dung, thẻ... (phím /)"
              aria-label="Tìm kiếm ghi chú"
              className="w-full rounded-lg border border-input-border bg-input-bg pl-9 pr-8 py-1.5 text-sm text-fg placeholder:text-muted-fg focus:border-primary focus:outline-none focus:ring-2 focus:ring-ring/25"
            />
            {filter.search && (
              <button
                type="button"
                onClick={() => setFilter((prev) => ({ ...prev, search: '' }))}
                aria-label="Xóa từ khóa tìm kiếm"
                className="absolute right-2 top-1/2 -translate-y-1/2 rounded p-0.5 text-muted-fg hover:text-fg"
              >
                <X className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            )}
          </div>

          {/* Công cụ bên phải */}
          <div className="flex items-center gap-1 sm:gap-1.5 shrink-0">
            <NotificationBell
              notifications={reminders.notifications}
              unreadCount={reminders.unreadCount}
              permission={reminders.permission}
              onRequestPermission={() => void reminders.requestNotificationPermission()}
              onOpenNote={openNoteById}
              onMarkAsRead={reminders.markAsRead}
              onMarkAllAsRead={reminders.markAllAsRead}
            />

            <div className="hidden sm:flex items-center gap-1">
              <Button
                variant="ghost"
                size="icon"
                onClick={handleExportJson}
                title="Xuất ghi chú (JSON)"
                aria-label="Xuất ghi chú ra JSON"
              >
                <Download className="h-4 w-4" aria-hidden="true" />
              </Button>
              <Button
                variant="ghost"
                size="icon"
                onClick={() => fileInputRef.current?.click()}
                title="Nhập ghi chú (JSON)"
                aria-label="Nhập ghi chú từ tệp JSON"
              >
                <Upload className="h-4 w-4" aria-hidden="true" />
              </Button>
            </div>
            <input
              ref={fileInputRef}
              type="file"
              accept="application/json,.json"
              className="hidden"
              onChange={(e) => void handleImportFile(e)}
            />

            {profile?.role === 'admin' && profile.status === 'active' && (
              <Link
                to="/admin"
                title="Quản trị người dùng"
                aria-label="Trang quản trị"
                className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-border bg-secondary px-2.5 text-xs font-semibold text-on-secondary hover:opacity-90 transition-opacity"
              >
                <ShieldCheck className="h-4 w-4 text-primary" aria-hidden="true" />
                <span className="hidden md:inline">Admin</span>
              </Link>
            )}

            <Button
              variant="ghost"
              size="icon"
              onClick={toggleTheme}
              aria-label={theme === 'dark' ? 'Chuyển sang giao diện sáng' : 'Chuyển sang giao diện tối'}
            >
              {theme === 'dark' ? (
                <Sun className="h-4 w-4" aria-hidden="true" />
              ) : (
                <Moon className="h-4 w-4" aria-hidden="true" />
              )}
            </Button>

            {profile?.photoURL ? (
              <img
                src={profile.photoURL}
                alt={profile.displayName}
                referrerPolicy="no-referrer"
                className="h-8 w-8 rounded-full border border-border object-cover hidden sm:block"
              />
            ) : null}

            <Button
              variant="ghost"
              size="icon"
              onClick={() => void logout()}
              title="Đăng xuất"
              aria-label="Đăng xuất"
            >
              <LogOut className="h-4 w-4" aria-hidden="true" />
            </Button>
          </div>
        </div>

        {/* Hàng tìm kiếm riêng full-width trên điện thoại */}
        <div className="md:hidden px-3 pb-2.5">
          <div className="relative">
            <Search
              className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-fg"
              aria-hidden="true"
            />
            <input
              type="search"
              value={filter.search}
              onChange={(e) => setFilter((prev) => ({ ...prev, search: e.target.value }))}
              placeholder="Tìm tiêu đề, nội dung, thẻ..."
              aria-label="Tìm kiếm ghi chú"
              className="w-full rounded-lg border border-input-border bg-input-bg pl-9 pr-8 py-2 text-base text-fg placeholder:text-muted-fg focus:border-primary focus:outline-none focus:ring-2 focus:ring-ring/25"
            />
            {filter.search && (
              <button
                type="button"
                onClick={() => setFilter((prev) => ({ ...prev, search: '' }))}
                aria-label="Xóa từ khóa tìm kiếm"
                className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded p-1 text-muted-fg hover:text-fg"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            )}
          </div>
        </div>
      </header>

      <div className="flex flex-1 min-h-0">
        <NotesSidebar
          filter={filter}
          counts={counts}
          mobileOpen={sidebarOpen}
          onCloseMobile={() => setSidebarOpen(false)}
          onSelectSection={(section) =>
            setFilter((prev) => ({
              ...prev,
              section,
              tag: section === 'trash' ? null : prev.tag,
              priority: section === 'trash' ? null : prev.priority,
            }))
          }
          onSelectTag={handleSelectTag}
          onSelectPriority={(priority) =>
            setFilter((prev) => ({ ...prev, priority }))
          }
          onExportJson={handleExportJson}
          onImportJson={() => fileInputRef.current?.click()}
        />

        <main className="flex-1 min-w-0 px-4 sm:px-6 lg:px-8 py-5 space-y-5 max-w-[1400px] mx-auto w-full">
          {/* Thanh tiêu đề mục + chế độ xem + sắp xếp */}
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2 min-w-0">
              <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-fg">
                {SECTION_TITLES[filter.section]}
              </h1>
              {filter.tag && (
                <Badge variant="primary" className="pr-1">
                  #{filter.tag}
                  <button
                    type="button"
                    onClick={() => handleSelectTag(null)}
                    aria-label="Bỏ lọc thẻ"
                    className="ml-1 rounded-full p-0.5 hover:bg-primary/20"
                  >
                    <X className="h-3 w-3" aria-hidden="true" />
                  </button>
                </Badge>
              )}
              {filter.priority && (
                <Badge variant="warning" className="pr-1">
                  Ưu tiên:{' '}
                  {filter.priority === 'high'
                    ? 'Cao'
                    : filter.priority === 'medium'
                      ? 'Trung bình'
                      : 'Thấp'}
                  <button
                    type="button"
                    onClick={() => setFilter((prev) => ({ ...prev, priority: null }))}
                    aria-label="Bỏ lọc ưu tiên"
                    className="ml-1 rounded-full p-0.5 hover:bg-warning/20"
                  >
                    <X className="h-3 w-3" aria-hidden="true" />
                  </button>
                </Badge>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {viewMode !== 'calendar' && (
                <select
                  aria-label="Sắp xếp ghi chú"
                  value={filter.sortBy}
                  onChange={(e) =>
                    setFilter((prev) => ({
                      ...prev,
                      sortBy: e.target.value as NoteSortOption,
                    }))
                  }
                  className="h-9 rounded-lg border border-input-border bg-input-bg px-2.5 text-xs sm:text-sm text-fg focus:border-primary focus:outline-none"
                >
                  <option value="updatedAt">Mới cập nhật</option>
                  <option value="dueDate">Hạn gần nhất</option>
                  <option value="priority">Ưu tiên cao trước</option>
                </select>
              )}

              <div
                role="group"
                aria-label="Chế độ hiển thị"
                className="inline-flex rounded-lg border border-border bg-surface p-0.5"
              >
                <Button
                  variant={viewMode === 'grid' ? 'primary' : 'ghost'}
                  size="sm"
                  onClick={() => setViewMode('grid')}
                  aria-label="Xem dạng lưới"
                  aria-pressed={viewMode === 'grid'}
                >
                  <LayoutGrid className="h-4 w-4" aria-hidden="true" />
                  <span className="hidden sm:inline">Lưới</span>
                </Button>
                <Button
                  variant={viewMode === 'list' ? 'primary' : 'ghost'}
                  size="sm"
                  onClick={() => setViewMode('list')}
                  aria-label="Xem dạng danh sách"
                  aria-pressed={viewMode === 'list'}
                >
                  <List className="h-4 w-4" aria-hidden="true" />
                  <span className="hidden sm:inline">Danh sách</span>
                </Button>
                <Button
                  variant={viewMode === 'calendar' ? 'primary' : 'ghost'}
                  size="sm"
                  onClick={() => setViewMode('calendar')}
                  aria-label="Xem dạng lịch"
                  aria-pressed={viewMode === 'calendar'}
                >
                  <CalendarDays className="h-4 w-4" aria-hidden="true" />
                  <span className="hidden sm:inline">Lịch</span>
                </Button>
              </div>
            </div>
          </div>

          {/* Ô tạo nhanh */}
          {!isTrashView && viewMode !== 'calendar' && (
            <QuickAddNote
              onQuickCreate={handleQuickCreate}
              onOpenFullEditor={() => handleOpenNewEditor(null)}
            />
          )}

          {/* Nội dung chính */}
          {loading ? (
            <NotesGridSkeleton />
          ) : error ? (
            <Card className="p-8 text-center space-y-3 border-destructive/40">
              <p className="text-sm font-medium text-destructive">{error}</p>
              <Button variant="secondary" onClick={retry}>
                Thử lại
              </Button>
            </Card>
          ) : viewMode === 'calendar' ? (
            <Suspense fallback={<NotesGridSkeleton count={3} />}>
              <CalendarView
                notes={notes}
                onOpenNote={handleOpenNote}
                onCreateNoteForDate={(date) => handleOpenNewEditor(date)}
              />
            </Suspense>
          ) : visibleNotes.length === 0 ? (
            <Card className="p-10 text-center space-y-3">
              <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-secondary text-primary">
                <FileText className="h-6 w-6" aria-hidden="true" />
              </div>
              <h2 className="text-base font-semibold text-fg">
                {isTrashView
                  ? 'Thùng rác đang trống'
                  : filter.search || filter.tag || filter.priority
                    ? 'Không tìm thấy ghi chú phù hợp'
                    : 'Chưa có ghi chú nào'}
              </h2>
              <p className="text-sm text-muted-fg max-w-md mx-auto">
                {isTrashView
                  ? 'Các ghi chú bạn xóa sẽ xuất hiện tại đây để bạn có thể khôi phục hoặc xóa vĩnh viễn.'
                  : filter.search || filter.tag || filter.priority
                    ? 'Hãy thử xóa bộ lọc hoặc tìm bằng từ khóa khác.'
                    : 'Bắt đầu bằng cách tạo ghi chú đầu tiên của bạn (hoặc nhấn phím N).'}
              </p>
              {!isTrashView && (
                <div className="pt-1 flex justify-center gap-2">
                  {(filter.search || filter.tag || filter.priority) && (
                    <Button
                      variant="secondary"
                      onClick={() =>
                        setFilter((prev) => ({
                          ...prev,
                          search: '',
                          tag: null,
                          priority: null,
                        }))
                      }
                    >
                      Xóa bộ lọc
                    </Button>
                  )}
                  <Button variant="primary" onClick={() => handleOpenNewEditor(null)}>
                    <Plus className="h-4 w-4" aria-hidden="true" />
                    Tạo ghi chú mới
                  </Button>
                </div>
              )}
            </Card>
          ) : (
            <div
              className={
                viewMode === 'grid'
                  ? 'grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-4'
                  : 'flex flex-col gap-3'
              }
            >
              {visibleNotes.map((note) => (
                <NoteCard
                  key={note.id}
                  note={note}
                  layout={viewMode === 'list' ? 'list' : 'grid'}
                  isTrashView={isTrashView}
                  onOpen={handleOpenNote}
                  onTogglePin={handleTogglePin}
                  onCycleStatus={handleCycleStatus}
                  onCyclePriority={handleCyclePriority}
                  onDelete={(n) => void softDeleteNote(n)}
                  onRestore={(n) => void restoreNote(n)}
                  onPermanentDelete={(n) => setPermanentDeleteTarget(n)}
                  onSelectTag={(t) => handleSelectTag(t)}
                />
              ))}
            </div>
          )}
        </main>
      </div>

      {/* Trình soạn thảo ghi chú */}
      <NoteEditorModal
        open={isEditorOpen}
        note={editingNote}
        defaultDueDate={newNoteDueDate}
        onClose={() => {
          setEditorOpen(false);
          setEditingNoteId(null);
          setNewNoteDueDate(null);
          if (routeNoteId) setDismissedRouteNoteId(routeNoteId);
        }}
        onCreate={createNote}
        onUpdate={updateNote}
        onSoftDelete={(n) => void softDeleteNote(n)}
      />

      {/* Hộp xác nhận xóa vĩnh viễn */}
      <ConfirmDialog
        open={permanentDeleteTarget !== null}
        title="Xóa vĩnh viễn ghi chú?"
        message={`Ghi chú "${permanentDeleteTarget?.title ?? ''}" sẽ bị xóa hoàn toàn và không thể khôi phục. Bạn có chắc chắn muốn tiếp tục?`}
        confirmLabel="Xóa vĩnh viễn"
        variant="danger"
        loading={deletingForever}
        onConfirm={() => void confirmPermanentDelete()}
        onCancel={() => setPermanentDeleteTarget(null)}
      />
    </div>
  );
}
