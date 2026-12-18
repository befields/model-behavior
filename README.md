<div align="center">

<img src="docs/screenshots/title.webp" alt="Model Behavior title screen: MODEL BEHAVIOR in big letters, the line You'll learn the AI words everyone is using, Hatbot the robot in a red fedora floating over a glowing grid between server racks, and the Booth Run button" width="800">

# Model Behavior

**Push blocks, dodge watchers and teach an AI model only the truth. The AI words everyone's using, one trap at a time.**

[![Play in your browser](https://img.shields.io/badge/play-in_your_browser-ee0000)](https://befields.github.io/arcade-remix/#play=model-behavior)
[![Licence: Apache-2.0](https://img.shields.io/badge/licence-Apache--2.0-blue)](LICENSE)
[![One HTML file](https://img.shields.io/badge/one-HTML_file-555)](model-behavior.html)
[![Works offline](https://img.shields.io/badge/works-offline-2e7d32)](#run-build-test)

### [▶ Play now](https://befields.github.io/arcade-remix/#play=model-behavior)

</div>

## What it is

Hatbot, a small robot in a red fedora, has a model to train. Grab every true data card (leave "Bees make milk" where it is), walk into the lab to train the model, and carry it out through the gate without a Watcher Eye spotting you. It's a 3D block-pushing puzzle with 25 rooms, and a solver has proven every one of them can be cleared.

## What you'll learn

- What an **AI model** and its **training data** are, and why one false card makes a bad model.
- What an **LLM** is, and why an **open model** you can check beats a mystery one.
- **Inference** and **prompts**, and how **prompt injection** sneaks hidden instructions in.
- Why models **hallucinate**, and how **RAG** gives them current facts to look up.
- How **guardrails** decide what an assistant will answer, and when to **fine-tune**.

<details>
<summary>Every floor's rule, and the real tool behind it</summary>

| Floor | The idea you apply | How the rooms enforce it | Real tool (Red Hat edition / general edition) |
| --- | --- | --- | --- |
| 1 Training Data | Good data in, good answers out. | One data card is false. Collect it and the model learns a wrong answer. | InstructLab |
| 2 The LLM | Use a model you can check. | A "Mystery LLM, source ???" lab sits closer than the open LLM. The game refuses it. | IBM Granite models |
| 3 Inference | A prompt goes in, an answer comes out. | TRICK tiles on the short way to the gate smuggle in hidden instructions. | Red Hat AI Inference / vLLM |
| 4 Hallucinations & RAG | Give the model current facts to look up. | Two labs: "Company docs, up to date" and "Old docs, out of date". | Red Hat OpenShift AI / Kubeflow |
| 5 Guardrails | Guardrails decide what the AI will answer. | You set the guardrails and watch them judge four requests. | Guardrails in Red Hat OpenShift AI / TrustyAI |
| Final | New knowledge? Fine-tune the model. | New data arrives after the first training; fine-tune at the second lab. | Red Hat AI / InstructLab |

</details>

Break a rule and the game stops you, says why, and puts you back one step. Every fact has its source in [`docs/facts.md`](docs/facts.md).

## How to play

| Do this | Keyboard | Gamepad | Touch |
| --- | --- | --- | --- |
| Move | Arrows / WASD | D-pad / left stick | D-pad, or swipe |
| Capture ray | Space | A | RAY |
| Use the room's power | E | X | POWER |
| Undo / reset room | Z / R | B / hold Select 1 s | UNDO / RESET |
| Hint (−500 points) | H | Y | HINT |
| Pause | P / Esc | Start | ❚❚ |
| Music / sound, fullscreen | M / N, F | | |

**The goal:** collect every true data card, train the model at the right lab and walk out through the gate. **Modes:** a **Booth Run** is 5 rooms in about 5 minutes; the **Full Run** is all 25 rooms over five floors plus a final room. Exact rules: [`docs/rules.md`](docs/rules.md).

**Demo:** leave the title alone for 20 seconds and the solver plays the first three Booth rooms with their winning moves, then the title comes back. Any key, click, tap or gamepad button ends it (that press does nothing else). It saves nothing, makes no sound, and never starts by itself with reduced motion on (your system's setting, or Options → Reduced motion). `model-behavior.html?demo=1` starts it after 2 seconds and loops it; `&label=0` hides the DEMO label.

## Screenshots

<table>
  <tr>
    <td align="center" width="33%"><img src="docs/screenshots/gameplay.webp" alt="Floor 1, room 1, First Card: Hatbot on a green-lit board with data cards reading Grass is green, Snow is white, The sun is hot and Bees make milk, and a Watcher Eye's line of sight across the room"><br><sub>Read every card before you grab it</sub></td>
    <td align="center" width="33%"><img src="docs/screenshots/learning.webp" alt="A why card over the board: Stopped: that card is false. The card Fish bark is bad training data; a model trained on it would learn a wrong answer, and repeat it to everyone who asks"><br><sub>A wrong move says why, then lets you retry</sub></td>
    <td align="center" width="33%"><img src="docs/screenshots/results.webp" alt="The end screen, What you learned: Run complete, what you can now explain, nothing missed, the next step and links to the official docs"><br><sub>The end screen: what you can now do</sub></td>
  </tr>
</table>

## Editions

The Red Hat edition (`model-behavior.html`) shows official Red Hat logos; the general edition (`model-behavior-open.html`) has none.

## Run, build, test

Open `model-behavior.html` in a browser to play: no server, no network. To change it, edit `src/` or `levels/` and rebuild:

```bash
npm ci
npm run build:both   # solve every room, type-check, build both editions
npm test             # play, parity, offline, learning and screen-size checks in headless Chrome
npm run dev          # Vite dev server
```

Test groups, booth and kiosk setup, the music pack and how it's made: [`docs/development.md`](docs/development.md). Design notes: [`docs/design.md`](docs/design.md). To help, read [`CONTRIBUTING.md`](CONTRIBUTING.md); to report a security problem, see [`SECURITY.md`](SECURITY.md).

## Part of the Arcade Remix

One of the games in the [Red Hat Arcade Remix](https://befields.github.io/arcade-remix/): small open source games about Red Hat and open source tech that you play in the browser.

## Credits and license

Created by Benny Fields, with the help of AI tools.

Apache License 2.0 for the code and original content (see [`LICENSE`](LICENSE)). The game code, the 3D models (built from primitives in code), the interface, the textures (drawn in code) and the music and sound effects (synthesized in the browser) are original work made for this game. Hatbot's red fedora is an original prop, not the Red Hat logo. The mechanics are inspired by classic room-clearing puzzle games; no characters, names, music, art or room layouts from any existing game are used. These keep their own terms (details in [`NOTICE.md`](NOTICE.md)):

- the official Red Hat logo in `assets/brand/` (a Red Hat trademark), in the Red Hat edition only;
- the Red Hat fonts (SIL Open Font License 1.1, see `licenses/`);
- three.js (MIT License), bundled into the game.
