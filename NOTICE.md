# Credits and asset provenance

**Six Dads in a Caterpillar** is an original field day game by [nearbycoder](https://github.com/nearbycoder/six-dads-in-a-caterpillar), developed with OpenAI Codex. This repository contains the game, playable site, media sources and offline production tools.

## Reuse

- The original code, scripts and documentation are available under the [MIT license](LICENSE).
- The original visual art, edited audio, captions, gameplay images, trailer and their arrangement are offered under [Creative Commons Attribution 4.0 International](https://creativecommons.org/licenses/by/4.0/) to the extent nearbycoder holds rights in them. Credit the project, link to the license and indicate changes. This grant makes no claim of exclusivity over machine-generated elements or material already in the public domain.
- The font, toolchain and trademark exceptions below retain their own terms.

Suggested media credit

> Six Dads in a Caterpillar by nearbycoder · [Source](https://github.com/nearbycoder/six-dads-in-a-caterpillar) · [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) · Art made with OpenAI ImageGen and original audio made with OpenAI Sound.

## Illustration and motion

The 11 paintings in [art](art/) were generated for this project with OpenAI ImageGen. The [art direction and prompts](docs/art-direction.md) record the first field day painting, follow-up illustrations and reference relationships. The PNGs retain the original content credentials. [The art build](scripts/art.mjs) makes the web textures, camera icons and recycled paper tile.

The dads’ gaits, two-segment legs, sneakers, stitched cloth, elastic joints, anticipation stripes, finish bulbs, terrain and effects are drawn and animated in code. The two environments use painted cutouts, procedural track and roof surfaces, soft contact shadows and parallax. The game uses an original cast of fictional characters.

## Sound

All 72 released MP3s in [the audio folder](site/assets/audio/) were made from original OpenAI Sound generations for this game. The recordings were auditioned, selected, trimmed, faded, levelled and encoded for the web. The repository includes the chosen edits used by the production mix. The cast uses synthetic character voices without real-person imitation. No commercial songs, third-party recordings or voice clones were imported.

| Role | Material |
| --- | --- |
| Pip | 31 spoken lines. An adult Pip narrates her field day memory, including the trailer narration. |
| Bruno | Six reactions from the dad who volunteered to steer. |
| Dev | Five reactions including the discovery of cake in the trailer. |
| Kit | Five reactions about glasses, laundry and other casualties. |
| Rafi | Three written signs. His jokes remain visible with spoken captions disabled. |
| Gus | Five reactions including a formal complaint from his knees. |
| Len | Five reactions from Pip’s dad at the tail. |
| Race score | [Strides](site/assets/audio/strides.mp3) loops during play. |
| Trailer and finish score | [Fanfare](site/assets/audio/fanfare.mp3) runs through the trailer. A late section accompanies the winning picture. |
| Effects | `hop`, `pop`, `shutter`, `thump`, `stitch`, `bonk`, `spring`, `bell`, `feet`, `whistle`, `bump`, `hooray` and `field`. |

[The voice index](site/play/lines.js) gives speaker, transcript and edited duration for each recording. [The director](site/play/director.js) assigns cues to events, spaces reactions and selects the next sign. [The live mixer](site/play/audio.js) ducks music under speech and routes music, dialogue and effects through separate controls.

The featured voice preview is [Pip’s 3.50-second line](site/assets/audio/that-jump.mp3) —

> That jump was two and a half seconds ago.

## Trailer and stills

[The capture stage](scripts/studio.mjs) uses the production Wasm and renderer with recorded four-button inputs. The film combines actual runs, close-ups, camera marks, speed changes, a still-photo treatment and an illustrated end card. The soundtrack uses the original score, Pip and Dev’s game recordings and the same sound-effects kit as the game. [The edit](scripts/storyboard.mjs) and [mix](scripts/mix.mjs) rebuild it offline.

[Wave](site/media/wave.jpg), [cake](site/media/cake.jpg), [roof](site/media/roof.jpg), [lights](site/media/lights.jpg) and [slide](site/media/slide.jpg) are gameplay stills. [The poster](site/media/poster.jpg) is an unobstructed game frame. [The cover](site/media/cover.jpg) and [social card](site/media/social.jpg) use the painted key art and title.

## Third-party notices

- [Blood](https://blood-lang.org/) 0.0.24 by Anomaly compiled the race into WebAssembly. The compiler is a build dependency. Its [MIT license](site/assets/licenses/blood/LICENSE), [third-party notices](site/assets/licenses/blood/THIRD-PARTY-NOTICES.md) and [Unicode license](site/assets/licenses/blood/UNICODE-LICENSE.txt) accompany the binary.
- [Lilita One](site/assets/fonts/lilita-OFL.txt) by Juan Montoreano, [Nunito](site/assets/fonts/nunito-OFL.txt) by the Nunito Project Authors and [Kalam](site/assets/fonts/kalam-OFL.txt) by Indian Type Foundry are distributed under the SIL Open Font License 1.1. Latin WOFF2 files come from the Fontsource packages pinned in [package-lock.json](package-lock.json). The game serves them locally.
- The GitHub mark in [the icon sheet](site/assets/icons.svg) identifies links to the project repository. It is a trademark of GitHub, Inc. and is excluded from the project licenses.
- Playwright, axe-core, sharp, Prettier, Node.js and FFmpeg are development tools. Their licenses remain with their respective authors. No external analytics, ad code or hosted font service runs in the game.
