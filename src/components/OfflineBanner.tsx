import { WifiOff } from 'lucide-react';
import { useOnlineStatus } from '../hooks/useOnlineStatus';

export function OfflineBanner() {
  const isOnline = useOnlineStatus();

  if (isOnline) return null;

  return (
    <div
      role="status"
      aria-live="polite"
      className="flex items-center justify-center gap-2 bg-warning-soft border-b border-warning/30 px-4 py-2 text-xs sm:text-sm font-medium text-warning"
    >
      <WifiOff className="h-4 w-4 shrink-0" aria-hidden="true" />
      <span>
        Bạn đang ngoại tuyến. Các thay đổi sẽ được đồng bộ tự động khi có kết nối mạng trở lại.
      </span>
    </div>
  );
}
