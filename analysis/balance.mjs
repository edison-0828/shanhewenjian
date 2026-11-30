import {readFileSync,writeFileSync,mkdirSync,existsSync} from 'node:fs';
import {resolve,join} from 'node:path';
import {homedir} from 'node:os';
import {createRequire} from 'node:module';
import {createHash} from 'node:crypto';
const root=resolve(import.meta.dirname,'..'),out=join(root,'outputs','balance');mkdirSync(out,{recursive:true});
let chromium;
try{({chromium}=await import('playwright'));}catch{
  const require=createRequire(join(process.env.CODEX_HOME||join(homedir(),'.codex'),'skills','develop-web-game','scripts','web_game_playwright_client.js'));
  ({chromium}=require('playwright'));
}
const mode=process.argv[2]||'pilot',seeds=Number(process.argv[3]||4),maxWaves=Number(process.argv[4]||3);
const firstSeed=Number(process.argv[5]||1);
const browser=await chromium.launch({headless:true}),page=await browser.newPage();
const errors=[];page.on('pageerror',e=>errors.push(e.message));
try{
  const current=mode.includes('verify'),snapshot=join(out,'game-before.html');
  const gamePath=!current&&existsSync(snapshot)?snapshot:join(root,'outputs','night-ferry.html');
  await page.goto('file:///'+gamePath.replaceAll('\\','/'));
  await page.addScriptTag({content:readFileSync(join(root,'analysis','balance-engine.js'),'utf8')});
  const sourceFiles=['game.html','sword-schools.js','buff-arts.js','ordinary-arts.js','difficulty.js','ultimate.js','ultimate-schools.js'];
  const hash=createHash('sha256');for(const file of sourceFiles)hash.update(readFileSync(join(root,'work',file)));
  const liveHash=hash.digest('hex'),sourceHash=gamePath===snapshot?JSON.parse(readFileSync(join(out,'game-before.json'),'utf8')).sourceHash:liveHash;
  const result={mode,seeds,firstSeed,maxWaves,sourceHash,gamePath,htmlHash:createHash('sha256').update(readFileSync(gamePath)).digest('hex'),dt:1/30,generatedAt:new Date().toISOString(),rows:[],errors};
  const save=()=>writeFileSync(join(out,mode+'.json'),JSON.stringify(result,null,2));
  if(mode.startsWith('micro')){
    for(const rank of [1,3,5])for(const stage of ['base','signature','fusion'])for(const layout of ['boss','line','ring'])for(const school of ['hidden','charge','venom']){
      result.rows.push(await page.evaluate(o=>balance.benchmark(o),{rank,stage,layout,school,chargeBossMultiplier:mode==='micro-tuned'?1.25:mode==='micro-candidate'?1.15:1,smoothVenom:mode==='micro-tuned',venomPierce:mode==='micro-candidate'?2:0}));
    }
    save();console.log(JSON.stringify(result.rows));
  }else{
    const policies=mode==='pilot'||mode==='tuned'?['role']:['casual','candidate','capped','cap1','cap05','leech3','verify'].includes(mode)||mode.startsWith('holdout')?['casual']:mode==='charge25'?['role','casual']:['role','neutral'];
    const roster=['candidate-full','verify-full'].includes(mode)?['charge','venom']:mode==='holdout-pierce'?['venom']:['charge25','cap1','cap05','holdout-charge','leech3'].includes(mode)?['charge']:['hidden','charge','venom'];
    for(const policy of policies)for(let seed=firstSeed;seed<firstSeed+seeds;seed++)for(const school of roster){
      const candidate=['candidate','capped','candidate-full'].includes(mode);
      const row=await page.evaluate(o=>balance.campaign(o),{seed,school,policy,maxWaves,maxTime:maxWaves*270,adaptive:mode!=='fixed',chargeBossMultiplier:mode==='tuned'||mode==='charge25'?1.25:candidate||mode.startsWith('cap')||mode==='holdout-charge'?1.15:1,venomPierce:candidate||mode==='holdout-pierce'?2:0,leechCap:mode==='capped'?.02:mode==='cap1'?.01:mode==='cap05'||mode==='holdout-charge'||mode==='candidate-full'?.005:0,bonuses:mode==='candidate'||mode==='leech3'?{charge:{lifesteal:.03}}:{}});
      result.rows.push({...row,policy});save();
      console.log(JSON.stringify({policy,seed,school,win:row.win,wave:row.wave,time:Math.round(row.time),kills:row.kills,level:row.level,wallMs:Math.round(row.wallMs)}));
    }
  }
  if(errors.length)throw Error(errors.join('\n'));
}finally{await browser.close();}
