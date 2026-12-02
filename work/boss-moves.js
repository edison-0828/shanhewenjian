const bossKits={
  4:{color:"#ffb36b",reach:300,calm:["cleave","quake"],fierce:["cleave","quake"],
    idle:"刀路是一条直线 · 侧身闪开",fierceText:"怒势 · 每刀之后补一记回身斩"},
  5:{color:"#ff7448",reach:330,calm:["flamePalm","emberRain"],fierce:["emberRain","flamePalm","emberRain"],
    idle:"掌风带火 · 别站在燃烧的地面上",fierceText:"怒势 · 落火更密"},
  6:{color:"#7fd3ff",reach:390,calm:["bladeWheel","blinkStrike"],fierce:["blinkStrike","bladeWheel","blinkStrike"],
    idle:"剑使游走 · 留意脚下剑圈",fierceText:"怒势 · 剑轮连转两圈"},
  7:{color:"#bfe9ff",reach:320,calm:["frostNova","iceLanes"],fierce:["iceLanes","frostNova"],
    idle:"寒气逼人 · 被冻住会变慢",fierceText:"怒势 · 冰道更宽"},
  8:{color:"#f1d27a",reach:300,calm:["palmTrail","goldenBell"],fierce:["palmTrail","goldenBell"],
    idle:"追身掌连打 · 一直走位",fierceText:"怒势 · 追身掌多一掌"},
  9:{color:"#c9a8ff",reach:430,calm:["thunderLance","thunderField"],fierce:["thunderField","thunderLance"],
    idle:"雷势蓄积 · 先看落点再走",fierceText:"怒势 · 雷枪连发三道"},
  10:{color:"#fff1c2",reach:390,calm:["cleave","emberRain","frostNova","thunderLance"],
    fierce:["blinkStrike","thunderField","flamePalm","iceLanes","bladeWheel"],
    idle:"宗师兼修诸家 · 每招都看预警",fierceText:"怒势 · 诸家绝学轮番而至"}
};
const bossLine=(x,y,a,len,w)=>({type:"line",x,y,a,len,w});
const bossCircle=(x,y,r)=>({type:"circle",...battlePoint(x,y),r});
function bossSpots(h,count,r,spread){
  const spots=[bossCircle(h.x,h.y,r)];
  for(let tries=0;spots.length<count&&tries<40;tries++){
    const a=random(0,TAU),d=random(r*1.6,spread);
    const spot=bossCircle(h.x+Math.cos(a)*d,h.y+Math.sin(a)*d,r);
    if(spots.every(other=>Math.hypot(other.x-spot.x,other.y-spot.y)>r*1.7))spots.push(spot);
  }
  return spots;
}
function comboNext(id,calm,fierce){
  return (e,isFierce)=>(e.combo=(e.combo||0)+1)<(isFierce?fierce:calm)?id:null;
}
const bossMoves={
  cleave:{label:"断岳一刀 · 侧身离开刀路",wind:1.02,opening:1.15,power:26,fx:"blade",
    shapes:e=>[bossLine(e.x,e.y,e.lock,560,36)],
    next:(e,fierce)=>fierce?"cleaveBack":null},
  cleaveBack:{label:"回身斩 · 再闪一次",wind:.5,opening:1.3,power:22,fx:"blade",
    shapes:e=>[bossLine(e.x,e.y,e.lock,430,32)]},
  quake:{label:"震岳环 · 贴身或跑远",wind:1.12,opening:1.3,power:28,fx:"earth",
    shapes:(e,h,fierce)=>[{type:"ring",x:e.x,y:e.y,r1:82,r2:fierce?250:225}]},
  flamePalm:{label:"赤焰掌 · 离开火扇",wind:.95,opening:1.1,power:24,fx:"fire",
    shapes:e=>[{type:"cone",x:e.x,y:e.y,a:e.lock,r:290,spread:.55}],
    after:e=>{
      for(const d of [95,180,265])addBossHazard(bossCircle(e.x+Math.cos(e.lock)*d,e.y+Math.sin(e.lock)*d,52),4,{burn:9});
    }},
  emberRain:{label:"落火 · 跑出火圈，别踩余烬",wind:1.1,opening:1.05,power:22,fx:"fire",
    shapes:(e,h,fierce)=>bossSpots(h,fierce?6:4,62,230),
    after:e=>{for(const spot of e.shapes)addBossHazard({...spot,r:spot.r*.8},3.5,{burn:8});}},
  bladeWheel:{label:"青冥剑轮 · 从剑缝穿过",wind:.9,opening:1,power:0,fx:"blade",telegraphOnly:true,
    shapes:e=>Array.from({length:12},(_,i)=>bossLine(e.x,e.y,e.lock+(e.wheelOffset||0)+i*TAU/12,460,5)),
    after:e=>{
      for(const lane of e.shapes)game.bolts.push({x:e.x,y:e.y,a:lane.a,life:1.2,power:14+game.wave,color:"#9fe1ff"});
    },
    next:(e,fierce)=>fierce&&!e.wheelOffset?(e.wheelOffset=TAU/24,"bladeWheel"):(e.wheelOffset=0,null)},
  blinkStrike:{label:"青冥瞬步 · 立刻离开剑圈",wind:.92,opening:1.2,power:27,fx:"blade",
    shapes:(e,h)=>[bossCircle(h.x,h.y,92)],
    after:e=>{
      const spot=e.shapes[0];
      if(land(spot.x,spot.y)){effect("dash",e.x,e.y,bearing(e,spot),distance(e,spot),0,10,"#9fe1ff",.32);e.x=spot.x;e.y=spot.y;}
    }},
  frostNova:{label:"寒山冰爆 · 跑出冰圈，被冻会减速",wind:1.2,opening:1.25,power:22,chill:2.6,fx:"frost",
    shapes:e=>[bossCircle(e.x,e.y,245)]},
  iceLanes:{label:"冰河三道 · 站到两道之间",wind:1.05,opening:1.1,power:20,chill:2.2,fx:"frost",
    shapes:(e,h,fierce)=>[-120,0,120].map(offset=>{
      const c=Math.cos(e.lock+Math.PI/2),s=Math.sin(e.lock+Math.PI/2);
      return bossLine(e.x+c*offset-Math.cos(e.lock)*60,e.y+s*offset-Math.sin(e.lock)*60,e.lock,640,fierce?40:30);
    }),
    after:e=>{for(const lane of e.shapes)addBossHazard({...lane},4,{chill:true});}},
  palmTrail:{label:"无相追身掌 · 连续走位",wind:.75,opening:1,power:20,fx:"gold",
    shapes:(e,h)=>[bossCircle(h.x,h.y,88)],
    next:comboNext("palmFollow",3,4)},
  palmFollow:{label:"无相追身掌 · 继续走",wind:.5,opening:1.1,power:18,fx:"gold",
    shapes:(e,h)=>[bossCircle(h.x,h.y,88)],
    next:comboNext("palmFollow",3,4)},
  goldenBell:{label:"金钟罩 · 伤害大减，退出圈外等它震开",wind:2.6,opening:1.7,power:30,fx:"gold",
    shapes:e=>[bossCircle(e.x,e.y,175)],
    prepare:e=>{e.bellUntil=game.time+e.wind;},
    after:e=>{e.bellUntil=0;}},
  thunderLance:{label:"雷枪 · 横向闪开",wind:.72,opening:1.05,power:24,fx:"thunder",
    shapes:e=>[bossLine(e.x,e.y,e.lock,660,26)],
    next:comboNext("thunderLanceFollow",2,3)},
  thunderLanceFollow:{label:"雷枪连发 · 再闪",wind:.55,opening:1.1,power:22,fx:"thunder",
    shapes:e=>[bossLine(e.x,e.y,e.lock,660,26)],
    next:comboNext("thunderLanceFollow",2,3)},
  thunderField:{label:"雷池 · 看准空隙",wind:1.05,opening:1.1,power:25,fx:"thunder",
    shapes:(e,h)=>bossSpots(h,6,60,240),
    next:()=>"thunderFieldEcho"},
  thunderFieldEcho:{label:"二道雷 · 切到刚劈过的位置",wind:.55,opening:1.2,power:22,fx:"thunder",
    shapes:(e,h)=>bossSpots(h,4,60,200)}
};
function bossKit(e){
  return e.kind==="boss"&&game.wave>=4?bossKits[game.wave]:null;
}
function bossFierce(e){
  return e.hp/e.max<=.5;
}
function inShape(shape,p,pad=0){
  const dx=p.x-shape.x,dy=p.y-shape.y,d=Math.hypot(dx,dy);
  if(shape.type==="circle")return d<shape.r+pad;
  if(shape.type==="ring")return d>shape.r1-pad&&d<shape.r2+pad;
  if(shape.type==="cone")return d<shape.r+pad&&Math.abs(delta(Math.atan2(dy,dx),shape.a))<shape.spread;
  const c=Math.cos(shape.a),s=Math.sin(shape.a),along=dx*c+dy*s;
  return along>-pad&&along<shape.len+pad&&Math.abs(dy*c-dx*s)<shape.w+pad;
}
function startBossMove(e,h,id){
  const move=bossMoves[id],fierce=bossFierce(e);
  e.attackStyle=id;e.lock=bearing(e,h);
  e.wind=e.windTotal=move.wind*(fierce?.9:1);
  e.shapes=move.shapes(e,h,fierce);
  move.prepare?.(e,h);
}
function prepareBossKit(e,h){
  const kit=bossKit(e),fierce=bossFierce(e);
  if(fierce&&!e.fierceShown){e.fierceShown=true;announce(bossNames[game.wave-1]+" · "+kit.fierceText,2.2);}
  const sequence=fierce?kit.fierce:kit.calm;
  e.combo=0;
  startBossMove(e,h,sequence[e.attackIndex++%sequence.length]);
}
function resolveBossKit(e,h){
  const kit=bossKit(e),move=bossMoves[e.attackStyle];
  if(!move.telegraphOnly&&e.shapes.some(shape=>inShape(shape,h))){
    hurt(move.power+game.wave*1.6);
    if(move.chill)h.chillUntil=game.time+move.chill;
  }
  for(const shape of e.shapes)bossShapeFx(shape,move.fx,kit.color);
  move.after?.(e,h);
  game.shake=Math.max(game.shake,.16);
  const next=move.next?.(e,bossFierce(e));
  if(next&&game.mode==="play"){startBossMove(e,h,next);return;}
  e.combo=0;
  e.wait=2.05;
  e.recoverUntil=game.time+move.opening;
}
function bossShapeFx(shape,fx,color){
  if(shape.type==="line"){
    if(shape.w<10)return;
    effect("dash",shape.x,shape.y,shape.a,shape.len,0,Math.min(30,shape.w*.8),color,.4);
    paintFx(fx,shape.x+Math.cos(shape.a)*shape.len*.5,shape.y+Math.sin(shape.a)*shape.len*.5,shape.len*.7,shape.a,.8,.45);
  }else if(shape.type==="cone"){
    effect("arc",shape.x,shape.y,shape.a,shape.r,shape.spread*2,26,color,.34);
    paintFx(fx,shape.x+Math.cos(shape.a)*shape.r*.55,shape.y+Math.sin(shape.a)*shape.r*.55,shape.r*1.3,shape.a,.85,.45);
  }else if(shape.type==="ring"){
    effect("ink",shape.x,shape.y,0,shape.r2,0,9,color,.55);
    paintFx(fx,shape.x,shape.y,shape.r2*2.4,0,.9,.5,true);
  }else if(fx==="thunder")thunderStrike(shape,color);
  else{
    effect("burst",shape.x,shape.y,0,shape.r,0,8,color,.4);
    paintFx(fx,shape.x,shape.y,shape.r*2.4,0,.86,.45);
  }
}
function addBossHazard(shape,life,{burn=0,chill=false}={}){
  (game.bossHazards??=[]).push({...shape,life,total:life,burn,chill,tick:0});
}
function tickBossHazards(dt){
  const hazards=game.bossHazards??=[],h=game.hero;
  for(const hazard of hazards){
    hazard.life-=dt;hazard.tick-=dt;
    if(!inShape(hazard,h))continue;
    if(hazard.chill)h.chillUntil=Math.max(h.chillUntil||0,game.time+.6);
    if(hazard.burn&&hazard.tick<=0){hazard.tick=.6;hurt(hazard.burn+game.wave*.5);}
  }
  game.bossHazards=hazards.filter(hazard=>hazard.life>0);
}
function heroChill(){
  return game.hero.chillUntil>game.time?.62:1;
}
function traceShape(shape){
  ctx.beginPath();
  if(shape.type==="circle")ctx.arc(shape.x,shape.y,shape.r,0,TAU);
  else if(shape.type==="ring"){ctx.arc(shape.x,shape.y,shape.r2,0,TAU);ctx.moveTo(shape.x+shape.r1,shape.y);ctx.arc(shape.x,shape.y,shape.r1,0,TAU,true);}
  else if(shape.type==="cone"){ctx.moveTo(shape.x,shape.y);ctx.arc(shape.x,shape.y,shape.r,shape.a-shape.spread,shape.a+shape.spread);ctx.closePath();}
  else{
    const c=Math.cos(shape.a),s=Math.sin(shape.a),nx=-s*shape.w,ny=c*shape.w,ex=c*shape.len,ey=s*shape.len;
    ctx.moveTo(shape.x+nx,shape.y+ny);ctx.lineTo(shape.x+ex+nx,shape.y+ey+ny);
    ctx.lineTo(shape.x+ex-nx,shape.y+ey-ny);ctx.lineTo(shape.x-nx,shape.y-ny);ctx.closePath();
  }
}
function drawBossKitWarning(e){
  const kit=bossKit(e),progress=clamp(1-e.wind/e.windTotal,0,1),late=e.wind<=.32;
  ctx.save();
  for(const shape of e.shapes){
    traceShape(shape);
    ctx.globalAlpha=.32+progress*.3;ctx.fillStyle=kit.color;ctx.fill("evenodd");
    ctx.globalAlpha=1;ctx.setLineDash(late?[]:[11,7]);
    ctx.strokeStyle="#2a1414";ctx.lineWidth=shape.w<10?4:8;ctx.stroke();
    ctx.strokeStyle=late?"#fff4cc":kit.color;ctx.lineWidth=shape.w<10?2:3.5;ctx.stroke();
    if(shape.type==="circle"&&shape.r<150){
      ctx.globalAlpha=.4;ctx.fillStyle="#fff2d6";
      ctx.beginPath();ctx.arc(shape.x,shape.y,shape.r*progress,0,TAU);ctx.fill();
    }
  }
  ctx.globalAlpha=1;ctx.setLineDash([]);
  ctx.fillStyle=kit.color;ctx.fillRect(e.x-24,e.y-e.r-30,48*progress,3);
  ctx.restore();
}
function drawBossGround(){
  ctx.save();
  for(const hazard of game.bossHazards??[]){
    if(!visiblePoint(hazard.x,hazard.y,hazard.len||hazard.r||0))continue;
    const fade=clamp(hazard.life/Math.min(.6,hazard.total),0,1);
    traceShape(hazard);
    ctx.globalAlpha=.45*fade;ctx.fillStyle=hazard.chill?"#bfe9ff":"#ff6a3a";ctx.fill();
    ctx.globalAlpha=.8*fade;ctx.strokeStyle=hazard.chill?"#effbff":"#ffc27a";ctx.lineWidth=2;ctx.stroke();
  }
  const boss=game.boss&&game.units.find(e=>e.kind==="boss"&&e.hp>0),kit=boss&&bossKit(boss);
  if(kit){
    ctx.globalAlpha=.75;ctx.strokeStyle=kit.color;ctx.lineWidth=3;
    ctx.beginPath();ctx.ellipse(boss.x,boss.y+boss.r*.6,boss.r*1.6,boss.r*.8,0,0,TAU);ctx.stroke();
    if(boss.bellUntil>game.time){
      ctx.globalAlpha=.35;ctx.fillStyle="#f1d27a";
      ctx.beginPath();ctx.arc(boss.x,boss.y,boss.r*2.2,0,TAU);ctx.fill();
    }
  }
  const h=game.hero;
  if(h.chillUntil>game.time){
    ctx.globalAlpha=.8;ctx.strokeStyle="#bfe9ff";ctx.lineWidth=3;
    ctx.beginPath();ctx.ellipse(h.x,h.y+6,22,12,0,0,TAU);ctx.stroke();
  }
  ctx.restore();
}
function bossKitStatus(boss){
  const kit=bossKit(boss);
  if(boss.recoverUntil>game.time)return "收招 · 趁破绽反打";
  if(boss.wind>0)return bossMoves[boss.attackStyle]?.label||"";
  if(game.hero.chillUntil>game.time)return "寒气缠身 · 移动变慢";
  return bossFierce(boss)?kit.fierceText:kit.idle;
}
