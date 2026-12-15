import React, {useEffect, useState} from 'react';
import {StyleSheet, Text, View} from 'react-native';
import {RootRouteProps} from '../../../routes';
import {AitButton, AitScreen, AitTextField} from '../../components';
import {useTheme} from '../../theme';
import {spacing} from '../../theme/tokens';
import {useTranslation} from 'react-i18next';
import {useGoogleAccount} from '../../integrations/google/useGoogleAccount';
import {useOnboarding} from './onboardingController';

const BrandMark: React.FC = () => {
  const theme = useTheme();
  return (
    <View style={styles.brand}>
      <View style={[styles.logo, {backgroundColor: theme.colors.primary}]}>
        <Text style={styles.logoText}>AIT</Text>
      </View>
    </View>
  );
};

export const PhoneEntryScreen: React.FC<RootRouteProps> = ({navigation}) => {
  const {beginSetup} = useOnboarding();
  const theme = useTheme();
  const {t} = useTranslation('AitGoogleAuth');
  const account = useGoogleAccount();
  const [phone, setPhone] = useState('');

  // Start the secure passcode-salt generation under the hood while the user
  // moves through the (hardcoded) phone + OTP steps.
  useEffect(() => {
    beginSetup();
  }, []);

  const digits = phone.replace(/\D/g, '');
  const canContinue = digits.length >= 8;
  const continueWithPhone = () => {
    if (canContinue && !account.busy) {
      navigation.navigate('Otp', {phone: `+66 ${phone}`});
    }
  };

  return (
    <AitScreen
      avoidKeyboard
      title="Welcome to AIT Wallet"
      topPadding={spacing.xl + spacing.md}
      subtitle="Your verifiable credentials, secured on your device."
      footer={
        <>
          <AitButton
            testID="continuePhone"
            label="Continue with Phone Number"
            disabled={!canContinue || account.busy}
            onPress={continueWithPhone}
          />
          <AitButton
            testID="continueGoogle"
            label={t('continueGoogle')}
            variant="secondary"
            loading={account.busy}
            onPress={async () => {
              if (await account.signIn()) navigation.navigate('Terms');
            }}
          />
          {!!account.error && (
            <Text
              accessibilityRole="alert"
              style={[styles.error, {color: theme.colors.danger}]}>
              {t(`errors.${account.error}`)}
            </Text>
          )}
          <AitButton label="Recover Account" variant="ghost" disabled />
        </>
      }>
      <BrandMark />
      <AitTextField
        testID="phoneInput"
        label="Phone number"
        prefix="+66"
        placeholder="81 234 5678"
        keyboardType="phone-pad"
        autoFocus
        onSubmitEditing={continueWithPhone}
        value={phone}
        onChangeText={setPhone}
        maxLength={12}
      />
    </AitScreen>
  );
};

const styles = StyleSheet.create({
  error: {fontSize: 13, lineHeight: 19},
  brand: {alignItems: 'center', marginTop: 24, marginBottom: 40},
  logo: {
    width: 84,
    height: 84,
    borderRadius: 24,
    alignItems: 'center',
    justifyContent: 'center',
  },
  logoText: {
    color: '#FFFFFF',
    fontSize: 28,
    fontWeight: '800',
    letterSpacing: 1,
  },
});
