const sfxSources=__SFX__;
const sfxBank={},sfxLast={};
let sfxRequested=false,sfxVoices=0;
// [sample, gain, minimum gap in seconds, pitch jitter]
const sfxMix={
  hit:["hit",.4,.055,.09],heavy:["heavy",.5,.08,.08],block:["block",.4,.07,.08],
  kill:["kill",.34,.05,.12],elite:["elite",.8,.4,0],bossfall:["bossfall",.95,1,0],
  blade:["slash",.3,.07,.1],ordinary:["slash",.28,.07,.12],art:["art",.42,.08,.06],
  swords:["art",.48,.08,.04],frost:["art",.4,.08,.1],fire:["art",.4,.08,.1],dragon:["ultimate",.5,.25,.1],
  thunder:["thunder",.48,.09,.08],ultimate:["ultimate",.78,.3,0],chargeUltimate:["ultimate",.78,.3,0],
  venomUltimate:["ultimate",.78,.3,0],pick:["block",.36,.05,.05],combo:["combo",.6,.2,0],
  levelup:["levelup",.6,.4,0],dash:["dash",.45,.06,.08],hurt:["hurt",.66,.1,.04],mote:["pickup",.2,.045,0]
};
const synthAlias={heavy:"hit",block:"pick",elite:"combo",bossfall:"ultimate",levelup:"pick"};
function loadSfx(){
  if(sfxRequested||!audio)return;
  sfxRequested=true;
  for(const [name,url] of Object.entries(sfxSources))
    fetch(url).then(response=>response.arrayBuffer()).then(data=>audio.decodeAudioData(data))
      .then(buffer=>{sfxBank[name]=buffer;}).catch(()=>{});
}
function playSample(name,rate=1){
  const mix=sfxMix[name],buffer=mix&&sfxBank[mix[0]];
  if(!buffer)return false;
  const now=audio.currentTime;
  if(now-(sfxLast[name]??-9)<mix[2])return true;
  if(sfxVoices>=(lowFx?8:14)&&mix[1]<.6)return true;
  sfxLast[name]=now;sfxVoices++;
  const source=audio.createBufferSource(),volume=audio.createGain();
  source.buffer=buffer;
  source.playbackRate.value=rate*(1+(Math.random()*2-1)*mix[3]);
  volume.gain.value=mix[1];
  source.connect(volume).connect(audio.destination);
  source.onended=()=>{sfxVoices--;};
  source.start(now);
  return true;
}
function collectMoteCue(){
  const streak=game.time-(game.moteAt??-9)<.4?(game.moteStreak??0)+1:0;
  game.moteStreak=streak;game.moteAt=game.time;
  if(!muted&&audio?.state==="running")playSample("mote",1+Math.min(14,streak)*.045);
}

function popDamage(e,damage,heavy){
  if(!(damage>=1))return;
  const big=e.kind==="boss"||e.kind==="elite";
  const threshold=40+game.wave*8;
  if(!big&&!heavy&&damage<threshold)return;
  const popups=game.popups;
  if(big&&e.popup&&e.popup.age<.16&&popups.includes(e.popup)){
    e.popup.value+=damage;e.popup.crit=e.popup.value>=threshold*2.5;e.popup.age=Math.min(e.popup.age,.04);
    return;
  }
  if(popups.length>=(lowFx?14:24))popups.shift();
  const popup={x:e.x+(fxRandom()-.5)*26,y:e.y-e.r-8-fxRandom()*18,vx:(fxRandom()-.5)*60,value:damage,age:0,life:.8,
    crit:damage>=threshold*2.5,big};
  popups.push(popup);
  if(big)e.popup=popup;
}
function drawPopups(){
  ctx.save();ctx.textAlign="center";ctx.textBaseline="middle";ctx.lineJoin="round";
  for(const p of game.popups){
    const t=p.age/p.life;
    const pop=reduceMotion?1:p.age<.09?1.75-p.age/.09*.75:1;
    const size=(p.crit?36:p.big?27:23)*pop;
    ctx.globalAlpha=t>.6?1-(t-.6)/.4:1;
    ctx.font="900 "+Math.round(size)+"px 'Microsoft YaHei','PingFang SC',sans-serif";
    const x=p.x+p.vx*p.age,y=p.y-28*Math.sqrt(t)-(p.crit?10:0);
    const text=String(Math.round(p.value));
    ctx.lineWidth=p.crit?7:5;ctx.strokeStyle="#10201ecc";ctx.strokeText(text,x,y);
    ctx.fillStyle=p.crit?"#ffd45e":p.big?"#fff0c8":"#eefff6";ctx.fillText(text,x,y);
  }
  ctx.restore();
}

