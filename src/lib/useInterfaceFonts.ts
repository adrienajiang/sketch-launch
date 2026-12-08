import { useFonts } from 'expo-font';

export function useInterfaceFonts() {
  const [loaded, error] = useFonts({
    Carlito: require('../../public/fonts/Carlito-Regular.ttf'),
    CarlitoBold: require('../../public/fonts/Carlito-Bold.ttf'),
  });

  return loaded || !!error;
}
