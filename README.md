# Binder League (mobile)

The Expo app for Binder League: scan your sports cards, get player ratings for each one, keep them in a binder, and play 1v1 Draft Duels against the Binder Bot or a friend.

It talks to the Binder League API (`binderleague-api`).

## Screens

- **Sign in / register**: email and password, Sign in with Apple (iOS), Google (when its client IDs are set).
- **Binder**: every card you own, filter by NFL / NBA / Other, sort by newest, best or name. Cards from other leagues show "Game mode not supported yet".
- **Scan**: take or pick a photo of the card front. The API reads it with Claude, finds the card's corners, and straightens it. If it isn't sure, the review screen asks for a photo of the back.
- **Check the details**: fix anything it got wrong (player, year, brand, set, card number, parallel, serial number, rookie, auto, patch, league), adjust the crop, then add it.
- **Reveal**: the card flips in with a shine and its overall and position ratings count up.
- **Card**: ratings, scouting note, the cleaned card, your original photo and the back, adjust crop, remove.
- **Play**: Draft Duel list and new game (NFL or NBA, Binder Bot easy/normal/hard or a friend).
- **Game**: accept an invite, bring your cards, snake draft five, then the final score, by quarter, MVP, recap, key plays and box score.
- **You**: add friends by username, requests, sign out, delete account.

## Run it

```bash
npm install
cp .env.example .env      # set EXPO_PUBLIC_API_URL
npx expo start
```

Expo Go works for everything except Google sign-in. Google needs a development build:

```bash
npx eas build --profile development --platform ios   # or android
```

To point at an API on your computer from a phone, use your computer's LAN address, e.g. `EXPO_PUBLIC_API_URL=http://192.168.1.20:8080`.

## Settings

| Variable | What it is |
| --- | --- |
| `EXPO_PUBLIC_API_URL` | The API's base URL, no trailing slash. |
| `EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID` | Google OAuth **web** client ID. Optional: blank hides the Google button. The API must list the same ID. |
| `EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID` | Google OAuth **iOS** client ID. |
| `GOOGLE_IOS_URL_SCHEME` | The reversed iOS client ID (`com.googleusercontent.apps....`). Needed at build time for Google on iOS. |

`EXPO_PUBLIC_` values are built into the app, so never put a secret in one. For EAS builds, set them as EAS environment variables.

Bundle ID / package is `com.binderleague`. Apple sign-in needs the "Sign in with Apple" capability on that App ID; the API's `SocialAuth__AppleAudiences__0` must match the bundle ID.

## Code map

- `src/app/`: screens (expo-router). `(auth)` is signed-out, `(app)` is signed-in, `(app)/(tabs)` is the tab bar.
- `src/components/`: shared UI, `CardReveal` (the add-card animation), `CornerEditor` (drag-the-corners crop), `CardTile`, `RatingBars`.
- `src/lib/api.ts`: fetch wrapper with token refresh. Tokens live in SecureStore.
- `src/lib/auth.tsx`: sign-in state and providers.

The app icon and splash are Expo's placeholders for now.

## Checks

```bash
npm run typecheck
npx expo export --platform ios   # makes sure the bundle builds
```
