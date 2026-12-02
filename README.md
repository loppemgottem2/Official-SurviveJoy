# SurviveJoy

An original blocky 3D multiplayer lobby game for mobile (Android) and the web.
It's built with TypeScript, Three.js and Vite, packaged for Android with Capacitor,
and runs online through a small Node.js WebSocket server.

## Features
- **3D lobby, "Joy Plaza":** an outdoor carnival square with a fountain, a glowing portal, striped prize stalls, a stage, trees, lamps, bunting, floating balloons, drifting clouds and a turning Ferris wheel. There are also coins to collect.
- **Controls:**
  - Floating joystick: put your thumb down anywhere on the left side of the screen.
  - Swipe on the right side to look around, and pinch to zoom.
  - Tap the ground to walk there. A marker shows where you're going, and the character steers itself around obstacles.
  - Jump button.
  - On a computer: WASD, Space, mouse drag and the scroll wheel.
- **Animations:**
  - Character: walk cycle, idle breathing and head turns, a jump/fall pose, a squash when you land, and Wave, Dance, Cheer and Clap emotes.
  - Interface: chat bubbles, button presses, pop-in menus, the loading screen and coin bumps.
- **Wardrobe (skin editor):** paint each face of each body part on an 8×8 grid, or paint directly on the spinning 3D model. Tools: pencil, fill, fill the whole part, color picker, left/right mirror, undo, random outfit, 4 preset outfits and a 32-color palette. Your skin is saved on the device and sent to other players.
- **Multiplayer:** players in the same room see each other move smoothly. You also share chat, emotes, skins and names. Rooms hold 40 players, and a new room opens when one fills up. If you're offline, the plaza fills with wandering NPC visitors.
- **Soundtrack:** an original chiptune theme called "Plaza Bounce" and sound effects. All of it is generated live with WebAudio, so the game ships no audio files. You can turn music and sound effects on or off in Settings.

## Run it
```bash
npm install
cd server && npm install && cd ..
npm run build        # builds the client into dist/
npm run server       # http://localhost:8080 serves the game, and ws://localhost:8080/ws handles multiplayer
```
Open `http://<your-computer-ip>:8080` on several phones or browsers on the same Wi-Fi to play together.
For development, run `npm run dev` (a hot-reloading client on :5173 that forwards `/ws` to :8080) and `npm run server` side by side.

## Android app
You need Android Studio with an SDK installed.
```bash
npm run build
npx cap sync android
npx cap open android      # then press Run, or use Build > Build APK(s)
```
The app opens full-screen in landscape. To play online, open **Settings** (the gear button) in the game and enter your server address, for example `ws://192.168.1.10:8080/ws`, or a `wss://` address if you host the server online. With no server set, the app plays offline with NPC visitors.

## Deploying the server
`server/index.js` only needs Node 18 or newer and the `ws` package. It reads the `PORT` environment variable, serves `dist/`, and has a `/health` endpoint. Put it behind HTTPS so the game can use `wss://`.

## Project layout
```
src/main.ts          game loop, camera, menus and how everything connects
src/world.ts         lobby scenery, colliders and scenery animations
src/avatar.ts        blocky character, skin texture, animations, name tags and chat bubbles
src/player.ts        movement physics, collisions, step-up and tap-to-move
src/input.ts         joystick, look, pinch, tap and keyboard
src/skin.ts          skin format, palette, presets and encoding
src/audio.ts         music and sound effects (WebAudio)
src/net.ts           WebSocket client
src/ui/              HUD, icons and skin editor
server/index.js      multiplayer server
android/             Capacitor Android project
```
