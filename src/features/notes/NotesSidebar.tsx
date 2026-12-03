import { useEffect } from 'react';
import {
  AlertTriangle,
  CalendarClock,
  CalendarDays,
  CheckCircle2,
  Download,
  FileText,
  Flag,
  Pin,
  Tag,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import type { NoteCounts } from '../../lib/notesFilter';
import type { NoteFilterType, NotePriority, NoteQueryFilter } from '../../types';
import { Button } from '../../components/ui/Button';

interface NotesSidebarProps {
  filter: NoteQueryFilter;
  counts: NoteCounts;
  mobileOpen: boolean;
  onCloseMobile: () => void;
  onSelectSection: (section: NoteFilterType) => void;
  onSelectTag: (tag: string | null) => void;
  onSelectPriority: (priority: NotePriority | null) => void;
  onExportJson?: () => void;
  onImportJson?: () => void;
}

const SECTIONS: Array<{
  id: NoteFilterType;
  label: string;
  icon: typeof FileText;
}> = [
  { id: 'all', label: 'Tất cả', icon: FileText },
  { id: 'today', label: 'Hôm nay', icon: CalendarDays },
  { id: 'upcoming', label: 'Sắp tới (7 ngày)', icon: CalendarClock },
  { id: 'overdue', label: 'Quá hạn', icon: AlertTriangle },
  { id: 'pinned', label: 'Đã ghim', icon: Pin },
  { id: 'done', label: 'Đã hoàn thành', icon: CheckCircle2 },
  { id: 'trash', label: 'Thùng rác', icon: Trash2 },
];

const PRIORITIES: Array<{ id: NotePriority; label: string; dotClass: string }> = [
  { id: 'high', label: 'Ưu tiên cao', dotClass: 'bg-destructive' },
  { id: 'medium', label: 'Trung bình', dotClass: 'bg-warning' },
  { id: 'low', label: 'Thấp', dotClass: 'bg-muted-fg' },
];

export function NotesSidebar({
  filter,
  counts,
  mobileOpen,
  onCloseMobile,
  onSelectSection,
  onSelectTag,
  onSelectPriority,
  onExportJson,
  onImportJson,
}: NotesSidebarProps) {
  const sortedTags = Object.entries(counts.byTag).sort((a, b) => b[1] - a[1]);

  useEffect(() => {
    if (!mobileOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onCloseMobile();
    };
    document.addEventListener('keydown', handleKeyDown);
    return () => document.removeEventListener('keydown', handleKeyDown);
  }, [mobileOpen, onCloseMobile]);

  const content = (
    <nav aria-label="Bộ lọc ghi chú" className="flex flex-col h-full p-3 space-y-5 overflow-y-auto">
      <div className="flex items-center justify-between lg:hidden pb-2 border-b border-border">
        <span className="text-sm font-bold text-fg">Danh mục lọc</span>
        <Button
          variant="ghost"
          size="icon"
          onClick={onCloseMobile}
          aria-label="Đóng thanh bên"
        >
          <X className="h-4 w-4" aria-hidden="true" />
        </Button>
      </div>

      {/* Bộ lọc chính */}
      <div className="space-y-1">
        {SECTIONS.map((item) => {
          const Icon = item.icon;
          const active = filter.section === item.id;
          const count = counts[item.id];
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => onSelectSection(item.id)}
              aria-current={active ? 'page' : undefined}
              className={`w-full flex items-center justify-between gap-2 rounded-lg px-3 py-2 text-sm font-medium transition-colors ${
                active
                  ? 'bg-secondary text-on-secondary font-semibold'
                  : 'text-fg hover:bg-muted'
              }`}
            >
              <span className="flex items-center gap-2.5 min-w-0 truncate">
                <Icon
                  className={`h-4 w-4 shrink-0 ${
                    item.id === 'overdue' && count > 0
                      ? 'text-destructive'
                      : active
                        ? 'text-primary'
                        : 'text-muted-fg'
                  }`}
                  aria-hidden="true"
                />
                <span className="truncate">{item.label}</span>
              </span>
              <span
                className={`text-xs rounded-full px-2 py-0.5 tabular-nums ${
                  item.id === 'overdue' && count > 0
                    ? 'bg-destructive-soft text-destructive font-semibold'
                    : 'bg-muted text-muted-fg'
                }`}
              >
                {count}
              </span>
            </button>
          );
        })}
      </div>

      {/* Lọc theo ưu tiên */}
      {filter.section !== 'trash' && (
        <div className="space-y-1.5 border-t border-border pt-4">
          <div className="flex items-center justify-between px-3">
            <span className="text-xs font-semibold uppercase tracking-wider text-muted-fg flex items-center gap-1.5">
              <Flag className="h-3.5 w-3.5" aria-hidden="true" />
              Ưu tiên
            </span>
            {filter.priority && (
              <button
                type="button"
                onClick={() => onSelectPriority(null)}
                className="text-xs text-primary hover:underline"
              >
                Bỏ lọc
              </button>
            )}
          </div>
          {PRIORITIES.map((p) => {
            const active = filter.priority === p.id;
            return (
              <button
                key={p.id}
                type="button"
                onClick={() => onSelectPriority(active ? null : p.id)}
                aria-pressed={active}
                className={`w-full flex items-center justify-between gap-2 rounded-lg px-3 py-1.5 text-sm transition-colors ${
                  active ? 'bg-secondary text-on-secondary font-semibold' : 'text-fg hover:bg-muted'
                }`}
              >
                <span className="flex items-center gap-2">
                  <span className={`h-2 w-2 rounded-full ${p.dotClass}`} aria-hidden="true" />
                  {p.label}
                </span>
                <span className="text-xs text-muted-fg tabular-nums">
                  {counts.byPriority[p.id]}
                </span>
              </button>
            );
          })}
        </div>
      )}

      {/* Lọc theo thẻ (Tag) */}
      {filter.section !== 'trash' && (
        <div className="space-y-1.5 border-t border-border pt-4">
          <div className="flex items-center justify-between px-3">
            <span className="text-xs font-semibold uppercase tracking-wider text-muted-fg flex items-center gap-1.5">
              <Tag className="h-3.5 w-3.5" aria-hidden="true" />
              Thẻ
            </span>
            {filter.tag && (
              <button
                type="button"
                onClick={() => onSelectTag(null)}
                className="text-xs text-primary hover:underline"
              >
                Bỏ lọc
              </button>
            )}
          </div>

          {sortedTags.length === 0 ? (
            <p className="px-3 text-xs text-muted-fg">Chưa có thẻ nào.</p>
          ) : (
            <div className="space-y-0.5">
              {sortedTags.map(([tag, count]) => {
                const active = filter.tag === tag;
                return (
                  <button
                    key={tag}
                    type="button"
                    onClick={() => onSelectTag(active ? null : tag)}
                    aria-pressed={active}
                    className={`w-full flex items-center justify-between gap-2 rounded-lg px-3 py-1.5 text-sm transition-colors ${
                      active
                        ? 'bg-secondary text-on-secondary font-semibold'
                        : 'text-fg hover:bg-muted'
                    }`}
                  >
                    <span className="truncate">#{tag}</span>
                    <span className="text-xs text-muted-fg tabular-nums">{count}</span>
                  </button>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* Sao lưu / Nhập JSON (hiện trong drawer trên điện thoại) */}
      {(onExportJson || onImportJson) && (
        <div className="sm:hidden space-y-1.5 border-t border-border pt-4 mt-auto">
          <span className="px-3 text-xs font-semibold uppercase tracking-wider text-muted-fg block">
            Dữ liệu JSON
          </span>
          <div className="grid grid-cols-2 gap-2 px-1">
            {onExportJson && (
              <Button
                variant="secondary"
                size="sm"
                onClick={() => {
                  onExportJson();
                  onCloseMobile();
                }}
              >
                <Download className="h-3.5 w-3.5" aria-hidden="true" />
                Xuất JSON
              </Button>
            )}
            {onImportJson && (
              <Button
                variant="secondary"
                size="sm"
                onClick={() => {
                  onImportJson();
                  onCloseMobile();
                }}
              >
                <Upload className="h-3.5 w-3.5" aria-hidden="true" />
                Nhập JSON
              </Button>
            )}
          </div>
        </div>
      )}
    </nav>
  );

  return (
    <>
      {/* Desktop sidebar */}
      <aside className="hidden lg:block w-64 shrink-0 border-r border-border bg-surface/80">
        <div className="sticky top-[var(--header-height)] h-[calc(100dvh-var(--header-height))]">
          {content}
        </div>
      </aside>

      {/* Mobile drawer với hiệu ứng trượt & thu phóng mượt */}
      <div
        aria-hidden={!mobileOpen}
        className={`fixed inset-0 z-40 lg:hidden flex transition-opacity duration-200 ${
          mobileOpen ? 'pointer-events-auto opacity-100' : 'pointer-events-none opacity-0'
        }`}
      >
        <div
          className={`fixed inset-0 bg-scrim transition-opacity duration-200 ${
            mobileOpen ? 'opacity-100' : 'opacity-0'
          }`}
          aria-hidden="true"
          onClick={onCloseMobile}
        />
        <aside
          className={`relative z-10 w-72 max-w-[85vw] bg-surface border-r border-border shadow-token-lg h-full origin-left transform transition-all duration-250 ease-out ${
            mobileOpen
              ? 'translate-x-0 scale-100 opacity-100'
              : '-translate-x-full scale-95 opacity-0'
          }`}
        >
          {content}
        </aside>
      </div>
    </>
  );
}
