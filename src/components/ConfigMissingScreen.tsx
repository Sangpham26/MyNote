import { AlertTriangle, FileCode2 } from 'lucide-react';
import { missingFirebaseEnvVars } from '../lib/firebase';

export function ConfigMissingScreen() {
  return (
    <main className="min-h-screen flex items-center justify-center bg-bg p-4">
      <div className="max-w-xl w-full rounded-2xl border border-border bg-surface p-6 sm:p-8 shadow-token-lg space-y-5">
        <div className="flex items-center gap-3">
          <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-warning-soft text-warning shrink-0">
            <AlertTriangle className="h-6 w-6" aria-hidden="true" />
          </div>
          <div>
            <h1 className="text-xl font-bold text-fg">Thiếu cấu hình Firebase</h1>
            <p className="text-sm text-muted-fg">
              MyNote cần đủ 6 biến môi trường Firebase để khởi động.
            </p>
          </div>
        </div>

        <div className="rounded-xl border border-border bg-muted/60 p-4 space-y-2">
          <p className="text-sm font-semibold text-fg flex items-center gap-2">
            <FileCode2 className="h-4 w-4 text-primary" aria-hidden="true" />
            Các biến còn thiếu:
          </p>
          <ul className="list-disc pl-5 text-xs sm:text-sm font-mono text-destructive space-y-1">
            {missingFirebaseEnvVars.map((key) => (
              <li key={key}>{key}</li>
            ))}
          </ul>
        </div>

        <div className="space-y-2 text-sm text-muted-fg leading-relaxed">
          <p className="font-semibold text-fg">Hướng dẫn khắc phục:</p>
          <ol className="list-decimal pl-5 space-y-1.5">
            <li>
              Sao chép tệp <code className="rounded bg-muted px-1.5 py-0.5 font-mono text-xs">.env.example</code> thành{' '}
              <code className="rounded bg-muted px-1.5 py-0.5 font-mono text-xs">.env</code> ở thư mục gốc dự án.
            </li>
            <li>
              Điền thông tin Web app từ <strong>Firebase Console → Project settings</strong>.
            </li>
            <li>
              Nếu triển khai trên GitHub Pages, kiểm tra đủ 6 Repository secrets có tên tương ứng trong{' '}
              <strong>Settings → Secrets and variables → Actions</strong>.
            </li>
            <li>Khởi động lại máy chủ phát triển (<code className="font-mono text-xs">npm run dev</code>).</li>
          </ol>
        </div>
      </div>
    </main>
  );
}
