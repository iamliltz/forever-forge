import { initializeApp } from 'firebase/app';
import { getAuth, GoogleAuthProvider, signInWithPopup, signOut, User } from 'firebase/auth';
import { getFirestore } from 'firebase/firestore';
import firebaseConfig from '../firebase-applet-config.json';

const app = initializeApp(firebaseConfig);
export const db = getFirestore(app, firebaseConfig.firestoreDatabaseId);
export const auth = getAuth(app);

export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

export interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  userId: string | null;
}

export function friendlyFirestoreErrorMessage(error: unknown): string {
  const msg = error instanceof Error ? error.message : String(error);
  if (msg.includes('permission-denied') || msg.includes('Missing or insufficient permissions')) {
    return '权限校验未通过，请确认已登录并重试。';
  }
  if (msg.includes('offline') || msg.includes('unavailable')) {
    return '网络连接波动，同步稍后重试。';
  }
  return '云端同步失败，请稍后重试。';
}

export function logFirestoreError(
  error: unknown,
  operationType: OperationType,
  path: string | null
): FirestoreErrorInfo {
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    operationType,
    path,
    userId: auth.currentUser?.uid ?? null,
  };
  // Never log email or provider PII
  console.error('Firestore Error:', JSON.stringify(errInfo));
  return errInfo;
}

export function normalizeLocalhostForAuth(): string {
  const standaloneUrl = new URL(window.location.href);
  if (standaloneUrl.hostname === '127.0.0.1') {
    standaloneUrl.hostname = 'localhost';
    window.location.replace(standaloneUrl.toString());
  }
  return standaloneUrl.toString();
}

export async function signInWithGooglePopup(): Promise<{
  user: User | null;
  needsExternalBrowser: boolean;
  errorMessage: string | null;
}> {
  const currentUrl = new URL(window.location.href);
  if (currentUrl.hostname === '127.0.0.1') {
    currentUrl.hostname = 'localhost';
    window.location.replace(currentUrl.toString());
    return { user: null, needsExternalBrowser: false, errorMessage: null };
  }

  try {
    const provider = new GoogleAuthProvider();
    provider.setCustomParameters({ prompt: 'select_account' });
    const cred = await signInWithPopup(auth, provider);
    return { user: cred.user, needsExternalBrowser: false, errorMessage: null };
  } catch (err: unknown) {
    const code = (err as { code?: string })?.code || '';
    const msg = (err as { message?: string })?.message || '登录未完成';
    const isPopupBlocked =
      code === 'auth/popup-blocked' ||
      code === 'auth/popup-closed-by-user' ||
      code === 'auth/cancelled-popup-request' ||
      code === 'auth/unauthorized-domain';
    return {
      user: null,
      needsExternalBrowser: isPopupBlocked,
      errorMessage:
        code === 'auth/unauthorized-domain'
          ? '当前域名正在同步授权，请等待约 60 秒后刷新重试，或在独立浏览器标签中打开。'
          : isPopupBlocked
            ? '登录弹窗被拦截或提前关闭，请在新浏览器窗口中打开页面完成登录。'
            : `登录失败：${msg}`,
    };
  }
}

export async function signOutUser(): Promise<void> {
  await signOut(auth);
}
