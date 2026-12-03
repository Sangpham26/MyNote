import { useEffect, useRef, useState } from 'react';
import { Bell, BellOff, BellRing, CheckCheck } from 'lucide-react';
import type { ReminderNotification } from '../../types';
import type { BrowserNotificationSupport } from './useReminders';
import { formatDateTime } from '../../lib/date';
import { Button } from '../../components/ui/Button';

interface NotificationBellProps {
  notifications: ReminderNotification[];
  unreadCount: number;
  permission: BrowserNotificationSupport;
  onRequestPermission: () => void;
  onOpenNote: (noteId: string) => void;
  onMarkAsRead: (id: string) => void;
  onMarkAllAsRead: () => void;
}

export function NotificationBell({
  notifications,
  unreadCount,
  permission,
  onRequestPermission,
  onOpenNote,
  onMarkAsRead,
  onMarkAllAsRead,
}: NotificationBellProps) {
  const [open, setOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const handleClickOutside = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    const handleEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    document.addEventListener('mousedown', handleClickOutside);
    document.addEventListener('keydown', handleEsc);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('keydown', handleEsc);
    };
  }, [open]);

  return (
    <div ref={containerRef} className="relative">
      <Button
        variant="ghost"
        size="icon"
        onClick={() => setOpen((o) => !o)}
        aria-label={`Thông báo nhắc nhở${unreadCount > 0 ? ` (${unreadCount} chưa đọc)` : ''}`}
        aria-expanded={open}
        className="relative"
      >
        <Bell className="h-4.5 w-4.5" aria-hidden="true" />
        {unreadCount > 0 && (
          <span
            aria-hidden="true"
            className="absolute -top-0.5 -right-0.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-destructive px-1 text-[10px] font-bold text-on-destructive"
          >
            {unreadCount > 9 ? '9+' : unreadCount}
          </span>
        )}
      </Button>

      {open && (
        <div
          role="region"
          aria-label="Danh sách nhắc nhở"
          className="fixed left-3 right-3 top-[calc(var(--header-height)+0.5rem)] sm:absolute sm:left-auto sm:right-0 sm:top-full sm:mt-2 sm:w-96 rounded-2xl border border-border bg-surface shadow-token-lg z-50 overflow-hidden"
        >
          <div className="flex items-center justify-between border-b border-border px-4 py-3">
            <h3 className="text-sm font-bold text-fg">Nhắc nhở</h3>
            {unreadCount > 0 && (
              <Button variant="ghost" size="sm" onClick={onMarkAllAsRead}>
                <CheckCheck className="h-3.5 w-3.5" aria-hidden="true" />
                Đọc hết
              </Button>
            )}
          </div>

          <div className="border-b border-border bg-muted/40 px-4 py-2.5 text-xs space-y-2">
            <p className="text-muted-fg">
              Nhắc nhở chỉ hoạt động khi ứng dụng MyNote đang mở.
            </p>
            {permission === 'default' && (
              <Button variant="secondary" size="sm" onClick={onRequestPermission}>
                <BellRing className="h-3.5 w-3.5" aria-hidden="true" />
                Bật thông báo trình duyệt
              </Button>
            )}
            {permission === 'granted' && (
              <p className="text-success font-medium flex items-center gap-1.5">
                <BellRing className="h-3.5 w-3.5" aria-hidden="true" />
                Thông báo trình duyệt đang bật
              </p>
            )}
            {permission === 'denied' && (
              <p className="text-warning flex items-center gap-1.5">
                <BellOff className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                Trình duyệt đang chặn thông báo. Hãy bật lại trong cài đặt trang web.
              </p>
            )}
            {permission === 'unsupported' && (
              <p className="text-muted-fg flex items-center gap-1.5">
                <BellOff className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                Trình duyệt này không hỗ trợ Notification API.
              </p>
            )}
          </div>

          <div className="max-h-72 overflow-y-auto divide-y divide-border/70">
            {notifications.length === 0 ? (
              <p className="py-8 text-center text-sm text-muted-fg">
                Chưa có nhắc nhở nào được kích hoạt.
              </p>
            ) : (
              notifications.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => {
                    onMarkAsRead(item.id);
                    onOpenNote(item.noteId);
                    setOpen(false);
                  }}
                  className={`w-full text-left px-4 py-3 hover:bg-muted/60 transition-colors flex items-start gap-2.5 ${
                    item.read ? 'opacity-75' : 'bg-secondary/25'
                  }`}
                >
                  <span
                    className={`mt-1.5 h-2 w-2 rounded-full shrink-0 ${
                      item.read ? 'bg-transparent' : 'bg-primary'
                    }`}
                    aria-hidden="true"
                  />
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-medium text-fg truncate">{item.noteTitle}</p>
                    <p className="text-xs text-muted-fg mt-0.5">
                      Hẹn lúc: {formatDateTime(item.reminderAt)}
                    </p>
                  </div>
                </button>
              ))
            )}
          </div>
        </div>
      )}
    </div>
  );
}
