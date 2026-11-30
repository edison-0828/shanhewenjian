import {createRequire} from 'node:module';
import {join,resolve} from 'node:path';
import {homedir} from 'node:os';
import {mkdirSync,writeFileSync} from 'node:fs';
const root=resolve(import.meta.dirname,'..'),out=join(root,'outputs','director');mkdirSync(out,{recursive:true});
const require=createRequire(join(process.env.CODEX_HOME||join(homedir(),'.codex'),'skills','develop-web-game','scripts','web_game_playwright_client.js'));
const {chromium}=require('playwright');
const count=Number(process.argv[2]||180),version=process.argv[3]||'after';
const browser=await chromium.launch({headless:true});
try{
  const page=await browser.newPage({viewport:{width:844,height:390},isMobile:true,hasTouch:true,deviceScaleFactor:1});
  page.on('console',message=>{if(message.text().startsWith('profile'))console.log(message.text());});
  await page.goto('file:///'+(version==='before'?join(out,'before.html'):join(root,'outputs','night-ferry.html')).replaceAll('\\','/'));
  await page.evaluate(count=>{
    window.requestAnimationFrame=()=>0;frame=()=>{};
    start();resume();game.school='venom';game.wave=3;game.boss=true;game.draftAt=1e9;game.units=[];
    const h=game.hero;h.swordForm=5;h.inv=1000;
    for(const id of Object.keys(schoolBuffs.venom))game.schoolBuffs[id]=true;
    for(const id of ['guCity','windRain','thunderDragon','swords','fire','rain'])equipArt(id,2);
    for(let i=0;i<count;i++){
      const a=i*Math.PI*2/30,r=140+Math.floor(i/30)*52;
      spawn(i%9===0?'shield':i%11===0?'bow':'sword',null,[h.x+Math.cos(a)*r,h.y+Math.sin(a)*r]);
      Object.assign(game.units.at(-1),{hp:100000,max:100000});
    }
    for(let i=0;i<30;i++){update(1/60);draw(1/60);}hud();
  },count);
  await page.screenshot({path:join(out,`dense-mobile-${version}-${count}.png`)});
  const cdp=await page.context().newCDPSession(page);await cdp.send('Emulation.setCPUThrottlingRate',{rate:1});
  const result=await page.evaluate(async()=>{
    const profile={};
    for(const name of ['paintFighter','drawSchoolGround','drawPoisonAura','drawPoisonMark','drawTextures','drawDust','drawEffect','drawQi']){
      const original=window[name];if(typeof original!=='function')continue;
      profile[name]=0;window[name]=function(...args){const t=performance.now();const value=original(...args);profile[name]+=performance.now()-t;return value;};
    }
    const samples=[],updates=[],draws=[];for(let i=0;i<45;i++){
      await new Promise(resolve=>setTimeout(resolve,20));
      const t=performance.now();update(1/60);const u=performance.now();draw(1/60);const d=performance.now();
      updates.push(u-t);draws.push(d-u);samples.push(d-t);
    }
    samples.sort((a,b)=>a-b);
    console.log('profile',JSON.stringify(profile));
    return {cpuThrottle:1,frames:samples.length,meanMs:samples.reduce((a,b)=>a+b)/samples.length,updateMeanMs:updates.reduce((a,b)=>a+b)/updates.length,drawMeanMs:draws.reduce((a,b)=>a+b)/draws.length,p95Ms:samples[Math.floor(samples.length*.95)],maxMs:samples.at(-1),enemies:game.units.length,mode:game.mode,coarse:lowFx,textures:game.textures.length,schoolZones:game.schoolZones.length};
  });
  writeFileSync(join(out,`performance-${version}-${count}.json`),JSON.stringify(result,null,2));console.log(JSON.stringify(result));
}finally{await browser.close();}
