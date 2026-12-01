import React from 'react';
import {render, fireEvent} from '@testing-library/react-native';
import {View} from 'react-native';

jest.mock('@react-navigation/native', () => ({
  ...jest.requireActual('@react-navigation/native'),
  useIsFocused: () => true,
}));

jest.mock('react-native-copilot', () => ({
  useCopilot: () => ({start: jest.fn()}),
  CopilotProvider: ({children}: {children: React.ReactNode}) => children,
  CopilotStep: ({children}: {children: React.ReactNode}) => children,
}));

jest.mock('../../shared/constants', () => ({
  GET_INDIVIDUAL_ID: jest.fn(),
  isIOS: () => false,
  isAndroid: () => true,
}));

jest.mock('../../ait/components/AitCredentialCard', () => ({
  AitCredentialCard: () => {
    return <View testID="vcItemContainer" />;
  },
}));

jest.mock('./MyVcs/AddVcModal', () => ({
  AddVcModal: () => <View testID="addVcModal" />,
}));

jest.mock('./MyVcs/GetVcModal', () => ({
  GetVcModal: () => <View testID="getVcModal" />,
}));

jest.mock('../../components/MessageOverlay', () => ({
  MessageOverlay: ({
    isVisible,
    testID,
    title,
  }: {
    isVisible: boolean;
    testID?: string;
    title: string;
  }) => (isVisible ? <View testID={testID || title} /> : null),
  ErrorMessageOverlay: () => null,
}));

jest.mock('../../components/BannerNotification', () => ({
  BannerNotification: () => <View testID="downloadNotification" />,
  BannerStatusType: {SUCCESS: 'success'},
}));

jest.mock('../../components/ui/Error', () => ({
  ErrorView: ({testID}: {testID: string}) => <View testID={testID} />,
}));

jest.mock('../../components/ui/svg', () => ({
  SvgImage: {
    DigitalIdentity: () => 'DigitalIdentity',
    PermissionDenied: () => 'PermissionDenied',
    NoInternetConnection: () => 'NoInternetConnection',
  },
}));

jest.mock('../../components/ui/SearchBar', () => ({
  SearchBar: () => null,
}));

jest.mock('../../shared/commonUtil', () => {
  const fn = jest.fn(() => ({}));
  fn.isTranslationKeyFound = () => false;
  return {__esModule: true, default: fn, isTranslationKeyFound: () => false};
});

jest.mock('../../shared/Utils', () => ({
  getVCsOrderedByPinStatus: (vcs: unknown[]) => vcs || [],
}));

jest.mock('../../shared/telemetry/TelemetryUtils', () => ({
  getErrorEventData: jest.fn(),
  sendErrorEvent: jest.fn(),
}));

jest.mock('../../shared/telemetry/TelemetryConstants', () => ({
  TelemetryConstants: {
    FlowType: {appOnboarding: 'appOnboarding', appLogin: 'appLogin'},
    ErrorId: {doesNotExist: 'doesNotExist', vcsAreTampered: 'vcsAreTampered'},
    ErrorMessage: {
      hardwareKeyStore: 'hardwareKeyStore',
      vcsAreTampered: 'vcsAreTampered',
    },
  },
}));

jest.mock('../../shared/VCMetadata', () => ({
  VCMetadata: {fromVC: (v: unknown) => v},
}));

import {MyVcsTab} from './MyVcsTab';
import type {HomeScreenTabProps} from './HomeScreen';

const defaultControllerValues = {
  vcMetadatas: [],
  vcData: {},
  isRefreshingVcs: false,
  isRequestSuccessful: false,
  showHardwareKeystoreNotExistsAlert: false,
  isBindingError: false,
  walletBindingError: '',
  isTampered: false,
  downloadFailedVcs: [],
  verificationErrorMessage: '',
  isNetworkOff: false,
  AddVcModalService: null,
  GetVcModalService: null,
  inProgressVcDownloads: new Set(),
  areAllVcsLoaded: true,
  isInitialDownloading: false,
  isOnboarding: false,
  reverificationSuccess: {status: false, vcKey: ''},
  reverificationfailure: {status: false, vcKey: ''},
  DISMISS: jest.fn(),
  GET_VC: jest.fn(),
  REFRESH: jest.fn(),
  VIEW_VC: jest.fn(),
  ACCEPT_HARDWARE_SUPPORT_NOT_EXISTS: jest.fn(),
  REMOVE_TAMPERED_VCS: jest.fn(),
  DELETE_VC: jest.fn(),
  RESET_VERIFY_ERROR: jest.fn(),
  TRY_AGAIN: jest.fn(),
  RESET_STORE_VC_ITEM_STATUS: jest.fn(),
  RESET_IN_PROGRESS_VCS_DOWNLOADED: jest.fn(),
  SET_STORE_VC_ITEM_STATUS: jest.fn(),
  SET_TOUR_GUIDE: jest.fn(),
  RESET_HIGHLIGHT: jest.fn(),
};

let mockControllerOverrides: Record<string, unknown> = {};

jest.mock('./MyVcsTabController', () => ({
  useMyVcsTab: () => ({
    ...defaultControllerValues,
    ...mockControllerOverrides,
  }),
}));

