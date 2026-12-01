# Inky Paws Puzzles

A directory of independent, browser-based puzzle builders. Open [the homepage](index.html) or go straight to the [Keyword Cipher Builder](keyword-cipher/index.html). Both work from a local checkout and from a static host.

## Keyword Cipher Builder

The editor opens with **The Mysterious Letter**, a Christmas Detective demo with an original message and the keyword **PEAR**. Start from this demo or create a blank project in **Project**.

1. Enter a message, keyword and optional instructions. Choose a language and cipher mode in **Alphabet**. Check the generated text and use **Test decryption** before sharing.
2. Upload letter and decoder artwork in **Design**. Drag and resize layers on the preview. Use **Properties** for rotation, stacking, visibility, opacity and the placement of text over the letter. Use **Fonts** to set typography for each text element.
3. Set the difficulty, assistance, hints and completion details. Switch to **Play** to test the game, and use **Completion → Preview success screen** to inspect the ending directly.
4. Save locally or export a project JSON backup. JSON includes uploaded assets and saved templates. Browser storage is limited, so use the JSON backup for projects with large media files.
5. Choose **Export game → Download HTML** to download one standalone HTML file. Double-click it to play locally. To embed it in Genially, publish that file to GitHub Pages or another static HTTPS host. In **Export game → Embed iframe**, paste the public URL, choose your dimensions, preview the game and copy the iframe code. To return to the presentation, set the custom Continue URL before exporting.

The original 5×5 cipher combines I and J. The full-alphabet mode supports English, Spanish, French, German, Italian, Portuguese, Russian, Pinyin and a custom sequence of graphemes. Unsupported characters pass through unchanged. The editor flags unsupported letters and numbers and warns when normalization merges distinctions. With a manually ordered grid, supply enough clues for players to reconstruct the order.

## Hosting

Serve the repository root for the directory and editor. For GitHub Pages, select **Settings → Pages → Deploy from a branch → main → / (root)**. The editor uses relative paths, needs no build step and can be hosted under a repository subpath. The standalone export contains its own scripts, styles and media.

Progress lives in the browser when storage is available, including after a reload. File URLs and third-party embeds may have restricted storage. The game still runs for the current session. Uploaded font coverage warnings are based on browser glyph measurements and can miss some unsupported characters. Standalone games contain their solution data in the HTML source.

## Tests

Run the cipher tests with Node.js:

```sh
node --test keyword-cipher/tests/cipher.test.cjs
```

For the browser test, install Playwright for Python and its Chromium browser. Provide a valid font file installed on your machine or available as a test fixture.

```sh
python3 -m pip install playwright
python3 -m playwright install chromium
python3 keyword-cipher/tests/browser.py --font /path/to/test-font.ttf
```

The browser test covers editor uploads, drag and undo/redo, project reload and import/export, templates, safe serialization, and play from an independent exported file with networking disabled. It solves the puzzle using tablet touch emulation and checks persisted progress, completion, restart and gameplay in a sandboxed iframe.
