function cipherExport(project, filename) {
  const {id,title,instructions,cipher,play,hints,completion,design,audio} = Projects.read(project);
  return {
    title, filename,
    css: gameCSS + Projects.fontCSS(design.fonts) + `
      body{background:#252528}
      main{max-width:1080px;margin:auto}
      .embedded .ip-stage{max-width:clamp(760px,calc((100dvh - 106px) * 16 / 9),1080px);margin-inline:auto}
      .ip-game{overflow:visible}
      .ip-layer>img{object-fit:contain}
      .ip-decoration{pointer-events:none}
      .ip-controls,.ip-end{overflow-wrap:anywhere}
      .ip-grid{max-inline-size:100%}
      .ip-grid .ip-cell{min-height:0;aspect-ratio:var(--ip-cell-ratio)}
      @media(max-width:759px),(max-height:479px){
        main{max-width:760px}
        .ip-stage{aspect-ratio:auto;display:grid;grid-template-columns:minmax(0,1fr);gap:.6rem;padding:.75rem}
        .ip-stage .ip-layer:not(.ip-decoration){position:relative;inset:auto!important;width:auto!important;height:auto!important;transform:none!important;min-width:0}
        .ip-stage .ip-layer>img{position:relative;display:block;height:auto;max-height:12rem}
        .ip-stage .ip-type,.ip-stage .ip-instructions>div{font-size:max(16px,var(--ip-role-size))!important}
        .ip-stage .ip-message{position:relative;inset:auto!important;width:auto!important;height:auto!important;transform:none!important;padding:.6rem}
        .ip-grid{position:relative;inset:auto;margin:.5rem;padding:3px;max-height:20rem}
        .ip-coordinate,.ip-pair{font-size:8px}
      }
    `,
    source:installCipher.toString()+'\n'+installGame.toString()+'\n'+
      'installCipher(globalThis);installGame(globalThis);const project='+
      PuzzleExport.scriptJSON({id,title,instructions,cipher,play,hints,completion,design,audio})+';'+
      'KeywordGame.mount(document.getElementById("puzzle"),project,{persist:true,exported:true});'
  };
}
