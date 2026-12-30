# Binder League (mobile)

The Expo app for Binder League: scan your sports cards, get player ratings for each one, keep them in a binder, and play 1v1 games against the Binder Bot or a friend, either with your saved lineup or as a Draft Duel.

It talks to the Binder League API (`binderleague-api`).

## Screens

- **Sign in / register**: email and password, or Sign in with Apple (iOS). **Forgot password** emails a 6-digit code to set a new one.
- **Binder**: every card you own and how full the binder is (free binders hold 250), filter by NFL / NBA / MLB / NHL / Other, sort by newest, best or name. Your default lineups for all four leagues sit at the top in a 2 by 2 grid. Cards from other leagues show "Game mode not supported yet".
- **Scan**: in a development or store build on iOS, a live camera outlines the card and takes the photo by itself once the card holds still and is in focus, with a tap you can feel. The shutter, the torch and the photo library still work. The corners it saw go to the API for the crop. In Expo Go and on Android it's the system camera, as before. The API reads the photo with Claude and straightens it; if it isn't sure, the review screen asks for a photo of the back. A full binder shows a note instead.
- **Check the details**: fix anything it got wrong (player, year, brand, set, card number, parallel, serial number, rookie, auto, patch, league), adjust the crop, then add it.
- **Reveal**: the card flips in with a shine and its overall and position ratings count up, then the XP it earned (and a level-up, if it crossed one).
- **Card**: ratings, scouting note, the cleaned card, your original photo and the back, adjust crop, remove.
- **Play**: pick Lineup game or Draft Duel, then NFL, NBA, MLB or NHL, the Binder Bot (easy/normal/hard) or a friend. A lineup game shows your default lineup and its team chemistry, and lets you swap cards for that game only. Your record and your games are below.
- **Lineup**: your default team per league, opened from the Binder. A card in each spot (NFL: QB, RB, Receiver, FLEX, Defense; NBA: PG, SG, SF, PF, C; MLB: Pitcher, Catcher, Infield, Outfield, DH; NHL: Center, Wing, Defense, Skater, Goalie) and up to 5 on the bench. An open spot goes to the best bench card who fits, or a walk-on rated 40. Lineup games need at least 3 of your cards in the lineup. A team chemistry line shows the bonus from cards on the same team or from the same year.
- **Game**: accept an invite; in a Draft Duel bring your cards and snake draft five; then the final score, XP earned, the line score (quarters, innings or periods), MVP, recap, key plays, box score and any trophy it unlocked. While it plays, the scoreboard fits the sport: a clock for football and basketball, innings with outs and the bases for baseball, periods, overtime and a shootout for hockey.
- **You**: a profile card with your picture, name, username, bio and an **Edit profile** button, your level and an XP bar in the theme's colors, your trophy case (the newest trophies and how many you have), add friends by username (with their pictures), requests, the theme picker, sign out, delete account.
- **Edit profile**: change your name, username and a short bio (160 characters), and your picture: take or choose a photo (cropped square), use one of your cards (the API cuts a square from the top middle of the card), or remove it.
- **Themes**: Midnight (navy and gold, the original), Turf (field green and lime), Hardwood (warm brown and orange), Ice (rink slate and cool blue). All dark, all free, saved on the phone. Card tier colors stay the same in every theme.
- **Trophy case**: every trophy, grouped by wins, your cards, your binder and each sport. Locked ones are grey with their challenge (and a progress bar for counts like 25 wins); earned ones are in bronze, silver, gold or platinum with the date.
- **Home Screen widgets (iPhone)**: **Card of the Day** shows one card from your binder each day, the same card all day and a new one at midnight, with its picture, overall, tier, badges (grade, RC, AUTO, PATCH, serial number) and, in the large size, its top five ratings. Small, medium and large. **Your next game** shows, most pressing first: a friend's challenge, your pick in a draft, a finished game you haven't watched yet (no spoiler), a game waiting on a friend, then your last result. While you watch a game the widget shows it live and the score keeps moving with playback. Small and medium. Tapping either opens that card or game.
- **Tab bar**: the system tab bar (`expo-router/native-tabs`). Liquid Glass on iOS 26 and later, frosted on older iOS, Material on Android. Tab pages use `tab` on `Screen` (or `tabScroll`) so they scroll under it.

