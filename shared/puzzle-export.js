// Both formats run the same player and use the same document shell.
const PuzzleExport = (() => {
  const escape = value => String(value).replace(/[&"<>]/g, char =>
    ({'&':'&amp;', '"':'&quot;', '<':'&lt;', '>':'&gt;'})[char]);
  const scriptJSON = value => JSON.stringify(value).replace(/[<>&\u2028\u2029]/g, char =>
    '\\u' + char.charCodeAt(0).toString(16).padStart(4, '0'));
  const bytes = value => new TextEncoder().encode(value);

  function base64(value) {
    const buffer = bytes(value);
    const chunks = [];
    for (let start = 0; start < buffer.length; start += 16384)
      chunks.push(String.fromCharCode(...buffer.subarray(start, start + 16384)));
    return btoa(chunks.join(''));
  }

  function start(code) {
    const status = document.getElementById('puzzle-loading');
    const host = document.getElementById('puzzle');
    const fail = () => {
      host.replaceChildren();
      status.setAttribute('role', 'alert');
      status.textContent = 'This puzzle could not start. Export it again from the builder.';
    };
    const player = document.createElement('script');
    try {
      player.textContent = code();
      player.addEventListener('error', fail);
      document.body.append(player);
      if (host.dataset.ready === 'true') status.remove();
      else fail();
    } catch {
      fail();
    } finally {
      player.remove();
      document.getElementById('puzzle-bootstrap').remove();
    }
  }

  function html({title, css, source}, embedded = false) {
    const code = source + '\n;document.getElementById("puzzle").dataset.ready = "true";';
    const payload = embedded
      ? 'new TextDecoder("utf-8",{fatal:true}).decode(Uint8Array.from(atob(' + scriptJSON(base64(code)) + '), c => c.charCodeAt(0)))'
      : scriptJSON(code);
    return '<!doctype html><html lang="en"><head><meta charset="utf-8">' +
      '<meta name="viewport" content="width=device-width,initial-scale=1">' +
      '<meta http-equiv="Content-Security-Policy" content="default-src \'none\'; style-src \'unsafe-inline\'; script-src \'unsafe-inline\'; img-src data:; font-src data:; media-src data:; form-action \'none\'">' +
      '<title>' + escape(title) + '</title><style>' +
      'body{margin:0}#puzzle-loading{position:fixed;inset:0;z-index:1000;display:grid;place-content:center;padding:1rem;text-align:center;background:#fffaf1;color:#272624;font:1rem system-ui}' +
      css.replace(/<\/style/gi, '<\\/style') + '</style></head><body class="' + (embedded ? 'embedded' : 'standalone') + '">' +
      '<div id="puzzle-loading" role="status">Loading puzzle…</div><main id="puzzle"></main>' +
      '<script id="puzzle-bootstrap">(' + start.toString() + ')(() => ' + payload + ')</script></body></html>';
  }

  function iframe(puzzle, {width, height, responsive, fullscreen, border}) {
    if (![width, height].every(n => Number.isInteger(n) && n >= 1 && n <= 10000))
      throw new Error('Enter a whole number from 1 to 10,000 for each dimension.');
    const style = 'display:block;box-sizing:border-box;' + (border ? 'border:1px solid #777;' : 'border:0;') +
      (responsive ? 'width:100%;height:auto;aspect-ratio:' + width + ' / ' + height + ';' : '');
    return '<iframe title="' + escape(puzzle.title) + '" width="' + width + '" height="' + height +
      '" style="' + style + '" sandbox="allow-scripts allow-forms allow-popups allow-popups-to-escape-sandbox"' +
      (fullscreen ? ' allowfullscreen' : '') + ' srcdoc="' + escape(html(puzzle, true)) + '"></iframe>';
  }

  function connect(trigger, getPuzzle, options = {}) {
    const dialog = document.createElement('dialog');
    dialog.id = 'game-export-dialog';
    dialog.setAttribute('aria-labelledby', 'export-title');
    dialog.innerHTML = `
      <header class="export-header"><h2 id="export-title">Export game</h2>
        <form method="dialog"><button autofocus>Close</button></form>
      </header>
      <button type="button" id="download-game-html">Download HTML</button>
      <button type="button" id="get-iframe" aria-expanded="false" aria-controls="iframe-export-panel">Get iframe</button>
      <section id="iframe-export-panel" hidden>
        <div class="dimension-grid">
          <label class="field">Width (px)<input id="embed-width" type="number" min="1" max="10000" value="960"></label>
          <label class="field">Height (px)<input id="embed-height" type="number" min="1" max="10000" value="540"></label>
        </div>
        <label><input id="embed-responsive" type="checkbox"> Responsive sizing</label>
        <label><input id="embed-fullscreen" type="checkbox" checked> Allow fullscreen</label>
        <label><input id="embed-border" type="checkbox"> Show border</label>
        <label class="field">Iframe code<textarea id="embed-code" readonly rows="5" spellcheck="false"></textarea></label>
        <output id="embed-size"></output>
        <div>
          <button type="button" id="embed-copy" disabled>Copy iframe</button>
          <button type="button" id="embed-preview" disabled>Preview iframe</button>
        </div>
        <div id="embed-frame"></div>
      </section>
      <p id="embed-status" role="status"></p>`;
    document.body.append(dialog);
    const $ = id => dialog.querySelector('#' + id);
    const panel = $('iframe-export-panel');
    const code = $('embed-code');
    const copy = $('embed-copy');
    const preview = $('embed-preview');
    if (options.copyLabel) copy.textContent = options.copyLabel;
    const download = document.createElement('button');
    if (options.downloadIframe) {
      download.type = 'button';
      download.textContent = 'Download iframe code (.txt)';
      preview.after(download);
      download.onclick = () => saveFile(code.value, puzzle.filename + '-iframe.txt', 'text/plain;charset=utf-8');
    }
    const status = $('embed-status');
    const frame = $('embed-frame');
    let puzzle;
    function update() {
      frame.replaceChildren();
      status.textContent = '';
      code.value = '';
      try {
        puzzle ??= getPuzzle();
        code.value = iframe(puzzle, {
          width:$('embed-width').valueAsNumber, height:$('embed-height').valueAsNumber,
          responsive:$('embed-responsive').checked, fullscreen:$('embed-fullscreen').checked,
          border:$('embed-border').checked
        });
      } catch (error) {
        status.textContent = error.message || 'The iframe could not be generated.';
      }
      copy.disabled = preview.disabled = download.disabled = !code.value;
      $('embed-size').textContent = code.value ? new Intl.NumberFormat().format(bytes(code.value).length) + ' bytes' : '';
    }
    trigger.onclick = () => {
      puzzle = undefined;
      status.textContent = '';
      dialog.showModal();
      if (options.openIframe) $('get-iframe').click();
      else if (!panel.hidden) update();
    };
    dialog.addEventListener('close', () => {
      frame.replaceChildren();
      code.value = '';
      puzzle = undefined;
    });
    $('get-iframe').onclick = () => {
      panel.hidden = false;
      $('get-iframe').setAttribute('aria-expanded', 'true');
      update();
    };
    panel.addEventListener('input', event => {
      if (event.target.matches('input')) update();
    });
    $('download-game-html').onclick = () => {
      try {
        puzzle ??= getPuzzle();
        saveFile(html(puzzle), puzzle.filename + '.html', 'text/html;charset=utf-8');
        status.textContent = 'Standalone game downloaded.';
      } catch (error) {
        status.textContent = error.message || 'The HTML could not be downloaded.';
      }
    };
    function saveFile(value, filename, type) {
      const url = URL.createObjectURL(new Blob([value], {type}));
      const link = document.createElement('a');
      link.href = url;
      link.download = filename;
      link.click();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    }
    copy.onclick = async () => {
      const value = code.value;
      try {
        await navigator.clipboard.writeText(value);
        if (code.value === value) status.textContent = 'Iframe code copied.';
      } catch {
        if (code.value !== value) return;
        code.select();
        status.textContent = 'Iframe code selected. Press Ctrl+C or Command+C to copy.';
      }
    };
    preview.onclick = () => {
      frame.innerHTML = code.value;
      status.textContent = '';
    };
  }

  return {html, iframe, connect, scriptJSON};
})();
