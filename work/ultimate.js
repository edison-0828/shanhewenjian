const ultimateBossFraction=.2;
const ultimateVariants={
  charge:{...activeJob.ultimate,name:"千军踏岳",image:"rocks",duration:.93,sound:"chargeUltimate",
    description:"金色军势冲过战场，踏开地裂。"},
  venom:{...activeJob.ultimate,name:"万毒噬城",image:"poison",duration:1.04,sound:"venomUltimate",
    description:"翠绿毒潮沿战场分岔，在敌群脚下炸开毒雾。"}
};
function schoolUltimate(){
  return ultimateVariants[game.school]??activeJob.ultimate;
}
function ultimateRemaining(){
  return Math.max(0,game.hero.ultimateReadyAt-game.time);
}
function updateUltimateButton(){
  const button=$("ultimate"),skill=schoolUltimate();
  button.hidden=game.mode!=="play"||!skill;
  if(button.hidden)return;
  const remaining=Math.min(skill.cooldown,ultimateRemaining());
  const label=remaining>0?Math.ceil(remaining)+" 秒":"就绪";
  button.dataset.school=game.school;
  button.disabled=remaining>0;
  button.firstChild.textContent=skill.name;
  button.lastChild.textContent=(matchMedia("(pointer: coarse)").matches?"":"Q · ")+label;
  button.style.setProperty("--charge",1-remaining/skill.cooldown);
}
function castUltimate(){
  const skill=schoolUltimate(),h=game.hero;
  if(!skill||game.mode!=="play"||ultimateRemaining()>0)return;
  h.ultimateReadyAt=game.time+skill.cooldown;
  h.strikeAngle=game.school==="hidden"?-.38:h.a;h.strikeUntil=game.time+.23;
  const targets=game.units.filter(e=>e.hp>0&&visiblePoint(e.x,e.y));
  const boss=targets.find(e=>e.kind==="boss");
  for(const e of targets){
    if(e.kind==="boss"){
      // A fixed fraction of maximum health, independent of damage bonuses.
      e.hp=Math.max(0,e.hp-e.max*ultimateBossFraction);
      e.flash=.15;
    }else e.hp=0;
  }
  const defeated=targets.filter(e=>e.hp<=0),endedBoss=!!boss&&boss.hp<=0;
  achievementProgress("ultimate30",defeated.length);
  if(endedBoss)achievementProgress("ultimateBoss",1);
  game.ultimateFx={age:0,endedBoss,school:game.school,duration:skill.duration??.76,
    x:h.x,y:h.y,angle:h.strikeAngle,
    targets:game.school==="venom"?targets.slice(0,lowFx?9:18).map(e=>({x:e.x,y:e.y,r:e.r})):[]};
  game.bolts=game.bolts.filter(b=>!visiblePoint(b.x,b.y));
  for(const e of defeated)defeatEnemy(e);
  game.units=game.units.filter(e=>e.hp>0);
  if(endedBoss){
    // Let the animation finish before opening the reward.
    game.mode="finisher";pointer=null;keys.clear();$("touch").hidden=true;
  }
  game.shake=Math.max(game.shake,game.school==="charge"?.42:game.school==="venom"?.18:.31);
  sound(skill.sound??"ultimate");
  if(game.school==="hidden")soundCutScrape();
  const result=endedBoss?" · 首领击破":boss?" · 首领最大气血 −"+Math.round(ultimateBossFraction*100)+"%":"";
  announce(skill.name+" · "+defeated.length+" 斩"+result,1.35);
  hud();
}
function tickUltimate(dt){
  const fx=game.ultimateFx;
  if(!fx)return;
  fx.age+=dt;
  if(fx.endedBoss){
    game.shake=Math.max(0,game.shake-dt);
    game.hero.strikeUntil=game.time+Math.max(0,.23-fx.age);
  }
  if(fx.age<fx.duration)return;
  game.ultimateFx=null;
  if(fx.endedBoss){
    game.mode="play";
    defeatBoss();
  }
}
const cutAngle=-.43,cutExtent=Math.hypot(viewWidth,viewHeight);
let cutSurface=null,cutPaperGrain=null;
function cutCoordinates(){
  ctx.translate(viewWidth*.5,viewHeight*.5);
  ctx.rotate(cutAngle);
}
function cutGrain(){
  if(cutPaperGrain)return cutPaperGrain;
  const tile=document.createElement("canvas");
  tile.width=tile.height=128;
  const paint=tile.getContext("2d"),pixels=paint.createImageData(tile.width,tile.height);
  let seed=41;
  for(let i=0;i<pixels.data.length;i+=4){
    seed=(Math.imul(seed,1664525)+1013904223)>>>0;
    const light=seed>>>31?243:25;
    pixels.data[i]=light;pixels.data[i+1]=light;pixels.data[i+2]=light;
    pixels.data[i+3]=(seed>>>24)%47;
  }
  paint.putImageData(pixels,0,0);
  cutPaperGrain=ctx.createPattern(tile,"repeat");
  return cutPaperGrain;
}
function cutProfile(age,tip){
  const profile=[];
  const release=clamp((.76-age)/.31,0,1);
  for(let x=-cutExtent;x<=cutExtent+12;x+=10){
    const passed=clamp((tip-x)/220,0,1);
    const opening=passed*passed*(3-2*passed)*release;
    const broad=Math.sin(x*.013)+.5*Math.cos(x*.043);
    const tooth=Math.sin(x*.23)*3+Math.cos(x*.387)*2;
    const y=(Math.sin(x*.007)*10+Math.sin(x*.026)*3)*opening;
    const spread=reduceMotion?8:30;
    profile.push({x,y,opening,
      top:y-(spread*(.74+broad*.32)+tooth)*opening,
      bottom:y+(spread*(.44-broad*.17)-tooth*.7)*opening});
  }
  return profile;
}
function traceCut(profile,edge,reverse=false){
  for(let i=0;i<profile.length;i++){
    const point=profile[reverse?profile.length-1-i:i];
    ctx.lineTo(point.x,point[edge]);
  }
}
function drawCutHalf(profile,edge,side,depth){
  const slip=side*depth*14,offset=side*depth*(side<0?24:14);
  const dx=slip*Math.cos(cutAngle)-offset*Math.sin(cutAngle);
  const dy=slip*Math.sin(cutAngle)+offset*Math.cos(cutAngle);
  const zoom=1+2*Math.max(Math.abs(dx)/viewWidth,Math.abs(dy)/viewHeight);
  const width=viewWidth*zoom,height=viewHeight*zoom;
  ctx.save();
  cutCoordinates();
  ctx.beginPath();
  traceCut(profile,edge);
  ctx.lineTo(cutExtent+12,cutExtent*side);ctx.lineTo(-cutExtent,cutExtent*side);
  ctx.closePath();ctx.clip();
  ctx.resetTransform();
  ctx.drawImage(cutSurface.canvas,dx+(viewWidth-width)/2,dy+(viewHeight-height)/2,width,height);
  ctx.restore();
}
function drawTornCut(profile,depth){
  ctx.save();
  cutCoordinates();
  ctx.beginPath();traceCut(profile,"top");traceCut(profile,"bottom",true);ctx.closePath();
  ctx.save();ctx.clip();
  const wash=ctx.createLinearGradient(0,-57,0,43);
  wash.addColorStop(0,"#564d3a");wash.addColorStop(.26,"#1c2724");
  wash.addColorStop(.53,"#0c1516");wash.addColorStop(.84,"#263732");
  wash.addColorStop(1,"#746d53");
  ctx.fillStyle=wash;ctx.fillRect(-cutExtent,-80,cutExtent*2,160);
  ctx.fillStyle=cutGrain();ctx.fillRect(-cutExtent,-80,cutExtent*2,160);
  ctx.restore();

  for(const edge of ["top","bottom"]){
    ctx.beginPath();
    for(const point of profile){
      if(point.opening>.025)ctx.lineTo(point.x,point[edge]);
    }
    ctx.globalAlpha=depth*.74;
    ctx.strokeStyle="#172625";ctx.lineWidth=edge==="top"?11:6;
    ctx.shadowColor="#101c1d";ctx.shadowBlur=edge==="top"?18:9;
    ctx.shadowOffsetY=edge==="top"?-4:3;ctx.stroke();
    ctx.shadowBlur=0;ctx.shadowOffsetY=0;
    ctx.strokeStyle=edge==="top"?"#e0cfaa":"#98896c";ctx.lineWidth=edge==="top"?2.8:1.5;ctx.stroke();
  }
  ctx.restore();
}
function drawScrapeDebris(profile,time,tip){
  ctx.save();cutCoordinates();
  for(let i=0;i<(lowFx?40:82);i++){
    const index=Math.floor(profile.length*(.2+(i*47%83)/83*.6));
    const p=profile[index],side=i%2?1:-1;
    const age=clamp(time-(p.x+1150)/9900,0,.6);
    if(p.x>tip||age===0)continue;
    const velocity=47+(i*79%324),travel=age*velocity;
    const x=p.x+travel*(.16+i%7*.095);
    const y=(side<0?p.top:p.bottom)+side*travel*(1-age*.7);
    const size=2+(i*13%16)*.65;
    ctx.globalAlpha=clamp(1-age/.45,0,1)*.88;
    ctx.fillStyle=["#182724","#ded1ad","#82765a","#304039"][i%4];
    ctx.beginPath();ctx.moveTo(x-size,y+side*1.5);ctx.lineTo(x+size*.7,y-side*size*.55);
    ctx.lineTo(x+size*.2,y+side*size*.4);ctx.closePath();ctx.fill();
  }
  ctx.restore();
}
function drawUltimate(){
  const fx=game.ultimateFx;
  if(!fx)return;
  if(fx.school==="charge"){drawChargeUltimate(fx);return;}
  if(fx.school==="venom"){drawVenomUltimate(fx);return;}
  const time=fx.age,tip=Math.min(1150,-1150+time*9900);
  const depth=clamp(time/.13,0,1)*clamp((.76-time)/.31,0,1);
  const profile=cutProfile(time,tip);
  if(depth>0){
    if(!reduceMotion){
      if(!cutSurface){
        const snapshot=document.createElement("canvas");
        snapshot.width=viewWidth;snapshot.height=viewHeight;
        cutSurface=snapshot.getContext("2d");
      }
      cutSurface.drawImage(field,0,0);
      drawCutHalf(profile,"bottom",1,depth);
      drawCutHalf(profile,"top",-1,depth);
    }
    drawTornCut(profile,depth);
    if(!reduceMotion)drawScrapeDebris(profile,time,tip);
  }

  if(time<.233){
    ctx.save();cutCoordinates();
    const blade=ctx.createLinearGradient(tip-230,0,tip+65,0);
    blade.addColorStop(0,"#f8ecd000");blade.addColorStop(.7,"#fff1ce");
    blade.addColorStop(.93,"#fffdf2");blade.addColorStop(1,"#fff6d700");
    ctx.fillStyle=blade;ctx.shadowColor="#f8d994";ctx.shadowBlur=reduceMotion?0:18;
    ctx.beginPath();ctx.moveTo(tip-230,1);ctx.lineTo(tip-21,-8);ctx.lineTo(tip+65,0);
    ctx.lineTo(tip-32,4);ctx.closePath();ctx.fill();ctx.restore();
  }
}
let scrapeBuffer=null;
function soundCutScrape(){
  if(muted||audio?.state!=="running")return;
  if(!scrapeBuffer){
    scrapeBuffer=audio.createBuffer(1,Math.ceil(audio.sampleRate*.28),audio.sampleRate);
    const samples=scrapeBuffer.getChannelData(0);
    for(let i=0;i<samples.length;i++)samples[i]=(fxRandom()*2-1)*(.68+.32*Math.sin(i*.063));
  }
  const source=audio.createBufferSource(),filter=audio.createBiquadFilter(),volume=audio.createGain();
  const now=audio.currentTime;
  source.buffer=scrapeBuffer;filter.type="bandpass";filter.Q.value=.86;
  filter.frequency.setValueAtTime(2900,now);filter.frequency.exponentialRampToValueAtTime(560,now+.26);
  volume.gain.setValueAtTime(.001,now);volume.gain.linearRampToValueAtTime(.32,now+.041);
  volume.gain.exponentialRampToValueAtTime(.001,now+.28);
  source.connect(filter).connect(volume).connect(audio.destination);source.start(now);
}
