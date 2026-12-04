import assert from "node:assert/strict";
import {spawn} from "node:child_process";
import {existsSync,mkdtempSync,writeFileSync,readFileSync} from "node:fs";
import {createServer} from "node:http";
import {platform} from "node:os";
import {resolve} from "node:path";
import {pathToFileURL} from "node:url";

const WINDOWS_CHROME="C:/Program Files/Google/Chrome/Application/chrome.exe";
function findChrome(){
  const fromEnv=process.env.CHROME_PATH?.trim();
  if(fromEnv){
    if(!existsSync(fromEnv))throw new Error("CHROME_PATH does not exist: "+fromEnv);
    return fromEnv;
  }
  const local=process.env.LOCALAPPDATA||"";
  const candidates={
    win32:[
      WINDOWS_CHROME,
      "C:/Program Files (x86)/Google/Chrome/Application/chrome.exe",
      local&&(local+"/Google/Chrome/Application/chrome.exe"),
      local&&(local+"/Chromium/Application/chrome.exe")
    ],
    darwin:[
      "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
      "/Applications/Google Chrome Canary.app/Contents/MacOS/Google Chrome Canary",
      "/Applications/Chromium.app/Contents/MacOS/Chromium"
    ],
    linux:[
      "/usr/bin/google-chrome-stable",
      "/usr/bin/google-chrome",
      "/usr/bin/chromium-browser",
      "/usr/bin/chromium",
      "/snap/bin/chromium"
    ]
  };
  for(const path of (candidates[platform()]||[]).filter(Boolean)){
    if(existsSync(path))return path;
  }
  throw new Error(
    "Chrome was not found. Set CHROME_PATH to a Chrome or Chromium executable. "+
    "On Windows, the default location is "+WINDOWS_CHROME+"."
  );
}
function chromeArgs(userDataDir){
  const args=[
    "--headless=new","--disable-gpu","--no-first-run","--no-default-browser-check",
    "--remote-debugging-port=0","--user-data-dir="+userDataDir,"about:blank"
  ];
  if(platform()!=="win32")args.splice(4,0,"--no-sandbox","--disable-dev-shm-usage");
  const extra=process.env.CHROME_ARGS?.trim();
  if(extra)args.splice(args.length-1,0,...extra.split(/\s+/).filter(Boolean));
  return args;
}

