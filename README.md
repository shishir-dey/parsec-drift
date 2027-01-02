# Parsec Drift

[Fly the Marigold](https://shishir-dey.github.io/parsec-drift/) through the Milky Way. Press **Start** to begin cruising from the Sun. **Home** ends the flight and returns to the title screen.

## Flying

- On desktop, press **F** or use the upper-right fullscreen button on the start screen or in flight. Press **Esc** to exit fullscreen.
- Steer with **WASD**, **arrows**, a drag across the sky or the touch joystick. Hold **Shift** or **Boost** to accelerate. On mobile, use the arrows at the bottom center to swap the joystick and throttle sides. The browser remembers your choice.
- **Space** or the pause button stops and resumes flight. Turn while stopped to circle the ship in chase view or look around in the cockpit.
- Use the upper-left magnifier or **/** to search by name or ID, such as **HR 2491**. The flight pauses while you search. Close search with **Back**, **Escape** or the close button.
- Choose a result or star label, then press **J** or tap **Jump**. Every label includes the constellation, spectral type, visual magnitude and distance from the Sun. Smaller visual magnitudes mean brighter stars.
- **C** switches between chase view and the cockpit, where the dashboard shows speed in pc/s. **M** enables or mutes the original Web Audio music and engine hum. Sound starts off.

## Development

Use Node.js 24 and run `npm ci`, then `npm run dev`. Run `npm test` for catalogue and flight checks. Use `npm run build` and `npm run preview` to test the static site. GitHub Actions builds and tests pushes to `main` and publishes only `dist/` to Pages. Asset paths are relative.

Three.js selects WebGPU with a WebGL2 fallback. Append `?webgl` to exercise the fallback. A single instanced point cloud draws the catalogue. Camera-relative projection keeps large coordinates stable. Boost scales with distance from home. The [Milky Way panorama](ART.md) is decorative.

## Star data

The offline build joins 9,282 Markdown entries to [HYG v4.1](https://github.com/astronexus/HYG-Database/tree/main/hyg) by David Nash / Astronexus. It matches 9,137 identities and plots 8,911 stars (96.00%). The [report](MATCHES.md) lists 371 entries with unknown positions. Search includes them all. The Sun is at the origin. All 33 supplied nearby distances take precedence, using 1 pc = 3.26 ly.

The adapted HYG extract, catalogue JSON and report are licensed under [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/). See [sources and reproduction steps](data/README.md). Three.js and the locally hosted fonts include their [license texts](public/licenses).
