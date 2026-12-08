# Bushel & Bell

An online open-outcry commodity trading card game for family play. The trading floor opens at the bell: pick 1 to 4
cards of one crop, shout the number, and swap face down with anyone shouting the same number. Hold all nine cards of
one crop and ring the bell to corner the market. A 3D animated trading table in a rustic, lantern-lit exchange-hall
look, with voice and an oval brass camera frame at every seat, and bots at four levels so you can always play.

Everything here is original: the name, the brass-bell-and-wheat logo, the card art and all wording. The rules follow
the classic 1904 commodity trading card game's mechanics, so families who know it can play straight away.

## Rules

* **Deck.** The host picks a deck per table:
  * **Modern 8**: wheat 100, barley 85, coffee 80, corn 75, sugar 65, oats 60, soybeans 55, oranges 50. Three to eight traders.
  * **Classic 1904**: wheat 100, barley 85, corn 75, rye 70, oats 60, hay 50, flax 40. Three to seven traders.

  As many crops as traders are picked at random, nine cards each.
* **Bull and Bear.** A table toggle, on by default with the modern deck and off with the 1904 deck. With them in, two
  traders are dealt ten cards.
* **The deal.** Everyone gets nine cards. Then there are a few seconds to sort before the opening bell.
* **Trading.** There are no turns. Offer 1 to 4 cards of one crop and shout the number ("Two! Two!"). Swap face down
  with anyone shouting the same number; the bigger offer can lower to match a smaller one. The Bull and Bear can ride
  along with any offer.
* **Corners.** All nine of a crop is a corner, worth that crop's value; a tenth card doesn't matter. Eight plus the Bull
  is a Bull Corner (normal value). Nine plus the Bull is a Double Bull Corner (double value). You can't corner while
  holding the Bear.
* **Penalties.** When someone corners, everyone else holding the Bull or the Bear loses 20 points each. Scores can go
  below zero.
* **Winning.** The trader who corners deals the next hand. First to 500 points wins (250 for the short game).

| Target | What's different |
| --- | --- |
| **500 points** | The full game. The only ranked target, on the Exchange ladder (either deck). |
| **250 points** | The short game. Casual. |

There are no turns and no turn timer. Tables have no spectators: only seated traders see their cards, with voice and
cameras.

## What's in here

| Folder | What it is |
| --- | --- |
| `packages/rules` | The whole game as one pure TypeScript module: both decks, the deal, offers and face-down swaps, corners, Bull and Bear scoring, the four bot levels (seeded, so games can be replayed), and what each trader may see (other hands stay hidden). |
| `packages/server` | The game server (Node.js + [Colyseus](https://colyseus.io) 0.16): a lobby with a live table list and chat, tables of three to eight with bots, a real-time trading clock, reconnects, autopilot for dropped players and host kick. It sends signed match results to the launcher and hands out LiveKit voice tokens. |
| `packages/client` | The web client (Vite + plain TypeScript, CSS 3D): lobby with quick match, the create-table screen (deck, Bull and Bear, target), and the tilted 3D trading table. The table has the brass bell, a chalkboard of today's crops, a floor ticker, cards flying between traders, your fanned hand with crop chips, Shout, Swap and Ring buttons, camera frames at each seat with Mic and Camera buttons, and the corner and results cards. It plays landscape on phones and installs as a web app. The table markup is generated from the design mockup by `tools/art/live.py` into `src/tpl.ts`. |
| `packages/launcher-mock` | A small stand-in for the Game Launcher for local play: sign-in, settings, stats, ladders. |
| `tools/art` | Python generators for the logo, card art, launcher art (cover, banner, icon) and the table markup. `mockup/` holds the design mockup's own engine and table script. |
| `deploy/` | Dockerfile (one image: game server + built client) and an optional LiveKit compose file. |

## Run it locally

You need Node.js 20 or newer.

```bash
npm install
npm run dev
```

This starts the dev launcher on :4000, the game server on :2567 and the client on http://localhost:5173. Type a name
to sign in through the dev launcher, then press Find a match, and press Open the market to fill the seats with bots.

The game server reads its dev defaults from `packages/server/dev.env`. Voice needs a LiveKit server; without one the
game runs fine and the Mic and Camera buttons show as off.

## Test

```bash
npm run build
npm test
```

The rules tests cover both decks, the deal (including the two ten-card hands), offers, lowering to match, every corner
type, the Bear block, penalties, the target and full bot games at every table size. The server test plays a ranked
game between two people and a bot (signed result reaches the launcher) and a short 1904-deck game against bots.

To regenerate the table markup after changing the generators: `python3 tools/art/live.py`. To redraw the card and
launcher art: `python3 tools/art/render_art.py` (and `... cards`); it needs Playwright.

## Deploy behind the Game Launcher

Bushel & Bell runs as its own container behind the launcher's proxy at `/play/bushel-bell/`, the same way as the
other launcher games.

```bash
docker build -f deploy/Dockerfile --build-arg VITE_BASE=/play/bushel-bell/ -t bushel-bell .
```

The container serves the client and the WebSocket on port 2567 and keeps undelivered results in `/data`. Set
`LAUNCHER_JWKS_URL` (or `LAUNCHER_JWT_SECRET`), `LAUNCHER_API_URL`, `LAUNCHER_RESULT_SECRET` and, for voice,
`LIVEKIT_URL` / `LIVEKIT_API_KEY` / `LIVEKIT_API_SECRET`. See `docs/launcher-sync.md` for the full list.

## Bots

| Level | How it trades |
| --- | --- |
| Clerk | Slow and polite, easy to read. Good for young players. |
| Floor Trader | A steady pace; sneaks the Bear into trades when it can. |
| Broker | Quick hands; drops a crop the moment someone else is hoarding it. |
| Grain Baron | Fast and sharp; hangs on to the Bull for a bigger corner. |

Bots only know what a trader at the table would know. They never see your cards, only how many you're shouting.
