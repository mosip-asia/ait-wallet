import React from 'react';
import {fireEvent, render} from '@testing-library/react-native';

jest.mock('react-i18next', () => ({
  useTranslation: () => ({
    t: (key: string) => require('../locales/en.json').WelcomeScreen[key],
  }),
}));
jest.mock('../components/ui', () => ({
  Button: ({title, onPress, testID}: any) => {
    const RN = require('react-native');
    return (
      <RN.Pressable onPress={onPress} testID={testID}>
        <RN.Text>{title}</RN.Text>
      </RN.Pressable>
    );
  },
}));
const mockUnlockPage = jest.fn();
jest.mock('./WelcomeScreenController', () => ({
  useWelcomeScreen: jest.fn(() => ({
    unlockPage: mockUnlockPage,
  })),
}));

import {WelcomeScreen} from './WelcomeScreen';

describe('WelcomeScreen', () => {
  const props: any = {
    navigation: {reset: jest.fn(), navigate: jest.fn()},
    route: {params: {}},
  };

  it('welcomes the user and opens the existing unlock flow', () => {
    const {getByRole, getByTestId} = render(<WelcomeScreen {...props} />);
    expect(getByRole('header', {name: 'Welcome to AIT Wallet'})).toBeTruthy();
    fireEvent.press(getByTestId('unlockApplication'));
    expect(mockUnlockPage).toHaveBeenCalledTimes(1);
  });
});
