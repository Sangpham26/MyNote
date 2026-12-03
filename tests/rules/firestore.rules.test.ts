import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import {
  assertFails,
  assertSucceeds,
  initializeTestEnvironment,
  type RulesTestEnvironment,
} from '@firebase/rules-unit-testing';
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
} from 'firebase/firestore';
import { afterAll, beforeAll, beforeEach, describe, it } from 'vitest';

const PROJECT_ID = 'demo-mynote';

let testEnv: RulesTestEnvironment;

function makeNotePayload(noteId: string, ownerId: string, overrides: Record<string, unknown> = {}) {
  return {
    id: noteId,
    ownerId,
    title: 'Ghi chú mẫu',
    content: 'Nội dung mẫu',
    tags: ['cong-viec'],
    isPinned: false,
    status: 'todo',
    priority: 'medium',
    dueDate: null,
    reminderAt: null,
    reminded: false,
    checklist: [{ id: '1', text: 'Mục 1', done: false }],
    deletedAt: null,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
    ...overrides,
  };
}

beforeAll(async () => {
  const rules = readFileSync(resolve(process.cwd(), 'firestore.rules'), 'utf8');
  testEnv = await initializeTestEnvironment({
    projectId: PROJECT_ID,
    firestore: {
      rules,
      host: '127.0.0.1',
      port: 8080,
    },
  });
});

beforeEach(async () => {
  await testEnv.clearFirestore();
  await testEnv.withSecurityRulesDisabled(async (context) => {
    const db = context.firestore();
    await setDoc(doc(db, 'users', 'alice'), {
      uid: 'alice',
      email: 'alice@example.com',
      displayName: 'Alice',
      photoURL: null,
      role: 'user',
      status: 'active',
      createdAt: serverTimestamp(),
      lastLoginAt: serverTimestamp(),
    });
    await setDoc(doc(db, 'users', 'bob'), {
      uid: 'bob',
      email: 'bob@example.com',
      displayName: 'Bob',
      photoURL: null,
      role: 'user',
      status: 'disabled',
      createdAt: serverTimestamp(),
      lastLoginAt: serverTimestamp(),
    });
    await setDoc(doc(db, 'users', 'admin1'), {
      uid: 'admin1',
      email: 'admin@example.com',
      displayName: 'Admin',
      photoURL: null,
      role: 'admin',
      status: 'active',
      createdAt: serverTimestamp(),
      lastLoginAt: serverTimestamp(),
    });
    await setDoc(doc(db, 'notes', 'note-alice'), makeNotePayload('note-alice', 'alice'));
    await setDoc(doc(db, 'notes', 'note-bob'), makeNotePayload('note-bob', 'bob'));
  });
});

afterAll(async () => {
  await testEnv.cleanup();
});

describe('Firestore Rules — users/{uid}', () => {
  it('cho phép người dùng mới tự tạo hồ sơ với role=user và status=active', async () => {
    const ctx = testEnv.authenticatedContext('newuser', { email: 'newuser@example.com' });
    await assertSucceeds(
      setDoc(doc(ctx.firestore(), 'users', 'newuser'), {
        uid: 'newuser',
        email: 'newuser@example.com',
        displayName: 'New User',
        photoURL: null,
        role: 'user',
        status: 'active',
        createdAt: serverTimestamp(),
        lastLoginAt: serverTimestamp(),
      }),
    );
  });

  it('chặn người dùng tự nâng quyền thành admin khi tạo tài khoản', async () => {
    const ctx = testEnv.authenticatedContext('hacker', { email: 'hacker@example.com' });
    await assertFails(
      setDoc(doc(ctx.firestore(), 'users', 'hacker'), {
        uid: 'hacker',
        email: 'hacker@example.com',
        displayName: 'Hacker',
        photoURL: null,
        role: 'admin',
        status: 'active',
        createdAt: serverTimestamp(),
        lastLoginAt: serverTimestamp(),
      }),
    );
  });

  it('chặn người dùng tự nâng quyền thành admin khi cập nhật', async () => {
    const ctx = testEnv.authenticatedContext('alice', { email: 'alice@example.com' });
    await assertFails(
      updateDoc(doc(ctx.firestore(), 'users', 'alice'), {
        role: 'admin',
      }),
    );
  });

  it('cho phép chính chủ bị khóa đọc hồ sơ của chính mình để biết trạng thái', async () => {
    const ctx = testEnv.authenticatedContext('bob', { email: 'bob@example.com' });
    await assertSucceeds(getDoc(doc(ctx.firestore(), 'users', 'bob')));
  });

  it('chặn user thường liệt kê danh sách users', async () => {
    const ctx = testEnv.authenticatedContext('alice', { email: 'alice@example.com' });
    await assertFails(getDocs(collection(ctx.firestore(), 'users')));
  });

  it('cho phép admin active liệt kê users và đổi quyền/trạng thái người khác', async () => {
    const ctx = testEnv.authenticatedContext('admin1', { email: 'admin@example.com' });
    await assertSucceeds(getDocs(collection(ctx.firestore(), 'users')));
    await assertSucceeds(updateDoc(doc(ctx.firestore(), 'users', 'alice'), { role: 'admin' }));
    await assertSucceeds(updateDoc(doc(ctx.firestore(), 'users', 'alice'), { status: 'disabled' }));
  });

  it('chặn admin tự hạ quyền hoặc tự khóa chính mình', async () => {
    const ctx = testEnv.authenticatedContext('admin1', { email: 'admin@example.com' });
    await assertFails(updateDoc(doc(ctx.firestore(), 'users', 'admin1'), { role: 'user' }));
    await assertFails(updateDoc(doc(ctx.firestore(), 'users', 'admin1'), { status: 'disabled' }));
  });

  it('cấm xóa document users', async () => {
    const ctx = testEnv.authenticatedContext('admin1', { email: 'admin@example.com' });
    await assertFails(deleteDoc(doc(ctx.firestore(), 'users', 'alice')));
  });
});

