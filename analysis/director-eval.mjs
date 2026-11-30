import {readFileSync,writeFileSync,mkdirSync} from 'node:fs';
import {resolve,join} from 'node:path';
import {createRequire} from 'node:module';
import {homedir} from 'node:os';
const root=resolve(import.meta.dirname,'..'),out=join(root,'outputs','director');mkdirSync(out,{recursive:true});
const require=createRequire(join(process.env.CODEX_HOME||join(homedir(),'.codex'),'skills','develop-web-game','scripts','web_game_playwright_client.js'));
const {chromium}=require('playwright');
const version=process.argv[2]||'after',seedCount=Number(process.argv[3]||8),mode=process.argv[4]||'campaign';
const browser=await chromium.launch({headless:true}),page=await browser.newPage(),errors=[];
page.on('pageerror',e=>errors.push(e.message));
try{
  const file=version==='before'?join(out,'before.html'):join(root,'outputs','night-ferry.html');
  await page.goto('file:///'+file.replaceAll('\\','/'));
  if(mode==='draws'){
    const samples=await page.evaluate(()=>{
      const results=[];
      for(const style of ['hidden','charge','venom']){
        const oldRandom=Math.random;let seed=20261130;
        Math.random=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296;};
        try{
          start();resume();game.school=style;game.level=5;game.wave=1;game.hero.arts={};
          const part=schoolFusion()[1].recipe[0];equipArt(part,1);
          let material=0,personal=0,duplicate=0,rare=0,red=0,repeated=0,last=[],formOffers=0;
          for(let i=0;i<3000;i++){
            const pack=draftChoices();
            if(typeof offerKey==='undefined'){const form=swordFormCard();if(form)pack[2]=form;}
            const keys=pack.map(c=>c.type==='基础剑法'?'form':c.illustration||c.name);
            if(pack.some(c=>c.illustration===part))material++;
            if(pack.some(c=>schoolArts[c.illustration]?.school===style||schoolBuffs[style][c.illustration]))personal++;
            if(new Set(keys).size!==3)duplicate++;
            rare+=pack.filter(c=>c.rarity>=3).length;red+=pack.filter(c=>c.rarity>=4).length;
            formOffers+=pack.some(c=>c.type==='基础剑法');repeated+=keys.filter(k=>last.includes(k)).length;last=keys;
            if(typeof offerKey==='function'){
              if(pack.some(c=>c.rarity>3))throw Error('early rarity ceiling failed');
              if(game.draftState.sinceSchool>3||game.draftState.sinceSignature>4||game.draftState.sinceForm>3||game.draftState.sinceRare>5)throw Error('pity boundary failed');
            }
          }
          results.push({school:style,packs:3000,materialRate:material/3000,schoolRate:personal/3000,rarePerPack:rare/3000,earlyOrangeRed:red,duplicates:duplicate,formRate:formOffers/3000,repeatedPerPack:repeated/3000});
        }finally{Math.random=oldRandom;}
      }
      return results;
    });
    writeFileSync(join(out,version+'-draws.json'),JSON.stringify({version,samples,errors},null,2));console.log(JSON.stringify(samples));
  }else{
    await page.addScriptTag({content:readFileSync(join(root,'analysis','balance-engine.js'),'utf8')});
    const result={version,seedCount,rows:[],errors};
    for(const policy of ['role','casual'])for(let seed=1;seed<=seedCount;seed++)for(const school of ['hidden','charge','venom']){
      const row=await page.evaluate(o=>balance.campaign(o),{policy,seed,school,maxWaves:3,maxTime:900});
      result.rows.push({...row,policy});writeFileSync(join(out,version+'-campaign.json'),JSON.stringify(result,null,2));
      console.log(JSON.stringify({version,policy,seed,school,win:row.win,wave:row.wave,level:row.level,kills:row.kills,visible:+row.meanVisible.toFixed(1),max:row.maxEnemies,fusion:row.firstFusionAt&&Math.round(row.firstFusionAt)}));
    }
  }
  if(errors.length)throw Error(errors.join('\n'));
}finally{await browser.close();}
