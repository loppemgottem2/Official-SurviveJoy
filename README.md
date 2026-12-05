# SurviveJoy

An original blocky 3D multiplayer lobby game for phones and the web, built with TypeScript, Three.js and Vite.
Online play is peer-to-peer (WebRTC through PeerJS), so the game needs no server of its own.
It's packaged for Android with Capacitor.

**Play:** https://loppemgottem2.github.io/Official-SurviveJoy/

## Features
- **3D lobby:** a carnival plaza with a fountain, a portal, stalls, a Ferris wheel, balloons and coins to collect.
- **Controls:** floating joystick, swipe to look, pinch to zoom, tap the ground to walk there, and a jump button. On a computer: WASD, Space, mouse drag and the scroll wheel.
- **Bag:**
  - Skins: equip, edit (pencil button), sell (tag button) or delete (trash button). You can't delete your last skin.
  - Accessories: equip one per slot (head, face, back).
  - Team: pick a tag that shows before your name, and see who in your server shares it.
- **Shop:**
  - Skins → Presets: free outfits, including the visitors' looks.
  - Skins → Public: skins other players in your server are selling. Like them; the most-liked are shown first and biggest.
  - Accessories: bought with coins.
  - Crates: random rewards in common, rare, epic and legendary tiers.
- **Selling:** pick a price; when someone buys it, you get the price minus a 10% fee. The skin moves to the buyer's Bag.
- **Editor:** paint every face of every body part on a grid, or paint directly on the 3D model.
- **Chat:** a see-through chat panel (last 10 messages), emotes, and chat bubbles over players' heads.
- **Soundtrack:** an original chiptune theme and sound effects, generated live with WebAudio.

## How online play works
- Every server is one player's game acting as host. It gets a random 5-character code that no other live server can have.
- A small shared directory (run by whichever player's game claims it first) collects heartbeats from every host. New players join the server with the most players, picking at random on a tie. If there is no server, they start one.
- Everyone sends heartbeats to their host. If the host leaves, the others find or start a new server automatically, and lone players merge into busier servers.
- In **Settings**, you can see the server code, the host's country, the player count and the list of servers. You can join by code, start a new server or go offline.
- Coins, skins and items are saved on each device. Players connect through the free public PeerJS signaling service. A few strict networks (some school or office Wi-Fi) block direct peer-to-peer connections.
- To use your own signaling server, add `?peer=host:port` to the address.

## Run it
```bash
npm install
npm run dev        # http://localhost:5173
npm run build      # outputs to dist/
```
Every push to `main` builds and publishes the site through `.github/workflows/pages.yml`.

## Android app
You need Android Studio. Run `npm run android` (it builds, syncs and opens Android Studio), then press Run.

## Project layout
```
src/main.ts          game loop, camera, menus and how everything connects
src/net.ts           peer-to-peer multiplayer (host room, directory, heartbeats)
src/inventory.ts     coins, skins, accessories, team and listings saved on the device
src/items.ts         accessories, preset and crate skins, crates
src/thumbs.ts        3D thumbnails and spinning previews
src/ui/store.ts      Bag and Shop screens, crate opening
src/ui/skinEditor.ts skin editor
src/world.ts, src/avatar.ts, src/player.ts, src/input.ts, src/audio.ts, src/skin.ts
android/             Capacitor Android project
```
