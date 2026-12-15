import {getFocusedRouteNameFromRoute} from '@react-navigation/native';
import {createNativeStackNavigator} from '@react-navigation/native-stack';
import React from 'react';
import {useTranslation} from 'react-i18next';
import {Header} from '../components/ui/Header';
import {Theme} from '../components/ui/styleUtils';
import {RootRouteProps} from '../routes';
import {HomeScreen} from './Home/HomeScreen';
import {IssuersScreen} from './Issuers/IssuersScreen';

const {Navigator, Screen} = createNativeStackNavigator();

export const HomeScreenLayout: React.FC<RootRouteProps> = props => {
  const {t} = useTranslation();

  React.useLayoutEffect(() => {
    const routeName = getFocusedRouteNameFromRoute(props.route);
    props.navigation.setOptions({
      tabBarStyle:
        routeName === 'IssuersScreen' ? {display: 'none'} : undefined,
    });
  }, [props.navigation, props.route]);

  return (
    <Navigator>
      <Screen
        name="HomeScreen"
        component={HomeScreen}
        options={{
          title: 'AIT Wallet',
          headerTitleAlign: 'left',
          headerTitleStyle: Theme.Styles.TabHeaderTitleStyle,
          headerBackVisible: false,
          headerShadowVisible: false,
        }}
      />
      <Screen
        name="IssuersScreen"
        component={IssuersScreen}
        options={{
          header: headerProps => (
            <Header
              goBack={headerProps.navigation.goBack}
              title={t('IssuersScreen:title')}
              testID="issuersScreenHeader"
            />
          ),
        }}
      />
    </Navigator>
  );
};
