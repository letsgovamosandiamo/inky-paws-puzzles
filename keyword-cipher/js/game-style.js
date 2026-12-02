const gameCSS = `
.ip-game{color:#272624;font:16px/1.45 system-ui,sans-serif;overflow:hidden;background:#fffaf1;border-radius:14px;box-sizing:border-box}
.ip-game *{box-sizing:border-box}
.ip-stage{position:relative;aspect-ratio:16/9;isolation:isolate;background-color:var(--backdrop);background-image:radial-gradient(ellipse at 50% 0%,#ffffff42,transparent 75%),repeating-linear-gradient(135deg,#ffffff0a 0 1px,transparent 1px 9px);container-type:inline-size}
.ip-stage[data-pattern=royal]{background-image:repeating-conic-gradient(#fff1 0 25%,transparent 0 50%);background-size:36px 36px}
.ip-stage[data-pattern=plain]{background-image:none}
.ip-stage[data-pattern=petals]{background-image:radial-gradient(circle,#fff4 12%,transparent 15%);background-size:41px 41px}
.ip-stage[data-pattern=sea]{background-image:repeating-radial-gradient(ellipse at bottom,#fff2 0px,transparent 20px 54px)}
.ip-stage[data-pattern=evergreen]{background-image:radial-gradient(circle,#f3c68877 1px,transparent 2px),radial-gradient(ellipse at top,#35816b,transparent 72%);background-size:27px 27px,100% 100%}
.ip-backdrop,.ip-layer>img{position:absolute;inset:0;width:100%;height:100%}
.ip-backdrop{background-repeat:no-repeat;pointer-events:none}
.ip-layer{position:absolute;min-width:0}
.ip-decoration:not(.ip-editable){pointer-events:none}
.ip-layer>img{object-fit:fill;pointer-events:none}
.ip-layer h1,.ip-instructions>div{position:relative;margin:0;background:var(--paper);padding:.25em .5em;border-radius:.4em;overflow-wrap:anywhere;max-height:100%;overflow:auto}
.ip-sheet,.ip-decoder{background:var(--paper);border-radius:12px;box-shadow:0 4px 16px #160f0b50}
.ip-sheet:has(>img),.ip-decoder:has(>img){background:transparent}
.ip-sheet:before,.ip-decoder:before{content:'';position:absolute;inset:4%;border:1px solid color-mix(in srgb,var(--accent),transparent 65%);border-radius:6px;pointer-events:none}
.ip-sheet:has(>img):before,.ip-decoder:has(>img):before{display:none}
.ip-message{position:absolute;overflow:auto;white-space:pre-wrap;overflow-wrap:anywhere}
.ip-game button,.ip-game input,.ip-game a{font:inherit}
.ip-game button,.ip-game a{cursor:pointer}
.ip-game :focus-visible{outline:3px solid #2967ae;outline-offset:2px}
.ip-glyph{display:inline;padding:0 .025em;border:0;border-radius:.15em;background:#0000;color:inherit;letter-spacing:inherit;font-weight:inherit;line-height:inherit!important}
.ip-glyph.active{background:#ffe4a6;color:#382c1d;box-shadow:0 0 0 1px var(--accent)}
.ip-glyph.decoded{color:#12654c;text-decoration:underline}
.ip-grid{position:absolute;inset:6% 7%;display:grid;align-content:safe center;justify-content:safe center;overflow:auto;gap:var(--ip-cell-gap)}
.ip-cell{min-height:var(--ip-cell-height);position:relative;display:grid;grid-template-rows:repeat(2,minmax(0,1fr));min-width:0;line-height:1}
.ip-slot{width:100%;height:100%;text-align:center;background:none;color:inherit;border:0;padding:0;min-width:0}
span.ip-slot{display:grid;place-items:center}
.ip-slot[data-part=lower]{border-block-start:1px solid color-mix(in srgb,var(--accent),transparent 60%)}
.ip-keyword .ip-slot[data-part=upper]{font-weight:900}
.ip-cell.ip-matched{background:#ffdc85!important;color:#362b1e}
.ip-inactive{background:#0002;border-radius:4px}
.ip-coordinate{position:absolute;top:1px;left:2px;font:10px/1 system-ui;pointer-events:none}
.ip-controls{display:flex;align-items:center;flex-wrap:wrap;gap:9px;padding:16px;background:#fffaf1;border-top:1px solid #ddd2be}
.ip-controls input:not([type=range]){width:8ch;margin-inline-start:4px;padding:7px;border:1px solid #a89b86;border-radius:6px}
.ip-controls #ip-answer{width:5ch}
.ip-controls button,.ip-end a{min-height:37px;border:1px solid #dfd0b6;border-radius:8px;background:#f2e6ce;padding:6px 11px;color:#342c20}
.ip-controls button:hover,.ip-end a:hover{background:#ecd6ae}
.ip-progress,.ip-status{width:100%;margin:0;font-size:14px}.ip-status:empty{display:none}
.ip-hint,.ip-end{width:100%;padding:14px;background:var(--paper);border-radius:10px}
.ip-hint img,.ip-end img{display:block;max-width:100%;max-height:200px;margin:8px auto}
.ip-end h2,.ip-end p{margin:.35em 0}.ip-end button,.ip-end a{display:inline-block;margin:.4em}
.ip-reveal{white-space:pre-wrap}
.ip-editable{cursor:move;touch-action:none;outline:1px dashed #fff9}
.ip-editable .ip-message,.ip-editable .ip-grid{pointer-events:none}
.ip-editable.ip-selected{outline:2px solid #6bc4fc}
.ip-layer-label{position:absolute;z-index:1;top:0;left:0;border:0;background:#145671;color:white;font:11px system-ui!important;padding:2px 5px;max-width:100%;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;display:none}
.ip-selected .ip-layer-label{display:block}
.ip-resize{position:absolute;width:16px;height:16px;bottom:-7px;right:-7px;background:#fff;border:2px solid #2195d1;border-radius:3px;cursor:nwse-resize;z-index:2}
.ip-game[data-animation=fade] .ip-stage{animation:ip-fade .3s both}
.ip-game[data-animation=letter] .ip-glyph.decoded{animation:ip-fade .28s both}
.ip-game[data-animation=paper] .ip-sheet{animation:ip-paper .35s both;transform-origin:top}
.ip-game[data-animation=grid] .ip-cell{animation:ip-fade .3s both}
.ip-end[data-celebrate=true]{animation:ip-fade .45s both}
@keyframes ip-paper{from{clip-path:inset(0 0 85% 0)}to{clip-path:inset(0)}}
@keyframes ip-fade{from{opacity:.35}to{opacity:1}}
@container (max-width:720px){
  .ip-stage .ip-type{font-size:clamp(10px,min(var(--ip-role-size),4cqw),34px)!important}
  .ip-grid{gap:min(var(--ip-cell-gap), .65cqw)}
  .ip-cell{min-height:max(38px,min(var(--ip-cell-height),8cqw))}
  .ip-coordinate{font-size:clamp(5px,1.1cqw,10px)}
  .ip-stage .ip-message{font-size:clamp(9px,min(var(--ip-role-size),3.2cqw),23px)!important}
  .ip-instructions>div{font-size:clamp(8px,min(var(--ip-role-size),2.6cqw),17px)!important}
}
@media(prefers-reduced-motion:reduce){.ip-game *{animation:none!important}}
`;
