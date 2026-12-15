import React from 'react';
import {fireEvent, render, waitFor} from '@testing-library/react-native';
import {useGoogleAccount} from '../../integrations/google/useGoogleAccount';
import {PhoneEntryScreen} from './PhoneEntryScreen';
import {OtpScreen} from './OtpScreen';
import {AitPinScreen} from './AitPinScreen';

jest.mock(
  'react-native/Libraries/Components/StatusBar/StatusBar',
  () => 'StatusBar',
);
jest.mock('react', () => jest.requireActual('react'));
jest.mock('react-i18next', () => ({
  useTranslation: () => ({t: (key: string) => key}),
}));
jest.mock('./onboardingController', () => ({
  useOnboarding: () => ({
    beginSetup: jest.fn(),
    commitPasscode: mockCommitPasscode,
  }),
}));
jest.mock('../../integrations/google/useGoogleAccount', () => ({
  useGoogleAccount: jest.fn(),
}));
const signIn = jest.fn();
const mockCommitPasscode = jest.fn();
beforeAll(() => {
  React.useState = jest.requireActual('react').useState;
  React.useEffect = jest.requireActual('react').useEffect;
});

describe('Onboarding keyboard flow', () => {
  it('focuses the phone field and submits a valid number from the keyboard', () => {
    const navigate = jest.fn();
    const screen = render(
      <PhoneEntryScreen navigation={{navigate} as never} route={{} as never} />,
    );
    const phone = screen.getByTestId('phoneInput');
    expect(phone.props.autoFocus).toBe(true);
    fireEvent(phone, 'submitEditing');
    expect(navigate).not.toHaveBeenCalled();
    fireEvent.changeText(phone, '812345678');
    fireEvent(phone, 'submitEditing');
    expect(navigate).toHaveBeenCalledWith('Otp', {phone: '+66 812345678'});
  });

  it('advances when the sixth OTP digit is entered', () => {
    const navigate = jest.fn();
    const screen = render(
      <OtpScreen navigation={{navigate} as never} route={{} as never} />,
    );
    const otp = screen.getByTestId('otpInput');
    fireEvent.changeText(otp, '12345');
    expect(navigate).not.toHaveBeenCalled();
    fireEvent.changeText(otp, '123456');
    expect(navigate).toHaveBeenCalledTimes(1);
    expect(navigate).toHaveBeenCalledWith('Terms');
  });

  it('reuses the focused input for PIN confirmation and saves a match', async () => {
    mockCommitPasscode.mockResolvedValueOnce(undefined);
    const replace = jest.fn();
    const screen = render(
      <AitPinScreen navigation={{replace} as never} route={{} as never} />,
    );
    const input = screen.getByTestId('pinEnter');
    fireEvent.changeText(input, '123456');
    const confirmation = screen.getByTestId('pinConfirm');
    expect(confirmation).toBe(input);
    expect(confirmation.props.value).toBe('');
    fireEvent.changeText(confirmation, '123456');
    await waitFor(() => expect(replace).toHaveBeenCalledWith('Congratulations'));
    expect(mockCommitPasscode).toHaveBeenCalledTimes(1);
    expect(mockCommitPasscode).toHaveBeenCalledWith('123456');
  });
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
