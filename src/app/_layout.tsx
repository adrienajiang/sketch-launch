import { Tabs } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { StyleSheet, View } from 'react-native';
import Svg, { Path } from 'react-native-svg';

import { palette, Status } from '../components/ui';
import { DataProvider } from '../lib/data';
import { useInterfaceFonts } from '../lib/useInterfaceFonts';
import { tabs } from '../lib/tabs';
import { typography } from '../lib/typography';

export default function RootLayout() {
  const fontsReady = useInterfaceFonts();

  if (!fontsReady) return (
    <View style={styles.loading}>
      <Status message="Loading Sketch Launch…" />
    </View>
  );

  return (
    <DataProvider>
      <StatusBar style="dark" />
      <Tabs backBehavior="history" screenOptions={{
        headerShown: false,
        animation: 'shift',
        tabBarHideOnKeyboard: true,
        tabBarActiveTintColor: palette.ink,
        tabBarInactiveTintColor: palette.muted,
        tabBarLabelStyle: styles.tabLabel,
        tabBarStyle: styles.tabBar,
      }}>
        {tabs.map(({ name, label, icon, fill }) => (
          <Tabs.Screen key={name} name={name} options={{
            title: label,
            tabBarIcon: ({ color, focused }) => (
              <Svg width={22} height={22} viewBox="0 0 24 24">
                {focused && <Path d={fill ?? icon} fill={color} />}
                <Path d={icon} fill="none" stroke={color} strokeWidth={1.7} strokeLinecap="round" strokeLinejoin="round" />
              </Svg>
            ),
          }} />
        ))}
      </Tabs>
    </DataProvider>
  );
}

const styles = StyleSheet.create({
  tabBar: { backgroundColor: palette.surface, borderTopColor: palette.line },
  tabLabel: { ...typography.bold, fontSize: 12 },
  loading: { flex: 1, backgroundColor: palette.background, alignItems: 'center', justifyContent: 'center' },
});
