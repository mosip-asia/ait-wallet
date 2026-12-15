import React from 'react';
import {useTranslation} from 'react-i18next';
import {SafeAreaView, ScrollView, StyleSheet, Text, View} from 'react-native';
import {Button} from '../components/ui';
import {palette, radius, spacing} from '../ait/theme/tokens';
import {RootRouteProps} from '../routes';
import {useWelcomeScreen} from './WelcomeScreenController';

export const WelcomeScreen: React.FC<RootRouteProps> = props => {
  const {t} = useTranslation('WelcomeScreen');
  const controller = useWelcomeScreen(props);
  return (
    <SafeAreaView style={styles.screen}>
      <ScrollView contentContainerStyle={styles.content}>
        <View style={styles.intro}>
          <View style={styles.accent} />
          <Text accessibilityRole="header" style={styles.title}>
            {t('walletWelcome')}
          </Text>
        </View>
        <View style={styles.actions}>
          <Button
            testID="unlockApplication"
            type="solid"
            title={t('unlockApplication')}
            onPress={controller.unlockPage}
          />
        </View>
      </ScrollView>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  screen: {flex: 1, backgroundColor: palette.surfaceWhite},
  content: {
    flexGrow: 1,
    width: '100%',
    maxWidth: 480,
    alignSelf: 'center',
    padding: spacing.xl,
  },
  intro: {
    flexGrow: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingTop: spacing.xl,
    paddingBottom: spacing.xl + spacing.lg,
  },
  accent: {
    width: spacing.xl,
    height: 3,
    borderRadius: radius.pill,
    backgroundColor: palette.accent,
    marginBottom: spacing.md,
  },
  title: {
    maxWidth: 256,
    color: palette.primaryDark,
    fontSize: 36,
    fontWeight: '700',
    lineHeight: 44,
    textAlign: 'center',
  },
  actions: {alignSelf: 'center', maxWidth: 340, width: '100%'},
});
