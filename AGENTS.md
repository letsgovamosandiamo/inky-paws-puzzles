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

## Keyword Cipher mechanics

- In book mode, use the original 5 × 5 English grid with a combined I/J slot. Normalize and deduplicate the keyword, place it first, then append unused alphabet letters in order from left to right and top to bottom.
- Each cell displays its upper letter and the upper letter from its opposite position as the lower letter. Pair the first active position with the last, the second with the next-to-last, and so on. The center of an odd-length sequence pairs with itself. Extended alphabets follow this same rule over their active row-major positions, excluding padding.
- Build one reversible map from these pairs. Use it for encryption, decoding, letter hints, answer validation, and the completed message. Repeated-letter filling must group matching encrypted symbols. Original mode treats I and J as one symbol and decodes to canonical I. Preserve the CLUE and PEAR fixtures.
- Preserve manual, upper-only, and full grid completion after keyword acceptance, plus the optional complete-grid hint. Show both positions in the same cell and use the same player and gameplay settings for HTML and iframe exports.

## Keyword Cipher projects

- Keep the keyword and original plaintext editable in every project. Generate the paired decoder, ciphertext, answer preview, and playable puzzle from those inputs. Teachers can enter either input first. PEAR belongs in the editable demo and regression fixtures.
- Normalize Unicode to NFC. Preserve case where the alphabet supports it, fold I/J to I in book mode, and fold diacritics only when that option is enabled. Pass through spaces, line breaks, and symbols outside the selected alphabet.
- Resolve keyword and letter hints against the current puzzle. Gameplay hints and grid completion must use the current mapping without changing it.
- Save and export the authored puzzle and its assets and settings. Keep teacher previews out of the playable interface, and show the completion answer only after solving.
