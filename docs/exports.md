# Puzzle export architecture

Load `shared/puzzle-export.js` and `shared/puzzle-export.css` in the editor. Wire the export button with `PuzzleExport.connect(trigger, getPuzzle)`. Return `{title, filename, css, source}` from `getPuzzle`. Throw a descriptive error when the project fails validation.

The source must synchronously mount the existing gameplay code into `#puzzle`. Use `PuzzleExport.scriptJSON` to serialize project data into that source. Keep the output independent of the editor and package uploaded assets as data URLs. Both formats run under a Content Security Policy that permits bundled code and assets. The iframe uses a sandbox with an opaque origin. It permits script execution and local form submit handlers. The Content Security Policy blocks form navigation. Treat browser storage as optional.

The HTML download and iframe share a document shell. The iframe holds that document in `srcdoc` with a UTF-8 Base64 player payload. The bootstrap marks the document ready after the player mounts, then removes the fixed loading overlay. On execution failure it replaces the overlay text with an alert. Export size reports the byte count of the complete snippet, including markup and encoded assets.

Choose proportional sizing for authored stages and a readable flow for compact viewports. Preserve player state across reflow. Scroll the document or a reachable content region when a puzzle needs more space. Test long strings, larger grids, image assets, short viewports and completion content.

Register each builder's editor export fixture and gameplay check in `tests/export_browser.py`. Run the shared Node and browser suites shown in the README. GitHub Actions runs them on pushes and pull requests. For host verification, paste the generated code into a real Genially presentation and verify playback and resizing there. Host filtering and snippet limits can differ from the local browser wrapper.