## Run it

```bash
npm install
cp .env.example .env      # set EXPO_PUBLIC_API_URL
npx expo start
```

Everything works in Expo Go, Apple sign-in included (the API accepts Expo Go's `host.exp.Exponent` until you take it out of `Apple__ClientIds`), except the live card camera, which is native code. For the live camera, make a development build once and install it on your iPhone:

```bash
npx eas-cli@latest build --profile development --platform ios
npx expo start --dev-client
```

EAS asks you to register the iPhone the first time (it sends you a link to install a profile). After that, open the Binder League dev app instead of Expo Go and it loads your JavaScript the same way. You only need a new build when native code or native packages change.

### Widgets

The widgets need the same development build (or a store build); Expo Go has no widgets. To try them:

1. Build and install the dev app as above (the first build with widgets adds a widget extension and the app group `group.com.binderleague`, so EAS may ask to set up their capabilities and profiles; say yes).
2. Open Binder League once and sign in, so it can hand the widgets their first timeline.
3. On the Home Screen, touch and hold an empty spot, tap **Edit** then **Add Widget**, search for Binder League, and add **Card of the Day** or **Your next game** in the size you like.
4. Start or open a finished game and watch it: the Next game widget follows the score.

Widgets can't use the network, so the app does the work in `src/lib/widgets.ts`: it works out what each widget shows and saves a timeline in the app group. It refreshes when the app opens or comes back to the front, after you add or remove a card or play, and in the background through `expo-background-task` when iOS allows it (iOS picks the times, often while charging, so it isn't on a schedule). The card picture is saved in the app group at about 400 pixels wide, since widgets have little memory. The layouts are in `src/widgets/`; each one runs inside the widget, so it can only use Expo UI's SwiftUI components and plain JavaScript.

