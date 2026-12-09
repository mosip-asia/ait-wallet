import React from 'react';
import {fireEvent, render, waitFor} from '@testing-library/react-native';
import {useGoogleAccount} from '../../integrations/google/useGoogleAccount';
import {PhoneEntryScreen} from './PhoneEntryScreen';

jest.mock(
  'react-native/Libraries/Components/StatusBar/StatusBar',
  () => 'StatusBar',
);
jest.mock('react', () => jest.requireActual('react'));
jest.mock('react-i18next', () => ({
  useTranslation: () => ({t: (key: string) => key}),
}));
jest.mock('./onboardingController', () => ({
  useOnboarding: () => ({beginSetup: jest.fn()}),
}));
jest.mock('../../integrations/google/useGoogleAccount', () => ({
  useGoogleAccount: jest.fn(),
}));
const signIn = jest.fn();
beforeAll(() => {
  React.useState = jest.requireActual('react').useState;
  React.useEffect = jest.requireActual('react').useEffect;
});
beforeEach(() => {
  jest.clearAllMocks();
  (useGoogleAccount as jest.Mock).mockReturnValue({
    signIn,
    busy: false,
    error: '',
    profile: null,
  });
});
describe('Google onboarding step', () => {
  it('continues to Terms after successful secure sign-in', async () => {
    signIn.mockResolvedValue(true);
    const navigate = jest.fn();
    const screen = render(
      <PhoneEntryScreen navigation={{navigate} as never} route={{} as never} />,
    );
    fireEvent.press(screen.getByTestId('continueGoogle'));
    await waitFor(() => expect(navigate).toHaveBeenCalledWith('Terms'));
  });
  it('stays on onboarding and shows the error when sign-in was cancelled', async () => {
    signIn.mockResolvedValue(false);
    (useGoogleAccount as jest.Mock).mockReturnValue({
      signIn,
      busy: false,
      error: 'cancelled',
      profile: null,
    });
    const navigate = jest.fn();
    const screen = render(
      <PhoneEntryScreen navigation={{navigate} as never} route={{} as never} />,
    );
    fireEvent.press(screen.getByTestId('continueGoogle'));
    await waitFor(() => expect(signIn).toHaveBeenCalled());
    expect(navigate).not.toHaveBeenCalled();
    expect(screen.getByText('errors.cancelled')).toBeTruthy();
  });
});
