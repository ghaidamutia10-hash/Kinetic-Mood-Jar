# Kinetic-Mood-Jar
Interactive mood jar built with vanilla JS, HTML5 Canvas physics, and Web Audio API — styled like a cyanotype blueprint.
# Kinetic Mood Jar

An interactive, physics-based digital mood jar built with vanilla HTML, CSS, and JavaScript. Styled after a cyanotype architectural blueprint, each daily note drops into the jar as a physical token that collides, settles, and reacts when you move your cursor or shake the jar.

**Live Demo:** `https://ghaidamutia10-hash.github.io/kinetic-mood-jar/`

## Features

- **Custom Canvas Physics:** Tokens fall with gravity, bounce off the jar walls, collide with each other, and scatter gently when nudged with the cursor.
- **Shake Jar:** Hit `SHAKE JAR` to toss everything inside with randomized velocity and rotation.
- **Synthesized Audio:** Subtle glass-clink sound effects generated with the Web Audio API (no external audio files), with an `SFX: ON / OFF` toggle.
- **Monthly Barcode Timeline:** A compact day-by-day color strip tracking entries across the month and highlighting the most frequent mood.
- **Local Persistence:** All notes are stored in the browser via `localStorage` under `kineticMoodJar_v1` — no backend required.
- **Five Mood Tokens:** `Happy`, `Calm`, `Excited`, `Tired`, and `Wired`.

## Built With

- HTML5 (`<canvas>`)
- CSS3 (CSS Grid, custom properties, blueprint grid background)
- Vanilla JavaScript (zero external JS libraries)
- Web Audio API & `localStorage`
- Google Fonts: `IBM Plex Mono` and `Instrument Serif`

## Project Structure

```text
kinetic-mood-jar/
├── index.html   # Layout, input console, and reader modal
├── style.css    # Cyanotype blueprint palette & responsive grid
└── script.js    # Physics loop, canvas renderer, audio synth, and storage
