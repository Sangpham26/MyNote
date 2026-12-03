import { Navigate } from 'react-router-dom';
import {
  AlertCircle,
  BellRing,
  CalendarDays,
  CheckSquare,
  FileText,
  LogIn,
  Moon,
  Sun,
} from 'lucide-react';
import { useAuth } from './AuthContext';
import { useTheme } from '../../hooks/useTheme';
import { Button } from '../../components/ui/Button';
import { Card } from '../../components/ui/Card';

const FEATURES = [
  {
    icon: FileText,
    title: 'Ghi chú Markdown trực quan',
    desc: 'Soạn thảo song song với xem trước, tự động lưu tức thì lên đám mây.',
  },
  {
    icon: CheckSquare,
    title: 'Checklist & Quản lý tiến độ',
    desc: 'Chia nhỏ công việc, gán ưu tiên, gắn thẻ và theo dõi tiến độ từng mục.',
  },
  {
    icon: CalendarDays,
    title: 'Lịch trực quan theo tháng',
    desc: 'Xem toàn cảnh hạn chót, phân biệt quá hạn và tạo việc nhanh ngay trên lịch.',
  },
  {
    icon: BellRing,
    title: 'Nhắc nhở đúng lúc',
    desc: 'Đặt lịch nhắc nhanh, thông báo trong ứng dụng và qua trình duyệt khi mở app.',
  },
];

export function LoginPage() {
  const { firebaseUser, profile, loading, signingIn, authError, signInWithGoogle } = useAuth();
  const { theme, toggleTheme } = useTheme();

  if (!loading && firebaseUser) {
    if (profile?.status === 'disabled') {
      return <Navigate to="/disabled" replace />;
    }
    return <Navigate to="/" replace />;
  }

  return (
    <div className="min-h-screen bg-bg text-fg flex flex-col">
      <header className="w-full max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between">
        <div className="flex items-center gap-2.5">
          <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-primary text-on-primary font-bold shadow-token-sm">
            M
          </div>
          <span className="text-lg font-bold tracking-tight text-fg">MyNote</span>
        </div>
        <Button
          variant="secondary"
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
      </header>

      <main className="flex-1 flex items-center justify-center px-4 sm:px-6 lg:px-8 py-8">
        <div className="w-full max-w-5xl grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
          <section className="lg:col-span-7 space-y-6">
            <div className="space-y-3">
              <p className="inline-flex items-center rounded-full bg-secondary px-3 py-1 text-xs font-semibold text-on-secondary">
                Không gian làm việc gọn gàng &amp; đồng bộ tức thời
              </p>
              <h1 className="text-3xl sm:text-4xl font-bold tracking-tight text-fg leading-tight">
                Ghi chú, quản lý công việc và lịch hẹn trong một nơi duy nhất
              </h1>
              <p className="text-sm sm:text-base text-muted-fg leading-relaxed max-w-xl">
                MyNote giúp bạn tập trung vào điều quan trọng với trình soạn thảo Markdown,
                checklist chi tiết, tìm kiếm tiếng Việt không dấu và đồng bộ thời gian thực.
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              {FEATURES.map((item) => {
                const Icon = item.icon;
                return (
                  <Card key={item.title} className="p-4 flex items-start gap-3">
                    <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-secondary text-primary">
                      <Icon className="h-4 w-4" aria-hidden="true" />
                    </div>
                    <div className="min-w-0">
                      <h2 className="text-sm font-semibold text-fg">{item.title}</h2>
                      <p className="mt-1 text-xs text-muted-fg leading-relaxed">{item.desc}</p>
                    </div>
                  </Card>
                );
              })}
            </div>
          </section>

          <section className="lg:col-span-5">
            <Card className="p-6 sm:p-8 shadow-token-lg space-y-6">
              <div className="space-y-2 text-center">
                <h2 className="text-xl font-bold text-fg">Đăng nhập vào MyNote</h2>
                <p className="text-sm text-muted-fg">
                  Sử dụng tài khoản Google của bạn để đồng bộ ghi chú an toàn.
                </p>
              </div>

              {authError && (
                <div
                  role="alert"
                  className="flex items-start gap-2.5 rounded-xl border border-destructive/30 bg-destructive-soft p-3.5 text-xs sm:text-sm text-destructive"
                >
                  <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" aria-hidden="true" />
                  <span>{authError}</span>
                </div>
              )}

              <Button
                variant="primary"
                size="lg"
                className="w-full"
                onClick={() => void signInWithGoogle()}
                loading={signingIn || loading}
              >
                <LogIn className="h-4 w-4" aria-hidden="true" />
                Tiếp tục với Google
              </Button>

              <p className="text-xs text-center text-muted-fg leading-relaxed">
                Dữ liệu ghi chú của bạn được bảo vệ riêng tư theo từng tài khoản trên Cloud Firestore.
              </p>
            </Card>
          </section>
        </div>
      </main>
    </div>
  );
}
