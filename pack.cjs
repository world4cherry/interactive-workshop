const fs=require('node:fs'),path=require('node:path');
process.chdir(__dirname);
const read=f=>fs.readFileSync(f,'utf8');
const {publish}=require('./src/snow/publication.js');
const {SHELF,DESK}=require('./src/organize/templates.js');
const {PENCIL_TRIAL}=require('./src/organize/pencil-trial.js');
function build({dir,css,out},player,emit=true){
 const source=require('esbuild').buildSync({entryPoints:[dir+'/app.js'],platform:'browser',format:'iife',bundle:true,write:false,target:'es2022',minify:true,legalComments:'inline',loader:{'.glb':'binary','.png':'dataurl'}}).outputFiles[0].text;
 const html=read(dir+'/index.html').replace('/*CSS*/',()=>css.map(f=>read(dir+'/'+f)).join('\n')).replace('/*JS*/',()=> '/* Three.js\n'+read(path.resolve(require.resolve('three'),'../../LICENSE'))+'*/\n'+source.replace(/<\/script/gi,'<\\/script'));
 const page=html;
 let offline=page;
 if(out==='snow.html'||out==='snow-editor.html'){
   const editor=out==='snow-editor.html'?'\n'+read('licenses/three-editor.txt'):'';
   const credits='Rapier 3D · @dimforge/rapier3d-compat\n'+read('licenses/rapier.txt')+'\n'+read('licenses/kenney-snow.txt')+editor;
   offline=page.replace('</head>',()=>'<script type="text/plain" id="credits">'+credits.replace(/<\/script/gi,'<\\/script')+'</script></head>');
 }
 if(player)offline=offline.replace('/*PLAYER*/',()=>JSON.stringify(player).replace(/</g,'\\u003c'));
 if(emit){fs.writeFileSync(out,offline);console.log(out,Buffer.byteLength(offline));}
 return offline;
}

// Keep the common player in memory; only the launch level and editor are written.
const player=build({dir:'src/snow',css:['snow.css'],out:'snow.html'},undefined,false);
const aurora=publish(player,JSON.parse(read('src/snow/levels/aurora.json')));
fs.writeFileSync('aurora.html',aurora);
console.log('aurora.html',Buffer.byteLength(aurora));
for(const [out,level] of [['shelf.html',SHELF],['desk.html',DESK],['pencil-trial.html',PENCIL_TRIAL],['drawing-desk.html',JSON.parse(read('src/organize/levels/drawing-desk.json'))]]){const html=publish(player,level);fs.writeFileSync(out,html);console.log(out,Buffer.byteLength(html));}
build({dir:'src/snow-editor',css:['editor.css'],out:'snow-editor.html'},player);
