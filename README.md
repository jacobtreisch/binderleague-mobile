# Binder League (mobile)

The Expo app for Binder League: scan your sports cards, get player ratings for each one, keep them in a binder, and play 1v1 games against the Binder Bot or a friend, either with your saved lineup or as a Draft Duel.

It talks to the Binder League API (`binderleague-api`).

## Screens

- **Sign in / register**: email and password, or Sign in with Apple (iOS). **Forgot password** emails a 6-digit code to set a new one.
- **Binder**: every card you own, filter by NFL / NBA / Other, sort by newest, best or name. Cards from other leagues show "Game mode not supported yet".
- **Scan**: take or pick a photo of the card front. The API reads it with Claude, finds the card's corners, and straightens it. If it isn't sure, the review screen asks for a photo of the back.
- **Check the details**: fix anything it got wrong (player, year, brand, set, card number, parallel, serial number, rookie, auto, patch, league), adjust the crop, then add it.
- **Reveal**: the card flips in with a shine and its overall and position ratings count up, then the XP it earned (and a level-up, if it crossed one).
- **Card**: ratings, scouting note, the cleaned card, your original photo and the back, adjust crop, remove.
- **Play**: your NFL and NBA lineups, your games, and new game: Lineup game or Draft Duel, NFL or NBA, Binder Bot easy/normal/hard or a friend.
- **Lineup**: one saved team per league. A card in each spot (NFL: QB, RB, Receiver, FLEX, Defense; NBA: PG, SG, SF, PF, C) and up to 5 on the bench. An open spot goes to the best bench card who fits, or a walk-on rated 40. Lineup games need at least 3 of your cards in the lineup.
- **Game**: accept an invite; in a Draft Duel bring your cards and snake draft five; then the final score, XP earned, by quarter, MVP, recap, key plays and box score.
- **You**: your level and XP, add friends by username, requests, sign out, delete account.
- **Tab bar**: the system tab bar (`expo-router/native-tabs`). Liquid Glass on iOS 26 and later, frosted on older iOS, Material on Android. Tab pages use `tab` on `Screen` (or `tabScroll`) so they scroll under it.

## Run it

```bash
npm install
cp .env.example .env      # set EXPO_PUBLIC_API_URL
npx expo start
```

Everything works in Expo Go, Apple sign-in included (the API accepts Expo Go's `host.exp.Exponent` until you take it out of `Apple__ClientIds`). A development build also works:

```bash
npx eas build --profile development --platform ios   # or android
```

To point at an API on your computer from a phone, use your computer's LAN address, e.g. `EXPO_PUBLIC_API_URL=http://192.168.1.20:8080`.

## Settings

Set the same way as Trope Shelf: `app.config.ts` reads env vars into the app's config, and `src/lib/config.ts` reads them back.

| Variable | What it is |
| --- | --- |
| `EXPO_PUBLIC_API_URL` | The API's base URL. Defaults to `https://api.binderleague.com`. A plain `http://` address (for testing) also turns on the iOS and Android settings that allow it. |

`EXPO_PUBLIC_` values are built into the app, so never put a secret in one. For EAS builds, set them as EAS environment variables.

Bundle ID / package is `com.binderleague`. Apple sign-in needs the "Sign in with Apple" capability on that App ID; the API's `Apple__ClientIds` must include the bundle ID (it does by default).

## Code map

- `src/app/`: screens (expo-router). `(auth)` is signed-out, `(app)` is signed-in, `(app)/(tabs)` is the tab bar.
- `src/components/`: shared UI, `CardReveal` (the add-card animation), `CornerEditor` (drag-the-corners crop), `CardTile`, `RatingBars`.
- `src/lib/api.ts`: fetch wrapper with token refresh. Tokens live in SecureStore.
- `src/lib/auth.tsx`: sign-in state, Apple sign-in and password reset.
- `src/lib/config.ts`: settings from `app.config.ts`.

The app icon and splash are Expo's placeholders for now.

## Checks

```bash
npm run typecheck
npx expo export --platform ios   # makes sure the bundle builds
```
