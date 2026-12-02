# Puzzle builder export requirements

These rules apply to every builder, including Interactive Phone, Counting Mystery, and all subsequent builders.

1. **Self-contained iframe.** Provide direct iframe generation using the shared srcdoc and UTF-8 Base64 format. Bundle the player, project data, styles, artwork, fonts, and audio.
2. **Responsive gameplay.** Support 960 × 540, 1280 × 720, 800 × 600, 600 × 400, and 375 × 667, including resizing an already-loaded iframe. Use proportional scaling for fixed layouts, reflow for flexible content, and accessible scrolling where it is necessary for readability. Preserve image proportions and touch, mouse, and keyboard input.
3. **Initialization.** Use the shared temporary overlay. Remove it on successful player mount and show an error if initialization fails. Reserve the full viewport for the puzzle.
4. **Content access.** Keep clues, symbols, grids, answers, and controls reachable. Do not use `overflow:hidden` to conceal content that does not fit.
5. **Shared architecture.** Use [shared/puzzle-export.js](shared/puzzle-export.js) for standalone HTML, iframe packaging, serialization, byte count, preview, and copy. Keep layout and gameplay in the builder's player.
6. **Required checks.** Run automated offline tests for HTML and iframe exports at all five dimensions. Register the builder in [tests/export_browser.py](tests/export_browser.py) with a project fixture and checks for gameplay, Unicode, assets, completion and restart where applicable. Include a resize after initialization.
7. **Genially.** Design for Genially embedding and verify the generated iframe in an actual Genially presentation when access is available. Browser tests alone cannot establish Genially compatibility.
8. **Feature parity.** Use the same player and rules in both formats. Every editor must offer Download HTML, Get iframe, Copy iframe, Preview iframe, an export size indicator, and Save Project / Load Project.
9. **Infrastructure.** Direct export must work without a publishing server, OAuth, GitHub authentication, or manual hosting.
10. **Regression gate.** Run the export matrix for every current builder before deploying a shared export change.

See [the export architecture](docs/exports.md) for the integration and test procedure.