const corpseSizes={sword:49,shield:57,bow:52,elite:68,boss:88};
function juiceDefeat(e,swept=false){
  const big=e.kind==="elite"||e.kind==="boss";
  const a=e.hitA??bearing(game.hero,e);
  if(game.corpses.length>=(lowFx?18:34))game.corpses.shift();
  const speed=big?150:swept?420:250+fxRandom()*160;
  game.corpses.push({x:e.x,y:e.y,kind:e.kind,vx:Math.cos(a)*speed,vy:Math.sin(a)*speed,
    turn:(e.pose?.a??e.a)+Math.PI/2,roll:0,spin:(fxRandom()-.5)*(big?3:16),life:big?.7:.44,total:big?.7:.44});
  splat(e.x,e.y,a,big?2.3:1);
  if(swept)return;
  if(e.kind==="elite"){
    game.stop=Math.max(game.stop,.1);game.shake=Math.max(game.shake,.28);
    flourish(e,"#ffd59a",150);sound("elite");
  }else if(e.kind!=="boss")sound("kill");
}
function splat(x,y,a,scale){
  if(game.splats.length>=(lowFx?40:72))game.splats.shift();
  const drops=[0,1,2,3].map(()=>(fxRandom()-.5)*2);
  game.splats.push({x,y,a:a+(fxRandom()-.5)*.5,r:(11+fxRandom()*5)*scale,drops,life:1.5,total:1.5});
}
function drawSplats(){
  for(const s of game.splats){
    const fade=clamp(s.life/s.total,0,1),grow=Math.min(1,(1-fade)*9+.25);
    ctx.save();ctx.translate(s.x,s.y);ctx.rotate(s.a);
    ctx.globalAlpha=fade*.5;ctx.fillStyle="#0c1b19";
    ctx.beginPath();ctx.ellipse(s.r*.3*grow,0,s.r*grow,s.r*.58*grow,0,0,TAU);ctx.fill();
    for(let i=0;i<4;i++){
      const reach=s.r*(1.25+i*.5)*grow,w=s.r*(.26-i*.045);
      ctx.beginPath();ctx.ellipse(reach,s.drops[i]*s.r*.55,w*1.5,w,0,0,TAU);ctx.fill();
    }
    ctx.restore();
  }
}
function drawCorpses(){
  if(!fighterSheet.complete||!fighterSheet.naturalWidth)return;
  const white=flashSheet();
  for(const c of game.corpses){
    const t=1-c.life/c.total,size=corpseSizes[c.kind];
    ctx.save();ctx.translate(c.x,c.y);ctx.rotate(c.turn+c.roll);
    ctx.globalAlpha=.92*(1-t)**1.2;
    drawSpriteCell(fighterSheet,enemySprites[c.kind],size*(1-t*.2),0,0,.85);
    if(white&&t<.3){
      ctx.globalAlpha=(1-t/.3)*.9;
      drawSpriteCell(white,enemySprites[c.kind],size*(1-t*.2),0,0,.85);
    }
    ctx.restore();
  }
  ctx.globalAlpha=1;
}

function levelBurst(){
  const h=game.hero;
  flourish(h,"#fff0b8",200);
  paintFx("gold",h.x,h.y,300,0,.95,.6,true);
  sparks(h.x,h.y,"#fff2bf",18,320);
  for(const e of game.units){
    if(e.hp<=0||e.kind==="boss")continue;
    const d=distance(h,e);
    if(d>240)continue;
    const a=bearing(h,e),push=(e.kind==="elite"?160:460)*(1-d/300);
    e.kx=Math.cos(a)*push;e.ky=Math.sin(a)*push;e.flash=Math.max(e.flash,.12);
  }
}
function bossFall(boss){
  const h=game.hero;
  game.bossFall={until:game.time+.5};
  h.inv=Math.max(h.inv,2);
  for(const e of game.units)if(e!==boss&&e.hp>0){
    e.hitA=bearing(boss,e);juiceDefeat(e,true);e.hp=0;
  }
  game.bolts=[];game.bossHazards=[];
  flourish(boss,"#ffe0a1",260);
  paintFx("gold",boss.x,boss.y,360,0,1,.95,true);
  paintFx("blade",boss.x,boss.y,280,boss.hitA??0,.9,.7,true);
  sparks(boss.x,boss.y,"#ffe6a8",26,420);sparks(boss.x,boss.y,"#142d2c",18,300);
  game.shake=.5;game.pulse=.4;game.pulseColor="#ffe0a1";
  sound("bossfall");
}
function tickJuice(dt){
  const damping=Math.pow(.86,dt*60);
  for(const c of game.corpses){
    c.life-=dt;c.x+=c.vx*dt;c.y+=c.vy*dt;c.vx*=damping;c.vy*=damping;c.roll+=c.spin*dt;
  }
  game.corpses=game.corpses.filter(c=>c.life>0);
  for(const s of game.splats)s.life-=dt;
  game.splats=game.splats.filter(s=>s.life>0);
  for(const p of game.popups)p.age+=dt;
  game.popups=game.popups.filter(p=>p.age<p.life);
}
function tickBossFall(dt){
  game.time+=dt;game.shake=Math.max(0,game.shake-dt);game.pulse=Math.max(0,game.pulse-dt);
  for(const list of [game.textures,game.vfx,game.dust])for(const item of list)item.life-=dt;
  game.textures=game.textures.filter(item=>item.life>0);
  game.vfx=game.vfx.filter(item=>item.life>0);
  for(const p of game.dust){p.x+=p.vx*dt;p.y+=p.vy*dt;}
  game.dust=game.dust.filter(p=>p.life>0);
  tickJuice(dt);
  if(game.time<game.bossFall.until)return;
  game.bossFall=null;
  defeatBoss();
}
