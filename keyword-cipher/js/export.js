const Standalone = (() => {
  function scriptJSON(value) {
    return JSON.stringify(value).replace(/[<>&\u2028\u2029]/g, char => '\\u'+char.charCodeAt(0).toString(16).padStart(4,'0'));
  }
  function html(project) {
    const copy = Projects.read(project);
    const {id,title,instructions,cipher,play,hints,completion,design,audio} = copy;
    const data = scriptJSON({id,title,instructions,cipher,play,hints,completion,design,audio});
    return '<!doctype html>\n<html lang="en"><head><meta charset="utf-8">'+
      '<meta name="viewport" content="width=device-width, initial-scale=1">'+
      '<meta http-equiv="Content-Security-Policy" content="default-src \'none\'; style-src \'unsafe-inline\'; script-src \'unsafe-inline\'; img-src data:; font-src data:; media-src data:">'+
      '<title>Keyword Cipher · Inky Paws Puzzles</title><style>'+
      'body{margin:0;background:#252528;padding:clamp(0px,2vw,20px)}main{max-width:1080px;margin:auto}'+
      gameCSS+Projects.fontCSS(design.fonts)+'</style></head><body><main id="puzzle"></main>'+
      '<script>'+installCipher.toString()+'\n'+installGame.toString()+'\n'+
      'installCipher(globalThis);installGame(globalThis);const project='+data+';'+
      'document.title=project.title;KeywordGame.mount(document.getElementById("puzzle"),project,{persist:true});'+
      '</script></body></html>';
  }
  return {html,scriptJSON};
})();
