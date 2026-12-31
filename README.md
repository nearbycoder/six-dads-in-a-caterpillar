# Six Dads in a Caterpillar

[![Six dads sharing a very long green suit at Willow School field day](site/media/cover.jpg)](https://nearbycoder.github.io/six-dads-in-a-caterpillar/play/)

**[Play the race](https://nearbycoder.github.io/six-dads-in-a-caterpillar/play/)** · [Field day](https://nearbycoder.github.io/six-dads-in-a-caterpillar/) · [43-second gameplay trailer](https://nearbycoder.github.io/six-dads-in-a-caterpillar/media/trailer-720.mp4) · [Original MP4](https://nearbycoder.github.io/six-dads-in-a-caterpillar/media/trailer.mp4) · [English captions](https://nearbycoder.github.io/six-dads-in-a-caterpillar/media/trailer.vtt)

You’re Bruno, the front dad. Every half second another dad copies your jump. Two and a half seconds later, Len lands on the pool noodle. The child who entered you in this race carefully puts it back.

Climb the sack race, vault the cake stall and risk the grandstand roof. All six shoes have to be past the line at the same time. Pip has borrowed her dad’s camera, and for once he can’t duck out of the picture.

## How to keep the suit upright

| Action | Keyboard | Touch | Mouse | Standard gamepad |
| --- | --- | --- | --- | --- |
| Jog | Hold D or → | Tap Jog to toggle | Click Jog to toggle | Right or RT |
| Brake, then back up | A or ← | Hold Brake | Brake or middle button | Left, LT or X |
| Crouch, then hop | Hold and release Space | Hold and release Hop | Left button on the track also starts jogging | Hold and release A |
| Bunch, then spring | Shift | Bunch | Right button or Bunch | B or a shoulder button |
| Catch a slide | Hold A + Shift | Hold Brake + Bunch | Hold Brake | Hold X + B |
| Pause / retry | P or Escape / R | Pause menu | Pause menu | Start / Y |

- Start holding early. Release as the lead shoes hit the three chalk strokes. A short hop clears the first noodle. A full charge clears the tall bales.
- The gold stripe warns you who’s next. An airborne dad misses his turn. Pulling the drawstring changes spacing and keeps the queued jumps.
- To clear two rows, pin Bruno against a stair lip with brake and bunch. Let the tail pile in, charge a full hop, release everything and jog.
- If five bulbs light, keep running. The last dad can still hit his head. A good catch on the slide saves the climb.
- Finish without a fall for a ribbon. Avoid missed turns too for a perfect wave. Flip the team print to see the actual finish, download both pictures or race your fastest suit as a dotted outline.

Use the arrows and Enter, a pointer, or the controller’s D-pad and A in menus. The settings include spoken captions, coaching, reduced motion, a ghost switch, mute and separate voice, effects and music levels. M toggles sound. Some browsers require a tap or key before they will play sound from a controller session.

Your input history, best time, settings and which lines you’ve heard stay on your device. If storage is denied, you can still finish, save a photo and race a ghost during the current visit. A fresh race replaces the interrupted race. Your best finish stays on the camera ticket.

## Run locally

The [site](site/) includes a compiled game and all runtime assets. A static HTTP server is enough. The included server requires Node, with no dependency installation for this step.

```sh
npm run serve
```

Open [the programme](http://127.0.0.1:4173/) or [play directly](http://127.0.0.1:4173/play/). Set `PORT` to use another port. A `file:` URL cannot load the module graph and Wasm correctly.

## Build and test

Use [Blood](https://blood-lang.org/) **0.0.28**, Bash and a recent Node.js release. Development used Node 26.11.1 and npm 12. The wrapper defaults to `~/.blood/toolchains/v0.0.28/blood`. Set `BLOOD_BIN` to an absolute path for another installation of that version. The build uses a per-project compiler cache and leaves the system toolchain selection alone.

```sh
npm ci
npm run build
npm run check
npm test
```

`npm run build` writes [race.wasm](site/play/race.wasm) for `wasm32-unknown-unknown`. `npm test` runs the native Blood tests plus the Node tests against that binary. The shipped simulator has no host imports. [The implementation notes](docs/engineering.md) describe the 120 Hz clock, delayed impulses, save format and recorded victories.

For browser and media checks, install the Playwright browsers you intend to test and make FFmpeg and ffprobe available on `PATH`. The media build uses libx264, AAC and the loudnorm filter.

```sh
npx playwright install chromium
npm run qa:all
```

The suites also run individually.

| Command | Coverage |
| --- | --- |
| `npm run qa` | Keyboard, mouse, emulated standard controller, touch, saves, recovery, full victories, photos and replay |
| `npm run qa:site` | Programme, gallery, voice previews, trailer decoding, cues, audio samples and a cross-origin frame with storage blocked |
| `npm run qa:layout` | 26 viewport sizes, a continuing race, simulated safe areas and control overlap |
| `npm run qa:a11y` | axe on the landing page, dialogs, menus, race and pause at two sizes |
| `npm run qa:media` | Decode both films and every recording, compare AAC packets and timing, check bitrate, keyframes, captions, transcript, poster, art and icons |
| `npm run qa:stream` | Additional real-time Chromium test at 512 KiB/s and 90 ms latency with an empty cache, audible playback, all 13 cues and a seek |
| `npm run qa:files` | Compare each public asset byte for byte, check CORS and byte ranges, then finish a game on the downloaded Wasm |

Browser checks default to Chromium. Set `BROWSERS=chromium,firefox,webkit` after installing those engines. Optional `CHROMIUM_PATH`, `FIREFOX_PATH` and `WEBKIT_PATH` select compatible Playwright executables. Continuous multi-touch input playback uses Chromium’s DevTools protocol. The other engines also exercise touch menus and taps. Screenshots go to `test-results/`.

A local test starts on a temporary port under a project subdirectory. To check a deployment, pass the exact base with its trailing slash.

```sh
SITE_URL=https://nearbycoder.github.io/six-dads-in-a-caterpillar/ npm run qa:files
SITE_URL=https://nearbycoder.github.io/six-dads-in-a-caterpillar/ npm run qa:site
SITE_URL=https://nearbycoder.github.io/six-dads-in-a-caterpillar/ npm run qa:stream
```

## Rebuild the media

The original illustrations, selected Sound clips and finished web assets are in the repository. The scripts work locally with those files. They never submit generation requests.

```sh
npm run art
npm run stills
npm run trailer
npm run trailer:web
npm run qa:media
```

The game and media share the same renderer and simulation. [The shot list](scripts/storyboard.mjs) specifies the input tape, simulation ticks, camera framing, narration and effects. [The mixer](scripts/mix.mjs) writes the English WebVTT alongside the fast-start MP4. The full transcript is also in the trailer dialog.

### Trailer playback

**Watch trailer** opens the web edition with the browser’s playback, seek, volume, caption and fullscreen controls. English captions appear on first play. The player respects your caption selection when you reopen it. **Download original MP4** saves the full file. Both editions use one external [English caption track](site/media/trailer.vtt).

Run `npm run trailer:web` alone to derive [trailer-720.mp4](site/media/trailer-720.mp4) from the checked-in [original](site/media/trailer.mp4). The [two-pass FFmpeg recipe](scripts/stream.sh) keeps all 1,290 frames at 1280×720 and 30 fps, uses H.264 High 3.1 with 4:2:0 sampling, limits keyframe intervals to two seconds and puts the MP4 index first for progressive playback. It copies the stereo 48 kHz AAC without re-encoding.

The 12.90 MB web edition averages 2.19 Mbps of video. Its busiest one-second window reaches 2.85 Mbps. Run `npm run qa:stream` separately in Chromium to check playback in real time. The test records startup separately, fails on buffering during playback and checks seeking and closing the player during a download. Set `STREAM_DPR=3` to repeat it with the larger hero image on a high-density screen.

## Hosting

Serve the contents of `site/` unchanged under a directory with a trailing slash. Use `application/wasm`, `text/vtt` and `video/mp4` for the respective files. Cross-origin players need media CORS and video byte ranges. The player at `play/` works in a frame with storage disabled. Include `allow="gamepad; fullscreen"` to expose those browser features where supported.

From a committed checkout, `npm run package:web` makes `.build/six-dads-web.zip` with the entire ready-to-serve site, trailer, captions and [local credits](site/credits.txt). Extract it and serve the directory over HTTP.

This repository publishes only `site/` to the root of `gh-pages`. After committing a tested change, `git subtree push --prefix=site origin gh-pages` updates that branch. Set Pages to serve the branch root. For a fork, change the public source, canonical social links and homepage references to your own URLs.

## Credits and reuse

Original game by **nearbycoder**. Code and documentation are under the [MIT license](LICENSE). Original illustrations, audio and finished media are offered under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) to the extent those rights are held. See [credits and asset provenance](NOTICE.md) for attribution, tools and third-party exceptions.

One last thing. The judge in the programme has a five-metre tape. Try asking for all five metres.
