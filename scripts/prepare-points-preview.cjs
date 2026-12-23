#!/usr/bin/env node
'use strict';
// Private test copy only. Never run this script in the official Pages directory.
const fs=require('node:fs'),path=require('node:path'),{gunzipSync,gzipSync}=require('node:zlib');
const root=path.resolve(__dirname,'..'),out=path.resolve(process.argv[2]||path.join(root,'output/points-preview'));
if(out===root||out.startsWith(root+path.sep+'src'))throw Error('Choose a separate preview directory.');
const app=path.join(out,'app');fs.mkdirSync(app,{recursive:true});
let html=Buffer.concat([1,2,3].map(i=>gunzipSync(fs.readFileSync(path.join(root,`app-part-${i}.gz`))))).toString();
for(const [a,b] of [
 ["const KEY = 'mario-cartes-eps';","const KEY = 'mario-run-points-test';"],
 ["const IDB_PRIMARY_NAME='mario-run-eps-primary-v1';","const IDB_PRIMARY_NAME='mario-run-points-test-primary-v1';"],
 ["const IDB_MIRROR_DB='mario-run-eps-safe-v1'","const IDB_MIRROR_DB='mario-run-points-test-safe-v1'"],
]){if(html.split(a).length!==2)throw Error('Preview namespace anchor: '+a);html=html.replace(a,b);}
const bytes=Buffer.from(html),size=Math.ceil(bytes.length/3);
for(let i=0;i<3;i++)fs.writeFileSync(path.join(app,`app-part-${i+1}.gz`),gzipSync(bytes.subarray(i*size,Math.min(bytes.length,(i+1)*size)),{level:9}));
for(const name of ['index.html','sw.js','manifest.json','icon-180.png','icon-192.png','icon-512.png','icon-maskable-512.png']){
 let data=fs.readFileSync(path.join(root,name));
 if(name==='index.html'||name==='sw.js')data=Buffer.from(data.toString().replaceAll('mario-run:','mario-run-points-test:'));
 fs.writeFileSync(path.join(app,name),data);
}
const {fixture}=require('../tests/helpers/points-app.cjs'),h=fixture({pupils:35});
h.c.name='Classe fictive · 35 élèves · points';h.c.sessions=[];h.c.players[0].name='Élève fictif au prénom composé et au nom particulièrement long';
for(const p of h.c.players){p.xp=0;p.carr=0;p.log=[];}h.state.preparation.gpMinutes=0;
fs.writeFileSync(path.join(out,'classe-fictive-35.json'),JSON.stringify(h.app.makeBackupEnvelope('class')));
fs.writeFileSync(path.join(out,'index.html'),'<!doctype html><html lang="fr"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Mario Run · essai course aux points</title><style>body{font:18px system-ui;line-height:1.55;max-width:680px;margin:40px auto;padding:20px;background:#f2f5f9;color:#17213a}a{display:block;background:#17733a;color:white;border-radius:12px;padding:18px;margin:16px 0;font-weight:bold}small{display:block}</style><h1>Mario Run EPS · Course aux points</h1><p>V131.62 alpha 1 · essai privé. Stockage et cache séparés de l’application officielle. Utiliser uniquement des données fictives.</p><a href="./app/">Ouvrir l’application de test</a><a href="./classe-fictive-35.json" download>Classe fictive de 35 élèves</a><p>Télécharger la classe, puis l’importer depuis le centre des sauvegardes de l’application. Choisir ensuite la séance à reprendre.</p><small>Référence : VMA 12 km/h, 180 s, 40 × 20 m, barème 1 / 2 / 4 → maximum théorique 64 points.</small></html>');
console.log(JSON.stringify({directory:out,app:path.join(out,'app'),storage:'mario-run-points-test',pupils:35}));
