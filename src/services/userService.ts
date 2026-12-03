import {
  collection,
  doc,
  onSnapshot,
  runTransaction,
  serverTimestamp,
  updateDoc,
  type Unsubscribe,
} from 'firebase/firestore';
import type { User } from 'firebase/auth';
import { getFirebaseDb } from '../lib/firebase';
import type { UserProfile, UserRole, UserStatus } from '../types';
import { userProfileConverter } from './converters';

/**
 * Tạo document users/{uid} lần đầu (role: "user", status: "active") hoặc
 * chỉ cập nhật lastLoginAt, displayName, photoURL cho lần đăng nhập sau.
 * Dùng transaction để tuyệt đối không bao giờ ghi đè role / status.
 */
export async function syncUserProfileOnLogin(authUser: User): Promise<void> {
  const db = getFirebaseDb();
  const userRef = doc(db, 'users', authUser.uid);

  await runTransaction(db, async (tx) => {
    const snap = await tx.get(userRef);
    const displayName = (authUser.displayName ?? authUser.email?.split('@')[0] ?? 'Người dùng')
      .trim()
      .slice(0, 120);
    const photoURL = authUser.photoURL ?? null;

    if (!snap.exists()) {
      tx.set(userRef, {
        uid: authUser.uid,
        email: authUser.email ?? '',
        displayName,
        photoURL,
        role: 'user' satisfies UserRole,
        status: 'active' satisfies UserStatus,
        createdAt: serverTimestamp(),
        lastLoginAt: serverTimestamp(),
      });
    } else {
      const currentStatus = snap.data()?.status;
      // Nếu tài khoản đang bị khóa thì không gọi update (tránh vi phạm rules)
      if (currentStatus === 'active') {
        tx.update(userRef, {
          displayName,
          photoURL,
          lastLoginAt: serverTimestamp(),
        });
      }
    }
  });
}

export function subscribeToUserProfile(
  uid: string,
  onData: (profile: UserProfile | null) => void,
  onError: (error: Error) => void,
): Unsubscribe {
  const db = getFirebaseDb();
  const userRef = doc(db, 'users', uid).withConverter(userProfileConverter);

  return onSnapshot(
    userRef,
    (snap) => {
      onData(snap.exists() ? snap.data() : null);
    },
    (err) => {
      onError(err);
    },
  );
}

export function subscribeToAllUsers(
  onData: (users: UserProfile[]) => void,
  onError: (error: Error) => void,
): Unsubscribe {
  const db = getFirebaseDb();
  const usersRef = collection(db, 'users').withConverter(userProfileConverter);

  return onSnapshot(
    usersRef,
    (snap) => {
      const list = snap.docs.map((d) => d.data());
      onData(list);
    },
    (err) => {
      onError(err);
    },
  );
}

export async function updateUserRole(targetUid: string, role: UserRole): Promise<void> {
  const db = getFirebaseDb();
  const userRef = doc(db, 'users', targetUid);
  await updateDoc(userRef, { role });
}

export async function updateUserStatus(targetUid: string, status: UserStatus): Promise<void> {
  const db = getFirebaseDb();
  const userRef = doc(db, 'users', targetUid);
  await updateDoc(userRef, { status });
}
