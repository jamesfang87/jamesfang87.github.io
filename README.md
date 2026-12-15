# Hongbo Fang — CS @ UT Austin

A personal site built around real 4D motion reconstructions in scanned rooms — one interactive scene on the opening slide and one single-person walking sequence in the research section.

## Page flow

- **Opening slide** — a full-screen, real point-cloud room with one reconstructed person (blue, Aria Stereo capture). No copy overlays it at the top. Dragging horizontally orbits the scene; scrolling fades the 3D scene away immediately and lands on **whoami**. A tiny bottom-right credit ("Visualization from [1]") in the site's body sans-serif face links down to the reference list at the bottom of the page, where the full OmniEgoCap citation (Cho, Na & Joo, NeurIPS 2026) and links live. The hero camera is auto-fit, centered, and raised ~10° and orbited further so the camera sits farther left of the room (scene turned right by another ~15°). The hero camera auto-fits to the viewport: it centers the scanned room and scales its distance so the full room fits on wide windows and a person + room crop fits on narrow ones. Only the far-left isolated scan noise is removed.
- **music** — a "now playing" record-sleeve card for Eugène Ysaÿe's *Sonata for Solo Violin No. 2 (“Obsession”)*, performed by James Fang (YouTube `Bi4JdVadD9E`). The poster is a local thumbnail (`public/music-ysaye.jpg`); clicking it swaps in a privacy-enhanced YouTube iframe with autoplay. A rotating vinyl disc peeks from behind the sleeve and subtle vibrating strings overlay the poster. Copy is just the work title and composer.
- **whoami** — **Hongbo Fang**, followed directly by the short description: undergraduate CS student at UT Austin interested in computer vision, *embodied AI*, and how machines can understand *the physical world*.
- **research** — current work with Joungbin An in the UT Austin Computer Vision group, followed by an interactive **single-person 4D viewer** (rose, Aria RGB office capture): the person studies something, then walks across the room. Drag to orbit, press play/pause, or scrub the timeline. A borderless poster still shows while the 4D data loads (and acts as fallback).
- **projects** — introduces **Phi**, a programming language inspired by Hylo and Rust, with a borderless, sparse 3D point cloud that swirls into the cursive, loop-form φ (single uniform scan-blue color, single overlapping layer with no shadow copy, no surrounding halo or card outline). The Projects heading pairs with a blue Sacramento cursive "side quests" accent. The section pins to the viewport while scrolling: progress morphs Phi into **NanoJAX** in place rather than stacking the projects vertically: the descriptions crossfade in the same text slot and the point clouds morph into each other in the same visual slot, then NanoJAX settles into the mirrored layout (description left, graphic right). Each project's point cloud replays its scatter → glyph assembly whenever it becomes the active slide. Phi's title carries a small blue φ mark; both projects use borderless, sparse scan-blue point clouds — Phi swirls into the cursive loop-form φ, and NanoJAX swirls into a stacked d/dx derivative fraction glyph (d over a bar over dx) sampled from STIX Two Text Italic. Both descriptions are one sentence, highlight a few key terms in periwinkle italic (with wider tracking on the cursive/italic parts), and use generous line spacing. Project copy lives in `site.projects.items`.
- **connect** — cobalt closing panel with LinkedIn, GitHub, and email, followed by a small **reference** strip at the very bottom of the page with the OmniEgoCap citation `[1]`.

## Run locally

```bash
npm install
npm run dev       # http://localhost:5173
npm run build     # production build in dist/
npm run preview   # preview the production build
```

## Customize

Editable copy lives in [`src/data/site.js`](src/data/site.js):

- `nav` — the six lowercase links in the centered pill (`home`, `whoami`, `research`, `projects`, `music`, `connect`)
- `hero` — name and affiliation line
- `about.statement` — the whoami paragraph
- `research` — kicker, title, and current-work statement
- `projects` — project list and descriptions (Phi, NanoJAX)
- `music` — YouTube video id, metadata, and programme note for the Music section
- `connect.links` — LinkedIn, GitHub (`https://github.com/jamesfang87`), and email (`hfang@cs.utexas.edu`)
- Reference citation text lives in `renderReference()` in `src/main.js`

Scene framing and styling live in [`src/lib/omniConfigs.js`](src/lib/omniConfigs.js); the renderer/player is [`src/lib/omniScene.js`](src/lib/omniScene.js). The Phi point-cloud animation lives in [`src/lib/phiMorph.js`](src/lib/phiMorph.js); the stacked d/dx cloud lives in [`src/lib/ddxMorph.js`](src/lib/ddxMorph.js) with samples in `ddxPoints.js`.

## 4D scene data & credits

Both live scenes use the **public 3D scene data from the OmniEgoCap project page**:

- Paper: *OmniEgoCap: Device-Agnostic Sequence-Level Egocentric Motion Reconstruction* — Kyungwon Cho, Jeonghyeon Na, Hanbyul Joo (NeurIPS 2026)
- Code: https://github.com/KyungWonCho/OmniEgoCap (MIT)
- Project page: https://kyungwoncho.github.io/OmniEgoCap/

Runtime assets live in `public/omni4d/` (about 3.6 MB total, split per scene, gzipped, decoded in the browser with `DecompressionStream`):

- `ariaStereo_*` — home hero: capture `S02_robothome_2` (room point cloud + SMPL motion sequence, 100 frames)
- `ariaRgb_*` — research viewer: capture `S02_office_1` (office point cloud + SMPL motion sequence, 100 frames)
- `meta.json` — frame counts, landmarks, source clip names

The sequences were resampled to 100 frames, delta-encoded as int16, and gzipped. Playback interpolates between frames, so the body motion is smooth even though the stored data is compact. The research posters (`public/research-scene-wide.webp`, `public/research-scene-mobile.webp`) are captures of the actual runtime viewer at the initial pose.

**Before publishing this site publicly, confirm that the data's usage terms/permission allow reuse, or swap in your own motion data.** The source meshes/scans belong to the OmniEgoCap authors.

## Color scheme

Ink `#08090c` and warm bone `#f1ede5`, with periwinkle `#93aeff` accents on dark surfaces, cobalt `#3354e8` on the Connect panel, and rose `#e9adc0` for the research figure. Tokens live at the top of `src/styles.css`.

## How it is built

- [Vite](https://vite.dev/) + vanilla ES modules
- [Three.js](https://threejs.org/) for both interactive 4D scenes: point-sprite room scans, smooth-shaded body meshes with forehead-camera gizmos and RGB axes, orbit drag, and interpolated motion playback
- Self-hosted fonts via Fontsource: Space Grotesk, Instrument Serif, JetBrains Mono
- No analytics, trackers, or external requests at runtime

## Notes

- `prefers-reduced-motion` is respected: ambient motion stops and the research viewer starts paused.
- Only LinkedIn and GitHub appear as outbound links.
