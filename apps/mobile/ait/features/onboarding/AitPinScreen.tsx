import React, {useEffect, useState} from 'react';
import {ActivityIndicator, StyleSheet, Text, View} from 'react-native';
import {RootRouteProps} from '../../../routes';
import {AitOtpInput, AitScreen} from '../../components';
import {useTheme} from '../../theme';
import {useOnboarding} from './onboardingController';

type Stage = 'enter' | 'confirm';

export const AitPinScreen: React.FC<RootRouteProps> = ({navigation}) => {
  const theme = useTheme();
  const {commitPasscode} = useOnboarding();
  const [stage, setStage] = useState<Stage>('enter');
  const [pin, setPin] = useState('');
  const [confirm, setConfirm] = useState('');
  const [error, setError] = useState('');
  const [isSaving, setIsSaving] = useState(false);

  useEffect(() => {
    let active = true;
    if (stage === 'confirm' && confirm.length === 6) {
      if (confirm === pin) {
        setIsSaving(true);
        commitPasscode(pin)
          .then(() => {
            if (active) navigation.replace('Congratulations');
          })
          .catch(() => {
            if (!active) return;
            setError('Could not save your PIN. Please try again.');
            setPin('');
            setConfirm('');
            setStage('enter');
            setIsSaving(false);
          });
      } else {
        setError('PINs did not match. Please try again.');
        setPin('');
        setConfirm('');
        setStage('enter');
      }
    }
    return () => {
      active = false;
    };
  }, [confirm, pin, stage, commitPasscode, navigation]);

  const isEnter = stage === 'enter';

  return (
    <AitScreen
      avoidKeyboard
      title={isEnter ? 'Create your PIN' : 'Confirm your PIN'}
      subtitle={
        isEnter
          ? 'Set a 6-digit PIN to secure your wallet on this device.'
          : 'Re-enter your PIN to confirm.'
      }>
      <View style={styles.block}>
        {isSaving ? (
          <ActivityIndicator color={theme.colors.primary} />
        ) : (
          <AitOtpInput
            testID={isEnter ? 'pinEnter' : 'pinConfirm'}
            mask
            value={isEnter ? pin : confirm}
            onChangeText={value => {
              setError('');
              if (isEnter) {
                setPin(value);
                if (value.length === 6) setStage('confirm');
              } else {
                setConfirm(value);
              }
            }}
          />
        )}
        {error ? (
          <Text style={[styles.error, {color: theme.colors.danger}]}>
            {error}
          </Text>
        ) : null}
      </View>
    </AitScreen>
  );
};

const styles = StyleSheet.create({
  block: {marginTop: 24},
  error: {textAlign: 'center', fontSize: 13, marginTop: 20, fontWeight: '500'},
});
