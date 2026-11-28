import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
const html=readFileSync(new URL('../fleet-command-centre.html',import.meta.url),'utf8');
const seed=html.match(/<script id="seed" type="application\/json">([\s\S]*?)<\/script>/)[1];
const js=html.match(/<script>([\s\S]*?)<\/script>/)[1];
function setup(){
 const storage=new Map(), elements=new Map(), handlers={};
 const document={getElementById(id){if(!elements.has(id))elements.set(id,{textContent:id==='seed'?seed:'',innerHTML:''});return elements.get(id)},addEventListener(name,fn){handlers[name]=fn}};
 const context=vm.createContext({document,localStorage:{getItem:k=>storage.get(k)??null,setItem:(k,v)=>storage.set(k,v)},console});
 vm.runInContext(js,context);
 return {storage,run:s=>vm.runInContext(s,context),handlers};
}
test('SFCC direct Scout import preserves quality and inventory boundaries',()=>{
 const {storage,run,handlers}=setup();
 const key='mfa.oreQualityScout.sightings.v1';
 const raw=[{ore:'Beryl',percent:95,score:950,location:'Test',createdAt:'2026-11-28',confirmed:false},null,{ore:'bad',percent:101}];
 storage.set(key,JSON.stringify(raw));
 const click=()=>handlers.click({target:{closest:()=>({dataset:{action:'sameOrigin'}})}});
 click();
 let s=JSON.parse(storage.get('sfcc.state.v1'));
 assert.equal(s.sightings.length,1);assert.equal(s.sightings[0].actualQuality,null);assert.equal(s.lots.length,0);
 run('S.sightings[0].actualQuality=1000;S.sightings[0].qualityVerified=true;save()');
 raw[0].confirmed=true;storage.set(key,JSON.stringify(raw));click();
 s=JSON.parse(storage.get('sfcc.state.v1'));
 assert.equal(s.sightings.length,1);assert.equal(s.sightings[0].actualQuality,1000);assert.equal(s.sightings[0].qualityVerified,true);assert.equal(s.sightings[0].confirmed,true);assert.equal(s.lots.length,0);
 assert.equal(storage.get(key),JSON.stringify(raw));
});
test('SFCC preset totals stay inside seed planning budgets',()=>{
 const data=JSON.parse(seed);
 for(const ship of data.ships)for(const [name,pips] of Object.entries(ship.presets)){
  assert.ok(pips.reduce((a,b)=>a+b,0)<=ship.budget,ship.id+' '+name);
  assert.equal(pips.length,ship.caps.length);
 }
});
test('MFA navigation and Pages asset inclusion',()=>{
 for(const path of ['../index.html','../ore-quality-scout.html','../scripts/build-pages.mjs'])assert.match(readFileSync(new URL(path,import.meta.url),'utf8'),/fleet-command-centre\.html/);
});
