# Signed & Sealed: design notes

- **Goal:** a polished 3D puzzle game that teaches software supply-chain security through play, not quizzes.
- **Loop:** in each room Hatbot, a small robot in a red fedora, collects every commit. The last commit opens the pipeline vault; taking the signed release clears every threat and opens the deploy gate; walking through the gate clears the room.
- **Look:** a dark server-room diorama floating in space: green-LED racks around an 11×11 board, red neon edges, a glowing cyan grid floor, a fixed tilted 3/4 camera, bloom on emissive parts and soft shadows. Each floor has its own theme and colour grade.
- **Rules:** exact and deterministic, in [`rules.md`](rules.md). Every room is proven solvable by the solver ([`solver-report.md`](solver-report.md)).
- **Logo:** only the official Red Hat logo files, inlined unchanged as a flat 2D overlay, never inside the 3D scene. Hatbot's fedora is an original prop.
- **Constraints:** TypeScript, Three.js and Web Audio only; one self-contained offline HTML file with no network requests; under 3 MB without the optional music pack; 60 FPS on integrated graphics with a Low quality setting; from a 360 px phone to a 4K screen, keyboard, gamepad and touch; reduced motion respected.
