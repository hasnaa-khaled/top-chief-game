# TOP CHIEF: The Culinary Showdown — Playable USP Micro-Prototype

**Author:** Hasnaa Soliman (ID: 202400585)  
**Course:** CS-3110: Video Game Design (UPEI Cairo) — Final Project Milestone (20% of Grade)  
**Target USP:** Master Cookbook Reference Judge (30% Ingredient Fidelity / 30% Temperature Precision / 20% Presentation Alignment / 20% Completion Speed) + Battle-to-Menu Loop (with Optional Midnight Ghost Chef Secret Bonus).

---

## How to Play (Zero Install!)

1. **Double-click `TOP_CHIEF_Playable.html`** — it opens directly in Chrome, Edge, Firefox, or Safari with **zero installation, zero internet required, and zero server needed** (all custom 2D sprites and Web Audio SFX are bundled inside the single HTML file).
2. *(Optional for itch.io hosting)*: Upload `TOP_CHIEF_Playable.html` renamed as `index.html` inside a `.zip` file to itch.io as an HTML5 game (viewport `1280 × 720`).

### Controls
| Input | Action |
|---|---|
| `W A S D` / Arrow Keys | Move Chef Nour (4.2 U/s jog) |
| `Space` | Dash 3 U in 0.25 s (2 s cooldown) — slides cleanly over Oil Spill |
| `E` or `Left Click` | Context-Sensitive Interact (Grab from belt, Tap = Flash Chop, **Hold 1.2 s = Cleaver Slam**, Pulse/Hold = Stove Heat, Smother Grease Fire, Open Plating, Serve at Pass) |
| `Shift` (Hold) | **Ghost Ear** — reveals the Ghost Chef's cyan trail & Secret Ingredient (+10 Bonus) |
| `Tab` | Open / Close **Master Cookbook Reference Card** |
| `Q` | Call **Big Chef** for a contextual coaching tip |
| `Esc` | Pause Menu (Assignment 4 priority order) |
| `F1` | Toggle **90% Safe Frame** debug overlay (great for live instructor demos!) |

---

## Project Folder Structure

- `TOP_CHIEF_Playable.html` — Standalone single-file playable game (double-click to play or upload to itch.io / D2L)
- `src/` — Complete modular source code:
  - `index.html` — Game shell, Title Screen, Reference Card, Plating Overlay, Pause Menu, Results Screen
  - `styles.css` — Assignment 4 typography (`Alfa Slab One` / `Barlow Semi Condensed`), 10.2:1 contrast palette, responsive Safe Frame layout
  - `audio.js` — Procedural Web Audio API engine ("Street Sizzle" dynamic-tempo jazz loop + culinary & UI SFX)
  - `sprites.js` — Flood-fill chromakey sprite loader + illustrated 2D food/dish renderer
  - `game.js` — Core 16×10 U Street Stall arena, Chef Nour, Rushing Rex AI, Ghost Chef event, 30/30/20/20 Reference Judge & Battle-to-Menu payoff
  - `build.js` — Node.js bundler (`node src/build.js`) to regenerate `TOP_CHIEF_Playable.html`
- `assets/` — Custom 2D cel-shaded sprites (`chef_nour.jpg`, `rival_rex.jpg`, `ghost_chef.jpg`, `big_chef.jpg`, `key_art.jpg`)
- `docs/` — Course submission deliverables:
  - `Stage1_USP_Proposal.pdf` (and `.html`) — **Submit on D2L by Dec 17th for mandatory written approval BEFORE submitting Stage 2!**
  - `Stage2_Reflection_and_AI_Disclosure.pdf` (and `.html`) — Playtest reflection, design-principle mapping & UPEI Cairo AI disclosure
  - `Demo_Video_Recording_Script.md` — 90-second recording script for your `.mp4` gameplay video

---

## D2L Submission Checklist

- [ ] **Stage 1 (Due Dec 17th):** Upload `docs/Stage1_USP_Proposal.pdf` on D2L and receive written instructor approval.
- [ ] **Stage 2 Playable Prototype:** Upload zipped `TOP_CHIEF_Final_Prototype` folder (contains complete source code + `TOP_CHIEF_Playable.html`) and/or publish `TOP_CHIEF_Playable.html` to itch.io.
- [ ] **Stage 2 Demo Video (.mp4):** Record a 1–2 minute screen recording following `docs/Demo_Video_Recording_Script.md`.
- [ ] **Stage 2 Reflection & AI Disclosure:** Upload `docs/Stage2_Reflection_and_AI_Disclosure.pdf` (feel free to personalize the reflection with your own playtest impressions!).
