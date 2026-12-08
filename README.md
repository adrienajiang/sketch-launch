# Sketch Launch

Sketch Launch opens applications from custom taught gestures drawn with one finger. 

## Features

### Draw to Launch
Draw a saved gesture on the canvas and Sketch Launch launches the application.

### Custom Gestures
Choose your own custom gestures to launch applications. Draw a gesture three times while creating or editing a shortcut to create your own custom gesture. Drawing samples that do not match each other or look too much like another saved gesture are instantly rejected with an explanation.

### Choose Destination
Pick from a list of preset applications (e.g., Spotify, YouTube, TikTok), enter your own link or run a shortcut from the Apple Shortcuts application.

### Manage Shortcuts
Search, edit, rename, redraw, open or delete shortcuts.

### Manuals
Every screen has a help button with instructions.

## Setup and Installation

### Requirements
- [Node.js](https://nodejs.org/) 22.13 or newer, which includes `npm`.
- [Git](https://git-scm.com/).
- Expo Go app from the App Store if running on iPhone.

### Install
1. Clone the repository and open the project folder:

   ```sh
   git clone https://github.com/adrienajiang/sketch-launch.git
   cd sketch-launch
   ```
2. Install the dependencies:

   ```sh
   npm ci
   ```

### Web Browser
```sh
npm run web
```
The app opens at `http://localhost:8081`. Navigate to that address in your browser.

### iPhone
1. Connect your iPhone and computer to the same Wi-Fi network.
2. Start the development server:

   ```sh
   npm start
   ```
3. Open the iPhone Camera app and scan the QR code shown in the terminal. Tap the banner that appear and the app opens in Expo Go.

## Code Structure
Sketch Launch is written in TypeScript with React Native and Expo. 

The code is split into three layers:
- Screens (`src/app/`) show the interface and handle user actions.
- Components (`src/components/`) are reusable pieces of interface such as the drawing canvas, shared buttons, messages and page layout.
- Library modules (`src/lib/`) hold the logic used in gesture recognition, destinations, storage and help text.

```
sketch-launch/
├── app.json                
├── package.json      
├── assets/                  
├── public/fonts/           
└── src/
    ├── app/               
    │   ├── _layout.tsx
    │   ├── index.tsx
    │   └── shortcuts.tsx
    ├── components/
    │   ├── GestureCanvas.tsx
    │   └── ui.tsx
    ├── lib/
    │   ├── recognition.ts
    │   ├── targets.ts
    │   ├── data.tsx
    │   ├── hints.ts
    │   ├── tabs.ts
    │   ├── typography.ts, typography.css
    │   └── useInterfaceFonts.ts, useInterfaceFonts.web.ts
    └── types/
        └── gesture.ts
```

### Screens: `src/app/`

| File | Purpose |
| --- | --- |
| `_layout.tsx` | App root. Loads the font, provides saved data and builds the tab bar. |
| `index.tsx` | Home tab. Draw a gesture on the canvas to open its destination. |
| `shortcuts.tsx` | Shortcuts tab. Lists, creates, edits and deletes shortcuts. |

### Components: `src/components/`

| File | Purpose |
| --- | --- |
| `GestureCanvas.tsx` | Records and draws a one-finger stroke. |
| `ui.tsx` | Shared page layout, buttons, icons, colors and styles. |

### Library Modules: `src/lib/`

| File | Purpose |
| --- | --- |
| `recognition.ts` | Compares a drawn gesture with saved ones to find a match. |
| `targets.ts` | Preset apps, link checks and opening destinations. |
| `data.tsx` | Loads and saves shortcuts on the device. |
| `hints.ts` | Help text for each screen. |
| `tabs.ts` | Tab names, order and icons. |
| `typography.ts`, `typography.css`, `useInterfaceFonts.ts`, `useInterfaceFonts.web.ts` | Load the Carlito font on iPhone and web. |

### Types: `src/types/`

| File | Purpose |
| --- | --- |
| `gesture.ts` | Data types for a drawn point and stroke. |

### Data Flow

**Drawing to Launch**
1. `GestureCanvas` records the stroke and passes its points to `index.tsx`.
2. `index.tsx` calls `normalize()` and then `matchGesture()` from `recognition.ts`, using the shortcuts from `useData()`.
3. On a match, it calls `launchTarget()` from `targets.ts`, which asks the operating system to open the link.
4. `Status` shows the result: opening, no match, ambiguous match, or failure.

**Creating Shortcut**
1. On the details step, `shortcuts.tsx` collects the name and destination. Tapping the Draw box switches to the draw step.
2. Each sample from `GestureCanvas` goes through `normalize()` and `validateSample()`. Accepted samples are kept as a draft until you tap Done.
3. Create Shortcut calls `update()` in `data.tsx`, which saves the shortcut to the device.

**Saved Data**

Everything is stored as one JSON value under the key `sketch-launch/v1`:
```ts
{
  version: 1,
  shortcuts: [
    {
      id: string,
      name: string,
      target: { label: string, value: string },
      samples: Template[],                       
    },
  ],
}
```
iPhone stores with `expo-sqlite` and web uses browser's 'localStorage'.

## How to Use

### Add a Shortcut
1. Open the Shortcuts tab and tap +.
2. Optionally, give the gesture a name.
3. Under Destination, choose one:
   - Presets: Pick a preset app from the list.
   - Link: Enter a name and a URL.
   - Apple (iPhone only): Enter the exact name of a shortcut from the Apple Shortcuts app. To open any app, create a shortcut there with the Open App action.
4. Tap the Draw box and draw the same gesture three times, in one continuous stroke each time. Tap Done.
5. Tap Create Shortcut to create your shortcut.

### Open a Destination
- Draw the shape on the Sketch Launch tab or
- Tap the shortcut in Shortcuts and tap Open.

### Edit
1. Tap a shortcut to change its name or destination.
2. Tap its gesture preview to redraw it.
3. Tap Save to save your changes.

### Delete
- Tap Delete on the Edit Shortcut page or 
- Tap Select on the Shortcuts tab to delete several at once.

## Credits
The interface uses [Carlito](https://fonts.google.com/specimen/Carlito), licensed under the SIL Open Font License (see `public/fonts/OFL.txt`).