describe('Firestore Rules — notes/{noteId}', () => {
  it('cho phép user active đọc, tạo, sửa, xóa ghi chú của chính mình', async () => {
    const ctx = testEnv.authenticatedContext('alice', { email: 'alice@example.com' });
    const db = ctx.firestore();

    await assertSucceeds(
      getDocs(query(collection(db, 'notes'), where('ownerId', '==', 'alice'))),
    );
    await assertSucceeds(
      setDoc(doc(db, 'notes', 'note-new'), makeNotePayload('note-new', 'alice')),
    );
    await assertSucceeds(
      updateDoc(doc(db, 'notes', 'note-alice'), {
        title: 'Tiêu đề đã sửa',
        updatedAt: serverTimestamp(),
      }),
    );
    await assertSucceeds(deleteDoc(doc(db, 'notes', 'note-alice')));
  });

  it('chặn user bị khóa đọc hoặc tạo notes', async () => {
    const ctx = testEnv.authenticatedContext('bob', { email: 'bob@example.com' });
    const db = ctx.firestore();

    await assertFails(getDoc(doc(db, 'notes', 'note-bob')));
    await assertFails(
      setDoc(doc(db, 'notes', 'note-bob-2'), makeNotePayload('note-bob-2', 'bob')),
    );
  });

  it('chặn đọc hoặc sửa notes của người khác (kể cả admin)', async () => {
    const adminCtx = testEnv.authenticatedContext('admin1', { email: 'admin@example.com' });
    await assertFails(getDoc(doc(adminCtx.firestore(), 'notes', 'note-alice')));
    await assertFails(
      updateDoc(doc(adminCtx.firestore(), 'notes', 'note-alice'), {
        title: 'Admin sửa trộm',
        updatedAt: serverTimestamp(),
      }),
    );
  });

  it('chặn đổi ownerId của ghi chú', async () => {
    const ctx = testEnv.authenticatedContext('alice', { email: 'alice@example.com' });
    await assertFails(
      updateDoc(doc(ctx.firestore(), 'notes', 'note-alice'), {
        ownerId: 'bob',
        updatedAt: serverTimestamp(),
      }),
    );
  });

  it('chặn tạo ghi chú vượt quá giới hạn độ dài title hoặc số tag', async () => {
    const ctx = testEnv.authenticatedContext('alice', { email: 'alice@example.com' });
    const db = ctx.firestore();

    await assertFails(
      setDoc(
        doc(db, 'notes', 'note-long-title'),
        makeNotePayload('note-long-title', 'alice', { title: 'a'.repeat(201) }),
      ),
    );

    await assertFails(
      setDoc(
        doc(db, 'notes', 'note-too-many-tags'),
        makeNotePayload('note-too-many-tags', 'alice', {
          tags: Array.from({ length: 21 }, (_, i) => `tag-${i}`),
        }),
      ),
    );
  });
});
