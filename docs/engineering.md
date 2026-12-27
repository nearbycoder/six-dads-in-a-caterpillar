# The race inside the suit

A jump has a history. At a jog, Bruno covers 100 field pixels in half a second. That is also the relaxed distance between two dads. Keep a steady pace and neighbouring shoes lift from nearly the same patch of chalk. Pull the drawstring after takeoff and the next dad reaches that patch at a different time.

## The clock and the cloth

[Blood](../game/race.blood) advances one 120 Hz tick per call. The browser samples four input bits. `1` drives, `2` brakes, `4` holds a crouch and `8` holds the drawstring. Releasing a held crouch selects an upward impulse. The full charge takes 54 ticks. A short input buffer and ledge grace period make a late takeoff possible for the leader.

The ring contains 301 slots, one more than the 300-tick gap between Bruno and Len. Each successful launch writes a single number. The five followers read slots 60, 120, 180, 240 and 300 ticks behind the writer. If a dad is airborne or has collapsed when his impulse arrives, he misses that turn. Multiple waves can be in flight. The stripe shows the next one, even if another is already queued behind it.

[The physics](../game/physics.blood) keeps position, velocity, stride, vertical impulse and contact state for each pair of legs. Each join responds to its current length, the speed of the dad ahead, compression, vertical separation and a trailing jam. A hard landing reduces forward speed. The drawstring shortens the rest length and releases stored energy according to actual compression.

[The course](../game/course.blood) defines the slopes, platforms and beam clearances. Floor contacts, side collisions, catches, chute routing and the final six-way test use this one source of geometry. The renderer asks the compiled module for that geometry when drawing the track.

## The long way down

One collision starts a staggered collapse, five ticks per adjacent dad. After 30 ticks the suit starts sliding. The release history keeps advancing throughout. The arch routes the suit along a padded chute towards the cake stall. A sustained brake and drawstring catch a lip once the suit is below the top of the chute. Thirty ticks of grip are enough.

The sign counts heels still beyond the line. A dad who slides back across it immediately loses his light. The run freezes in photo mode only when all six are through at once and the suit is upright.

## Browser boundary

[The host](../site/play/engine.js) instantiates [the shipped module](../site/play/race.wasm) with an empty import object. Each race gets an independent allocation, including the ghost. `race_init` starts a race and `race_step` accepts a four-bit input. [race_read](../game/view.blood) returns a flat numeric snapshot through a shared output buffer. There is no command to place a dad farther along the track or to award a win.

[The frame loop](../site/play/game.js) keeps an accumulator so the 120 Hz clock is independent of display refresh. A long frame contributes at most 125 ms. Losing focus or disconnecting the active controller pauses play. Motion reduction removes the camera kick, dust, confetti and decorative bobbing. The numbered patches, head-up countdown and foot positions remain available.

[Input tapes](../site/play/tape.js) store alternating button masks and durations. Continuing replays the log in the simulator. It restores the springs and pending impulses too. A separate instance follows the best tape and supplies positions for the dashed outlines. The title-screen camera ticket can reconstruct the best finish without overwriting the current save. The loader rejects malformed logs, logs longer than two hours and logs with more than 100,000 runs of button states. Storage is optional.

## Verification takes

The public [run recordings](../tests/runs.mjs) are ordinary inputs from the starting line. [The Wasm tests](../tests/race.test.mjs) check their intermediate states. The [native suite](../game/race_tests.blood) independently plays the clean input sequence. [Browser tests](../tests/browser.mjs) press keys, click, send touch events and expose an emulated standard controller to the real input layer. They control animation time to remove scheduling jitter. They compare the saved tape against the one they played.

| Recording | What to watch for |
| --- | --- |
| `perfect` | 21 releases. Five lights at tick 7,725. Six at 7,726, or **1:04.38**, with no misses and no falls. |
| `earlyTail` | Coast for one sixth of a second. Bruno clears the first noodle and Len brings the team down. |
| `arch` | A high final hop and a pull on the drawstring. Len hits the arch at tick 7,652 with five lights on. The sign counts down to zero and the suit lands back at the cake stall. |
| `comeback` | Catch the slide at tick 7,820. Release the string, rebound and finish at 8,613, or **1:11.77**. |
| `doubleStep` | Brake against the first stair and compress the suit. The next landing of every dad is on row two, exactly 60 ticks apart. |

The [media build](../scripts/studio.mjs) feeds these same controls to a real browser instance of the shipped renderer. It can crop the camera, omit the on-screen controls or change the playback rate. The race still has to reach each shot through ordinary inputs.

## Where to change things

- Tune charge, delay, scoring and bracing in [race.blood](../game/race.blood). Change course geometry in [course.blood](../game/course.blood). Rebuild and re-record the tests and shots if a timing changes.
- Draw scenery in [course.js](../site/play/course.js). [dads.js](../site/play/dads.js) solves the knees from the hips and moving shoe targets. It draws sock stripes, shoes, stretched cloth and joints in separate layers around the painted heads.
- Edit the dialogue triggers in [director.js](../site/play/director.js) and the corresponding [story tests](../tests/story.test.mjs). All sound comes from local assets. The text of a sign can appear independently of spoken captions.
- Change the trailer cut in [storyboard.mjs](../scripts/storyboard.mjs). Rebuild the movie and check its text against the descriptive transcript in [the programme](../site/index.html).
