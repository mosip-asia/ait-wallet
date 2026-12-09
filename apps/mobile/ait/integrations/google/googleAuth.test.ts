import {Platform} from 'react-native';
import {GoogleSignin} from '@react-native-google-signin/google-signin';
import {
  configureGoogleSignin,
  GOOGLE_DRIVE_SCOPES,
  googleErrorCode,
  signInWithGoogle,
  signOutFromGoogle,
} from './googleAuth';

jest.mock('react-native-dotenv', () => ({
  GOOGLE_ANDROID_CLIENT_ID: 'android-client',
  GOOGLE_WEB_CLIENT_ID: 'web-client',
}));
jest.mock('@react-native-google-signin/google-signin', () => ({
  GoogleSignin: {
    configure: jest.fn(),
    hasPlayServices: jest.fn(),
    signIn: jest.fn(),
    signOut: jest.fn(),
  },
  statusCodes: {
    SIGN_IN_CANCELLED: 'SIGN_IN_CANCELLED',
    PLAY_SERVICES_NOT_AVAILABLE: 'PLAY_SERVICES_NOT_AVAILABLE',
    IN_PROGRESS: 'IN_PROGRESS',
  },
}));
const user = {
  name: 'Test Student',
  email: 'student@example.org',
  photo: 'https://example.org/photo.jpg',
};
beforeEach(() => {
  jest.clearAllMocks();
  (GoogleSignin.hasPlayServices as jest.Mock).mockResolvedValue(true);
  (GoogleSignin.signIn as jest.Mock).mockResolvedValue({
    idToken: 'id-token',
    user,
  });
});
describe('shared Google authentication', () => {
  it('configures once with the union of account and Drive scopes and the Web client ID', () => {
    configureGoogleSignin();
    configureGoogleSignin();
    expect(GoogleSignin.configure).toHaveBeenCalledTimes(1);
    expect(GoogleSignin.configure).toHaveBeenCalledWith({
      webClientId: 'web-client',
      scopes: ['openid', 'email', 'profile', ...GOOGLE_DRIVE_SCOPES],
    });
  });
  it('returns the token and basic profile without marking the account backend verified', async () => {
    expect(await signInWithGoogle()).toEqual({
      idToken: 'id-token',
      profile: user,
      backendVerified: false,
    });
    expect(GoogleSignin.hasPlayServices).toHaveBeenCalledWith({
      showPlayServicesUpdateDialog: true,
    });
  });
  it('stops before native sign-in when a Web client ID is missing', async () => {
    const env = jest.requireMock('react-native-dotenv');
    const clientId = env.GOOGLE_WEB_CLIENT_ID;
    Object.assign(env, {GOOGLE_WEB_CLIENT_ID: ''});
    try {
      await expect(signInWithGoogle()).rejects.toMatchObject({
        code: 'notConfigured',
      });
      expect(GoogleSignin.signIn).not.toHaveBeenCalled();
    } finally {
      Object.assign(env, {GOOGLE_WEB_CLIENT_ID: clientId});
    }
  });
  it('does not invoke native Google sign-in on iOS without its client registration', async () => {
    const original = Platform.OS;
    Object.defineProperty(Platform, 'OS', {configurable: true, value: 'ios'});
    try {
      await expect(signInWithGoogle()).rejects.toMatchObject({
        code: 'iosNotConfigured',
      });
      expect(GoogleSignin.signIn).not.toHaveBeenCalled();
    } finally {
      Object.defineProperty(Platform, 'OS', {
        configurable: true,
        value: original,
      });
    }
  });
  it('does not accept a sign-in without an ID token', async () => {
    (GoogleSignin.signIn as jest.Mock).mockResolvedValue({idToken: null, user});
    await expect(signInWithGoogle()).rejects.toMatchObject({
      code: 'missingToken',
    });
  });
  it('signs in and out on iOS with the registered iOS client', async () => {
    await jest.isolateModulesAsync(async () => {
      const platform = jest.requireMock('react-native').Platform;
      const original = platform.OS;
      const {GoogleSignin: sdk} = jest.requireMock(
        '@react-native-google-signin/google-signin',
      );
      const env = jest.requireMock('react-native-dotenv');
      const auth = jest.requireActual('./googleAuth');
      Object.defineProperty(platform, 'OS', {configurable: true, value: 'ios'});
      env.GOOGLE_IOS_CLIENT_ID = 'ios-client';
      sdk.signIn.mockResolvedValue({idToken: 'id-token', user});
      try {
        await expect(auth.signInWithGoogle()).resolves.toMatchObject({
          idToken: 'id-token',
          backendVerified: false,
        });
        expect(sdk.configure).toHaveBeenCalledWith({
          iosClientId: 'ios-client',
          webClientId: 'web-client',
          scopes: ['openid', 'email', 'profile', ...GOOGLE_DRIVE_SCOPES],
        });
        expect(sdk.hasPlayServices).not.toHaveBeenCalled();
        await auth.signOutFromGoogle();
        expect(sdk.signOut).toHaveBeenCalledTimes(1);
      } finally {
        delete env.GOOGLE_IOS_CLIENT_ID;
        Object.defineProperty(platform, 'OS', {
          configurable: true,
          value: original,
        });
      }
    });
  });
  it('reports unavailable Play Services before requesting sign-in', async () => {
    (GoogleSignin.hasPlayServices as jest.Mock).mockResolvedValue(false);
    await expect(signInWithGoogle()).rejects.toMatchObject({
      code: 'playServices',
    });
    expect(GoogleSignin.signIn).not.toHaveBeenCalled();
  });
  it.each([
    ['SIGN_IN_CANCELLED', 'cancelled'],
    ['PLAY_SERVICES_NOT_AVAILABLE', 'playServices'],
    ['DEVELOPER_ERROR', 'developer'],
    ['10', 'developer'],
    ['IN_PROGRESS', 'inProgress'],
  ])('maps %s to a clear UI error', (code, expected) => {
    expect(googleErrorCode({code})).toBe(expected);
  });
  it('signs out without revoking existing Drive grants', async () => {
    await signOutFromGoogle();
    expect(GoogleSignin.signOut).toHaveBeenCalledTimes(1);
  });
});
