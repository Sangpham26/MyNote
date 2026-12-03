import { Navigate } from 'react-router-dom';
import { LogOut, ShieldOff } from 'lucide-react';
import { useAuth } from './AuthContext';
import { Button } from '../../components/ui/Button';
import { Card } from '../../components/ui/Card';

export function DisabledAccountPage() {
  const { firebaseUser, profile, loading, logout } = useAuth();

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-bg">
        <div className="h-8 w-8 animate-spin rounded-full border-2 border-primary border-t-transparent" />
      </div>
    );
  }

  if (!firebaseUser) {
    return <Navigate to="/login" replace />;
  }

  if (profile && profile.status === 'active') {
    return <Navigate to="/" replace />;
  }

  return (
    <main className="min-h-screen flex items-center justify-center bg-bg p-4">
      <Card className="max-w-md w-full p-6 sm:p-8 text-center space-y-5 shadow-token-lg">
        <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-destructive-soft text-destructive">
          <ShieldOff className="h-7 w-7" aria-hidden="true" />
        </div>
        <div className="space-y-2">
          <h1 className="text-xl font-bold text-fg">
            Tài khoản đã bị khóa bởi quản trị viên
          </h1>
          <p className="text-sm text-muted-fg leading-relaxed">
            Tài khoản <span className="font-medium text-fg">{profile?.email ?? firebaseUser.email}</span>{' '}
            hiện không thể truy cập dữ liệu trên MyNote. Vui lòng liên hệ quản trị viên nếu bạn cho
            rằng đây là sự nhầm lẫn.
          </p>
        </div>
        <Button variant="secondary" className="w-full" onClick={() => void logout()}>
          <LogOut className="h-4 w-4" aria-hidden="true" />
          Đăng xuất
        </Button>
      </Card>
    </main>
  );
}