The live camera is a local Expo module in `modules/card-camera` (Swift, AVFoundation and Apple's Vision rectangle finder). Autolinking picks it up from `modules/`.

To point at an API on your computer from a phone, use your computer's LAN address, e.g. `EXPO_PUBLIC_API_URL=http://192.168.1.20:8080`.

## Settings

Set the same way as Trope Shelf: `app.config.ts` reads env vars into the app's config, and `src/lib/config.ts` reads them back.

| Variable | What it is |
| --- | --- |
| `EXPO_PUBLIC_API_URL` | The API's base URL. Defaults to `https://api.binderleague.com`. A plain `http://` address (for testing) also turns on the iOS and Android settings that allow it. |
| `EXPO_PUBLIC_POSTHOG_KEY` | PostHog project key (starts with `phc_`; it's a public key, made to ship in apps). Turns on PostHog. Leave it out and PostHog stays off. |
| `EXPO_PUBLIC_POSTHOG_HOST` | PostHog host. Defaults to `https://us.i.posthog.com`; use `https://eu.i.posthog.com` for an EU project. |

**PostHog** (`src/lib/analytics.ts`) sends a screen view on every route change (named by route, like `/card/[id]`, so no ids), app opens and backgrounds, and crashes, unhandled errors and `console.error` as exceptions. Every event has `app = binderleague`, so it shares one PostHog project with the other apps. Signed-in players are identified by their user id only, never an email or a name, and signing out resets it. It uses native modules (`expo-application`, `expo-device`, `expo-localization`), so it needs a new build, not just an update. Game, card and friend events (signed up, card added, game finished and so on) come from the API, so they need no app change; see the API's README.

`EXPO_PUBLIC_` values are built into the app, so never put a secret in one. For EAS builds, set them as EAS environment variables.

Bundle ID / package is `com.binderleague`. Apple sign-in needs the "Sign in with Apple" capability on that App ID; the API's `Apple__ClientIds` must include the bundle ID (it does by default).

## Code map

- `src/app/`: screens (expo-router). `(auth)` is signed-out, `(app)` is signed-in, `(app)/(tabs)` is the tab bar.
- `src/components/`: shared UI, `CardReveal` (the add-card animation), `CornerEditor` (drag-the-corners crop), `CardTile`, `RatingBars`, `LiveScan` (the live camera screen), `LineupParts` (lineup rows and the card picker), `CardArt` (a card's picture in a game, or clean art when there's no photo).
- `modules/card-camera/`: the native live camera (iOS).
- `src/widgets/`: the two Home Screen widget layouts. `src/lib/widgets.ts` picks what they show and keeps them fresh; `src/lib/widgetTask.ts` is the background refresh.
- `src/lib/api.ts`: fetch wrapper with token refresh. Tokens live in SecureStore, readable after the phone's first unlock so the background refresh can sign in.
- `src/lib/auth.tsx`: sign-in state, Apple sign-in and password reset.
- `src/lib/config.ts`: settings from `app.config.ts`.
- `src/lib/theme.ts`: the themes and `colors`, which switches in place when the theme changes. Wrap a module's styles in `themed(() => StyleSheet.create({...}))` so they follow the theme; changing the theme rebuilds the screens (the root layout is keyed by the theme name). Use `colors.gold` for the accent (it's the theme's accent, not always gold) and `tierColor` for card tiers, which never change.

The app icon and splash are Expo's placeholders for now.

## Checks

```bash
npm run typecheck
npx expo export --platform ios   # makes sure the bundle builds
```

## Release: TestFlight and over-the-air updates

Same setup as Trope Shelf and ClashWatch:

- **`eas.json`**: `development`, `preview` and `production` build profiles. Each one reads the EAS environment of the same name (so the PostHog keys come from there) and listens on the update channel of the same name. Production build numbers go up by themselves.
- **`.eas/workflows/testflight.yml`**: run by hand. It builds the iPhone app and sends it to TestFlight. Each run is one iOS cloud build.
- **`.eas/workflows/update.yml`**: runs on every push to `main` and sends the JavaScript to production builds over the air, with no cloud build. The runtime version is the native code's fingerprint, so an update only reaches builds with matching native code; after a native change (a new native package, the widgets, the icon), make a new build.

### First TestFlight build

1. `npx eas-cli@latest login`, then `npx eas-cli@latest init` in this folder. It creates the Expo project and prints its id. Put that id in `easProjectId` in `app.config.ts` and commit it.
2. Add the PostHog keys to the production environment (the key is public, so plain text is fine):
   `npx eas-cli@latest env:create --environment production --name EXPO_PUBLIC_POSTHOG_KEY --value phc_... --visibility plaintext`
   and the same for `EXPO_PUBLIC_POSTHOG_HOST`.
3. `npx eas-cli@latest build -p ios --profile production`. Sign in with your Apple ID when asked and let EAS make the certificate and the profiles for the app and the widget extension, with the app group `group.com.binderleague`.
4. `npx eas-cli@latest submit -p ios --latest`. Pick the App Store Connect API key option (EAS can make one) and let it create the Binder League app in App Store Connect if it isn't there yet. Then put the app's Apple ID (the number on its App Information page) in `eas.json` under `submit.production.ios.ascAppId`, so the workflow can submit without asking.
5. In App Store Connect, open Binder League, then TestFlight, add yourself to an internal testing group, and install it from the TestFlight app once Apple has processed the build (usually 10 to 30 minutes).

Workflows only run once the repo is linked: on expo.dev, open the project's settings, then GitHub, and connect `jacobtreisch/binderleague-mobile`. After that, `npx eas-cli@latest workflow:run testflight.yml` (or the Workflows page on expo.dev) does steps 3 and 4 for you, and merges to `main` reach TestFlight builds over the air.
