import {getItem, setItem} from '../../../machines/store';
import {DEBUG_MODE_ENABLED} from '../../../shared/constants';
import {
  GoogleAccountError,
  signInWithGoogle,
  signOutFromGoogle,
} from './googleAuth';

export type GoogleAccount = Awaited<ReturnType<typeof signInWithGoogle>>;
export type GoogleProfile = GoogleAccount['profile'];
export const GOOGLE_ACCOUNT_STORE_KEY = 'AIT_GOOGLE_ACCOUNT';
const listeners = new Set<() => void>();
const notify = () => listeners.forEach(listener => listener());

export function subscribeGoogleAccount(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export async function loadGoogleProfile(
  encryptionKey: string,
): Promise<GoogleProfile | null> {
  const account: GoogleAccount | null = await getItem(
    GOOGLE_ACCOUNT_STORE_KEY,
    null,
    encryptionKey,
  );
  return account?.profile ?? null;
}

export async function signInGoogleAccount(
  encryptionKey: string,
): Promise<GoogleProfile> {
  if (__DEV__ && DEBUG_MODE_ENABLED)
    throw new GoogleAccountError('encryptionDisabled');
  const account = await signInWithGoogle();
  // Use the encrypted store helpers directly; don't emit tokens through machine events/logs.
  try {
    await setItem(GOOGLE_ACCOUNT_STORE_KEY, account, encryptionKey);
  } catch {
    throw new GoogleAccountError('storage');
  }
  notify();
  return account.profile;
}

export async function signOutGoogleAccount(
  encryptionKey: string,
): Promise<void> {
  // Clear persisted credentials even if the SDK's network/native sign-out fails.
  try {
    await setItem(GOOGLE_ACCOUNT_STORE_KEY, null, encryptionKey);
  } catch {
    throw new GoogleAccountError('storage');
  }
  notify();
  try {
    await signOutFromGoogle();
  } catch {
    throw new GoogleAccountError('signOutFailed');
  }
}
