import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';

// Expo Router wraps every route in this root layout.
// Sets up screen navigation, hides default header and makes phone's status bar icons dark!
export default function RootLayout() {
  return (
    <>
      <StatusBar style="dark" />
      <Stack screenOptions={{ headerShown: false }} />
    </>
  );
}
