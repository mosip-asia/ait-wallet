import React from 'react';
import {fireEvent, render, waitFor} from '@testing-library/react-native';
import Share from 'react-native-share';
import {AitCredentialCard} from './AitCredentialCard';
import {VCProcessor} from '../../components/VC/common/VCProcessor';
import {SANDBOX_CSP} from '../features/credential-render/renderHtml';
import type {VCMetadata} from '../../shared/VCMetadata';

jest.mock('react', () => jest.requireActual('react'));
jest.mock('react-native-webview', () => {
  const mockReact = jest.requireActual('react');
  const {View} = jest.requireActual('react-native');
  return {
    WebView: (props: Record<string, unknown>) =>
      mockReact.createElement(View, props),
  };
});
jest.mock('react-i18next', () => ({
  useTranslation: () => ({t: (key: string) => key}),
}));
jest.mock('react-native-share', () => ({
  __esModule: true,
  default: {open: jest.fn().mockResolvedValue({success: true})},
}));
const mockPayload = {
  credentialSubject: {name: 'Demo Student', identifier: 'S123'},
  issuer: {name: 'AIT'},
  issuanceDate: '2026-01-01',
  id: 'urn:credential:123',
};
const mockController = {credential: {credential: mockPayload}};
jest.mock('../../components/VC/VCItemController', () => ({
  useVcItemController: () => mockController,
}));
jest.mock('../../components/VC/common/VCProcessor', () => ({
  VCProcessor: {processForRendering: jest.fn(async () => mockPayload)},
}));

const globalScope = globalThis as unknown as {fetch?: unknown};

describe('AIT credential card', () => {
  beforeAll(() => {
    React.useState = jest.requireActual('react').useState;
    React.useEffect = jest.requireActual('react').useEffect;
  });

  afterEach(() => {
    jest.clearAllMocks();
    delete globalScope.fetch;
  });

  const metadata = {
    credentialType: 'Student ID',
    format: 'ldp_vc',
    issuer: 'AIT',
  } as VCMetadata;

  it('shows a full summary and opens and closes more details', async () => {
    const screen = render(
      <AitCredentialCard vcMetadata={metadata} onPress={jest.fn()} />,
    );
    await waitFor(() => expect(screen.getByText('Demo Student')).toBeTruthy());
    fireEvent.press(screen.getByTestId('viewDashboardCredential'));
    expect(screen.getByText('moreDetails')).toBeTruthy();
    expect(screen.getByText('urn:credential:123')).toBeTruthy();
    fireEvent.press(screen.getByText('‹ backToDashboard'));
    expect(screen.queryByText('moreDetails')).toBeNull();
  });

  it('exports the original signed payload through the native save sheet', async () => {
    const screen = render(
      <AitCredentialCard vcMetadata={metadata} onPress={jest.fn()} />,
    );
    await waitFor(() => expect(screen.getByText('Demo Student')).toBeTruthy());
    fireEvent.press(screen.getByTestId('downloadDashboardCredential'));
    await waitFor(() => expect(Share.open).toHaveBeenCalled());
    const options = (Share.open as jest.Mock).mock.calls[0][0];
    expect(
      JSON.parse(
        Buffer.from(options.url.split(',')[1], 'base64').toString('utf8'),
      ),
    ).toEqual(mockPayload);
  });

  it('renders an HTML template in a hardened WebView when renderMethod is present', async () => {
    const templatedPayload = {
      ...mockPayload,
      renderMethod: {
        type: 'TemplateRenderMethod',
        template: {
          id: 'https://issuer.example/card.html',
          mediaType: 'text/html',
        },
      },
    };
    jest
      .mocked(VCProcessor.processForRendering)
      .mockResolvedValueOnce(templatedPayload);
    globalScope.fetch = jest.fn(async () => ({
      ok: true,
      text: async () => '<div>{{credentialSubject.name}}</div>',
    }));

    const screen = render(
      <AitCredentialCard vcMetadata={metadata} onPress={jest.fn()} />,
    );
    const webView = await waitFor(() =>
      screen.getByTestId('credentialTemplateWebView'),
    );

    expect(webView.props.source).toEqual({
      html: `<meta http-equiv="Content-Security-Policy" content="${SANDBOX_CSP}"><div>Demo Student</div>`,
    });
    expect(webView.props.originWhitelist).toEqual(['*']);
    expect(webView.props.javaScriptEnabled).toBe(false);
    expect(webView.props.allowFileAccess).toBe(false);
    expect(webView.props.allowFileAccessFromFileURLs).toBe(false);
    expect(webView.props.allowUniversalAccessFromFileURLs).toBe(false);
    expect(webView.props.setSupportMultipleWindows).toBe(false);
    expect(webView.props.mixedContentMode).toBe('never');
    expect(webView.props.onShouldStartLoadWithRequest({url: 'about:blank'})).toBe(
      true,
    );
    expect(
      webView.props.onShouldStartLoadWithRequest({url: 'https://evil.example'}),
    ).toBe(false);
    expect(
      webView.props.onShouldStartLoadWithRequest({url: 'mailto:a@example.com'}),
    ).toBe(false);
    expect(
      webView.props.onShouldStartLoadWithRequest({url: 'tel:+1234567890'}),
    ).toBe(false);
  });

  it('falls back to native card fields when template download fails', async () => {
    const templatedPayload = {
      ...mockPayload,
      renderMethod: {
        type: 'TemplateRenderMethod',
        template: {
          id: 'https://issuer.example/missing.html',
          mediaType: 'text/html',
        },
      },
    };
    jest
      .mocked(VCProcessor.processForRendering)
      .mockResolvedValueOnce(templatedPayload);
    globalScope.fetch = jest.fn(async () => ({
      ok: false,
      text: async () => '',
    }));

    const screen = render(
      <AitCredentialCard vcMetadata={metadata} onPress={jest.fn()} />,
    );
    await waitFor(() => expect(screen.getByText('Demo Student')).toBeTruthy());
    expect(screen.queryByTestId('credentialTemplateWebView')).toBeNull();
  });
});
