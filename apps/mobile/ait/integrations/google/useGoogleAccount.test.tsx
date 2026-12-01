import React from 'react';
import {act, render, waitFor} from '@testing-library/react-native';
import {GlobalContext} from '../../../shared/GlobalContext';
import {useGoogleAccount} from './useGoogleAccount';
import {
  loadGoogleProfile,
  signInGoogleAccount,
  signOutGoogleAccount,
  subscribeGoogleAccount,
} from './googleAccount';
jest.mock('react', () => jest.requireActual('react'));
jest.mock('../../../shared/GlobalContext', () => ({
  GlobalContext: jest.requireActual('react').createContext({}),
}));
jest.mock('./googleAccount', () => ({
  loadGoogleProfile: jest.fn(),
  signInGoogleAccount: jest.fn(),
  signOutGoogleAccount: jest.fn(),
  subscribeGoogleAccount: jest.fn(),
}));
jest.mock('./googleAuth', () => ({googleErrorCode: () => 'cancelled'}));
const profile = {name: 'Student', email: 'student@example.org', photo: null};
const unsubscribe = jest.fn();
const store = {
  getSnapshot: () => ({
    matches: () => true,
    context: {encryptionKey: 'wallet-key'},
  }),
};
let account: ReturnType<typeof useGoogleAccount>;
function Probe() {
  account = useGoogleAccount();
  return null;
}
const start = () =>
  render(
    <GlobalContext.Provider
      value={
        {
          appService: {getSnapshot: () => ({context: {serviceRefs: {store}}})},
        } as never
      }>
      <Probe />
    </GlobalContext.Provider>,
  );
beforeAll(() => {
  React.useState = jest.requireActual('react').useState;
  React.useEffect = jest.requireActual('react').useEffect;
});
beforeEach(() => {
  jest.clearAllMocks();
  (loadGoogleProfile as jest.Mock).mockResolvedValue(profile);
  (subscribeGoogleAccount as jest.Mock).mockReturnValue(unsubscribe);
});
it('restores the encrypted profile and signs out without retaining it in the UI', async () => {
  const screen = start();
  await waitFor(() => expect(account.profile).toEqual(profile));
  await act(async () => {
    expect(await account.signOut()).toBe(true);
  });
  expect(signOutGoogleAccount).toHaveBeenCalledWith('wallet-key');
  expect(account.profile).toBeNull();
  screen.unmount();
  expect(unsubscribe).toHaveBeenCalled();
});
it('prevents concurrent sign-in and reports cancellation', async () => {
  (signInGoogleAccount as jest.Mock).mockRejectedValue({
    code: 'SIGN_IN_CANCELLED',
  });
  start();
  await waitFor(() => expect(account.profile).toEqual(profile));
  await act(async () => {
    const first = account.signIn();
    expect(await account.signIn()).toBe(false);
    expect(await first).toBe(false);
  });
  expect(signInGoogleAccount).toHaveBeenCalledTimes(1);
  expect(account.error).toBe('cancelled');
  expect(account.busy).toBe(false);
});
