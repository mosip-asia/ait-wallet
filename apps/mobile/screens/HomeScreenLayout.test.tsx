import React from 'react';
import {render} from '@testing-library/react-native';
import {useGoogleAccount} from '../ait/integrations/google/useGoogleAccount';

jest.mock('../ait/integrations/google/useGoogleAccount', () => ({
  useGoogleAccount: jest.fn(),
}));

jest.mock('@react-navigation/native', () => ({
  ...jest.requireActual('@react-navigation/native'),
  getFocusedRouteNameFromRoute: jest.fn(() => 'HomeScreen'),
}));

jest.mock('@react-navigation/native-stack', () => ({
  createNativeStackNavigator: () => ({
    Navigator: ({children}: any) => {
      const {View} = require('react-native');
      return <View testID="navigator">{children}</View>;
    },
    Screen: ({name, options}: any) => {
      const {View} = require('react-native');
      return <View testID={`screen-${name}`}>{options.headerRight?.()}</View>;
    },
  }),
}));

jest.mock('../shared/constants', () => ({
  isIOS: () => false,
  isAndroid: () => true,
  INTRO_SLIDER_LOGO_MARGIN: 10,
}));

jest.mock('./Home/HomeScreen', () => ({
  HomeScreen: () => null,
}));

jest.mock('./Issuers/IssuersScreen', () => ({
  IssuersScreen: () => null,
}));

jest.mock('../components/ui/svg', () => ({
  SvgImage: {
    InjiLogo: () => 'InjiLogo',
    InjiSmallLogo: () => 'InjiSmallLogo',
    coloredInfo: () => 'coloredInfo',
  },
}));

jest.mock('../components/HelpScreen', () => ({
  HelpScreen: () => null,
}));

jest.mock('../components/ui/Copilot', () => ({
  Copilot: ({children}: any) => children,
}));

jest.mock('../components/ui/Header', () => ({
  Header: () => null,
}));

jest.mock('../shared/commonUtil', () => jest.fn(() => ({})));

import {HomeScreenLayout} from './HomeScreenLayout';

describe('HomeScreenLayout', () => {
  const mockUseGoogleAccount = useGoogleAccount as jest.Mock;
  const defaultProps = {
    navigation: {
      setOptions: jest.fn(),
      navigate: jest.fn(),
    },
    route: {},
  } as any;

  it('should render home screen layout', () => {
    mockUseGoogleAccount.mockReturnValue({profile: null});
    const {toJSON} = render(<HomeScreenLayout {...defaultProps} />);
    expect(toJSON()).toMatchSnapshot();
  });

  it.each([
    [{name: 'Demo Student', email: 'student@example.org'}, 'Demo Student'],
    [{name: ' ', email: 'student@example.org'}, 'student'],
  ])('labels the profile button from %j', (profile, label) => {
    mockUseGoogleAccount.mockReturnValue({profile});
    const {getByRole} = render(<HomeScreenLayout {...defaultProps} />);
    expect(getByRole('button', {name: label})).toBeTruthy();
  });
});