const dir=mkdtempSync(resolve("work","chrome-"));
const chrome=spawn(findChrome(),chromeArgs(dir),{stdio:["ignore","ignore","pipe"],windowsHide:true});
let ws,server;
try{
  const endpoint=await new Promise((ok,fail)=>{
    chrome.stderr.on("data",b=>{
      const address=b.toString().match(/DevTools listening on (ws:\/\/[^\s]+)/);
      if(address)ok(address[1]);
    });
    chrome.on("error",fail);
    setTimeout(()=>fail(new Error("Chrome debugging endpoint timed out")),12000).unref();
  });
  const url=new URL(endpoint);url.protocol="http:";url.pathname="/json/list";
  const pages=await (await fetch(url)).json();
  ws=new WebSocket(pages[0].webSocketDebuggerUrl);
  await new Promise((ok,fail)=>{ws.onopen=ok;ws.onerror=fail;});
  let ids=0;
  const pending=new Map(), errors=[];
  ws.onmessage=({data})=>{
    const packet=JSON.parse(data);
    if(packet.id){
      const task=pending.get(packet.id);pending.delete(packet.id);
      packet.error?task.fail(packet.error):task.ok(packet.result);
    }
    if(packet.method==="Runtime.exceptionThrown")errors.push(packet.params.exceptionDetails.text);
  };
  const send=(method,params={})=>new Promise((ok,fail)=>{
    const id=++ids;pending.set(id,{ok,fail});ws.send(JSON.stringify({id,method,params}));
  });
  const run=async expression=>{
    const output=await send("Runtime.evaluate",{expression,returnByValue:true,awaitPromise:true});
    if(output.exceptionDetails)throw Error(output.exceptionDetails.exception.description);
    return output.result.value;
  };
  await send("Runtime.enable");await send("Page.enable");
  await send("Emulation.setDeviceMetricsOverride",{width:1440,height:810,deviceScaleFactor:1,mobile:false});
  let address=pathToFileURL(resolve("outputs/night-ferry.html")).href;
  if(process.argv.includes("--h5")){
    const paths={"/":["index.html","text/html"],"/assets/training-ground.jpg":["assets/training-ground.jpg","image/jpeg"],
      "/assets/title-cover.jpg":["assets/title-cover.jpg","image/jpeg"],"/assets/ink-dragon.webp":["assets/ink-dragon.webp","image/webp"]};
    paths["/assets/combat-textures.jpg"]=["assets/combat-textures.jpg","image/jpeg"];
    paths["/assets/fighter-sheet.webp"]=["assets/fighter-sheet.webp","image/webp"];
    paths["/assets/school-heroes.webp"]=["assets/school-heroes.webp","image/webp"];
    paths["/assets/weather-sheet.webp"]=["assets/weather-sheet.webp","image/webp"];
    paths["/assets/pixelfx-wind.webp"]=["assets/pixelfx-wind.webp","image/webp"];
    for(const name of ["art","block","bossfall","combo","dash","elite","heavy","hit","hurt","kill","levelup","pickup","slash","thunder","ultimate"])
      paths["/assets/sfx/"+name+".mp3"]=["assets/sfx/"+name+".mp3","audio/mpeg"];
    for(const name of ["combat-a","combat-b","buff-a","buff-b"]){
      const path="assets/card-"+name+".jpg";
      paths["/"+path]=[path,"image/jpeg"];
    }
    server=createServer((req,res)=>{
      const entry=paths[req.url];
      if(!entry){res.writeHead(404).end();return;}
      res.writeHead(200,{"Content-Type":entry[1]}).end(readFileSync("work/h5-stage/"+entry[0]));
    });
    await new Promise(ok=>server.listen(0,"127.0.0.1",ok));
    address="http://127.0.0.1:"+server.address().port+"/";
  }
  const loaded=async()=>{
    for(let i=0;i<50;i++){
      if(await run("typeof game !== 'undefined' && game && map.naturalWidth>0 && dragonSprite.naturalWidth>0 && combatTexture.naturalWidth>0 && fighterSheet.naturalWidth>0 && schoolHeroSheet.naturalWidth>0 && weatherSheet.naturalWidth>0 && pixelfxWind.naturalWidth>0"))return;
      await new Promise(r=>setTimeout(r,100));
    }
    assert.fail("page or map did not load");
  };
  const coverReady=async()=>run('(()=>{const image=new Image();image.src=getComputedStyle(document.documentElement).getPropertyValue("--cover-art").trim().slice(5,-2);return image.decode().then(()=>new Promise(ok=>requestAnimationFrame(()=>requestAnimationFrame(ok))));})()');
  await send("Page.navigate",{url:address});
  await loaded();
  assert(await run("map.complete && map.naturalWidth>0"));
  assert(await run('Object.keys(arts).every(id=>cardArtTiles[id])&&Object.keys(buffs).every(id=>cardArtTiles[id])'));
  assert.equal(await run('document.querySelector("h1").textContent'),"剑走偏锋");
  assert(await run('!$("lobby") && !("profile" in window) && options[0].firstChild.textContent==="开始游戏"&&options.length===4&&options[1].disabled'));
  const titleShot=await send("Page.captureScreenshot",{format:"png"});
  writeFileSync("work/title-preview.png",Buffer.from(titleShot.data,"base64"));
  await run('options[0].click()');
  assert(await run('game.mode==="school" && options.length===3 && options.map(o=>o.firstChild.textContent).join(",")==="藏锋,血战,蚀骨"'));
  assert(await run('options.every(b=>b.querySelector(".schoolPortrait"))'));
  assert.deepEqual(await run('options.map(b=>b.querySelector(".cardSchoolBonus").textContent)'),[
    "攻击伤害 +5%","吸血 5%","对首领和精英伤害 +5%"
  ]);
  assert(await run('options[2].querySelector(".cardDetail").textContent.includes("战斗中可领悟「传染」")'));
  await new Promise(ok=>setTimeout(ok,520));
  assert(await run('options.every(b=>b.querySelector(".schoolPortrait").getBoundingClientRect().width>30)'));
  const schoolsShot=await send("Page.captureScreenshot",{format:"png"});
  writeFileSync("work/schools-preview.png",Buffer.from(schoolsShot.data,"base64"));
  assert(await run(`(()=>{
    const drawImage=ctx.drawImage;
    let sampled;
    ctx.drawImage=(sheet,x,y)=>{sampled={sheet,x,y};};
    try{
      for(const [index,id] of ["hidden","charge","venom"].entries()){
        start(true);options[index].click();
        const h=game.hero,skin=fighterSkins[id],cell=skin.sheet.naturalWidth/4;
        if(game.school!==id||!paintFighter(h,true,0)||sampled.sheet!==skin.sheet||
          sampled.x!==0||sampled.y!==skin.row*cell)return false;
        h.pose.pace=136;h.pose.phase=Math.PI/2;paintFighter(h,true,0);
        if(sampled.x!==cell)return false;
        h.pose.phase=Math.PI*1.5;paintFighter(h,true,0);
        if(sampled.x!==cell*2)return false;
        h.strikeUntil=game.time+.14;h.strikeAngle=h.a;paintFighter(h,true,0);
        if(sampled.x!==cell*3)return false;
        paintFighter(game.units[0],false,0);
        if(sampled.sheet!==fighterSheet||sampled.y!==fighterSheet.naturalHeight/2)return false;
      }
      return true;
    }finally{ctx.drawImage=drawImage;}
  })()`));
  await run('start(true)');
  await run('options[0].click()');
  assert(await run('game.mode==="level" && game.level===1 && game.xp===0 && options.length===3'));
  assert(await run('!$("draftRecipe").hidden&&$("draftRecipe").querySelectorAll(".recipe-part.missing").length===2&&getComputedStyle($("draftRecipe").querySelector(".missing")).color==="rgb(161, 170, 167)"'));
  assert(await run('options[0].click();game.mode==="play" && game.units.length===8 && battleArtCount()===1 && (game.textures.length>0||game.zones.length>0)'));
  assert(await run('game.hero.max===115&&game.hero.hp===115&&$("hp").textContent.includes("115 / 115")'));
  assert(await run(`(()=>{
    start();resume();equipArt("sheathe",2);equipArt("stonePierce",1);
    screen("level","剑谱","三选一","请选择",[artCard("stonePierce"),buffCard("edge"),buffCard("vitality")]);
    if(!$("draftRecipe").querySelector(".training")?.textContent.includes("缺1重")||
      !options[0].querySelector(".cardFusion")?.textContent.includes("选后可合成 · 一线断岳"))return false;
    options[0].click();level(false,true);
    return !$("draftRecipe").hidden&&$("draftRecipe").querySelector(".recipe-available")?.textContent.includes("可合成 · 一线断岳");
  })()`));
  assert(await run(`(()=>{
    const prefixes=["藏剑出鞘","冲阵","蛇息"];
    for(let style=0;style<3;style++){
      start(true);options[style].click();resume();game.draftAt=30;
      if(style===1)dodge();
      for(let step=0;step<300&&!game.schoolCue;step++)update(.02);
      if(!game.schoolCue?.label.startsWith(prefixes[style])||game.time>6.01)return false;
      hud();
      if($("schoolCue").hidden||$("recipeTrack").hidden||!$("recipeTrack").textContent.includes("0/2"))return false;
    }
    start();resume();game.units=[];
    for(const [time,kind,label] of [[28,"shield","盾阵入场"],[65,"bow","弓手压阵"]]){
      game.waveTime=time;game.spawnDebt=1.1;directEnemies(.01);hud();
      if(game.units.at(-1).kind!==kind||$("waveBeat").textContent!==label)return false;
    }
    game.waveTime=122;game.hero.a=0;game.firstWaveSide=1;
    game.spawnDebt=2;directEnemies(.01);
    const [flankA,flankB]=game.units.slice(-2);
    if(flankA.y<=game.hero.y||flankB.y>=game.hero.y)return false;
    game.waveTime=160;game.spawnDebt=0;directEnemies(.03);
    const healthyDebt=game.spawnDebt;
    game.hero.hp=game.hero.max*.32;game.spawnDebt=0;directEnemies(.03);
    if(game.spawnDebt>=healthyDebt)return false;
    buffCard("attackSpeed").action();
    return $("notice").textContent.includes("攻速 +")&&firstWaveBeat(151).rate>firstWaveBeat(118).rate;
  })()`));
  await run('start();options[0].click()');
  assert(await run(`(()=>{
    start();resume();game.units=[];game.boss=true;
    const h=game.hero;h.x=startPoint.x;h.y=startPoint.y;
    spawn("boss");const boss=game.units[0];
    Object.assign(boss,{x:h.x+180,y:h.y,wait:0,hp:1000,max:1000});
    enemyTick(boss,.02);hud();
    if(boss.attackStyle!=="sweep"||!$("bossMove").textContent.includes("离开扇形"))return false;
    boss.wind=.01;h.inv=3;enemyTick(boss,.02);
    const oldX=boss.x,oldHp=boss.hp;
    enemyTick(boss,.02);hit(boss,100,0,0,true);hud();
    if(boss.x!==oldX||oldHp-boss.hp<120||!$("bossMove").textContent.includes("破绽"))return false;
    boss.hp=500;boss.attackIndex=0;boss.wait=0;game.time=boss.recoverUntil+.01;
    enemyTick(boss,.02);
    if(boss.attackStyle!=="rush"||boss.wind>=guardMoves.rush.wind||boss.rushRange<=0)return false;
    equipArt("sheathe",2);equipArt("stonePierce",2);
    defeatBoss();options[0].click();
    if(game.mode!=="encounter"||game.wave!==1)return false;
    leaveEncounter();
    return game.wave===2&&h.arts.dividePeak===1&&game.qi.length>0&&
      $("notice").textContent.includes("一线断岳 · 试招")&&$("bossRead").hidden;
  })()`));
  assert(await run(`(()=>{
    start();resume();game.wave=2;game.units=[];
    const h=game.hero;
    game.waveTime=22;game.spawnDebt=1.2;directEnemies(.01);hud();
    if(game.units.at(-1).kind!=="shield"||$("waveBeat").textContent!=="铁衣盾阵")return false;
    game.waveTime=62;game.spawnDebt=1.2;directEnemies(.01);hud();
    if(game.units.at(-1).kind!=="bow"||!game.secondWaveEntry||$("waveBeat").textContent!=="盾前弓后")return false;
    game.boss=true;game.units=[];spawn("boss");
    const boss=game.units[0];
    Object.assign(boss,{x:h.x+130,y:h.y,a:Math.PI,hp:1000,max:1000,wait:0});
    hit(boss,100,0,0,false);if(boss.hp!==937)return false;
    hit(boss,100,Math.PI,0,false);if(boss.hp!==832)return false;
    hit(boss,100,0,0,true);if(boss.hp!==727)return false;
    enemyTick(boss,.01);hud();
    if(boss.attackStyle!=="ironQuake"||!$("bossMove").textContent.includes("铁壁震地"))return false;
    h.inv=0;const hp=h.hp;boss.wind=.01;enemyTick(boss,.02);hud();
    if(h.hp!==hp-24||!$("bossMove").textContent.includes("铁衣散开"))return false;
    const before=boss.hp;hit(boss,100,0,0,false);
    if(before-boss.hp!==126)return false;
    game.time=boss.recoverUntil+.01;boss.wait=0;enemyTick(boss,.02);
    if(boss.attackStyle!=="ironBash"||boss.rushRange<=0)return false;
    boss.hp=420;prepareIronMove(boss);
    return boss.attackStyle==="ironQuake"&&boss.ironRadius===212;
  })()`));
  assert(await run(`(()=>{
    start();resume();game.wave=3;game.units=[];game.waveTime=70;
    const h=game.hero;h.a=0;game.spawnDebt=2;
    const original=Math.random;
    try{Math.random=()=>.01;directEnemies(.01);}finally{Math.random=original;}
    hud();
    const [first,next]=game.units;
    if(first.kind!=="bow"||next.kind!=="bow"||first.y<=h.y||next.y>=h.y||
      $("waveBeat").textContent!=="交错箭阵")return false;
    game.boss=true;game.units=[];spawn("boss");
    const boss=game.units[0];
    Object.assign(boss,{x:h.x+195,y:h.y+4,hp:500,max:1000,wait:0});
    enemyTick(boss,.01);hud();
    if(boss.attackStyle!=="starVolley"||!$("bossMove").textContent.includes("交错剑星"))return false;
    boss.wind=.01;enemyTick(boss,.02);
    if(boss.attackStyle!=="starEcho"||game.bolts.length!==5||boss.recoverUntil>game.time)return false;
    boss.wind=.01;enemyTick(boss,.02);
    if(game.bolts.length!==9||!(boss.recoverUntil>game.time))return false;
    game.time=boss.recoverUntil+.01;boss.wait=0;enemyTick(boss,.01);hud();
    if(boss.attackStyle!=="starfall"||boss.starTargets.length!==5||
      !$("bossMove").textContent.includes("跑出标记"))return false;
    const firstTarget=boss.starTargets[0],startX=firstTarget.x;
    h.x+=116;h.inv=0;const hp=h.hp;
    boss.wind=.01;enemyTick(boss,.02);hud();
    return h.hp===hp&&firstTarget.x===startX&&boss.starTargets.length===0&&achievementRecord.unlocked.starsClean&&
      $("bossMove").textContent.includes("追上反打");
  })()`));
  await run('start();options[0].click()');
  assert(await run('window.dispatchEvent(new KeyboardEvent("keydown",{key:"d"})); const xStart=game.hero.x; update(.03); window.dispatchEvent(new KeyboardEvent("keyup",{key:"d"})); game.hero.x>xStart'));
  assert(await run('window.dispatchEvent(new KeyboardEvent("keydown",{key:" "})); game.hero.dash>0 && game.hero.cd>0'));
  assert(await run('window.dispatchEvent(new KeyboardEvent("keydown",{key:"Escape"})); game.mode==="pause"'));
  assert(await run('!$("pauseBook").hidden&&$("bookName").textContent.includes("藏锋剑诀")&&$("bookGroups").querySelectorAll("button").length===7'));
  await run('$("bookGroups").querySelector("[data-art=ultimate]").click()');
  assert(await run('$("bookName").textContent==="一剑断山河"&&$("bookStage").textContent.includes("60 秒")'));
  assert(await run('$("bookDescription").textContent.includes("20% 最大气血")'));
  assert(await run('window.dispatchEvent(new KeyboardEvent("keydown",{key:"Escape"})); game.mode==="play"'));
  await run('start();resume();game.hero.swordForm=4;game.hero.arts={swords:3,wind:2,heal:2};game.hero.artTimers={swords:2.5};game.reserve.dragon={rank:2,wait:1.9};game.buffRanks.vitality=3;game.perks.add("tempo");$("pause").click()');
  assert(await run('game.mode==="pause" && !$("pauseBook").hidden && $("bookGroups").querySelectorAll("section").length===4'));
  await run('$("bookGroups").querySelector("[data-art=swords]").click()');
  assert(await run('$("bookName").textContent==="万剑归宗"&&$("bookGrade").textContent.includes("红")&&$("bookStage").textContent.includes("15")&&$("bookNote").textContent.includes("2.5")'));
  await run('$("bookGroups").querySelector("[data-art=vitality]").click()');
  assert(await run('$("bookDescription").textContent.includes("气血上限")&&$("bookNote").textContent.includes("3 层")&&$("bookGroups").querySelectorAll("[aria-pressed=true]").length===1'));
  await run('$("bookGroups").querySelector("[data-art=dragon]").click()');
  assert(await run('$("bookGrade").textContent.includes("备选战斗")&&$("bookName").textContent==="墨龙破阵"'));
  const bookShot=await send("Page.captureScreenshot",{format:"png"});
  writeFileSync("work/pause-book-preview.png",Buffer.from(bookShot.data,"base64"));
  await run('options[0].click()');
  assert(await run('game.mode==="play"&&$("overlay").hidden'));
  assert(await run('start();resume();game.units=[];spawn("sword");game.units[0].x=game.hero.x+165;game.units[0].y=game.hero.y;slash();draw(.016);game.hero.strikeUntil>game.time&&game.hero.pose&&game.units[0].pose'));
  assert(await run(`(()=>{
    start();resume();game.units=[];const {x,y}=game.camera;
    for(const [kind,offset] of [["shield",1],["elite",740],["sword",viewWidth+1]]){
      spawn(kind);Object.assign(game.units.at(-1),{x:x+offset,y:y+310,hp:100000,max:100000});
    }
    const outside=game.units.at(-1),time=game.time;
    window.dispatchEvent(new KeyboardEvent("keydown",{key:"q"}));
    if(game.kills!==2||game.units.length!==1||game.units[0]!==outside||game.hero.ultimateReadyAt!==time+60||
      game.motes.length!==3||battleArtCount()!==0||!$("ultimate").disabled||
      !$("ultimate").lastChild.textContent.includes("60 秒"))return false;
    outside.x=x+750;
    game.time=time+59.99;castUltimate();
    if(outside.hp<=0||game.hero.ultimateReadyAt!==time+60)return false;
    pause();game.time=time+60;castUltimate();
    if(outside.hp<=0||!$("ultimate").hidden)return false;
    resume();$("ultimate").click();
    if(outside.hp!==0||game.kills!==3)return false;
    start();resume();game.units=[];game.boss=true;
    for(const kind of ["boss","sword"]){
      spawn(kind);Object.assign(game.units.at(-1),{x:game.hero.x+130,y:game.hero.y,hp:kind==="boss"?160:1000,max:1000});
    }
    castUltimate();
    if(game.mode!=="finisher"||game.kills!==2||game.units.length!==0)return false;
    game.ultimateFx.age=.23;draw();
    return true;
  })()`));
  const ultimateShot=await send("Page.captureScreenshot",{format:"png"});
  writeFileSync("work/ultimate-preview.png",Buffer.from(ultimateShot.data,"base64"));
  assert(await run('tickUltimate(.8);game.mode==="bossPrize"&&options.length===3&&+options[0].dataset.rarity>=3'));
  assert(await run(`(()=>{
    start(true);options[0].click();resume();game.units=[];
    spawn("sword");
    const hiddenTarget=game.units[0];
    Object.assign(hiddenTarget,{x:game.hero.x+120,y:game.hero.y,hp:400,max:400});
    hit(hiddenTarget,100,0,0,true);
    if(hiddenTarget.hp!==295)return false;
    start(true);options[1].click();resume();game.units=[];
    const h=game.hero;
    spawn("sword");
    const enemy=game.units[0];
    Object.assign(enemy,{x:h.x+120,y:h.y,hp:400,max:400});
    h.hp=50;
    hit(enemy,100,0,0,true);
    if(enemy.hp!==300||Math.abs(h.hp-50.575)>1e-8)return false;
    enemy.hp=5;hit(enemy,100,0,0,true);
    if(Math.abs(h.hp-50.575)>1e-8)return false;
    start(true);options[2].click();resume();game.units=[];
    for(const kind of ["sword","elite","boss"]){
      spawn(kind);Object.assign(game.units.at(-1),{x:game.hero.x+130,y:game.hero.y,hp:900,max:900});
    }
    for(const target of game.units)hit(target,100,0,0,true);
    return game.units[0].hp===800&&game.units[1].hp===795&&game.units[2].hp===795;
  })()`));
  await run(`(()=>{
    const check=(value,label)=>{if(!value)throw Error(label);};
    start();resume();game.school="charge";game.wave=4;game.units=[];
    const h=game.hero;h.max=200;h.hp=50;game.time=10.1;game.buffRanks.healing=1;
    const target=kind=>{spawn(kind);const e=game.units.at(-1);Object.assign(e,{x:h.x+100,y:h.y,hp:1000,max:1000});return e;};
    const a=target("sword"),b=target("sword");
    hit(a,100,0,0,true);check(Math.abs(h.hp-51)<1e-8,"leech cap includes healing bonuses");
    hit(b,100,0,0,true);hit(a,100,0,0,true,false,true);
    check(Math.abs(h.hp-51)<1e-8,"all enemies and damage sources share one leech budget");
    game.time=10.99;h.hp=30;hit(a,100,0,0,true);check(h.hp===30,"budget persists within the second");
    game.time=11;hit(a,100,0,0,true);check(Math.abs(h.hp-31)<1e-8,"new second refills budget");
    healHero(10);check(Math.abs(h.hp-42.7)<1e-8,"ordinary healing is outside leech cap");
    hit(b,100,0,0,true);check(Math.abs(h.hp-42.7)<1e-8,"ordinary healing does not refresh leech budget");
    game.time=12.1;h.hp=199.9;hit(a,100,0,0,true);
    check(h.hp===200&&Math.abs(h.leechUsed-1)<1e-8,"overheal consumes settlement budget");
    h.hp=100;hit(b,100,0,0,true);check(h.hp===100,"no second heal after overheal used budget");
    h.max=300;h.hp=50;hit(a,100,0,0,true);check(Math.abs(h.hp-50.5)<1e-8,"cap follows current max health");
    delete h.leechWindow;delete h.leechUsed;h.max=200;h.hp=50;game.time=13.1;
    hit(b,100,0,0,true);check(Math.abs(h.hp-51)<1e-8,"old checkpoints without budget fields remain valid");
    h.hp=h.max;game.units=[];
    const boss=target("boss"),elite=target("elite"),mob=target("sword");
    for(const e of [boss,elite,mob])hit(e,100,0,0,true);
    check(boss.hp===900&&elite.hp===900&&mob.hp===900,"charge has no innate boss damage bonus");
    game.units=[boss];boss.hp=boss.max;h.ultimateReadyAt=0;castUltimate();
    check(boss.hp===800,"ultimate still removes fixed twenty percent");
    start();resume();game.school="venom";game.wave=4;game.units=[];
    const v=game.hero;game.blade=100;game.draftAt=1000;v.inv=1000;
    for(let i=0;i<3;i++){spawn("sword");Object.assign(game.units.at(-1),{x:v.x+100+i*55,y:v.y,hp:1000,max:1000,speed:0});}
    slash();const shot=game.qi.find(q=>q.style?.main);
    check(shot.pierces===2,"venom starts with two pierces");
    for(let i=0;i<40;i++)qiTick(.01);
    check(game.units[0].hp<1000&&game.units[1].hp<1000&&game.units[2].hp===1000,"real projectile damages exactly two aligned targets");
    check(game.units[0].poison&&game.units[1].poison,"both pierced targets receive poison");
    game.buffRanks.qiPierce=1;slash();check(game.qi.at(-1).pierces===3,"pierce buff adds to new base value");
    check(pauseEntries().battle.find(e=>e.id==="basic").detail.includes("两名"),"book describes new venom coverage");
  })()`);
  console.log("Balance patch passed: shared leech settlement, healing/overheal/max-HP/old-save boundaries, no innate boss damage bonus, fixed ultimate and real venom penetration.");
  for(const [index,style,title] of [[0,"hidden","一剑断山河"],[1,"charge","千军踏岳"],[2,"venom","万毒噬城"]]){
    const mode=JSON.stringify(style),name=JSON.stringify(title);
    assert.equal(await run(`(()=>{
      start(true);options[${index}].click();options[0].click();game.units=[];game.qi=[];game.textures=[];game.vfx=[];
      const h=game.hero;h.a=-.08;game.boss=true;game.kills=0;game.chain=0;
      for(let i=0;i<11;i++){
        spawn(i===0?"boss":"sword");const e=game.units.at(-1);
        Object.assign(e,{x:h.x+125+Math.floor(i/4)*92,y:h.y+(i%4-1.5)*115,hp:1000,max:1000,speed:0});
      }
      const boss=game.units[0];
      game.buffRanks={edge:20,bossPower:10};
      spawn("sword");const outside=game.units.at(-1);outside.x=game.camera.x+viewWidth+30;
      if($("ultimate").firstChild.textContent!==${name})return "button: "+$("ultimate").firstChild.textContent;
      pause();$("bookGroups").querySelector("[data-art=ultimate]").click();
      if($("bookName").textContent!==${name}||!$("bookStage").textContent.includes("60 秒"))return "book: "+$("bookName").textContent;
      resume();
      window.dispatchEvent(new KeyboardEvent("keydown",{key:"q"}));
      const fx=game.ultimateFx;
      if(game.mode!=="play"||game.kills!==10||boss.hp!==800||game.units.length!==2||!game.units.includes(outside)||
        fx.school!==${mode}||fx.endedBoss||h.ultimateReadyAt!==game.time+60||battleArtCount()!==1)
        return JSON.stringify([game.mode,game.kills,boss.hp,game.units.length,fx?.school,h.ultimateReadyAt,game.time]);
      // Keep automatic attacks from killing the fixture boss while its screenshot is captured.
      game.blade=1000;for(const id of Object.keys(h.artTimers))h.artTimers[id]=1000;
      fx.age=.29;draw();return true;
    })()`),true);
    const effectShot=await send("Page.captureScreenshot",{format:"png"});
    writeFileSync("work/ultimate-"+style+"-preview.png",Buffer.from(effectShot.data,"base64"));
    assert(await run(`(()=>{
      const boss=game.units.find(e=>e.kind==="boss");
      boss.hp=200;game.time=game.hero.ultimateReadyAt;castUltimate();
      if(game.mode!=="finisher"||boss.hp!==0)return false;
      tickUltimate(1.05);
      return game.mode==="bossPrize"&&options.length===3&&+options[0].dataset.rarity>=3;
    })()`));
  }
  await run(`(()=>{
    const check=(ok,message)=>{if(!ok)throw Error(message);};
    const enemy=(x,y,kind="sword")=>{
      spawn(kind);const e=game.units.at(-1);
      Object.assign(e,{x,y,hp:950,max:950,speed:0,wait:10});return e;
    };
    const ids=Object.keys(schools);
    check(Object.values(schoolBuffs).every(group=>Object.keys(group).length===7),"seven passives per school");
    for(const [index,id] of ids.entries()){
      start(true);options[index].click();options[0].click();game.units=[];game.qi=[];
      const key=schoolSignature[id],h=game.hero;
      const victim=enemy(h.x+70,h.y),near=enemy(h.x+130,h.y+78);
      if(id==="venom"){
        applyVenom(victim);hit(victim,9999,0,0,true);
        check(!near.poison&&!schoolBuffAvailable("freshPoison"),"venom cannot spread before picking contagion");
      }
      game.draftState.sinceSignature=4;game.level=2;game.xp=game.need;level();
      check(options[0].querySelector(".cardArt").dataset.illustration===key,"signature pity prevents indefinite drought");
      options[0].click();
      check(schoolHas(key)&&!schoolBuffAvailable(key),"signature learned and removed from future offers");
      if(id==="hidden"){
        slash();qiTick(.24);
        check(victim.bleed,"basic sword inflicts bleed");
        const hp=victim.hp;game.time+=.51;tickSchool(.02);
        check(victim.hp<hp,"bleed deals periodic damage");
      }else if(id==="charge"){
        victim.hp=128;victim.max=1000;hit(victim,10,0,0,true);
        check(victim.hp===0,"enemy under threshold is executed");
        const boss=enemy(h.x+120,h.y,"boss");boss.hp=90;boss.max=1000;
        hit(boss,10,0,0,true);check(boss.hp>0,"execute is excluded from boss combat");
      }else{
        const carrier=enemy(h.x+88,h.y+90);applyVenom(carrier);hit(carrier,9999,0,0,true);
        check(near.poison&&schoolBuffAvailable("freshPoison"),"learning contagion enables spread and dependent cards");
      }
    }
    for(let i=0;i<ids.length;i++){
      start(true);options[i].click();
      const id=ids[i],h=game.hero;
      check(game.school===id&&game.mode==="level"&&school()===schools[id],"opening flow "+id);
      const startIds=options.map(b=>b.querySelector(".cardArt").dataset.illustration);
      check(startIds.filter(key=>arts[key].school===id).length===2,"two style starters "+id);
      options[0].click();
      game.units=[];game.qi=[];
      const other=Object.keys(schoolArts).find(key=>schoolArts[key].school&&schoolArts[key].school!==id);
      artCard(other).action();
      check(!h.arts[other],"foreign art cannot enter the build");
      for(const [key,buff] of Object.entries(schoolBuffs[id])){
        if(buff[4])check(!draftChoices().some(card=>card.illustration===key),"form-gated effect hidden");
      }
      const fusion=Object.keys(schoolArts).find(key=>schoolArts[key].school===id&&schoolArts[key].recipe);
      const parts=arts[fusion].recipe;
      game.draftState.sinceSignature=4;
      game.xp=game.need;level();
      const first=options[0].querySelector(".cardArt").dataset.illustration;
      check(schoolBuffs[id][first]&&!schoolBuffs[id][first][4],"first level-offer passive supports basic form");
      options[0].click();
      check(schoolHas(first)&&battleArtCount()===1,"school passives use no combat slots");
      for(const part of parts)while(artRank(part)<2){
        screen("level","武谱","材料三选一","请选择",[artCard(part),buffCard("edge"),buffCard("vitality")]);options[0].click();
      }
      check(fusionReady(fusion),"chosen material upgrades assemble "+fusion);
      pause();
      $("bookGroups").querySelector("[data-art=recipe-"+fusion+"]").click();
      check($("bookNote").textContent.includes("下一次")&&$("bookStage").querySelectorAll(".recipe-part.ready").length===2,"book shows ready fusion");
      resume();
      for(const key of Object.keys(ordinaryArts).filter(battleArt).slice(0,6))equipArt(key,1);
      check(battleArtCount()===8,"verify fusion at full capacity");
      game.boss=true;defeatBoss();
      check(options.length===3&&+options[0].dataset.rarity===5&&options[0].textContent.includes(arts[fusion].name)&&
        options[0].querySelector(".cardFusion.ready").textContent.includes("可合成"),"guaranteed red fusion has visible ready status");
      options[0].click();leaveEncounter();
      check(h.arts[fusion]===1&&parts.every(key=>!h.arts[key]&&!schoolArtsAvailable(key))&&game.wave===2&&battleArtCount()===7,
        "fusion consumes components and frees a slot");
      const b=Object.values(h.arts).length;
      for(const part of parts)artCard(part).action();
      check(Object.values(h.arts).length===b,"consumed ingredients do not return via drafts");
    }
    start();resume();game.units=[];game.qi=[];
    const h=game.hero,foe=enemy(h.x+160,h.y,"shield");
    h.talentCharge=3;game.schoolBuffs.shieldGap=true;game.schoolBuffs.afterLine=true;game.schoolBuffs.endBlade=true;
    check(slash()&&game.qi[0].style.charged&&game.qi[0].style.breaks,"hidden school charged pierce");
    qiTick(.35);qiTick(.3);
    check(foe.hp<900&&game.schoolZones.some(zone=>zone.kind==="line"),"charged hits and leaves a blade scar");
    start();resume();game.units=[];game.qi=[];
    const lineHero=game.hero;lineHero.talentCharge=3;
    const front=enemy(lineHero.x+110,lineHero.y);
    const rear=[175,230,280,330].map(d=>enemy(lineHero.x+Math.cos(.52)*d,lineHero.y+Math.sin(.52)*d));
    slash();const stroke=game.qi[0];qiTick(.48);
    check(stroke.style.charged&&stroke.a>.35&&front.hp<950&&rear.every(e=>e.hp<950),
      "hidden charged slash selects the denser line without the targeting passive");
    check(rear[0].hp<front.hp&&rear[1].hp<rear[0].hp&&Math.abs(rear[1].hp-rear[2].hp)<.001,
      "pierce damage rises across the line and caps after two steps");
    start();resume();game.units=[];game.qi=[];
    const solo=enemy(game.hero.x+145,game.hero.y,"boss");
    game.hero.talentCharge=3;slash();const power=game.qi[0].power;qiTick(.2);
    check(Math.abs(950-solo.hp-power*1.05)<.001,"a lone boss only takes the existing charged damage");
    start();resume();game.school="charge";game.units=[];
    const c=game.hero;c.dashAngle=0;c.dashStart={x:c.x-92,y:c.y};
    const forward=enemy(c.x+145,c.y),backward=enemy(c.x-131,c.y),boss=enemy(c.x+173,c.y+36,"boss");
    boss.attackStyle="sweep";boss.wind=1;
    c.swordForm=4;game.schoolBuffs.dashGuard=true;game.schoolBuffs.breakCast=true;
    onSchoolDash(c.dashStart,c,true);check(c.chargeReady,"dash prepares charge");
    slash();check(forward.hp<900&&backward.hp<950&&!boss.wind&&c.schoolGuard>game.time,"charge, back swing, boss interrupt and guard");
    start();resume();game.school="venom";game.units=[];game.qi=[];
    const v=game.hero,target=enemy(v.x+85,v.y),target2=enemy(v.x+142,v.y+35);
    v.swordForm=4;game.schoolBuffs.contagion=true;game.schoolBuffs.slowPoison=true;game.schoolBuffs.poisonBead=true;
    slash();qiTick(.28);applyVenom(target,5);
    check(target.poison.stacks===5&&game.schoolZones.some(z=>z.kind==="mist"),"venom projectile stacks and produces mist");
    hit(target,5000,0,0,true);
    check(target2.poison.stacks>=1&&target2.poison.slowNext&&game.schoolZones.some(z=>z.kind==="bead"),"poison spreads and leaves a bead");
    game.time+=.5;tickSchool(.02);
    check(target2.hp<950&&target2.slow>0,"spread poison deals damage and slows");
    start();resume();game.school="venom";game.units=[];
    const hVenom=game.hero,carrier=enemy(hVenom.x+80,hVenom.y),
      secondCarrier=enemy(hVenom.x+204,hVenom.y),thirdCarrier=enemy(hVenom.x+329,hVenom.y);
    carrier.hp=150;secondCarrier.hp=thirdCarrier.hp=12;game.schoolBuffs.contagion=true;
    applyVenom(carrier);
    for(let step=1;step<=9;step++){game.time=step*.45;tickSchool(.02);}
    check(carrier.hp>0&&carrier.hp<150&&carrier.poison&&!secondCarrier.poison,"poison remains active past the old expiration");
    for(let step=10;step<=14;step++){game.time=step*.45;tickSchool(.02);}
    check(carrier.hp<=0&&secondCarrier.hp<=0&&thirdCarrier.hp<=0&&game.kills===3,"poison kills and naturally spreads across a second generation");
    const traveler=enemy(hVenom.x+95,hVenom.y);applyVenom(traveler);
    traveler.x=game.camera.x+viewWidth+140;game.time+=.5;tickSchool(.02);
    check(traveler.hp<950&&traveler.poison,"already-applied poison keeps ticking when target leaves the frame");
    start();resume();game.units=[];game.qi=[];
    const p=game.hero;enemy(p.x+290,p.y);
    slash();const width=game.qi.at(-1).width;game.qi=[];
    buffCard("swordSize").action();slash();
    check(game.qi.at(-1).width>width,"common size modifies the real hitbox");
    buffCard("dashPickup").action();game.motes=[{x:p.x+100,y:p.y,amount:2}];
    onSchoolDash(p,p,true);check(game.motes[0].pull,"dash pickup affects actual experience");
    const shot=1+stat("qiRange");buffCard("qiRange").action();buffCard("qiRange").action();
    check(stat("qiRange")>shot&&stat("qiRange")<90,"repeat reach grows with diminishing returns");
    const originalInterval=artInterval("wind"),supportInterval=artInterval("heal");
    p.artTimers={wind:3,heal:2,trailBlade:4};game.blade=.62;
    buffCard("attackSpeed").action();
    const firstSpeed=attackSpeed();
    check(game.blade<.62&&p.artTimers.wind<3&&p.artTimers.heal===2&&p.artTimers.trailBlade===4&&
      artInterval("wind")<originalInterval&&artInterval("heal")===supportInterval,"attack speed affects sword and automatic battle cooldowns only");
    buffCard("attackSpeed").action();
    check(attackSpeed()>firstSpeed&&attackSpeed()-firstSpeed<firstSpeed-1,"attack speed has diminishing returns");
    start();resume();game.units=[];game.qi=[];
    const w=game.hero;enemy(w.x+120,w.y);
    equipArt("windRain",2);castArt("windRain");
    const zone=game.zones.at(-1),previousX=zone.x;zoneTick(zone,.04);draw();
    check(zone.fusion&&zone.x!==previousX,"wind-rain fusion travels with the original tornado");
    equipArt("thunderDragon",2);castArt("thunderDragon");qiTick(.12);
    check(game.qi.some(q=>q.dragon&&q.nextThunder)&&game.vfx.some(v=>v.type==="lightning"),"dragon fusion casts lightning along the actual path");
  })()`);
  await run(`(()=>{
    const check=(x,label)=>{if(!x)throw Error(label);};
    const enemy=(kind,x,y)=>{
      spawn(kind);const e=game.units.at(-1);e.x=x;e.y=y;e.hp=900;e.max=900;return e;
    };
    check(Math.abs(W*H/(viewWidth*viewHeight)-5)<1e-8,"exact fivefold world area");
    start();resume();game.units=[];game.hero.inv=1000;game.draftAt=1000;
    const cameraStart={...game.camera},heroStart=game.hero.x;
    keys.add("d");for(let i=0;i<255;i++)update(.018);keys.clear();
    check(game.hero.x-heroStart>viewWidth/2&&game.camera.x-cameraStart.x>viewWidth/2,"can walk into new offscreen terrain");
    check(land(game.hero.x,game.hero.y)&&inBattle(game.hero.x,game.hero.y),"camera keeps fighter in legal view");
    for(const [x,y] of [[46,444],[1380,615],[850,850],[850,47]]){
      Object.assign(game.hero,worldPoint(x,y));updateCamera(0,true);
      game.units=[];game.spawnDebt=2;game.retireAt=0;
      directEnemies(.07);
      check(game.units.length>0&&game.units.every(e=>land(e.x,e.y)&&distance(e,game.hero)<870),"enemy spawns nearby in all approaches");
      spawn("boss");
      const boss=game.units.at(-1);
      check(land(boss.x,boss.y)&&distance(boss,game.hero)<680,"boss follows player region");
    }
    start();resume();game.units=[];
    let far=enemy("sword",game.hero.x+344,game.hero.y);
    let rear=enemy("sword",game.hero.x+401,game.hero.y);
    check(slash()&&game.qi.length===1&&far.hp===900,"base sword launches projectile");
    qiTick(.49);check(far.hp<900&&rear.hp<900,"base sword reaches and pierces enemies at range");
    start();resume();game.units=[];
    const swordsman=game.hero;
    const targetForSword=enemy("sword",swordsman.x+330,swordsman.y);
    check(!swordFormCard(),"sword form is gated by level");
    const beforeSlots=battleArtCount();
    for(const [rank,required] of [[2,2],[3,4],[4,7],[5,10]]){
      game.wave=rank===5?2:1;game.draftState.sinceForm=3;
      game.level=required-1;game.xp=game.need;
      level();
      check(options.length===3&&options[2].textContent.includes("藏锋剑诀"),"eligible sword upgrade appears through pity "+rank);
      game.qi=[];options[2].click();
      check(swordsman.swordForm===rank&&battleArtCount()===beforeSlots,"rank upgrades without using an art slot "+rank);
      check(game.qi.length>=2,"follow-up shot fires after learning rank "+rank);
      if(rank===3)check(game.qi[0].pierces===4&&game.qi[0].width>=27,"rank three pierces more");
      if(rank===4){
        check(game.qi[0].style.returns,"rank four enables return");
        qiTick(.7);
        check(game.qi.some(q=>q.returning),"rank four flight turns back");
      }
    }
    check(!swordFormCard(),"max sword form offers no extra upgrade");
    game.qi=[];swordsman.talentCharge=3;slash();
    check(game.qi.length===4&&game.qi[0].style.charged,"charged strike at rank five releases both side strikes");
    start();resume();game.units=[];game.qi=[];
    const hEdge=game.hero;
    hEdge.x=W-20;hEdge.y=H-20;hEdge.a=.55;
    updateCamera(0,true);
    launchQi(hEdge,hEdge.a,1000,25,90,"#fff",2);
    const outside=enemy("sword",W+18,H-12),outsideHp=outside.hp;
    qiTick(.08);
    check(game.qi.length===0&&outside.hp===outsideHp,"outgoing qi stops at boundary and never hits offscreen");
    launchQi(hEdge,hEdge.a,1000,25,90,"#fff",2,false,{base:true,returns:true});qiTick(.08);
    check(game.qi.length===1&&game.qi[0].returning&&inBattle(game.qi[0].x,game.qi[0].y),"returning qi turns at boundary");
    game.units=[];
    hEdge.arts={dragon:3,swords:3,rocks:3,moon:3,thunder:3};
    for(const id of Object.keys(hEdge.arts))castArt(id,true);
    check(game.qi.every(q=>inBattle(q.x,q.y))&&game.strikes.every(p=>inBattle(p.x,p.y))&&
      game.textures.every(p=>inBattle(p.x,p.y))&&game.vfx.every(p=>inBattle(p.x,p.y)),"visual and damage spawn origins in bounds");
    const formation=game.swordArrays.at(-1);
    check(formation.blades.every((b,i)=>{const p=bladePath(formation,b,i);return inBattle(p.x,p.y)&&inBattle(p.endX,p.endY);}),"all flying sword paths in bounds");
    check(game.orbits.every(o=>Array.from({length:o.count},(_,i)=>orbitPoint(o,i)).every(p=>inBattle(p.x,p.y))),"orbit never leaves frame");
    qiTick(.16);check(game.qi.every(q=>inBattle(q.x+Math.cos(q.a)*q.travel,q.y+Math.sin(q.a)*q.travel)),"active projectiles remain visible");
    start();resume();game.qi=[];
    launchQi(game.hero,0,550,22,40,"#fff",2);
    const left=game.camera.x;game.camera.x=left+viewWidth*.72;
    qiTick(.018);check(game.qi.length===0,"projectile left behind by camera expires");
    for(const id of ["wind","rain","thunder","swords","frost","fire","dragon"]){
      start();resume();game.units=[];game.spawnDebt=0;game.hero.inv=1000;
      const h=game.hero;
      const target=enemy("shield",h.x+120,h.y);
      const extra=enemy("sword",h.x+215,h.y+12);
      h.x+=6;
      for(let i=0;i<4;i++){
        game.blade=0;update(.002);
        check(h.talentCharge===(i+1)%4,"talent charges on three swords and fires on the fourth");
      }
      const hp=target.hp;
      for(let rank=1;rank<=3;rank++){
        check(artAvailable(id),"available rank");
        artCard(id).action();
        check(h.arts[id]===rank&&h.artTimers[id]>0,"pick casts immediately and sets cooldown");
        check(id==="thunder"?game.vfx.some(v=>v.type==="lightning"):
          id==="swords"?game.swordArrays.at(-1).blades.length===rank*4+3:
          id==="dragon"?game.qi.some(q=>q.dragon):id==="frost"?game.vfx.some(v=>v.type==="shard"):
          game.zones.at(-1).rank===rank,"visual shown");
        if(id==="dragon")qiTick(.28);
        if(id==="swords")for(const array of game.swordArrays)swordArrayTick(array,1);
      }
      check(target.hp<hp,"cast hits shield");
      if(id==="thunder")check(extra.hp<900,"lightning chains");
      if(id==="wind"){
        const zone=game.zones.at(-1), before=distance(extra,zone);
        const from={x:zone.x,y:zone.y};
        zoneTick(zone,.2);
        check(distance(extra,zone)<before,"moving wind pulls enemies");
        check(distance(from,zone)>22&&game.cracks.length>0,"moving funnel leaves visible damage in the ground");
        check(game.cracks.every(crack=>crack.points.length===5&&crack.branches.length===2&&crack.points.every(p=>inBattle(p.x,p.y))),"branching cracks remain within the screen");
      }
      if(id==="rain"){
        const rain=game.zones.at(-1),hp=target.hp;
        zoneTick(rain,.31);
        check(rain.id==="rain"&&target.hp<hp&&!game.vfx.some(v=>v.type==="rain"),"continuous new rain retains damage without old sword strokes");
      }
      game.xp=game.need;game.draftAt=0;update(.01);
      check(!options.some(b=>b.textContent.includes(arts[id].name)),"rank cap");
      options[0].click();
      h.artTimers[id]=.001;
      const effects=game.vfx.length, zones=game.zones.length, arrays=game.swordArrays.length, qi=game.qi.length;
      update(.002);
      check(h.artTimers[id]>1 && (game.vfx.length>effects||game.zones.length>zones||game.swordArrays.length>arrays||game.qi.length>qi),"auto cast after cooldown");
    }
    check(Object.keys(arts).length===48&&Object.keys(ordinaryArts).length===24,"31 existing arts, twelve school arts, five fusions");
    for(const [id,art] of Object.entries(ordinaryArts)){
      start();resume();game.units=[];game.hero.inv=1000;
      const h=game.hero,hp0=67;h.hp=hp0;h.cd=2;
      const target=enemy("shield",h.x+120,h.y);
      target.wind=1.1;target.speed=0;
      for(let rank=1;rank<=3;rank++){
        if(id==="magnet")game.motes.push({x:h.x+170,y:h.y,amount:1,pull:false});
        const card=artCard(id);
        check(!/undefined|NaN/.test(card.detail),"valid descriptions");
        card.action();
        check(h.arts[id]===rank&&h.artTimers[id]>0,"new art activates and upgrades "+id);
      }
      if(art.mode==="volley"||art.mode==="echo")check(game.qi.some(q=>q.style===art),"ordinary ranged projectile "+id);
      if(art.mode==="orbit")check(game.orbits.at(-1).count===art.count+2,"orbit count scales");
      if(art.mode==="scatter"){
        check(game.strikes.at(-1).rank===3,"queued descents");
        tickOrdinary(1.7);check(target.hp<900,"delayed hit");
      }
      if(id==="swallow"){
        qiTick(.47);check(game.qi.some(q=>q.returning),"return flight");
      }
      if(id==="tendon")check(!target.wind&&target.slow>0,"interrupts and slows");
      if(id==="ward"){h.inv=0;const hp=h.hp;hurt(10);check(h.hp===hp&&h.guard===2,"takes a shield charge");h.guard=0;}
      if(id==="heal")check(h.hp>hp0,"heal uses health damage as trigger");
      if(id==="steps")check(h.cd===0&&h.swift>3,"resets dodge and active move buff");
      if(id==="poison")check(game.zones.at(-1).id==="poison","poison smoke field");
      if(id==="iron"){h.inv=0;const hp=h.hp;hurt(10);check(h.hp===hp-5,"iron armor halves incoming hit");}
      if(id==="riposte"){
        h.inv=0;target.x=h.x+55;const hp=target.hp;hurt(10);
        check(target.hp<hp,"riposte retaliates");
      }
      if(id==="magnet"){
        check(game.motes.length===3&&game.motes.every(m=>m.pull),"magnet attracts experience");
        game.motes.push({x:h.x+160,y:h.y,amount:1,pull:false});
      }
      h.hp=hp0;h.artTimers[id]=.001;
      const cue=h.artCue[id];update(.04);
      check(h.artCue[id]>cue&&h.artTimers[id]>1,"ordinary auto-cast "+id);
    }
    game.waveTime=85;update(.01);
    check(game.mode==="play"&&typeof trialEvent==="undefined","no interruption for mountain encounter");
    game.waveTime=112;update(.01);
    const elite=game.units.find(e=>e.kind==="elite");check(elite,"elite");
    hit(elite,1000,0,0,true);
    check(spawnRate(5)<spawnRate(60)&&spawnRate(60)<spawnRate(160)&&spawnRate(90,1)<spawnRate(90,10),"smooth wave spawn curve");
    check(xpNeeded(75)>xpNeeded(40)&&xpNeeded(140)>xpNeeded(75),"XP curve keeps rising");
    start();resume();game.units=[];game.waveTime=120;game.time=120;
    game.hero.hp=game.hero.max*.3;recordPressureHit(70);
    check(game.pressure.scale<.9,"low health hit brings immediate relief");
    for(let i=0;i<12;i++){game.pressure.hurt=game.hero.max*.3;samplePressure(6);}
    check(game.pressure.scale>=.52&&game.pressure.scale<.54,"relief stays bounded");
    game.hero.hp=game.hero.max;game.waveTime=120;
    for(let i=0;i<12;i++){game.pressure.kills=1000;samplePressure(6);}
    check(game.pressure.scale>1.1&&game.pressure.scale<=1.18,"strong clear rate ramps up gradually within cap");
    check(Object.keys(buffs).length===42 && new Set(Object.values(artRarity)).size===6,"42 common buffs; all six grades in combat pool");
    check(Object.keys(arts).every(id=>fxFamilies[artFx[id]])&&Object.keys(buffs).every(id=>fxFamilies[buffFx[id]]),"all arts and buffs have material effects");
    start();resume();game.units=[];game.xp=30;game.time=3;update(.05);
    check(game.mode==="play","opening does not interrupt the first hit");
    game.time=3.6;update(.05);check(game.mode==="level","first draft opens within opening target");
    options[0].click();update(.08);check(game.mode==="play","re-upgrade spacing leaves room to fight");
    start();resume();game.hero.inv=1000;
    const available=Object.keys(arts).filter(battleArt);
    for(const id of available.slice(0,8))artCard(id).action();
    check(battleArtCount()===8&&artAvailable(available[8]),"a ninth art can be offered at eight equipped");
    const incoming=available[8],outgoing=available[1];
    const three=[artCard(incoming),buffCard("edge"),buffCard("vitality")];
    screen("level","武谱","三选一","请选择",three);
    const titles=options.map(b=>b.textContent).join("|");
    options[0].click();check(game.mode==="replace"&&options.length===9&&battleArtCount()===8,"offers eight replacement targets");
    options.at(-1).click();
    check(game.mode==="level"&&options.map(b=>b.textContent).join("|")===titles,"cancel restores the same cards");
    game.hero.artTimers[outgoing]=4;
    options[0].click();
    options.find(b=>b.textContent.includes(arts[outgoing].name)).click();
    check(battleArtCount()===8&&game.hero.arts[incoming]===1&&game.reserve[outgoing].rank===1,"replacement uses the same eight slots");
    $("lineup").click();
    check(game.mode==="lineup","swap button opens lineup");
    options.find(b=>b.textContent.includes(arts[outgoing].name)).click();
    options.find(b=>b.textContent.includes(arts[incoming].name)).click();
    check(game.hero.arts[outgoing]===1&&game.hero.artTimers[outgoing]>=3.8&&battleArtCount()===8,"swap back keeps rank and cooldown");
    artCard(available[0]).action();check(game.hero.arts[available[0]]===2,"existing attack still upgrades");
    artCard("heal").action();check(battleArtCount()===8&&game.hero.arts.heal===1,"support art outside cap");
    for(const id of Object.keys(buffs)){buffCard(id).action();buffCard(id).action();}
    check(Object.values(game.buffRanks).length===42&&Object.values(game.buffRanks).every(n=>n===2),"all buff copies stack without consuming slots");
    check(game.hero.max===147&&game.rebirth===2&&battleArtCount()===8,"buffs actively modify stats at cap");
    game.hero.hp=1;game.hero.inv=0;game.hero.guard=0;hurt(100);
    check(game.rebirth===1&&game.hero.hp>1,"rebirth consumes one charge");
    const prior=h=>Object.keys(h.arts).length;
    const n=prior(game.hero);
    let lastHp=0;
    for(let wave=1;wave<=10;wave++){
      check(game.wave===wave&&!game.boss,"wave transition "+wave);
      game.units=[];game.qi=[];game.motes=[];game.elite=true;game.xp=0;game.bonusDrafts=0;
      game.waveTime=179.975;update(.01);
      check(!game.boss&&!game.units.some(e=>e.kind==="boss"),"boss waits full three minutes");
      update(.03);
      const boss=game.units.find(e=>e.kind==="boss");
      check(game.boss&&boss&&boss.hp>lastHp,"starts one progressively tougher boss "+wave);
      lastHp=boss.hp;
      const t=game.waveTime;
      update(.03);check(game.waveTime===t&&game.units.filter(e=>e.kind==="boss").length===1,"timer frozen and boss unique");
      const originalMaximum=boss.max;
      game.buffRanks.bossPower+=1;
      update(.01);check(boss.max===originalMaximum,"boss maximum is locked on entry");
      hit(boss,99999,0,0,true);
      check(game.mode==="play"&&game.bossFall&&game.units.every(e=>e.hp<=0),"boss fall sweeps the field "+wave);
      update(.3);check(game.mode==="play"&&game.bossFall,"boss fall holds briefly "+wave);
      update(.3);
      check(game.mode==="bossPrize"&&options.length===3,"boss prize three cards "+wave);
      check(+options[0].dataset.rarity>=3,"guaranteed purple+ "+wave);
      check(new Set(options.map(o=>o.firstChild.textContent.slice(4))).size===3,"distinct boss offers");
      if(wave===1){
        for(const id of Object.keys(game.hero.arts).filter(battleArt))game.hero.arts[id]=3;
        removeArt("rain");removeArt("thunder");equipArt("tendon",3);equipArt("plum",3);
        // Recreate the prize with every equipped art maxed, so the guaranteed combat card needs a swap.
        resume();defeatBoss();
        const selected=options[0].textContent;
        options[0].click();
        check(game.mode==="replace"&&game.wave===1,"boss reward waits for replacement");
        options[0].click();
        check(game.mode==="encounter"&&game.wave===1&&options.length===3,"boss reward opens three encounters");
        leaveEncounter();
        check(game.wave===2&&battleArtCount()===8&&!!selected,"boss advances once after confirming");
      }else{
        options[1].click();
        check(wave===10?game.mode==="end":game.mode==="encounter","encounter follows every boss but the last "+wave);
        leaveEncounter();
      }
      check(prior(game.hero)===n&&battleArtCount()===8,"rewards preserve slot cap");
    }
    check(game.mode==="end"&&$("title").textContent==="十波尽破","last reward precedes win screen");
    check($("text").textContent.includes("最高")&&!$("text").textContent.includes("装备"),"combat summary");
    options[0].click();check(game.mode==="school"&&game.kills===0&&game.wave===1,"retry lets the player change schools");
    options[0].click();
    resume();game.hero.hp=1;game.hero.inv=0;hurt(20);
    check(game.mode==="end"&&$("title").textContent==="试炼结束","defeat");
  })()`);
  await run(`(()=>{
    const check=(ok,message)=>{if(!ok)throw Error(message);};
    const backup=JSON.stringify(metaRecord);
    Object.assign(metaRecord,{insight:1000,levels:{}});
    menu();
    check(options[2].querySelector("small").textContent.includes("悟性 1000"),"home shows insight");
    options[2].click();
    check(game.mode==="meta"&&options.length===Object.keys(metaNodes).length+2,"meta tree lists every node");
    for(const id of Object.keys(metaNodes)){
      const index=Object.keys(metaNodes).indexOf(id);
      options[index].click();
    }
    check(Object.keys(metaNodes).every(id=>metaRecord.levels[id]===1)&&metaRecord.insight===1000-345,"buys first rank of each node");
    check(JSON.parse(localStorage.getItem(metaKey)).levels.rebirth===1,"meta persisted");
    Object.assign(metaRecord,{insight:0});openMetaTree();
    check(options.slice(0,7).every(b=>b.disabled),"unaffordable ranks are disabled");
    start();
    const h=game.hero;
    check(h.max===123&&h.hp===123&&game.rebirth===1&&game.rerolls===1&&h.guard===1,"meta applies at run start");
    check(Math.abs(xpMultiplier()-1.05)<1e-9,"meta insight boosts xp");
    resume();game.units=[];spawn("sword");
    const foe=game.units[0];Object.assign(foe,{x:h.x+120,y:h.y,hp:1000,max:1000});
    hit(foe,100,0,0,true);
    check(Math.abs(1000-foe.hp-100*1.03*1.05)<1e-6,"meta sword intent adds damage");
    h.cd=0;dodge();
    check(Math.abs(h.cd-(.38+(h.recharge-.38)/1.06))<1e-9,"meta light step shortens dash");
    game.xp=game.need;level();
    check(game.mode==="level"&&options.length===4&&options[3].textContent.includes("换一批"),"reroll offered");
    options[3].click();
    check(game.mode==="level"&&options.length===3&&game.rerolls===0,"reroll consumed");
    options[0].click();
    game.wave=3;game.kills=1000;finish(false);
    check($("text").textContent.includes("悟性 +42")&&metaRecord.insight===42,"insight settles at the end");
    metaRecord.insight=0;menu();options[2].click();
    options.at(-2).click();
    check(metaRecord.insight===345&&!Object.keys(metaRecord.levels).length,"reset refunds every rank");
    Object.assign(metaRecord,JSON.parse(backup));saveMeta();menu();

    const enter=id=>{start();resume();game.wave=2;openEncounter(null);takeEncounter(id);};
    start();resume();game.wave=2;openEncounter(null);
    check(game.mode==="encounter"&&options.length===3&&new Set(options.map(b=>b.firstChild.textContent)).size===3,"three distinct encounters");
    check(options.every(b=>b.querySelector(".quality").textContent.startsWith("江湖奇遇")),"encounter cards are labelled");
    enter("apothecary");
    check(game.wave===3&&game.mode==="play"&&game.hero.max===127&&game.hero.hp===127,"apothecary heals and raises max");
    enter("arena");
    check(game.wave===3&&game.units.filter(e=>e.kind==="elite").length===2&&$("phase").textContent.includes("擂台"),"arena brings two elites");
    game.boss=true;defeatBoss();
    check(game.insightBonus===15&&game.waveMod===null,"arena bonus paid on boss defeat");
    enter("innerDemon");
    game.units=[];spawn("sword");
    check(game.units[0].hp===Math.round(27*(1+2*.13)*1.3)&&Math.abs(xpMultiplier()-1.4)<1e-9,"inner demon toughens the wave");
    check(Math.abs(spawnRate(60,3)/(game.waveMod=null,spawnRate(60,3))-1.2)<1e-9,"inner demon speeds spawns");
    enter("library");
    check(game.mode==="bossPrize"&&game.hero.hp===Math.max(1,115*.7)&&game.wave===2,"library trades blood for a prize");
    options[1].click();
    check(game.wave===3,"library continues to the next wave");
    start();resume();equipArt("rain",1);game.wave=2;openEncounter(null);takeEncounter("seclusion");
    check(game.mode==="encounter"&&options.length===1&&options[0].textContent.includes("唤雨"),"seclusion offers equipped arts");
    options[0].click();
    check(game.hero.arts.rain===2&&game.wave===3,"seclusion upgrades and continues");
    menu();
  })()`);
  console.log("Meta tree, reroll, insight settlement and all five encounters passed.");
  await run(`(()=>{
    const check=(ok,message)=>{if(!ok)throw Error(message);};
    const arena=wave=>{
      start();resume();game.wave=wave;game.units=[];game.bolts=[];game.boss=true;
      const h=game.hero;h.x=startPoint.x;h.y=startPoint.y;h.inv=0;h.hp=h.max=5000;updateCamera(0,true);
      spawn("boss");const boss=game.units.find(e=>e.kind==="boss");
      Object.assign(boss,{x:h.x+170,y:h.y,wait:0,speed:0});
      return [h,boss];
    };
    const fire=(boss,h)=>{h.inv=0;boss.wind=.001;enemyTick(boss,.01);};
    for(let wave=4;wave<=10;wave++){
      const [h,boss]=arena(wave);
      check(!!bossKit(boss)&&!mountainGuard(boss)&&!ironKeeper(boss)&&!starHerald(boss),"kit boss "+wave);
      enemyTick(boss,.01);hud();
      const first=boss.attackStyle;
      check(boss.wind>0&&boss.shapes.length>0&&bossMoves[first],"boss prepares a kit move "+wave);
      check($("bossMove").textContent===bossMoves[first].label,"status reads the move "+wave);
      draw(0);
      const inside=boss.shapes.find(shape=>shape.type!=="ring")||boss.shapes[0];
      if(inside.type==="ring"){h.x=boss.x+(inside.r1+inside.r2)/2;h.y=boss.y;}
      else if(inside.type==="line"){h.x=inside.x+Math.cos(inside.a)*inside.len*.5;h.y=inside.y+Math.sin(inside.a)*inside.len*.5;}
      else if(inside.type==="cone"){h.x=inside.x+Math.cos(inside.a)*inside.r*.5;h.y=inside.y+Math.sin(inside.a)*inside.r*.5;}
      else{h.x=inside.x;h.y=inside.y;}
      const before=h.hp;fire(boss,h);
      const telegraphOnly=bossMoves[first].telegraphOnly;
      check(telegraphOnly?game.bolts.length===12:h.hp<before,"standing in the telegraph hurts "+wave+" "+first);
      check(boss.wind>0||boss.recoverUntil>game.time,"move chains or opens a window "+wave);
    }
    let [h,boss]=arena(4);
    boss.hp=boss.max*.4;enemyTick(boss,.01);
    check(boss.attackStyle==="cleave"&&boss.fierceShown,"fierce cleave announced");
    h.x=boss.x-200;fire(boss,h);
    check(boss.attackStyle==="cleaveBack"&&boss.wind>0,"fierce cleave chains a back swing");
    [h,boss]=arena(4);boss.attackIndex=1;enemyTick(boss,.01);
    check(boss.attackStyle==="quake",'quake is second');
    h.x=boss.x+40;h.y=boss.y;const safe=h.hp;fire(boss,h);
    check(h.hp===safe,"standing inside the quake ring is safe");
    [h,boss]=arena(5);enemyTick(boss,.01);
    check(boss.attackStyle==="flamePalm","fire palm first");
    h.x=boss.x-300;fire(boss,h);
    check(game.bossHazards.length===3&&game.bossHazards.every(z=>z.burn>0),"fire palm leaves burning ground");
    const pool=game.bossHazards[0];h.x=pool.x;h.y=pool.y;h.inv=0;const burnt=h.hp;tickBossHazards(.01);
    check(h.hp<burnt,"burning ground hurts");
    h.inv=0;tickBossHazards(.01);
    check(h.hp<burnt&&game.bossHazards[0].tick>0,"burning ground ticks on a cadence");
    [h,boss]=arena(6);boss.attackIndex=1;enemyTick(boss,.01);
    check(boss.attackStyle==="blinkStrike","blink strike");
    const landing=boss.shapes[0];h.x+=300;fire(boss,h);
    check(Math.abs(boss.x-landing.x)<.01&&Math.abs(boss.y-landing.y)<.01,"blink strike relocates the boss");
    [h,boss]=arena(7);enemyTick(boss,.01);
    check(boss.attackStyle==="frostNova","frost nova first");
    fire(boss,h);
    check(h.chillUntil>game.time&&heroChill()<1,"frost nova chills");
    const startX=h.x;game.mode="play";h.inv=10;keys.add("d");update(.1);keys.delete("d");
    const chilled=h.x-startX;h.chillUntil=0;const freeX=h.x;keys.add("d");update(.1);keys.delete("d");
    check(chilled<(h.x-freeX)*.8,"chill slows the hero");
    [h,boss]=arena(8);boss.attackIndex=1;enemyTick(boss,.01);
    check(boss.attackStyle==="goldenBell"&&boss.bellUntil>game.time,"golden bell raises");
    const bellHp=boss.hp;hit(boss,100,0,0,true);
    check(Math.abs(bellHp-boss.hp-100*.25*1.05)<.001,"golden bell cuts damage to a quarter");
    h.x=boss.x+400;fire(boss,h);
    check(!(boss.bellUntil>game.time)&&boss.recoverUntil>game.time,"golden bell drops into an opening");
    const openHp=boss.hp;hit(boss,100,0,0,true);
    check(Math.abs(openHp-boss.hp-100*1.15*1.05)<.001,"kit openings take bonus damage");
    [h,boss]=arena(8);enemyTick(boss,.01);
    let palms=1;
    while(boss.wind>0&&palms<10){h.x+=400;fire(boss,h);if(boss.wind>0)palms++;}
    check(palms===3,"calm palm trail strikes three times");
    [h,boss]=arena(9);enemyTick(boss,.01);
    h.x+=600;fire(boss,h);
    check(boss.attackStyle==="thunderLanceFollow"&&boss.wind>0,"thunder lance repeats");
    fire(boss,h);
    check(boss.recoverUntil>game.time,"calm thunder lance stops after two");
    [h,boss]=arena(10);
    const seen=new Set();
    for(let i=0;i<4;i++){boss.wait=0;boss.recoverUntil=0;boss.combo=0;enemyTick(boss,.01);seen.add(boss.attackStyle);boss.wind=0;}
    check(["cleave","emberRain","frostNova","thunderLance"].every(id=>seen.has(id)),"final boss rotates every school");
    game.bossHazards=[{type:"circle",x:0,y:0,r:10,life:5,total:5,burn:5,chill:false,tick:0}];game.hero.chillUntil=game.time+5;
    game.boss=true;defeatBoss();
    check(!game.bossHazards.length&&!(game.hero.chillUntil>game.time),"boss defeat clears hazards and chill");
    menu();
  })()`);
  console.log("Bosses 4-10 passed: unique kits, telegraphs and status, damage, chains, burning and frozen ground, chill, golden bell, blink and final rotation.");
  const sfxReport=await run(`(async()=>{
    try{audio??=new AudioContext();}catch(_){}
    loadSfx();
    for(let i=0;i<60&&Object.keys(sfxBank).length<Object.keys(sfxSources).length;i++)await new Promise(ok=>setTimeout(ok,100));
    return Object.keys(sfxSources).map(name=>{
      const data=sfxBank[name]?.getChannelData(0);
      let peak=0;if(data)for(let i=0;i<data.length;i++)peak=Math.max(peak,Math.abs(data[i]));
      return [name,data?+(data.length/sfxBank[name].sampleRate).toFixed(2):0,+peak.toFixed(2)];
    });
  })()`);
  assert.equal(sfxReport.length,15);
  assert(sfxReport.every(([,seconds,peak])=>seconds>.05&&peak>.05),"every sound effect decodes and is audible: "+JSON.stringify(sfxReport));
  await run(`(()=>{
    const check=(ok,message)=>{if(!ok)throw Error(message);};
    start();resume();game.units=[];game.motes=[];game.draftAt=1e9;
    const h=game.hero;h.inv=1000;updateCamera(0,true);
    const foe=(kind,dx,dy)=>{spawn(kind);const e=game.units.at(-1);Object.assign(e,{x:h.x+dx,y:h.y+dy,speed:0,wait:10});return e;};
    const small=foe("sword",120,0);
    hit(small,5,0,0,true);
    check(small.flash>0&&!game.popups.length,"small chip damage flashes without a number");
    hit(small,small.hp-1,0,200,true,true);
    check(game.popups.length===1&&game.stop>0,"heavy hit pops a number and hit-stops");
    hit(small,50,0,200,true);
    check(game.corpses.length===1&&game.splats.length===1&&small.hp<=0,"kill throws a corpse and splashes ink");
    const elite=foe("elite",-140,0);elite.hp=elite.max=500;game.stop=0;
    hit(elite,120,Math.PI,0,true);hit(elite,120,Math.PI,0,true);
    check(game.popups.length===2&&Math.round(game.popups[1].value)===Math.round(elite.popup.value),"elite hits merge into one number");
    hit(elite,999,Math.PI,0,true);
    check(game.stop>=.1&&game.corpses.length===2,"elite kill holds the frame");
    for(let i=0;i<40;i++)update(.02);
    check(!game.corpses.length&&!game.popups.length,"corpses and numbers expire");
    const near=foe("sword",90,0);
    game.levelBurst=true;update(.01);
    check(Math.hypot(near.kx,near.ky)>200,"level up blast pushes nearby enemies");
    for(let i=0;i<14;i++)foe(["sword","shield","bow"][i%3],-260+i*40,(i%2?-1:1)*90);
    for(const [i,e] of game.units.entries()){e.hp=e.max=9999;hit(e,i%2?140:30,bearing(h,e),120,true,i%3===0);}
    const doomed=game.units.slice(0,6);
    for(const e of doomed)hit(e,99999,bearing(h,e),200,true);
    update(.06);
    game.blade=1000;for(const id of Object.keys(h.artTimers))h.artTimers[id]=1000;
    draw(0);
  })()`);
  const juiceShot=await send("Page.captureScreenshot",{format:"png"});
  writeFileSync("work/juice-preview.png",Buffer.from(juiceShot.data,"base64"));
  await run("menu()");
  console.log("Hit feedback passed: "+sfxReport.length+" decoded sound effects, numbers, flash, corpses, ink, hit-stop, level blast.");
  await run(`(()=>{
    start();resume();game.units=[];game.time=1100;game.wave=7;game.waveTime=160;game.elite=true;
    const h=game.hero;h.arts={wind:3,rain:3,thunder:3,swords:3,frost:3,fire:3,dragon:3};
    const ox=game.camera.x,oy=game.camera.y;
    for(let i=0;i<78;i++){
      spawn(i%6===0?"shield":"sword");const e=game.units.at(-1);
      e.x=ox+478+(i%12)*76;e.y=oy+248+Math.floor(i/12)*74;
    }
    h.x=ox+850;h.y=oy+540;
    castArt("wind");
    h.x=ox+1110;h.y=oy+460;castArt("rain");
    h.x=ox+660;h.y=oy+560;castArt("thunder");
    h.x=ox+1050;h.y=oy+665;castArt("swords");
    h.x=ox+1090;h.y=oy+280;castArt("fire");
    h.x=ox+690;h.y=oy+297;castArt("frost");
    h.x=ox+560;h.y=oy+710;h.a=-.4;castArt("dragon");qiTick(.11);
    hud();draw();
  })()`);
  const shot=await send("Page.captureScreenshot",{format:"png"});
  writeFileSync("work/browser-preview.png",Buffer.from(shot.data,"base64"));
  await run('(()=>{start();resume();game.units=[];game.textures=[];game.vfx=[];const ox=game.camera.x,oy=game.camera.y,h=game.hero,position={x:h.x,y:h.y};h.arts={wind:3,rain:3};for(let i=0;i<18;i++){spawn(i%3===0?"shield":"sword");const e=game.units.at(-1);e.x=ox+(i<9?515:1090)+((i%3)-1)*63;e.y=oy+510+((Math.floor(i/3)%3)-1)*61;e.hp=e.max=900;}h.x=ox+355;h.y=oy+550;castArt("wind");const wind=game.zones.at(-1);for(let i=0;i<43;i++)zoneTick(wind,.035);h.x=ox+1090;h.y=oy+523;castArt("rain");game.zones.at(-1).life-=.64;Object.assign(h,position);hud();draw();})()');
  assert(await run('(()=>{let frameDraws=0;const original=drawPixelfxWind;drawPixelfxWind=(...args)=>{frameDraws++;original(...args);};try{draw();return frameDraws>0&&pixelfxWindFrames.count===60&&pixelfxWind.naturalWidth===pixelfxWindFrames.columns*pixelfxWindFrames.width;}finally{drawPixelfxWind=original;}})()'));
  const weatherShot=await send("Page.captureScreenshot",{format:"png"});
  writeFileSync("work/weather-preview.png",Buffer.from(weatherShot.data,"base64"));
  assert(await run('game.cracks.length>=5&&(()=>{const last=game.cracks.at(-1);game.zones=[];game.waveTime=110;game.hero.inv=1000;game.cracks.forEach(c=>c.life=.14);update(.08);if(!game.cracks.includes(last))return false;update(.09);return game.cracks.length===0;})()'));
  await run(`(()=>{
    start();resume();game.school="venom";game.units=[];
    const h=game.hero;h.swordForm=3;
    for(let i=0;i<9;i++){
      spawn(i===4?"elite":"sword");
      const e=game.units.at(-1);
      Object.assign(e,{x:h.x+177+(i%3)*56,y:h.y-122+Math.floor(i/3)*57,hp:110,max:150});
      if(i%3!==2)applyVenom(e,1+i%4);
    }
    game.time=.45;tickSchool(.02);hud();draw();
  })()`);
  const venomShot=await send("Page.captureScreenshot",{format:"png"});
  writeFileSync("work/venom-preview.png",Buffer.from(venomShot.data,"base64"));
  await run('start();screen("bossPrize","第 5 波 · 首领已败","首领绝学三选一","选完进入下一波。",[artCard("wind"),artCard("dragon"),artCard("swords")],"按 1 / 2 / 3 或点击选择")');
  await new Promise(ok=>setTimeout(ok,650));
  assert(await run('options.every(button=>button.querySelector(".cardArt img").naturalWidth>0)&&options.map(b=>b.dataset.rarity).join(",")==="3,4,5"'));
  const cardShot=await send("Page.captureScreenshot",{format:"png"});
  writeFileSync("work/card-preview.png",Buffer.from(cardShot.data,"base64"));
  await run('start();screen("level","松风试炼","选一门起手武学","剑修自带剑气。选一门战斗武学开打。",[artCard("swallow"),artCard("shockPalm"),artCard("tendon")],"按 1 / 2 / 3 或点击选择")');
  await new Promise(ok=>setTimeout(ok,650));
  assert(await run('options.map(b=>b.querySelector(".cardArt").dataset.illustration).join(",")==="swallow,shockPalm,tendon"'));
  assert(await run('options.map(b=>b.querySelector("img").style.left).join(",")==="-100%,0%,-200%"'));
  const sampleShot=await send("Page.captureScreenshot",{format:"png"});
  writeFileSync("work/card-actions-preview.png",Buffer.from(sampleShot.data,"base64"));
  await send("Emulation.setTouchEmulationEnabled",{enabled:true,maxTouchPoints:2});
  await send("Emulation.setDeviceMetricsOverride",{width:844,height:390,screenWidth:844,screenHeight:390,
    deviceScaleFactor:1,mobile:true,screenOrientation:{type:"landscapePrimary",angle:90}});
  await run('menu()');
  assert(await run('options.map(b=>b.querySelector("strong").textContent).join(",")==="开始游戏,继续游戏,心法,江湖录"&&options.every(b=>{const r=b.getBoundingClientRect();return r.height>=44&&r.top>=0&&r.bottom<=innerHeight&&r.right<=innerWidth;})'));
  await coverReady();
  const homeMobile=await send("Page.captureScreenshot",{format:"png"});
  writeFileSync("work/home-mobile-preview.png",Buffer.from(homeMobile.data,"base64"));
  await run('globalThis.ledgerRecordBackup=JSON.stringify(achievementRecord);achievementRecord.unlocked.sword4=Date.now();achievementRecord.best.sword4=4;options[3].click()');
  assert(await run('game.mode==="achievements"&&!layoutBlocked&&Math.abs(gameStage.getBoundingClientRect().height-innerHeight)<2'));
  for(const style of ["hidden","charge","venom"]){
    await run('$("badgeBook").querySelector(\'.ledgerTabs [data-school="'+style+'"]\').click()');
    assert(await run('achievementSchool==="'+style+'"&&$("badgeBook").querySelectorAll(".badgeEntry").length===24&&$("badgeBook").querySelectorAll("[role=tab][aria-selected=true]").length===1'));
    assert(await run('Array.from($("badgeCollection").querySelectorAll(".badgeEntry")).every(b=>!achievements[b.dataset.badge].school||achievements[b.dataset.badge].school==="'+style+'")'));
    assert(await run('(()=>{const image=$("badgeDetail").querySelector("img").getBoundingClientRect(),art=$("badgeDetail").querySelector(".ledgerDetailArt").getBoundingClientRect(),name=$("badgeDetail").querySelector("h3").getBoundingClientRect();return image.bottom<=art.bottom+1&&image.bottom<=name.top&&image.top>=art.top-1;})()'));
    const shot=await send("Page.captureScreenshot",{format:"png"});
    writeFileSync("work/ledger-"+style+"-preview.png",Buffer.from(shot.data,"base64"));
  }
  await run('$("badgeBook").querySelector(\'.ledgerTabs [data-school="hidden"]\').click();$("badgeCollection").querySelector(\'[data-badge="sword4"]\').click()');
  assert(await run('selectedAchievement==="sword4"&&!$("badgePin").disabled&&$("badgeDetail").textContent.includes("一道蓄势剑气")'));
  await run('$("badgePin").click()');
  assert(await run('achievementRecord.featured.includes("sword4")&&$("badgePin").textContent==="取消展示"'));
  await run('$("badgePin").click()');
  assert(await run('!achievementRecord.featured.includes("sword4")'));
  await run('Object.assign(achievementRecord,JSON.parse(ledgerRecordBackup));achievementDirty=true;saveAchievements();menu()');
  console.log("Landscape home and ledger passed: four entrances, touch bounds, school tabs/filtering, medal details, equip/remove.");
  await run('start(true)');
  await new Promise(ok=>setTimeout(ok,600));
  await run('document.querySelectorAll(".schoolMore")[1].click()');
  assert(await run('$("schoolDetail").open&&game.mode==="school"&&$("schoolDetailText").textContent.includes("打断蓄力")'));
  await send("Input.dispatchKeyEvent",{type:"keyDown",key:"1",code:"Digit1"});
  assert(await run('game.mode==="school"'));
  await run('$("schoolDetail").close()');
  assert(await run('!$("hint").textContent.includes("按 1")&&options.every(b=>b.querySelector(".cardDetail").textContent.length<40)'));
  const mobileSchoolShot=await send("Page.captureScreenshot",{format:"png"});
  writeFileSync("work/mobile-schools-preview.png",Buffer.from(mobileSchoolShot.data,"base64"));
  assert(await run('options.every(b=>{const r=b.getBoundingClientRect();return r.left>=0&&r.right<=innerWidth&&r.bottom<=innerHeight;})'));
  const poisonOption=await run('(()=>{const r=options[2].getBoundingClientRect();return {x:Math.round(r.x+r.width/2),y:Math.round(r.y+r.height/2)};})()');
  await send("Input.dispatchTouchEvent",{type:"touchStart",touchPoints:[{...poisonOption,id:1}]});
  await send("Input.dispatchTouchEvent",{type:"touchEnd",touchPoints:[]});
  await new Promise(ok=>setTimeout(ok,325));
  assert(await run('game.school==="venom"&&game.mode==="level"'));
  await run('start();resume();pause()');
  assert(await run('game.mode==="pause"&&$("bookGroups").getBoundingClientRect().height>60&&$("bookDetail").getBoundingClientRect().right<innerWidth'));
  await run('pause()');
  await run('start();screen("bossPrize","第 5 波 · 首领已败","首领绝学三选一","选完进入下一波。",[artCard("mirror"),buffCard("qiPower"),buffCard("rebirth")],"按 1 / 2 / 3 或点击选择")');
  await new Promise(ok=>setTimeout(ok,650));
  assert(await run('options.every(b=>b.getBoundingClientRect().height>100&&b.getBoundingClientRect().bottom<innerHeight)'));
  assert(await run('options.every(b=>b.querySelector("img").naturalWidth>0)'));
  await run("menu();start();options[0].click()");
  assert(await run('!$("touch").hidden'));
  const before=await run("game.hero.x");
  await send("Input.dispatchTouchEvent",{type:"touchStart",touchPoints:[{x:200,y:220,id:1}]});
  await send("Input.dispatchTouchEvent",{type:"touchMove",touchPoints:[{x:260,y:220,id:1}]});
  assert(await run('update(.02);game.hero.x>'+before));
  await send("Input.dispatchTouchEvent",{type:"touchEnd",touchPoints:[]});
  assert(await run('$("touch").dispatchEvent(new PointerEvent("pointerdown"));game.hero.dash>0'));
  await run('start();resume()');
  const ultimateButton=await run('(()=>{const r=$("ultimate").getBoundingClientRect();return {x:Math.round(r.x+r.width/2),y:Math.round(r.y+r.height/2)};})()');
  assert.equal(await run('document.elementFromPoint('+ultimateButton.x+','+ultimateButton.y+').closest("button")?.id'),"ultimate");
  await send("Input.dispatchTouchEvent",{type:"touchStart",touchPoints:[{...ultimateButton,id:1}]});
  await send("Input.dispatchTouchEvent",{type:"touchEnd",touchPoints:[]});
  assert.deepEqual(await run('[game.kills,game.units.length,$("ultimate").disabled]'),[8,0,true]);
  const rotate=async (width,height,type,angle)=>{
    await send("Emulation.setDeviceMetricsOverride",{width,height,screenWidth:width,screenHeight:height,
      deviceScaleFactor:1,mobile:true,screenOrientation:{type,angle}});
    await new Promise(ok=>setTimeout(ok,120));
  };
  await rotate(390,844,"portraitPrimary",0);
  await run("menu()");
  assert(await run('Math.abs(gameStage.getBoundingClientRect().height-innerHeight)<2&&$("rotateGate").hidden&&options[0].getBoundingClientRect().bottom<=innerHeight'));
  const portraitTitle=await send("Page.captureScreenshot",{format:"png"});
  writeFileSync("work/title-portrait-preview.png",Buffer.from(portraitTitle.data,"base64"));
  await run('options[0].click()');
  assert(await run('pendingLandscapeStart&&layoutBlocked&&game.mode==="menu"&&!$("rotateGate").hidden'));
  await rotate(844,390,"landscapePrimary",90);
  assert(await run('!pendingLandscapeStart&&!layoutBlocked&&game.mode==="school"&&$("rotateGate").hidden'));
  await run('options[2].click();options[0].click()');
  assert(await run('game.mode==="play"&&!$("joystickGuide").hidden&&!$("touch").hidden'));
  await rotate(390,844,"portraitPrimary",0);
  const frozenAt=await run("game.time");
  await new Promise(ok=>setTimeout(ok,240));
  assert.equal(await run("game.time"),frozenAt);
  assert(await run('layoutBlocked&&$("hud").inert&&$("touch").hidden'));
  await rotate(568,256,"landscapePrimary",90);
  assert(await run('game.mode==="play"&&!layoutBlocked&&!$("hud").inert&&$("touch").getBoundingClientRect().height>=44'));
  await run('menu()');
  assert(await run('options.length===4&&options.every(b=>{const r=b.getBoundingClientRect();return r.height>=44&&r.top>=0&&r.bottom<=innerHeight&&r.right<=innerWidth;})'));
  await coverReady();
  const narrowHome=await send("Page.captureScreenshot",{format:"png"});
  writeFileSync("work/home-narrow-preview.png",Buffer.from(narrowHome.data,"base64"));
  await run('options[3].click()');
  assert(await run('Array.from($("badgeBook").querySelectorAll(".ledgerTabs button,#badgeDetail")).every(b=>{const r=b.getBoundingClientRect();return r.top>=0&&r.bottom<=innerHeight&&r.right<=innerWidth;})'));
  assert(await run('Array.from($("badgeBook").querySelectorAll(".ledgerTabs button")).every(b=>b.getBoundingClientRect().bottom<=$("badgeBook").getBoundingClientRect().bottom+1)&&$("badgePin").getBoundingClientRect().bottom<=$("badgeDetail").getBoundingClientRect().bottom'));
  const narrowLedger=await send("Page.captureScreenshot",{format:"png"});
  writeFileSync("work/ledger-narrow-preview.png",Buffer.from(narrowLedger.data,"base64"));
  await run('start(true)');
  await new Promise(ok=>setTimeout(ok,650));
  const narrowChoiceBounds=await run('({height:innerHeight,mode:game.mode,box:gameStage.getBoundingClientRect().toJSON(),cards:options.map(b=>b.getBoundingClientRect().toJSON())})');
  const narrowCards=await send("Page.captureScreenshot",{format:"png"});
  writeFileSync("work/narrow-cards-preview.png",Buffer.from(narrowCards.data,"base64"));
  assert(narrowChoiceBounds.cards.every(r=>r.bottom<=narrowChoiceBounds.height&&r.width>80),JSON.stringify(narrowChoiceBounds));
  await rotate(844,390,"landscapePrimary",90);
  if(process.argv.includes("--real-time")){
    const original=["wind","rain","thunder","swords","frost","fire","dragon"];
    const keys=JSON.stringify(original);
    assert(await run('start();resume();game.units=[];directEnemies=()=>{};game.hero.inv=1000;for(const id of '+keys+')artCard(id).action();Object.keys(game.hero.arts).length===7'));
    for(let i=0;i<60;i++){
      if(await run(keys+'.every(id=>game.hero.artTimers[id]===0 && $("cooldown-"+id).textContent.includes("等待敌人"))'))break;
      await new Promise(ok=>setTimeout(ok,100));
    }
    assert(await run(keys+'.every(id=>game.hero.artTimers[id]===0 && $("cooldown-"+id).textContent.includes("等待敌人"))'));
    await run('spawn("boss");Object.assign(game.units[0],{x:game.hero.x+140,y:game.hero.y,hp:20000,max:20000,speed:0});globalThis.firstCast={...game.hero.artCue};');
    await new Promise(ok=>setTimeout(ok,300));
    assert(await run(keys+'.every(id=>game.hero.artCue[id]>firstCast[id]) && game.units[0].hp<20000'));
    await run("globalThis.firstCast={...game.hero.artCue}");
    const deadline=Date.now()+14000;
    let recast=false;
    while(Date.now()<deadline){
      recast=await run(keys+".every(id=>game.hero.artCue[id]>firstCast[id])");
      if(recast)break;
      await new Promise(ok=>setTimeout(ok,170));
    }
    assert(recast,"all seven arts auto-cast again through real animation frames");
    console.log("Real-time check passed: no target preserves ready; target entering range casts; all recast naturally.");
  }
  await send("Emulation.setDeviceMetricsOverride",{width:1440,height:810,deviceScaleFactor:1,mobile:false});
  await run(`(()=>{
    Object.assign(achievementRecord,{unlocked:{},best:{},schools:{},featured:[]});
    achievementDirty=true;saveAchievements();menu();
    options[3].click();
  })()`);
  assert(await run('game.mode==="achievements"&&$("badgeBook").querySelectorAll(".badgeEntry.locked").length===24&&$("badgeBook").querySelectorAll("[role=tab]").length===3'));
  const badgeBookShot=await send("Page.captureScreenshot",{format:"png"});
  writeFileSync("work/badge-book-preview.png",Buffer.from(badgeBookShot.data,"base64"));
  assert(await run(`(()=>{
    start();resume();game.units=[];
    game.xp=game.need;level();options[0].click();tickAchievementToast(.24);
    if(!achievementRecord.unlocked.begin||$("badgeToast").hidden||$("badgeToastName").textContent!=="初入江湖")return false;
    game.kills=99;spawn("sword");
    const foe=game.units[0],h=game.hero;
    Object.assign(foe,{x:h.x+120,y:h.y,hp:5,max:30});
    hit(foe,100,0,0,true);tickAchievementToast(.02);
    if(!achievementRecord.unlocked.kills100||$("badgeToastName").textContent!=="初入江湖")return false;
    tickAchievementToast(2.6);tickAchievementToast(.24);
    return $("badgeToastName").textContent==="一剑开道"&&getComputedStyle($("badgeToast")).pointerEvents==="none";
  })()`));
  const badgeToastShot=await send("Page.captureScreenshot",{format:"png"});
  writeFileSync("work/badge-toast-preview.png",Buffer.from(badgeToastShot.data,"base64"));
  assert(await run(`(()=>{
    finish(false);
    if($("runBadges").hidden||$("runBadges").querySelectorAll(".badgeEntry").length!==2)return false;
    menu();options[3].click();
    $("badgeBook").querySelector('[data-badge="begin"]').click();
    $("badgePin").click();
    $("badgeBook").querySelector('[aria-pressed][data-badge="kills100"]').click();
    $("badgePin").click();
    menu();
    return $("featuredBadges").querySelector('button[aria-label*="初入江湖"]')&&achievementRecord.featured.length===2;
  })()`));
  await send("Page.reload");
  await loaded();
  assert(await run('achievementRecord.unlocked.begin&&achievementRecord.unlocked.kills100&&achievementRecord.featured.join(",")==="begin,kills100"'));
  assert(await run(`(()=>{
    start();resume();game.school="venom";game.schoolBuffs.contagion=true;game.units=[];
    const h=game.hero;
    for(let i=0;i<12;i++){
      spawn("sword");
      Object.assign(game.units.at(-1),{x:h.x+80+i*39,y:h.y,hp:50,max:50});
    }
    applyVenom(game.units[0]);
    for(const e of game.units){
      if(!e.poison)return false;
      hit(e,100,0,0,true);
    }
    if(!achievementRecord.unlocked.spread10)return false;
    for(const fusion of ["dividePeak","openRanks","guCity"]){start();resume();achievementFusion(fusion);}
    return achievementRecord.unlocked.firstFusion&&achievementRecord.unlocked.threeSchools;
  })()`));
  await run(`(()=>{
    const check=(value,label)=>{if(!value)throw Error(label);};
    const ids=["battleTempo","openingStrike","lastStand","steadyGuard","dashHeal"];
    for(const style of Object.keys(schools)){
      start();resume();game.school=style;game.level=6;
      const originalPick=pickWeighted;
      try{
        for(const id of ids){
          pickWeighted=pool=>pool.find(item=>item.illustration===id)||pool[0];
          check(draftChoices().some(c=>c.illustration===id),style+" can draft "+id);
          check(cardArtTiles[id]&&buffFx[id],"new buff has art and effects "+id);
        }
      }finally{pickWeighted=originalPick;}
    }
    start();resume();game.school="venom";game.units=[];
    const h=game.hero;
    equipArt("wind",1);
    buffCard("battleTempo").action();
    const normal=attackSpeed(),interval=artInterval("wind");
    game.chain=10;game.chainTime=1;
    check(attackSpeed()>normal&&artInterval("wind")<interval,"battle tempo accelerates automatic arts");
    const once=attackSpeed();buffCard("battleTempo").action();
    check(attackSpeed()>once&&attackSpeed()-once<once-normal,"tempo stacks with diminishing returns");
    game.chainTime=0;check(attackSpeed()===normal,"tempo expires with chain timer");
    game.chain=9;game.chainTime=1;check(attackSpeed()===normal,"nine kills cannot trigger tempo");
    spawn("sword");const e=game.units[0];
    Object.assign(e,{x:h.x+110,y:h.y,max:1000,hp:1000});
    buffCard("openingStrike").action();hit(e,100,0,0,true);
    check(Math.abs(e.hp-882)<1e-8,"opening strike boosts high health damage");
    e.hp=800;hit(e,100,0,0,true);check(Math.abs(e.hp-682)<1e-8,"80 percent boundary applies");
    e.hp=799;hit(e,100,0,0,true);check(e.hp===699,"opening strike stops below threshold");
    buffCard("lastStand").action();h.hp=h.max*.35;e.hp=500;hit(e,100,0,0,true);
    check(e.hp===380,"last stand triggers at low health threshold");
    h.hp=h.max*.36;e.hp=500;hit(e,100,0,0,true);check(e.hp===400,"last stand inactive above threshold");
    buffCard("steadyGuard").action();h.hp=h.max*.8;h.inv=0;const highHp=h.hp;hurt(10);
    check(Math.abs(highHp-h.hp-10/1.12)<1e-8,"steady guard reduces high health damage");
    h.hp=h.max*.79;h.inv=0;const lowHp=h.hp;hurt(10);
    check(Math.abs(lowHp-h.hp-10)<1e-8,"steady guard stops below threshold");
    game.units=[];h.arts={};h.artTimers={};game.draftAt=1000;h.inv=100;
    buffCard("dashHeal").action();h.hp=50;
    const endDash=()=>{h.dash=.005;h.dashStart={x:h.x,y:h.y};update(.01);};
    endDash();check(h.hp===52,"dash heal triggers on actual dash end");
    endDash();check(h.hp===52,"dash heal respects six second cooldown");
    game.time=h.dashHealReadyAt;game.buffRanks.healing=1;endDash();
    check(Math.abs(h.hp-54.34)<1e-8,"dash heal benefits from healing bonuses");
    game.buffRanks.dashHeal=20;game.time=h.dashHealReadyAt;const before=h.hp;endDash();
    check(Math.abs(h.hp-before-12*1.17)<1e-8,"dash heal base recovery capped at twelve");
    h.hp=h.max;game.time=h.dashHealReadyAt;const readyAt=h.dashHealReadyAt;endDash();
    check(h.hp===h.max&&h.dashHealReadyAt===readyAt,"full health does not consume dash heal");
    for(const id of ids)check(pauseEntries().gains.some(c=>c.id===id&&c.note.includes("层")),"book displays "+id);
    screen("level","公共增益","新增武学","所有流派均可领悟。",[buffCard("battleTempo"),buffCard("openingStrike"),buffCard("dashHeal")]);
  })()`);
  await new Promise(ok=>setTimeout(ok,700));
  const newBuffShot=await send("Page.captureScreenshot",{format:"png"});
  writeFileSync("work/new-buffs-preview.png",Buffer.from(newBuffShot.data,"base64"));
  console.log("New common buffs passed: three-school draft access, tempo and stack/expiry, health thresholds, dash healing cooldown/cap/bonuses, book and art.");
  // Checkpoint contract: restore the wave start, preserve builds and Sets, clear on conclusion.
  await run('start(true);options[2].click();options[0].click();equipArt("wind",2);game.consumedArts.add("rain");game.achievementRun.fusions.add("windRain");game.hero.hp=87;game.time=192;game.waveTime=179;advanceWave();pause()');
  assert(await run('readCheckpoint().state.wave===2&&readCheckpoint().state.hero.hp===87'));
  await run('resume();update(.03);game.hero.hp=50');
  assert.equal(await run('readCheckpoint().state.hero.hp'),87);
  await send("Page.reload");await loaded();
  assert(await run('game.mode==="menu"&&!options[1].disabled&&options[1].textContent.includes("第 2 波")'));
  await run('options[1].click()');
  assert(await run('game.mode==="pause"&&game.wave===2&&game.waveTime===0&&game.school==="venom"&&game.hero.hp===87&&game.hero.arts.wind===2&&game.consumedArts.has("rain")&&game.achievementRun.fusions.has("windRain")'));
  const continueShot=await send("Page.captureScreenshot",{format:"png"});
  writeFileSync("work/continue-preview.png",Buffer.from(continueShot.data,"base64"));
  await run('resume();update(.02);draw(0)');
  assert(await run('game.mode==="play"&&game.waveTime>0&&game.hero.hp>0'));
  await run('finish(false);menu()');
  assert(await run('!readCheckpoint()&&options[1].disabled'));
  await run('start();equipArt("wind",1);resume();finish(true)');
  assert(await run('!readCheckpoint()'));
  await run('localStorage.setItem(checkpointKey,"{broken");menu()');
  assert(await run('game.mode==="menu"&&!readCheckpoint()'));
  await run('localStorage.removeItem(checkpointKey)');
  await run('globalThis.originalSetItem=Storage.prototype.setItem;Storage.prototype.setItem=function(){throw new Error("storage unavailable")};start();equipArt("wind",1);resume();hud()');
  assert(await run('checkpointError&&!$("checkpointStatus").hidden&&game.mode==="play"'));
  await run('Storage.prototype.setItem=originalSetItem;finish(false);menu()');
  console.log("Checkpoint passed: reload, wave-start rollback, build and Set restoration, win/loss cleanup, corrupt-save fallback. Mobile details passed.");
  for(const [style,part] of [["hidden","sheathe"],["charge","mountainBreak"],["venom","fangBlade"]]){
    await run('start();resume();game.school="'+style+'";screen("level","流派武学","专属武学","请选择",[artCard("'+part+'"),schoolBuffCard(schoolSignature[game.school]),artCard("wind")])');
    assert(await run('options[0].dataset.school==="'+style+'"&&options[1].dataset.school==="'+style+'"&&!options[2].dataset.school&&options[0].querySelector(".quality").textContent.includes("专属")'));
    await new Promise(ok=>setTimeout(ok,700));
    const styleShot=await send("Page.captureScreenshot",{format:"png"});
    writeFileSync("work/exclusive-"+style+"-preview.png",Buffer.from(styleShot.data,"base64"));
    await run('options[0].click();pause()');
    assert(await run('$("bookGroups").querySelector(\'[data-art="'+part+'"]\').dataset.school==="'+style+'"'));
  }
  await run(`(()=>{
    start();resume();game.level=5;game.wave=1;
    delete game.draftState;
    const original=Math.random;Math.random=()=>.99999;
    try{
      for(let i=0;i<30;i++){
        const picks=draftChoices();
        if(picks.length!==3||new Set(picks.map(offerKey)).size!==3||picks.some(c=>c.rarity>3))throw Error("draft pack constraints");
        const s=game.draftState;
        if(s.sinceSchool>3||s.sinceSignature>4||s.sinceForm>3||s.sinceRare>5)throw Error("draft pity bounds");
      }
    }finally{Math.random=original;}
    if(!Number.isFinite(game.draftState.draws)||game.draftState.recent.length!==2)throw Error("old-save draft initialization");
    game.units=[];spawn("sword",null,[game.hero.x+350,game.hero.y]);
    if(Math.abs(game.units[0].xp-1/swarmDensity)>1e-8)throw Error("swarm XP budget");
    game.units=[];spawn("sword",0);
    if(game.units[0].xp!==1||enemyLimit(0)<18||enemyLimit(180)>220)throw Error("opener XP and live limits");
  })()`);
  console.log("Director passed: three-school exclusive colors, unique weighted drafts, rarity and drought bounds, old-save history initialization, swarm XP and live limits.");
  assert.deepEqual(errors,[]);
  console.log("Chrome passed: original Pixelfx tornado frames, moving wind, branching cracks, rain, touch and camera.");
}finally{ws?.close();server?.close();chrome.kill();}
