import { useCallback, useEffect, useRef, useState } from 'react';
import type { Note, ReminderNotification } from '../../types';
import { findDueReminders } from '../../lib/notesFilter';
import { claimReminderTransaction } from '../../services/noteService';
import { useToast } from '../../hooks/useToast';
import { createId } from '../../lib/text';

export type BrowserNotificationSupport =
  | 'unsupported'
  | 'default'
  | 'granted'
  | 'denied';

function getBrowserPermission(): BrowserNotificationSupport {
  if (typeof window === 'undefined' || !('Notification' in window)) {
    return 'unsupported';
  }
  return Notification.permission;
}

async function showBrowserNotification(
  title: string,
  body: string,
  noteId?: string,
): Promise<void> {
  if (typeof window === 'undefined' || !('Notification' in window)) return;
  if (Notification.permission !== 'granted') return;

  try {
    if ('serviceWorker' in navigator) {
      const reg = await navigator.serviceWorker.ready;
      if (reg && typeof reg.showNotification === 'function') {
        await reg.showNotification(title, {
          body,
          tag: noteId ? `mynote-${noteId}` : 'mynote-reminder',
          data: { noteId },
        });
        return;
      }
    }
    new Notification(title, { body });
  } catch {
    // Fallback silently if OS/browser blocks notification
  }
}

export function useReminders(
  notes: Note[],
  onOpenNoteById: (noteId: string) => void,
) {
  const [notifications, setNotifications] = useState<ReminderNotification[]>([]);
  const [permission, setPermission] = useState<BrowserNotificationSupport>(getBrowserPermission);
  const { addToast } = useToast();

  const notesRef = useRef(notes);
  useEffect(() => {
    notesRef.current = notes;
  }, [notes]);
  const checkingRef = useRef(false);

  // Đăng ký service worker tối giản đúng BASE_URL cho Android Chrome notifications
  useEffect(() => {
    if (typeof window === 'undefined' || !('serviceWorker' in navigator)) return;
    const swUrl = `${import.meta.env.BASE_URL}sw.js`;
    navigator.serviceWorker.register(swUrl).catch(() => {
      // Bỏ qua nếu môi trường test hoặc trình duyệt không cho đăng ký SW
    });

    const handleSwMessage = (event: MessageEvent) => {
      if (event.data && event.data.type === 'OPEN_NOTE' && typeof event.data.noteId === 'string') {
        onOpenNoteById(event.data.noteId);
      }
    };
    navigator.serviceWorker.addEventListener('message', handleSwMessage);
    return () => {
      navigator.serviceWorker.removeEventListener('message', handleSwMessage);
    };
  }, [onOpenNoteById]);

  const requestNotificationPermission = useCallback(async () => {
    if (typeof window === 'undefined' || !('Notification' in window)) {
      setPermission('unsupported');
      addToast({
        type: 'warning',
        title: 'Trình duyệt không hỗ trợ thông báo đẩy',
      });
      return;
    }

    try {
      const result = await Notification.requestPermission();
      setPermission(result);
      if (result === 'granted') {
        addToast({
          type: 'success',
          title: 'Đã bật thông báo trình duyệt',
          description: 'Bạn sẽ nhận thông báo khi ứng dụng MyNote đang mở.',
        });
      } else if (result === 'denied') {
        addToast({
          type: 'warning',
          title: 'Bạn đã từ chối quyền thông báo',
          description: 'Bạn có thể bật lại trong cài đặt trang web của trình duyệt.',
        });
      }
    } catch {
      addToast({
        type: 'error',
        title: 'Không thể yêu cầu quyền thông báo',
      });
    }
  }, [addToast]);

  const checkDueReminders = useCallback(async () => {
    if (checkingRef.current) return;
    const due = findDueReminders(notesRef.current, new Date());
    if (due.length === 0) return;

    checkingRef.current = true;
    try {
      const claimedNotes: Note[] = [];
      for (const note of due) {
        try {
          const claimed = await claimReminderTransaction(note.id);
          if (claimed) {
            claimedNotes.push(note);
          }
        } catch {
          // Bỏ qua lỗi mạng tạm thời, sẽ kiểm tra lại ở chu kỳ sau
        }
      }

      if (claimedNotes.length === 0) return;

      const now = new Date();
      const newItems: ReminderNotification[] = claimedNotes.map((n) => ({
        id: createId(),
        noteId: n.id,
        noteTitle: n.title,
        reminderAt: n.reminderAt ?? now,
        triggeredAt: now,
        read: false,
      }));

      setNotifications((prev) => [...newItems, ...prev].slice(0, 50));

      if (claimedNotes.length === 1) {
        const single = claimedNotes[0];
        addToast({
          type: 'warning',
          title: 'Nhắc nhở công việc',
          description: single.title,
          duration: 8000,
          action: {
            label: 'Mở ghi chú',
            onClick: () => onOpenNoteById(single.id),
          },
        });
        void showBrowserNotification('MyNote — Nhắc nhở', single.title, single.id);
      } else {
        // Báo bù gộp khi có nhiều nhắc nhở đã lỡ cùng lúc
        const previewTitles = claimedNotes
          .slice(0, 3)
          .map((n) => n.title)
          .join(', ');
        const summary =
          claimedNotes.length > 3
            ? `${previewTitles} và ${claimedNotes.length - 3} nhắc nhở khác`
            : previewTitles;

        addToast({
          type: 'warning',
          title: `Bạn có ${claimedNotes.length} nhắc nhở đã đến hạn`,
          description: summary,
          duration: 9000,
        });
        void showBrowserNotification(
          `MyNote — ${claimedNotes.length} nhắc nhở`,
          summary,
        );
      }
    } finally {
      checkingRef.current = false;
    }
  }, [addToast, onOpenNoteById]);

  // Kiểm tra ngay khi có notes, mỗi 20 giây, và khi tab được mở lại
  useEffect(() => {
    void checkDueReminders();

    const intervalId = window.setInterval(() => {
      void checkDueReminders();
    }, 20_000);

    const handleVisibility = () => {
      if (document.visibilityState === 'visible') {
        void checkDueReminders();
      }
    };

    document.addEventListener('visibilitychange', handleVisibility);
    return () => {
      window.clearInterval(intervalId);
      document.removeEventListener('visibilitychange', handleVisibility);
    };
  }, [checkDueReminders, notes.length]);

  const unreadCount = notifications.filter((n) => !n.read).length;

  const markAsRead = useCallback((id: string) => {
    setNotifications((prev) => prev.map((n) => (n.id === id ? { ...n, read: true } : n)));
  }, []);

  const markAllAsRead = useCallback(() => {
    setNotifications((prev) => prev.map((n) => ({ ...n, read: true })));
  }, []);

  return {
    notifications,
    unreadCount,
    permission,
    requestNotificationPermission,
    markAsRead,
    markAllAsRead,
  };
}
