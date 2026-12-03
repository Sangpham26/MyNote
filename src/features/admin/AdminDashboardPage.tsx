import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowLeft,
  ChevronLeft,
  ChevronRight,
  Lock,
  Search,
  Shield,
  ShieldCheck,
  Unlock,
  UserCheck,
  Users,
  UserX,
} from 'lucide-react';
import type { UserProfile, UserRole, UserStatus } from '../../types';
import { useAuth } from '../auth/AuthContext';
import {
  subscribeToAllUsers,
  updateUserRole,
  updateUserStatus,
} from '../../services/userService';
import { formatDateTime } from '../../lib/date';
import { normalizeVietnamese } from '../../lib/text';
import { useToast } from '../../hooks/useToast';
import { Button } from '../../components/ui/Button';
import { Badge } from '../../components/ui/Badge';
import { Card } from '../../components/ui/Card';
import { Select } from '../../components/ui/Input';
import { ConfirmDialog } from '../../components/ui/ConfirmDialog';
import { Skeleton } from '../../components/ui/Skeleton';

const PAGE_SIZE = 10;

interface PendingAction {
  user: UserProfile;
  type: 'role' | 'status';
  nextValue: UserRole | UserStatus;
}

export default function AdminDashboardPage() {
  const { profile: currentAdmin } = useAuth();
  const { addToast } = useToast();

  const [users, setUsers] = useState<UserProfile[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [retryCount, setRetryCount] = useState(0);

  const [search, setSearch] = useState('');
  const [roleFilter, setRoleFilter] = useState<'all' | UserRole>('all');
  const [statusFilter, setStatusFilter] = useState<'all' | UserStatus>('all');
  const [page, setPage] = useState(1);

  const [pendingAction, setPendingAction] = useState<PendingAction | null>(null);
  const [actionLoading, setActionLoading] = useState(false);

  useEffect(() => {
    const unsub = subscribeToAllUsers(
      (list) => {
        setUsers(list);
        setLoading(false);
        setError(null);
      },
      (err) => {
        console.error('subscribeToAllUsers error:', err);
        setError('Không thể tải danh sách người dùng. Kiểm tra quyền quản trị hoặc kết nối.');
        setLoading(false);
      },
    );
    return () => unsub();
  }, [retryCount]);

  const stats = useMemo(() => {
    let active = 0;
    let disabled = 0;
    let admins = 0;
    for (const u of users) {
      if (u.status === 'active') active += 1;
      else disabled += 1;
      if (u.role === 'admin') admins += 1;
    }
    return { total: users.length, active, disabled, admins };
  }, [users]);

  const filteredUsers = useMemo(() => {
    const q = normalizeVietnamese(search);
    return users
      .filter((u) => {
        if (roleFilter !== 'all' && u.role !== roleFilter) return false;
        if (statusFilter !== 'all' && u.status !== statusFilter) return false;
        if (q) {
          const hay = normalizeVietnamese(`${u.displayName} ${u.email}`);
          if (!hay.includes(q)) return false;
        }
        return true;
      })
      .sort((a, b) => (b.lastLoginAt?.getTime() ?? 0) - (a.lastLoginAt?.getTime() ?? 0));
  }, [users, search, roleFilter, statusFilter]);

  const totalPages = Math.max(1, Math.ceil(filteredUsers.length / PAGE_SIZE));
  const safePage = Math.min(page, totalPages);
  const pagedUsers = filteredUsers.slice((safePage - 1) * PAGE_SIZE, safePage * PAGE_SIZE);

  const executePendingAction = async () => {
    if (!pendingAction) return;
    if (pendingAction.user.uid === currentAdmin?.uid) {
      addToast({ type: 'error', title: 'Không thể tự thay đổi quyền hoặc khóa chính mình.' });
      setPendingAction(null);
      return;
    }

    setActionLoading(true);
    try {
      if (pendingAction.type === 'role') {
        await updateUserRole(pendingAction.user.uid, pendingAction.nextValue as UserRole);
        addToast({
          type: 'success',
          title: 'Đã cập nhật vai trò người dùng',
          description: `${pendingAction.user.displayName} → ${pendingAction.nextValue === 'admin' ? 'Quản trị viên' : 'Người dùng'}`,
        });
      } else {
        await updateUserStatus(pendingAction.user.uid, pendingAction.nextValue as UserStatus);
        addToast({
          type: 'success',
          title:
            pendingAction.nextValue === 'disabled'
              ? 'Đã khóa tài khoản'
              : 'Đã mở khóa tài khoản',
          description: pendingAction.user.email,
        });
      }
      setPendingAction(null);
    } catch (err) {
      console.error('Admin update user error:', err);
      addToast({
        type: 'error',
        title: 'Thao tác thất bại',
        description: 'Vui lòng kiểm tra quyền hạn hoặc kết nối mạng.',
      });
    } finally {
      setActionLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-bg text-fg">
      <header className="sticky top-0 z-30 h-[var(--header-height)] border-b border-border bg-surface/95 backdrop-blur">
        <div className="max-w-6xl mx-auto h-full px-4 sm:px-6 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <Link
              to="/"
              className="inline-flex items-center gap-1.5 rounded-lg border border-border bg-surface px-2.5 sm:px-3 py-1.5 text-sm font-medium text-fg hover:bg-muted transition-colors shrink-0"
            >
              <ArrowLeft className="h-4 w-4" aria-hidden="true" />
              <span className="hidden sm:inline">Quay lại ghi chú</span>
              <span className="sm:hidden">Quay lại</span>
            </Link>
            <h1 className="text-base sm:text-lg font-bold text-fg truncate">
              Quản trị người dùng
            </h1>
          </div>
          <Badge variant="primary">
            <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
            Admin
          </Badge>
        </div>
      </header>

      <main className="max-w-6xl mx-auto px-4 sm:px-6 py-6 space-y-6">
        {/* Thống kê */}
        <section aria-label="Thống kê người dùng" className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
          <StatCard icon={Users} label="Tổng người dùng" value={stats.total} tone="primary" />
          <StatCard icon={UserCheck} label="Đang hoạt động" value={stats.active} tone="success" />
          <StatCard icon={UserX} label="Bị khóa" value={stats.disabled} tone="danger" />
          <StatCard icon={Shield} label="Số quản trị viên" value={stats.admins} tone="info" />
        </section>

        {/* Thanh tìm kiếm & lọc */}
        <Card className="p-4 flex flex-col md:flex-row gap-3">
          <div className="relative flex-1">
            <Search
              className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-fg"
              aria-hidden="true"
            />
            <input
              type="search"
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
              }}
              placeholder="Tìm theo tên hoặc email..."
              aria-label="Tìm người dùng theo tên hoặc email"
              className="w-full rounded-lg border border-input-border bg-input-bg pl-9 pr-3 py-2 text-sm text-fg placeholder:text-muted-fg focus:border-primary focus:outline-none focus:ring-2 focus:ring-ring/25"
            />
          </div>
          <div className="grid grid-cols-2 gap-3 md:w-80">
            <Select
              aria-label="Lọc theo vai trò"
              value={roleFilter}
              onChange={(e) => {
                setRoleFilter(e.target.value as 'all' | UserRole);
                setPage(1);
              }}
            >
              <option value="all">Mọi vai trò</option>
              <option value="user">Người dùng</option>
              <option value="admin">Quản trị viên</option>
            </Select>
            <Select
              aria-label="Lọc theo trạng thái"
              value={statusFilter}
              onChange={(e) => {
                setStatusFilter(e.target.value as 'all' | UserStatus);
                setPage(1);
              }}
            >
              <option value="all">Mọi trạng thái</option>
              <option value="active">Hoạt động</option>
              <option value="disabled">Bị khóa</option>
            </Select>
          </div>
        </Card>

        {error && (
          <Card className="p-6 text-center space-y-3 border-destructive/40">
            <p className="text-sm text-destructive font-medium">{error}</p>
            <Button
              variant="secondary"
              onClick={() => {
                setLoading(true);
                setError(null);
                setRetryCount((c) => c + 1);
              }}
            >
              Thử lại
            </Button>
          </Card>
        )}

        {loading && !error && (
          <Card className="p-4 space-y-3" aria-busy="true">
            {Array.from({ length: 5 }).map((_, i) => (
              <Skeleton key={i} className="h-12 w-full" />
            ))}
          </Card>
        )}

        {!loading && !error && filteredUsers.length === 0 && (
          <Card className="p-10 text-center text-sm text-muted-fg">
            Không tìm thấy người dùng nào phù hợp với bộ lọc hiện tại.
          </Card>
        )}

        {!loading && !error && filteredUsers.length > 0 && (
          <>
            {/* Bảng cho màn hình vừa/lớn */}
            <Card className="hidden md:block overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-border bg-muted/50 text-xs font-semibold uppercase tracking-wider text-muted-fg">
                    <th className="px-4 py-3">Người dùng</th>
                    <th className="px-4 py-3">Vai trò</th>
                    <th className="px-4 py-3">Trạng thái</th>
                    <th className="px-4 py-3">Ngày tạo</th>
                    <th className="px-4 py-3">Đăng nhập cuối</th>
                    <th className="px-4 py-3 text-right">Thao tác</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border/70 text-sm">
                  {pagedUsers.map((u) => {
                    const isSelf = u.uid === currentAdmin?.uid;
                    return (
                      <tr key={u.uid} className="hover:bg-muted/35 transition-colors">
                        <td className="px-4 py-3">
                          <div className="flex items-center gap-3 min-w-0">
                            <UserAvatar user={u} />
                            <div className="min-w-0">
                              <p className="font-semibold text-fg truncate">
                                {u.displayName} {isSelf && <span className="text-xs text-primary">(Bạn)</span>}
                              </p>
                              <p className="text-xs text-muted-fg truncate">{u.email}</p>
                            </div>
                          </div>
                        </td>
                        <td className="px-4 py-3">
                          <Badge variant={u.role === 'admin' ? 'primary' : 'default'}>
                            {u.role === 'admin' ? 'Quản trị viên' : 'Người dùng'}
                          </Badge>
                        </td>
                        <td className="px-4 py-3">
                          <Badge variant={u.status === 'active' ? 'success' : 'danger'}>
                            {u.status === 'active' ? 'Hoạt động' : 'Bị khóa'}
                          </Badge>
                        </td>
                        <td className="px-4 py-3 text-xs text-muted-fg whitespace-nowrap">
                          {formatDateTime(u.createdAt)}
                        </td>
                        <td className="px-4 py-3 text-xs text-muted-fg whitespace-nowrap">
                          {formatDateTime(u.lastLoginAt)}
                        </td>
                        <td className="px-4 py-3 text-right">
                          <div className="inline-flex items-center gap-1.5">
                            <Button
                              variant="secondary"
                              size="sm"
                              disabled={isSelf}
                              onClick={() =>
                                setPendingAction({
                                  user: u,
                                  type: 'role',
                                  nextValue: u.role === 'admin' ? 'user' : 'admin',
                                })
                              }
                            >
                              <Shield className="h-3.5 w-3.5" aria-hidden="true" />
                              {u.role === 'admin' ? 'Hạ quyền' : 'Cấp admin'}
                            </Button>
                            <Button
                              variant={u.status === 'active' ? 'danger' : 'primary'}
                              size="sm"
                              disabled={isSelf}
                              onClick={() =>
                                setPendingAction({
                                  user: u,
                                  type: 'status',
                                  nextValue: u.status === 'active' ? 'disabled' : 'active',
                                })
                              }
                            >
                              {u.status === 'active' ? (
                                <>
                                  <Lock className="h-3.5 w-3.5" aria-hidden="true" />
                                  Khóa
                                </>
                              ) : (
                                <>
                                  <Unlock className="h-3.5 w-3.5" aria-hidden="true" />
                                  Mở khóa
                                </>
                              )}
                            </Button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </Card>

            {/* Thẻ cho điện thoại */}
            <div className="grid grid-cols-1 gap-3 md:hidden">
              {pagedUsers.map((u) => {
                const isSelf = u.uid === currentAdmin?.uid;
                return (
                  <Card key={u.uid} className="p-4 space-y-3">
                    <div className="flex items-center gap-3">
                      <UserAvatar user={u} />
                      <div className="min-w-0 flex-1">
                        <p className="font-semibold text-sm text-fg truncate">
                          {u.displayName} {isSelf && <span className="text-xs text-primary">(Bạn)</span>}
                        </p>
                        <p className="text-xs text-muted-fg truncate">{u.email}</p>
                      </div>
                    </div>
                    <div className="flex flex-wrap gap-1.5">
                      <Badge variant={u.role === 'admin' ? 'primary' : 'default'}>
                        {u.role === 'admin' ? 'Quản trị viên' : 'Người dùng'}
                      </Badge>
                      <Badge variant={u.status === 'active' ? 'success' : 'danger'}>
                        {u.status === 'active' ? 'Hoạt động' : 'Bị khóa'}
                      </Badge>
                    </div>
                    <div className="text-xs text-muted-fg space-y-0.5">
                      <p>Ngày tạo: {formatDateTime(u.createdAt)}</p>
                      <p>Đăng nhập cuối: {formatDateTime(u.lastLoginAt)}</p>
                    </div>
                    <div className="flex gap-2 pt-1">
                      <Button
                        variant="secondary"
                        size="sm"
                        className="flex-1"
                        disabled={isSelf}
                        onClick={() =>
                          setPendingAction({
                            user: u,
                            type: 'role',
                            nextValue: u.role === 'admin' ? 'user' : 'admin',
                          })
                        }
                      >
                        {u.role === 'admin' ? 'Hạ quyền' : 'Cấp admin'}
                      </Button>
                      <Button
                        variant={u.status === 'active' ? 'danger' : 'primary'}
                        size="sm"
                        className="flex-1"
                        disabled={isSelf}
                        onClick={() =>
                          setPendingAction({
                            user: u,
                            type: 'status',
                            nextValue: u.status === 'active' ? 'disabled' : 'active',
                          })
                        }
                      >
                        {u.status === 'active' ? 'Khóa' : 'Mở khóa'}
                      </Button>
                    </div>
                  </Card>
                );
              })}
            </div>

            {/* Phân trang */}
            {totalPages > 1 && (
              <div className="flex items-center justify-between gap-2 pt-2">
                <p className="text-xs text-muted-fg">
                  Trang {safePage} / {totalPages} ({filteredUsers.length} người dùng)
                </p>
                <div className="flex items-center gap-1.5">
                  <Button
                    variant="secondary"
                    size="sm"
                    disabled={safePage <= 1}
                    onClick={() => setPage((p) => Math.max(1, p - 1))}
                  >
                    <ChevronLeft className="h-4 w-4" aria-hidden="true" />
                    Trước
                  </Button>
                  <Button
                    variant="secondary"
                    size="sm"
                    disabled={safePage >= totalPages}
                    onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                  >
                    Sau
                    <ChevronRight className="h-4 w-4" aria-hidden="true" />
                  </Button>
                </div>
              </div>
            )}
          </>
        )}
      </main>

      <ConfirmDialog
        open={pendingAction !== null}
        title={
          pendingAction?.type === 'role'
            ? 'Xác nhận thay đổi vai trò'
            : pendingAction?.nextValue === 'disabled'
              ? 'Xác nhận khóa tài khoản'
              : 'Xác nhận mở khóa tài khoản'
        }
        message={
          pendingAction
            ? pendingAction.type === 'role'
              ? `Bạn có chắc muốn chuyển "${pendingAction.user.displayName}" (${pendingAction.user.email}) sang vai trò ${
                  pendingAction.nextValue === 'admin' ? 'Quản trị viên' : 'Người dùng'
                }?`
              : pendingAction.nextValue === 'disabled'
                ? `Tài khoản "${pendingAction.user.email}" sẽ lập tức bị đăng xuất khỏi quyền truy cập dữ liệu. Tiếp tục?`
                : `Mở khóa lại quyền truy cập cho "${pendingAction.user.email}"?`
            : ''
        }
        confirmLabel="Xác nhận"
        variant={pendingAction?.nextValue === 'disabled' ? 'danger' : 'primary'}
        loading={actionLoading}
        onConfirm={() => void executePendingAction()}
        onCancel={() => setPendingAction(null)}
      />
    </div>
  );
}

function StatCard({
  icon: Icon,
  label,
  value,
  tone,
}: {
  icon: typeof Users;
  label: string;
  value: number;
  tone: 'primary' | 'success' | 'danger' | 'info';
}) {
  const toneClasses = {
    primary: 'bg-secondary text-primary',
    success: 'bg-success-soft text-success',
    danger: 'bg-destructive-soft text-destructive',
    info: 'bg-info-soft text-info',
  }[tone];

  return (
    <Card className="p-4 flex items-center gap-3">
      <div className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${toneClasses}`}>
        <Icon className="h-5 w-5" aria-hidden="true" />
      </div>
      <div className="min-w-0">
        <p className="text-xs text-muted-fg truncate">{label}</p>
        <p className="text-xl font-bold text-fg tabular-nums">{value}</p>
      </div>
    </Card>
  );
}

function UserAvatar({ user }: { user: UserProfile }) {
  if (user.photoURL) {
    return (
      <img
        src={user.photoURL}
        alt=""
        loading="lazy"
        referrerPolicy="no-referrer"
        className="h-9 w-9 rounded-full object-cover shrink-0 border border-border"
      />
    );
  }
  return (
    <div
      aria-hidden="true"
      className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-secondary text-sm font-bold text-on-secondary"
    >
      {user.displayName.charAt(0).toUpperCase()}
    </div>
  );
}
