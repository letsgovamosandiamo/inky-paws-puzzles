# Inky Paws Puzzles

A directory of independent, browser-based puzzle builders. Open [the homepage](index.html) or go straight to the [Keyword Cipher Builder](keyword-cipher/index.html) or [Symbol Maths Builder](symbol-maths/index.html). The builders work from a local checkout and from a static host.

## Keyword Cipher Builder

The editor opens with **The Mysterious Letter**, a Christmas Detective demo with an original message and the keyword **PEAR**. Start from this demo or create a blank project in **Project**.

1. Enter a message, keyword and optional instructions. Choose a language and cipher mode in **Alphabet**. Check the generated text and use **Test decryption** before sharing.
2. Upload letter and decoder artwork in **Design**. Drag and resize layers on the preview. Use **Properties** for rotation, stacking, visibility, opacity and the placement of text over the letter. Use **Fonts** to set typography for each text element.
3. Set the difficulty, assistance, hints and completion details. Switch to **Play** to test the game, and use **Completion → Preview success screen** to inspect the ending directly.
4. Save locally or export a project JSON backup. JSON includes uploaded assets and saved templates. Browser storage is limited, so use the JSON backup for projects with large media files.
5. Choose **Export game → Download HTML** to download one standalone HTML file. Double-click it to play locally. To embed it in Genially, publish that file to GitHub Pages or another static HTTPS host. In **Export game → Embed iframe**, paste the public URL, choose your dimensions, preview the game and copy the iframe code. To return to the presentation, set the custom Continue URL before exporting.

The original 5×5 cipher combines I and J. The full-alphabet mode supports English, Spanish, French, German, Italian, Portuguese, Russian, Pinyin and a custom sequence of graphemes. Unsupported characters pass through unchanged. The editor flags unsupported letters and numbers and warns when normalization merges distinctions. With a manually ordered grid, supply enough clues for players to reconstruct the order.

## Symbol Maths Builder

The editor opens with **The Midnight Delivery**, an editable Christmas puzzle. The workshop safe opens with **6434**.

1. In **Symbols**, add a collection or upload your own PNG, JPG or WebP pictures. Name each symbol and assign its integer value.
2. In **Equations**, add pictures, constants and operators to each row. You can also generate an editable puzzle. Set the domain in **Project** for manual puzzles and check the solution status before sharing.
3. In **Final Challenge**, choose a secret number, telephone number, lock, password or symbol sequence. Build a code by ordering symbols or type a custom answer. Telephone numbers and lock combinations preserve leading zeros when enabled.
4. In **Design**, apply a theme, upload artwork and fonts, and drag or resize layers in Edit mode. The puzzle canvas uses 16:9 on wide screens and reflows its interactive regions on narrow screens. Use **Hints** and **Gameplay** to set assistance, sound and animations.
5. Save in the browser or export a project JSON backup. In **Export**, download the standalone game. Host the game file separately, then paste its public URL into **Embed iframe** for a Genially-ready snippet.

Symbol Maths uses integer answers and exact fractions for intermediate arithmetic. Manual search reports when it hits its verification limit. Generated puzzles use at most 12 symbols, between −100 and 100, with at least one equation per symbol. Standalone files include the answer data needed for offline validation.

## Hosting

Serve the repository root for the directory and editor. For GitHub Pages, select **Settings → Pages → Deploy from a branch → main → / (root)**. The editor uses relative paths, needs no build step and can be hosted under a repository subpath. The standalone export contains its own scripts, styles and media.

Progress lives in the browser when storage is available, including after a reload. File URLs and third-party embeds may have restricted storage. The game still runs for the current session. Uploaded font coverage warnings are based on browser glyph measurements and can miss some unsupported characters. Standalone games contain their solution data in the HTML source.

## Tests

Run the cipher tests with Node.js:

```sh
node --test keyword-cipher/tests/cipher.test.cjs symbol-maths/tests/math.test.cjs
```

For the browser test, install Playwright for Python and its Chromium browser. Provide a valid font file installed on your machine or available as a test fixture.

```sh
python3 -m pip install playwright
python3 -m playwright install chromium
python3 keyword-cipher/tests/browser.py --font /path/to/test-font.ttf
```

The browser test covers editor uploads, drag and undo/redo, project reload and import/export, templates, safe serialization, and play from an independent exported file with networking disabled. It solves the puzzle using tablet touch emulation and checks persisted progress, completion, restart and gameplay in a sandboxed iframe.

For the Symbol Maths browser test, run:

```sh
python3 symbol-maths/tests/browser.py --font /path/to/test-font.ttf
```

The test uploads artwork and a font, saves and reopens the project, copies and previews an iframe, and plays the separately exported file offline with touch input at mobile and tablet widths.
