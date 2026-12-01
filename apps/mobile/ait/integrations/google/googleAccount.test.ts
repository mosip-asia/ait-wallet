import {getItem, setItem} from '../../../machines/store';
import {signInWithGoogle, signOutFromGoogle} from './googleAuth';
import {
  GOOGLE_ACCOUNT_STORE_KEY,
  loadGoogleProfile,
  signInGoogleAccount,
  signOutGoogleAccount,
  subscribeGoogleAccount,
} from './googleAccount';
jest.mock('../../../shared/constants', () => ({DEBUG_MODE_ENABLED: false}));
jest.mock('../../../machines/store', () => ({
  getItem: jest.fn(),
  setItem: jest.fn(),
}));
jest.mock('./googleAuth', () => ({
  GoogleAccountError: class extends Error {
    constructor(code: string) {
      super(code);
    }
  },
  signInWithGoogle: jest.fn(),
  signOutFromGoogle: jest.fn(),
}));
const profile = {name: 'Student', email: 'student@example.org', photo: null};
const account = {
  idToken: 'sensitive-id-token',
  profile,
  backendVerified: false,
};
beforeEach(() => {
  jest.resetAllMocks();
  (signInWithGoogle as jest.Mock).mockResolvedValue(account);
});
describe('encrypted wallet Google account', () => {
  it('persists the ID token and profile through the existing encrypted store', async () => {
    const listener = jest.fn();
    const unsubscribe = subscribeGoogleAccount(listener);
    expect(await signInGoogleAccount('wallet-encryption-key')).toEqual(profile);
    expect(setItem).toHaveBeenCalledWith(
      GOOGLE_ACCOUNT_STORE_KEY,
      account,
      'wallet-encryption-key',
    );
    expect(listener).toHaveBeenCalledTimes(1);
    unsubscribe();
  });
  it('restores only the profile to the UI after reopening the wallet', async () => {
    (getItem as jest.Mock).mockResolvedValue(account);
    expect(await loadGoogleProfile('wallet-encryption-key')).toEqual(profile);
    expect(getItem).toHaveBeenCalledWith(
      GOOGLE_ACCOUNT_STORE_KEY,
      null,
      'wallet-encryption-key',
    );
  });
  it('does not persist anything on cancelled or failed sign-in', async () => {
    (signInWithGoogle as jest.Mock).mockRejectedValue({
      code: 'SIGN_IN_CANCELLED',
    });
    await expect(signInGoogleAccount('key')).rejects.toEqual({
      code: 'SIGN_IN_CANCELLED',
    });
    expect(setItem).not.toHaveBeenCalled();
  });
  it('refuses to store tokens when Inji debug mode bypasses encryption', async () => {
    const constants = jest.requireMock('../../../shared/constants');
    constants.DEBUG_MODE_ENABLED = true;
    try {
      await expect(signInGoogleAccount('key')).rejects.toThrow(
        'encryptionDisabled',
      );
      expect(signInWithGoogle).not.toHaveBeenCalled();
      expect(setItem).not.toHaveBeenCalled();
    } finally {
      constants.DEBUG_MODE_ENABLED = false;
    }
  });
  it('does not report sign-in success if encrypted storage fails', async () => {
    (setItem as jest.Mock).mockRejectedValue(new Error('storage failed'));
    await expect(signInGoogleAccount('key')).rejects.toThrow('storage');
  });
  it('does not sign out the SDK or notify the UI if clearing encrypted storage fails', async () => {
    const listener = jest.fn();
    const unsubscribe = subscribeGoogleAccount(listener);
    (setItem as jest.Mock).mockRejectedValue(new Error('storage failed'));
    await expect(signOutGoogleAccount('key')).rejects.toThrow('storage');
    expect(signOutFromGoogle).not.toHaveBeenCalled();
    expect(listener).not.toHaveBeenCalled();
    unsubscribe();
  });
  it('clears persisted tokens even if native sign-out fails', async () => {
    (signOutFromGoogle as jest.Mock).mockRejectedValue(
      new Error('native sign-out failed'),
    );
    await expect(signOutGoogleAccount('key')).rejects.toThrow();
    expect(setItem).toHaveBeenCalledWith(GOOGLE_ACCOUNT_STORE_KEY, null, 'key');
  });
});
