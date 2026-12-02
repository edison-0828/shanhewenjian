const pressureSampleSeconds=6;
const swarmDensity=1.6;
const bossHealth=[1390,2140,2900,3810,4710,5590,6410,7260,8110,8990];
const firstWaveBeats=[
  {at:0,label:"起手 · 剑试群敌",rate:.98,shield:0,bow:0},
  {at:28,label:"盾阵入场",rate:1,shield:.18,bow:0,lead:"shield"},
  {at:65,label:"弓手压阵",rate:.97,shield:.16,bow:.13,lead:"bow"},
  {at:118,label:"两翼夹击",rate:1.06,shield:.15,bow:.13},
  {at:151,label:"首领前哨 · 怪潮加密",rate:1.15,shield:.16,bow:.15}
];
function firstWaveBeat(seconds){
  for(let i=firstWaveBeats.length-1;i>0;i--)if(seconds>=firstWaveBeats[i].at)return firstWaveBeats[i];
  return firstWaveBeats[0];
}
const secondWaveBeats=[
  {at:0,label:"绝学试招",rate:.94,shield:0,bow:0},
  {at:22,label:"铁衣盾阵",rate:.97,shield:.28,bow:0,lead:"shield"},
  {at:62,label:"盾前弓后",rate:1,shield:.22,bow:.16,lead:"bow"},
  {at:110,label:"混阵合围",rate:1.05,shield:.2,bow:.17},
  {at:150,label:"铁衣前哨",rate:1.1,shield:.25,bow:.16}
];
const thirdWaveBeats=[
  {at:0,label:"游锋试阵",rate:.96,shield:.09,bow:.09},
  {at:24,label:"飞羽游射",rate:1,shield:.12,bow:.22,lead:"bow"},
  {at:61,label:"交错箭阵",rate:1,shield:.11,bow:.27,crossfire:true},
  {at:112,label:"盾锋压路",rate:1.04,shield:.21,bow:.19,lead:"shield",crossfire:true},
  {at:151,label:"飞星前哨",rate:1.09,shield:.16,bow:.25,crossfire:true}
];
function waveBeat(seconds,wave){
  if(wave===1)return firstWaveBeat(seconds);
  const beats=wave===2?secondWaveBeats:wave===3?thirdWaveBeats:null;
  if(!beats)return null;
  for(let i=beats.length-1;i>0;i--)if(seconds>=beats[i].at)return beats[i];
  return beats[0];
}
const guardMoves={
  sweep:{name:"横扫",hint:"离开扇形剑路",wind:1.02,opening:1.08},
  rush:{name:"踏石突进",hint:"朝冲锋路线的两侧闪",wind:1.09,opening:1.28},
  burst:{name:"散锋",hint:"从剑气之间穿过",wind:.96,opening:.92}
};
function mountainGuard(e){
  return game.wave===1&&e.kind==="boss";
}
function guardRushRange(e,limit=272){
  const c=Math.cos(e.lock),s=Math.sin(e.lock);
  let distance=0;
  while(distance<limit){
    const next=distance+17,x=e.x+c*next,y=e.y+s*next;
    if(!land(x,y)||!inBattle(x,y))break;
    distance=next;
  }
  return distance;
}
function prepareGuardMove(e){
  const fierce=e.hp/e.max<=.55;
  const sequence=fierce?["rush","burst","sweep"]:["sweep","rush","burst"];
  e.attackStyle=sequence[e.attackIndex++%sequence.length];
  e.wind=e.windTotal=guardMoves[e.attackStyle].wind*(fierce?.86:1);
  e.rushRange=e.attackStyle==="rush"?guardRushRange(e):0;
}
function guardBossStatus(boss){
  if(bossKit(boss))return bossKitStatus(boss);
  if(starHerald(boss)){
    if(boss.recoverUntil>game.time)return "星阵已散 · 追上反打";
    if(boss.wind>0)return starMoves[boss.attackStyle]?.label||"";
    return "留意落点 · 飞星使会拉开距离";
  }
  if(ironKeeper(boss)){
    if(boss.recoverUntil>game.time)return "铁衣散开 · 趁收招反打";
    if(boss.wind>0)return ironMoves[boss.attackStyle]?.label||"";
    return "正面格挡 · 绕侧或用破盾武学";
  }
  if(!mountainGuard(boss))return "";
  if(boss.wind>0&&guardMoves[boss.attackStyle]){
    const move=guardMoves[boss.attackStyle];
    return move.name+" · "+move.hint;
  }
  if(boss.recoverUntil>game.time)return "破绽 · 趁收招反打";
  return boss.hp/boss.max<=.55?"怒势 · 留一步轻功应对连招":"观察起手 · 留意地面预警";
}
const ironMoves={
  ironQuake:{label:"铁壁震地 · 退出震地范围",wind:1.16,opening:1.46},
  ironBash:{label:"举盾冲撞 · 向两侧闪",wind:1.03,opening:1.22}
};
function ironKeeper(e){
  return game.wave===2&&e.kind==="boss";
}
function ironBraced(e){
  return ironKeeper(e)&&!(e.recoverUntil>game.time);
}
function prepareIronMove(e){
  const fierce=e.hp/e.max<=.45;
  e.attackStyle=e.attackIndex++%2===0?"ironQuake":"ironBash";
  e.wind=e.windTotal=ironMoves[e.attackStyle].wind*(fierce?.91:1);
  e.ironRadius=fierce?212:169;
  e.rushRange=e.attackStyle==="ironBash"?guardRushRange(e,fierce?187:153):0;
}
function resolveIronMove(e,h){
  const a=e.lock,c=Math.cos(a),s=Math.sin(a);
  if(e.attackStyle==="ironQuake"){
    const r=e.ironRadius;
    effect("ink",e.x,e.y,a,r,0,9,"#d99560",.58);
    for(let i=0;i<8;i++){
      const angle=i*TAU/8+a;
      const point=battlePoint(e.x+Math.cos(angle)*r*.79,e.y+Math.sin(angle)*r*.79);
      effect("shard",point.x,point.y,angle,45,0,7,"#f5bd82",.42);
    }
    paintFx("earth",e.x,e.y,r*2.55,a,.97,.51,true);
    game.shake=Math.max(game.shake,.22);
    if(distance(e,h)<r)hurt(24);
  }else{
    const dx=h.x-e.x,dy=h.y-e.y,range=e.rushRange;
    if(dx*c+dy*s>=0&&dx*c+dy*s<range+24&&Math.abs(dy*c-dx*s)<43)hurt(27);
    effect("dash",e.x,e.y,a,range+24,0,21,"#e8ab77",.44);
    for(let i=0;i<range/17;i++)move(e,c*17,s*17);
  }
  e.wait=2.05;
  e.recoverUntil=game.time+ironMoves[e.attackStyle].opening;
  paintFx("gold",e.x,e.y,102,a,.76,.46);
}
const starMoves={
  starVolley:{label:"交错剑星 · 从剑气之间闪过",wind:.97,opening:1.1},
  starEcho:{label:"补星 · 切到刚扫过的间隙",wind:.34,opening:1.05},
  starfall:{label:"锁星落地 · 跑出标记",wind:1.14,opening:1.32}
};
function starHerald(e){
  return game.wave===3&&e.kind==="boss";
}
function starLanes(e){
  return e.attackStyle==="starEcho"?[-.49,-.165,.165,.49]:[-.66,-.33,0,.33,.66];
}
function prepareStarMove(e,h){
  const fierce=e.hp/e.max<=.5;
  e.attackStyle=e.attackIndex++%2===0?"starVolley":"starfall";
  e.wind=e.windTotal=starMoves[e.attackStyle].wind*(fierce?.9:1);
  if(e.attackStyle==="starVolley"){
    e.badgeStarStart=game.achievementRun.hurt;
    e.badgeStarEcho=null;
    e.badgeStarClipped=false;
  }
  if(e.attackStyle==="starfall"){
    const a=e.lock+Math.PI/2;
    const radius=fierce?65:57;
    const spots=fierce?[0,-88,88,-176,176]:[0,-96,96];
    e.starTargets=spots.filter(offset=>inBattle(h.x+Math.cos(a)*offset,h.y+Math.sin(a)*offset))
      .map(offset=>({...battlePoint(h.x+Math.cos(a)*offset,h.y+Math.sin(a)*offset),radius}));
  }
}
function resolveStarMove(e,h){
  const move=e.attackStyle;
  if(move==="starfall"){
    let caught=false;
    for(const point of e.starTargets){
      thunderStrike(point,"#ddc3ff");
      paintFx("thunder",point.x,point.y,point.radius*2.3,e.lock,.76,.48);
      if(distance(point,h)<point.radius)caught=true;
    }
    if(caught)hurt(23);
    if(!caught&&!e.badgeStarClipped&&e.badgeStarEcho!=null&&e.badgeStarEcho===game.achievementRun.hurt)
      achievementProgress("starsClean",1);
    e.badgeStarEcho=null;
    e.starTargets=[];
  }else{
    for(const offset of starLanes(e))game.bolts.push({x:e.x,y:e.y,a:e.lock+offset,life:1.32,power:14,color:"#ead2ff",starCaster:e});
    paintFx("blade",e.x,e.y,125,e.lock,.85,.39);
    if(move==="starVolley"&&e.hp/e.max<=.5){
      e.attackStyle="starEcho";e.wind=e.windTotal=starMoves.starEcho.wind;return;
    }
    if(move==="starEcho")e.badgeStarEcho=e.badgeStarStart;
  }
  e.recoverUntil=game.time+starMoves[move].opening;
  e.wait=2.1;
}
function freshPressure(scale=1,reliefReady=0){
  return {scale,reliefReady,elapsed:0,watch:0,heat:0,hurt:0,kills:0,samples:0};
}
function recordPressureHit(amount){
  const p=game.pressure,h=game.hero;
  p.hurt+=amount;
  if(h.hp/h.max<.34&&game.time>=p.reliefReady){
    p.scale=Math.max(.52,p.scale-.19);
    p.reliefReady=game.time+15;
  }
}
function samplePressure(dt){
  const p=game.pressure,h=game.hero;
  p.elapsed+=dt;
  if((p.watch-=dt)<=0){
    p.watch=.35;p.samples++;
    let nearby=0;
    for(const e of game.units)if(e.hp>0&&(e.x-h.x)**2+(e.y-h.y)**2<155**2)nearby++;
    p.heat+=nearby;
  }
  if(p.elapsed<pressureSampleSeconds)return;
  const hp=h.hp/h.max,near=p.heat/Math.max(1,p.samples);
  const hurt=p.hurt/h.max,clearRate=p.kills/p.elapsed;
  const expected=spawnRate(game.waveTime,game.wave);
  const overwhelmed=(hp<.48&&(hurt>.035||near>4))||hurt>.21||near>13;
  const stressed=hp<.68&&(hurt>.08||near>7);
  const cruising=hp>.8&&hurt<.035&&near<5&&clearRate>expected*.72&&game.waveTime>=24;
  const target=overwhelmed?.52:stressed?.72:cruising?1.18:1;
  // A dangerous six-second sample can lower the rate faster than a good sample raises it.
  const step=clamp((target-p.scale)*.52,-.19,.075);
  game.pressure=freshPressure(clamp(p.scale+step,.52,1.18),p.reliefReady);
}
function spawnRate(seconds,wave=1){
  const progress=clamp(seconds/waveLength,0,1);
  const opener=(wave===1?.87:1)*(waveBeat(seconds,wave)?.rate??1);
  return swarmDensity*(.62+2.75*(1-Math.exp(-seconds/54))+6.65*Math.pow(progress,1.55))*opener*(1+(wave-1)*.048)*(game.waveMod?.rate??1);
}
function enemyLimit(seconds=game.waveTime){
  if(game.boss)return 26+game.wave;
  return Math.min(lowFx?180:220,18+Math.round((115*seconds/waveLength+(game.wave-1)*8)*game.pressure.scale*(game.waveMod?.rate??1)));
}
function bossStartingHealth(wave){
  let power=0;
  for(const [id,rank] of Object.entries(game.hero.arts)){
    if(battleArt(id))power+=(rank-1)*.045;
  }
  const growth=clamp(power+stat("edge")*.17+stat("bossPower")*.21,0,.35)*((wave-1)/9);
  return Math.round(bossHealth[wave-1]*(1+growth));
}
function xpNeeded(level){
  const early=[3,5,9,15,23];
  if(level<=early.length)return early[level-1];
  return Math.round(4+2.2*(level-1)+2.2*Math.pow(level-1,1.43));
}
function openingMomentum(){
  return game.wave===1&&game.waveTime<32&&!game.boss;
}
function xpMultiplier(){
  const bonus=stat("xp");
  return (1+bonus/(1+bonus*.62))*(1+metaValue("insight"))*(game.waveMod?.xp??1);
}
