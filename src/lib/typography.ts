import { Platform, type TextStyle } from 'react-native';

// The app uses Carlito everywhere, from the files in public/fonts.
// On web, typography.css registers both weights under one "Carlito" family and the browser picks by fontWeight.
// On iPhone, each weight is loaded as its own family name in useInterfaceFonts.ts.
const isWeb = Platform.OS === 'web';

export const typography = {
  regular: {
    fontFamily: isWeb ? 'Carlito, sans-serif' : 'Carlito',
  },
  bold: {
    fontFamily: isWeb ? 'Carlito, sans-serif' : 'CarlitoBold',
    fontWeight: isWeb ? '700' : undefined,
  },
} satisfies Record<string, TextStyle>;
