const EmbedExport = (() => {
  function settings(url, width, height, responsive, fullscreen, border) {
    let parsed;
    try { parsed = new URL(url.trim()); } catch { return null; }
    if (!['http:', 'https:'].includes(parsed.protocol) || parsed.username || parsed.password) return null;
    const validSize = n => Number.isInteger(n) && n >= 1 && n <= 10000;
    if (!validSize(width) || !validSize(height)) return null;
    const styles = [border ? 'border:1px solid #777;' : 'border:0;'];
    if (responsive) styles.push('display:block;width:100%;height:auto;aspect-ratio:'+width+' / '+height+';box-sizing:border-box;');
    return {url:parsed.href, width, height, fullscreen, style:styles.join('')};
  }

  function markup({url, width, height, fullscreen, style}) {
    const escaped = url.replace(/[&"<>]/g, char => ({'&':'&amp;', '"':'&quot;', '<':'&lt;', '>':'&gt;'})[char]);
    return [
      '<iframe', '  src="'+escaped+'"', '  title="Keyword cipher game"', '  width="'+width+'"',
      '  height="'+height+'"', '  style="'+style+'"', ...(fullscreen ? ['  allowfullscreen'] : []),
      '  loading="lazy">', '</iframe>'
    ].join('\n');
  }

  function connect(downloadHTML) {
    const $ = id => document.getElementById(id);
    const dialog = $('game-export-dialog');
    const tabs = Array.from(dialog.querySelectorAll('[role=tab]'));
    const url = $('embed-url');
    const width = $('embed-width');
    const height = $('embed-height');
    const code = $('embed-code');
    const copy = $('embed-copy');
    const preview = $('embed-preview');
    const status = $('embed-status');
    const area = $('embed-preview-area');
    const frameHost = $('embed-frame');
    let options;
    let timer;

    function select(tab, focus = false) {
      for (const item of tabs) {
        item.setAttribute('aria-selected', String(item === tab));
        item.tabIndex = item === tab ? 0 : -1;
        $(item.getAttribute('aria-controls')).hidden = item !== tab;
      }
      if (focus) tab.focus();
    }
    for (const tab of tabs) {
      tab.onclick = () => select(tab);
      tab.onkeydown = event => {
        const index = {ArrowLeft:1-tabs.indexOf(tab), ArrowRight:1-tabs.indexOf(tab), Home:0, End:tabs.length-1}[event.key];
        if (index === undefined) return;
        event.preventDefault();
        select(tabs[index], true);
      };
    }
    function clearPreview() {
      clearTimeout(timer);
      frameHost.replaceChildren();
      area.hidden = true;
    }
    $('export-game').onclick = () => {
      $('html-export-status').textContent = '';
      dialog.showModal();
    };
    $('download-game-html').onclick = () => { $('html-export-status').textContent = downloadHTML(); };
    dialog.addEventListener('close', () => {
      clearPreview();
      status.textContent = '';
    });

    function update() {
      clearPreview();
      options = settings(url.value, width.valueAsNumber, height.valueAsNumber,
        $('embed-responsive').checked, $('embed-fullscreen').checked, $('embed-border').checked);
      code.value = options ? markup(options) : '';
      copy.disabled = preview.disabled = !options;
      status.textContent = options || !url.value.trim() ? '' :
        !width.validity.valid || !height.validity.valid ? 'Enter a whole number from 1 to 10,000 for each dimension.' :
          'Enter a full HTTP or HTTPS game URL without login credentials.';
    }
    $('iframe-export-panel').addEventListener('input', event => {
      if (event.target !== code) update();
    });
    copy.onclick = async () => {
      const value = code.value;
      let copied = false;
      try {
        await navigator.clipboard.writeText(value);
        copied = true;
      } catch {
        if (code.value !== value) return;
        code.select();
        try { copied = document.execCommand('copy'); } catch {}
        if (copied) copy.focus();
      }
      if (code.value === value) status.textContent = copied ? 'Iframe code copied.' : 'Code selected. Press Ctrl+C or Command+C to copy.';
    };
    preview.onclick = () => {
      clearPreview();
      if (location.protocol === 'https:' && options.url.startsWith('http:')) {
        status.textContent = 'Use an HTTPS game URL to preview it from this HTTPS editor.';
        return;
      }
      const frame = document.createElement('iframe');
      frame.title = 'Embedded game preview';
      frame.width = options.width;
      frame.height = options.height;
      frame.style.cssText = options.style;
      frame.allowFullscreen = options.fullscreen;
      frame.sandbox = 'allow-scripts allow-popups allow-popups-to-escape-sandbox';
      frame.referrerPolicy = 'no-referrer';
      frame.onload = () => {
        clearTimeout(timer);
        status.textContent = '';
      };
      frame.onerror = () => {
        clearTimeout(timer);
        status.textContent = 'The preview could not load. Check the URL and the host’s iframe permissions.';
      };
      status.textContent = 'Loading the preview…';
      timer = setTimeout(() => { status.textContent = 'The preview is taking longer than expected. Check the URL and the host’s iframe permissions.'; }, 10000);
      frame.src = options.url;
      area.hidden = false;
      frameHost.append(frame);
    };
    update();
  }

  return {connect};
})();
