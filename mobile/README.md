# News Intelligence: phone app

The same headlines as the website, in an Expo (React Native) app. It reads the JSON files the site publishes and
asks the same free chat endpoint, so it needs no server and no key of its own.

- Language, topic and region filters, and a search that ranks the best matches first
- Saved editions of earlier days
- Ask about a story: the reports, a cross-check, and a chat that reads only those headlines
- Light and dark themes (follows the phone until you choose)

## Run it

```
npm install
npx expo start        # then scan the code with Expo Go, or press w for the browser
npm run check         # type check
```

`EXPO_PUBLIC_SITE` picks the site it reads from. The default is `https://news.rishikas.cv`;
`https://news.nikshith.cv` serves the same data.

## Build an installable Android file

This needs a free Expo account. It was not built for this commit.

```
npx eas-cli@latest build --platform android --profile preview
```

## What was checked

On the web build, in a phone-sized Chrome: loading, the theme switch, search, opening a saved day, changing
language, and a real question answered by the live endpoint. The Android bundle compiles (`npx expo export
--platform android`) and `npx expo-doctor` passes. It has not been run on a physical phone or an emulator:
the machine it was written on has neither Android Studio nor Xcode.
