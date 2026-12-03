import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import {
  onAuthStateChanged,
  signInWithPopup,
  signOut,
  type User,
} from 'firebase/auth';
import {
  clearFirestoreOfflineCache,
  getFirebaseAuth,
  googleProvider,
} from '../../lib/firebase';
import {
  subscribeToUserProfile,
  syncUserProfileOnLogin,
} from '../../services/userService';
import type { UserProfile } from '../../types';

export interface AuthContextValue {
  firebaseUser: User | null;
  profile: UserProfile | null;
  loading: boolean;
  signingIn: boolean;
  authError: string | null;
  clearAuthError: () => void;
  signInWithGoogle: () => Promise<void>;
  logout: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

function mapAuthErrorToVietnamese(error: unknown): string {
  const code =
    typeof error === 'object' && error !== null && 'code' in error
      ? String((error as { code: unknown }).code)
      : '';

  switch (code) {
    case 'auth/popup-blocked':
      return 'Trình duyệt đã chặn cửa sổ đăng nhập Google. Vui lòng cho phép mở popup cho trang này rồi thử lại.';
    case 'auth/popup-closed-by-user':
    case 'auth/cancelled-popup-request':
      return 'Bạn đã đóng cửa sổ đăng nhập trước khi hoàn tất.';
    case 'auth/unauthorized-domain':
      return 'Tên miền hiện tại chưa được cấp phép trong Firebase Authentication (Authorized domains).';
    case 'auth/network-request-failed':
      return 'Không thể kết nối mạng để đăng nhập. Vui lòng kiểm tra kết nối Internet và thử lại.';
    case 'auth/too-many-requests':
      return 'Quá nhiều yêu cầu đăng nhập trong thời gian ngắn. Vui lòng đợi vài phút rồi thử lại.';
    default:
      return 'Đăng nhập không thành công. Vui lòng thử lại sau.';
  }
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [firebaseUser, setFirebaseUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const [signingIn, setSigningIn] = useState<boolean>(false);
  const [authError, setAuthError] = useState<string | null>(null);
  const profileUnsubRef = useRef<(() => void) | null>(null);

  const cleanupProfileListener = useCallback(() => {
    if (profileUnsubRef.current) {
      profileUnsubRef.current();
      profileUnsubRef.current = null;
    }
  }, []);

  useEffect(() => {
    const auth = getFirebaseAuth();
    let mounted = true;

    const unsubscribeAuth = onAuthStateChanged(auth, async (user) => {
      cleanupProfileListener();

      if (!mounted) return;

      if (!user) {
        setFirebaseUser(null);
        setProfile(null);
        setLoading(false);
        return;
      }

      setFirebaseUser(user);
      setLoading(true);

      try {
        await syncUserProfileOnLogin(user);
      } catch (err) {
        if (mounted) {
          console.error('syncUserProfileOnLogin error:', err);
        }
      }

      if (!mounted) return;

      profileUnsubRef.current = subscribeToUserProfile(
        user.uid,
        (nextProfile) => {
          if (!mounted) return;
          setProfile(nextProfile);
          setLoading(false);
        },
        (err) => {
          if (!mounted) return;
          console.error('subscribeToUserProfile error:', err);
          setAuthError('Không thể tải thông tin tài khoản từ Firestore. Vui lòng kiểm tra kết nối hoặc quyền truy cập.');
          setLoading(false);
        },
      );
    });

    return () => {
      mounted = false;
      unsubscribeAuth();
      cleanupProfileListener();
    };
  }, [cleanupProfileListener]);

  const signInWithGoogle = useCallback(async () => {
    setAuthError(null);
    setSigningIn(true);
    try {
      const auth = getFirebaseAuth();
      await signInWithPopup(auth, googleProvider);
    } catch (err) {
      setAuthError(mapAuthErrorToVietnamese(err));
    } finally {
      setSigningIn(false);
    }
  }, []);

  const logout = useCallback(async () => {
    cleanupProfileListener();
    const auth = getFirebaseAuth();
    await signOut(auth);
    setFirebaseUser(null);
    setProfile(null);
    await clearFirestoreOfflineCache();
  }, [cleanupProfileListener]);

  const clearAuthError = useCallback(() => setAuthError(null), []);

  const value = useMemo<AuthContextValue>(
    () => ({
      firebaseUser,
      profile,
      loading,
      signingIn,
      authError,
      clearAuthError,
      signInWithGoogle,
      logout,
    }),
    [firebaseUser, profile, loading, signingIn, authError, clearAuthError, signInWithGoogle, logout],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

// eslint-disable-next-line react-refresh/only-export-components
export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth phải được dùng bên trong AuthProvider');
  }
  return ctx;
}
