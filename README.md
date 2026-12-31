# Chidiya Udd 🐦

The childhood finger-raising game, online. Keep your finger down (hold space, or
press the screen) and lift it only when something that flies is called.

## Run it on your computer

Needs Node 18+ and Java 11+ (for the Firebase emulators).

    npm install
    npm run emulators   # first terminal
    npm run dev         # second terminal, then open http://localhost:5173

Each browser tab is a separate player.

## Go live

The Firebase project is set in `src/firebase.ts`. It needs Anonymous sign-in
enabled and `database.rules.json` published on the Realtime Database's Rules tab
(publish again whenever that file changes).

On GitHub, set Settings > Pages > Source to **GitHub Actions**, then push to `main`.

To try a build against the real database: `npm run build`, then `npm run preview`.

## Layout

| Path | What it does |
|---|---|
| `src/game/rules.ts` | Who is out, who wins. Pure functions with tests |
| `src/game/words.ts` | Word list in Hindi and English |
| `src/game/host.ts` | What the admin's device does: call and judge words |
| `src/net/` | Rooms, presence, shared clock |
| `src/input/hold.ts` | Holding, and picking a card without lifting |
| `spike/mic.html` | Test: can this device do speech recognition and voice together? |

Voice and speech calling are not built yet.
