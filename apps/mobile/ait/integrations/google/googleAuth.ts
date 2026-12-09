import {
  GoogleSignin,
  statusCodes,
} from '@react-native-google-signin/google-signin';
import {Platform} from 'react-native';
import {GOOGLE_IOS_CLIENT_ID, GOOGLE_WEB_CLIENT_ID} from 'react-native-dotenv';

export const GOOGLE_DRIVE_SCOPES = [
  'https://www.googleapis.com/auth/drive.appdata',
  'https://www.googleapis.com/auth/drive.file',
];
let configured = false;

/** Google configuration is global. Wallet sign-in and Drive must share it. */
export function configureGoogleSignin(): void {
  if (configured) return;
  const iosClientId =
    Platform.OS === 'ios' ? GOOGLE_IOS_CLIENT_ID?.trim() : undefined;
  const options = {
    scopes: ['openid', 'email', 'profile', ...GOOGLE_DRIVE_SCOPES],
    ...(iosClientId ? {iosClientId} : {}),
    ...(GOOGLE_WEB_CLIENT_ID?.trim()
      ? {webClientId: GOOGLE_WEB_CLIENT_ID.trim()}
      : {}),
  };
  GoogleSignin.configure(options);
  configured = true;
}

export class GoogleAccountError extends Error {
  constructor(public readonly code: string) {
    super(code);
    this.name = 'GoogleAccountError';
  }
}

export function googleErrorCode(error: unknown): string {
  if (error && typeof error === 'object' && 'code' in error) {
    const code = String(error.code);
    if ([statusCodes.SIGN_IN_CANCELLED, '12501'].includes(code))
      return 'cancelled';
    if (code === statusCodes.PLAY_SERVICES_NOT_AVAILABLE) return 'playServices';
    if (code === statusCodes.IN_PROGRESS) return 'inProgress';
    if (['10', 'DEVELOPER_ERROR'].includes(code)) return 'developer';
    if (error instanceof GoogleAccountError) return code;
  }
  return 'failed';
}

export async function signInWithGoogle() {
  if (Platform.OS !== 'android' && Platform.OS !== 'ios')
    throw new GoogleAccountError('notConfigured');
  if (Platform.OS === 'ios' && !GOOGLE_IOS_CLIENT_ID?.trim())
    throw new GoogleAccountError('iosNotConfigured');
  if (!GOOGLE_WEB_CLIENT_ID?.trim())
    throw new GoogleAccountError('notConfigured');
  configureGoogleSignin();
  if (Platform.OS === 'android') {
    const available = await GoogleSignin.hasPlayServices({
      showPlayServicesUpdateDialog: true,
    });
    if (!available) throw new GoogleAccountError('playServices');
  }
  const result = await GoogleSignin.signIn();
  if (!result.idToken) throw new GoogleAccountError('missingToken');
  return {
    idToken: result.idToken,
    profile: {
      name: result.user.name,
      email: result.user.email,
      photo: result.user.photo,
    },
    // Local client state only. This does not unlock PID or registered-account privileges.
    backendVerified: false as const,
  };
}

export async function signOutFromGoogle(): Promise<void> {
  if (Platform.OS !== 'android' && Platform.OS !== 'ios') return;
  if (Platform.OS === 'ios' && !GOOGLE_IOS_CLIENT_ID?.trim()) return;
  configureGoogleSignin();
  // Signing out must not revoke the Drive permissions already granted by the user.
  await GoogleSignin.signOut();
}