describe('MyVcsTab', () => {
  const defaultProps = {
    isVisible: true,
    isViewingVc: false,
  } as HomeScreenTabProps;

  beforeEach(() => {
    mockControllerOverrides = {};
    jest.clearAllMocks();
  });

  it('should render empty state with no VCs', () => {
    const screen = render(<MyVcsTab {...defaultProps} />);
    expect(screen.getByTestId('addStudentId')).toBeTruthy();
  });

  it('opens the issuer flow from the empty student card', () => {
    const onAddCredential = jest.fn();
    const screen = render(
      <MyVcsTab {...defaultProps} onAddCredential={onAddCredential} />,
    );
    fireEvent.press(screen.getByTestId('addStudentId'));
    expect(onAddCredential).toHaveBeenCalledTimes(1);
  });

  it('should render when not visible', () => {
    const screen = render(<MyVcsTab {...defaultProps} isVisible={false} />);
    expect(screen.queryByRole('button', {name: 'addStudentId'})).toBeNull();
  });

  it('should render one student card when vcMetadatas has student IDs', () => {
    const vcMeta1 = {
      getVcKey: () => 'vc1',
      isPinned: false,
      credentialType: 'Student ID',
    };
    const vcMeta2 = {
      getVcKey: () => 'vc2',
      isPinned: true,
      credentialType: 'Student ID copy',
    };
    mockControllerOverrides = {
      vcMetadatas: [vcMeta1, vcMeta2],
      vcData: {
        vc1: {
          vcMetadata: {credentialType: 'NationalID'},
          verifiableCredential: {credentialSubject: {name: 'Alice'}},
        },
        vc2: {
          vcMetadata: {credentialType: 'DrivingLicense'},
          verifiableCredential: {credentialSubject: {name: 'Bob'}},
        },
      },
    };
    const {getAllByTestId} = render(<MyVcsTab {...defaultProps} />);
    expect(getAllByTestId('vcItemContainer').length).toBe(1);
  });

  it('should render isRequestSuccessful banner', () => {
    mockControllerOverrides = {isRequestSuccessful: true};
    const screen = render(<MyVcsTab {...defaultProps} />);
    expect(screen.getByTestId('downloadNotification')).toBeTruthy();
  });

  it('should render hardware keystore alert overlay', () => {
    mockControllerOverrides = {showHardwareKeystoreNotExistsAlert: true};
    const screen = render(<MyVcsTab {...defaultProps} />);
    expect(screen.getByTestId('keyStoreNotExists')).toBeTruthy();
  });

  it('should render binding error overlay', () => {
    mockControllerOverrides = {
      isBindingError: true,
      walletBindingError: 'binding failed',
    };
    const screen = render(<MyVcsTab {...defaultProps} />);
    expect(screen.getByTestId('binding failed')).toBeTruthy();
  });

  it('should render tampered VCs overlay', () => {
    mockControllerOverrides = {isTampered: true};
    const screen = render(<MyVcsTab {...defaultProps} />);
    expect(screen.getByTestId('errors.vcIsTampered.title')).toBeTruthy();
  });

  it('should render download failed VCs error', () => {
    mockControllerOverrides = {
      downloadFailedVcs: [{idType: 'UIN', displayId: '12345'}],
    };
    const screen = render(<MyVcsTab {...defaultProps} />);
    expect(
      screen.getByTestId('errors.downloadLimitExpires.title'),
    ).toBeTruthy();
  });

  it('should render verification error overlay', () => {
    mockControllerOverrides = {verificationErrorMessage: 'ERR_GENERIC'};
    const screen = render(<MyVcsTab {...defaultProps} />);
    expect(screen.getByTestId('verificationError')).toBeTruthy();
  });

  it('should render network off error', () => {
    mockControllerOverrides = {isNetworkOff: true};
    const screen = render(<MyVcsTab {...defaultProps} />);
    expect(screen.getByTestId('networkOffError')).toBeTruthy();
  });

  it('should render with inProgressVcDownloads', () => {
    const vcMeta = {
      getVcKey: () => 'vc1',
      isPinned: false,
      credentialType: 'Student ID',
    };
    mockControllerOverrides = {
      vcMetadatas: [vcMeta],
      vcData: {vc1: null},
      inProgressVcDownloads: new Set(['vc1']),
      areAllVcsLoaded: false,
    };
    const {getAllByTestId} = render(<MyVcsTab {...defaultProps} />);
    expect(getAllByTestId('vcItemContainer').length).toBe(1);
  });

  it('should render AddVcModal when AddVcModalService is set', () => {
    mockControllerOverrides = {AddVcModalService: {}};
    const screen = render(<MyVcsTab {...defaultProps} />);
    expect(screen.getByTestId('addVcModal')).toBeTruthy();
  });

  it('should render GetVcModal when GetVcModalService is set', () => {
    mockControllerOverrides = {GetVcModalService: {}};
    const screen = render(<MyVcsTab {...defaultProps} />);
    expect(screen.getByTestId('getVcModal')).toBeTruthy();
  });
});
