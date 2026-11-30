const rarityNames=["白","绿","蓝","紫","橙","红"];
const artRarity={
  wind:3,rain:3,thunder:3,swords:5,frost:3,fire:3,dragon:4,
  needles:0,spike:1,swallow:2,cloudArrow:1,mountainCut:1,shockPalm:0,plum:2,tendon:2,star:3,
  fireflies:2,poison:1,rocks:2,ward:2,heal:1,steps:1,moon:3,mirror:3,
  chase:1,axe:2,iron:2,riposte:2,magnet:0,sand:1,hook:2
};
const supportModes=new Set(["guard","heal","speed","armor","reflect","magnet"]);
const buffs={
  edge:["剑心",0,.1,"所有伤害 +10%"],
  qiPower:["凝剑",0,.23,"基础剑气伤害 +23%"],
  qiSpeed:["飞锋",0,.17,"基础剑气飞行速度 +17%"],
  qiWidth:["宽锋",1,6,"基础剑气宽度 +6"],
  qiRange:["延锋",1,45,"基础剑气射程 +45"],
  qiPierce:["透锋",2,1,"基础剑气多贯穿 1 名敌人"],
  qiRate:["疾剑诀",2,.13,"基础剑气出招更快，叠加收益递减"],
  artRate:["调息诀",3,.12,"被动武学冷却缩短，叠加收益递减"],
  vitality:["固元功",0,16,"气血上限 +16，立即回复 16"],
  healing:["回春经",1,.17,"治疗效果 +17%"],
  regen:["长生息",3,.85,"每秒回复 0.85 气血"],
  armor:["金刚身",2,.12,"减伤提高，叠加后按递减比例计算"],
  pace:["踏云诀",0,.07,"移动速度提高"],
  dashRate:["流光步",1,.17,"缩短轻功冷却，叠加收益递减"],
  dashTime:["贯风步",2,.035,"延长轻功持续时间，叠加收益递减"],
  grace:["守一诀",1,.1,"延长受伤后的无敌时间，叠加收益递减"],
  xp:["悟道",1,.11,"获得更多修为，重复叠加时收益递减"],
  pickup:["纳气",0,32,"拾取距离 +32，并立即吸来近处修为"],
  leech:["浴战诀",3,4,"每击败 12 名敌人回复 4 气血"],
  execution:["乘胜诀",4,.14,"对气血低于 35% 的敌人伤害 +14%"],
  bossPower:["破军诀",3,.16,"对首领伤害 +16%"],
  elitePower:["破阵诀",2,.18,"对精英伤害 +18%"],
  force:["推劲",1,.16,"击退力度 +16%"],
  slow:["凝寒",2,.18,"施加的减速时长延长 18%"],
  chain:["连势",0,.22,"连斩计时延长 0.22 秒"],
  rebirth:["涅槃心诀",5,1,"致命伤时续命一次，恢复 45% 气血"],
  waveHeal:["归元诀",3,.17,"击败首领时回复 17% 最大气血"],
  area:["阔域诀",3,.11,"呼风、唤雨和毒砂等持续区域扩大 11%"],
  fortune:["灵机",4,1,"常规升级积攒灵机，攒满多一次三选一"],
  barrier:["玄甲经",4,2,"每波开场获得 2 次护体抵挡"],
  moteSpeed:["引灵",0,.3,"修为飞向你的速度提高。","pickup","spirit"],
  dashPickup:["归尘",1,150,"轻功结束时吸引落点附近的修为，叠加后范围扩大。","steps","wind"],
  targetReach:["望敌",1,.18,"远程战斗武学从更远处锁定目标。","tendon","blade"],
  flightReach:["长势",1,.19,"飞刀、飞剑、墨龙等飞行武学的实际射程提高。","cloudArrow","blade"],
  swordSize:["剑势展开",2,.18,"基础剑气变宽，血战的横扫也会扩大。","qiWidth","blade"],
  impactSize:["余势",2,.18,"扩大落点爆炸、震地与溅射的范围。","rocks","earth"],
  attackSpeed:["疾攻诀",1,.15,"基础剑法和自动战斗武学出手更快。重复叠加时收益递减。","qiRate","wind"],
  battleTempo:["战意诀",2,.12,"保持 10 连斩时，基础剑法和自动战斗武学攻速提高；断连后失效，叠加收益递减。","qiRate","wind"],
  openingStrike:["破势诀",1,.18,"对气血不低于 80% 的敌人伤害 +18%。每层再提高 18%。","execution","blade"],
  lastStand:["背水诀",2,.2,"自身气血不高于 35% 时，剑法与自动武学伤害 +20%。每层再提高 20%。","edge","gold"],
  steadyGuard:["定心诀",1,.12,"自身气血不低于 80% 时获得额外减伤，叠加收益递减。","armor","earth"],
  dashHeal:["回气诀",2,2,"轻功结束时回复 2 点气血，每 6 秒触发一次。每层多回复 2 点，最多 12 点；受治疗加成影响。","healing","spirit"]
};
function stat(id){
  const copies=game.buffRanks[id]||0;
  const limit=id==="pickup"?5:id==="qiRange"?4:id==="qiWidth"?7:0;
  return (limit&&copies>1?1+(copies-1)*limit/(limit+copies-1):copies)*buffs[id][2];
}
function healHero(amount){
  const h=game.hero;
  h.hp=Math.min(h.max,h.hp+amount*(1+stat("healing")));
}
function battleArt(id){
  return !supportModes.has(arts[id].mode);
}
function battleArtCount(){
  return Object.keys(game.hero.arts).filter(battleArt).length;
}
function attackSpeed(){
  return 1+softBuff("attackSpeed",.55)+(game.chain>=10&&game.chainTime>0?softBuff("battleTempo",.5):0);
}
function commonBuffStatus(id){
  const h=game.hero;
  if(id==="battleTempo")return game.chain>=10&&game.chainTime>0?"战意生效 · 攻速 +"+(100*softBuff(id,.5)).toFixed(1)+"%":"待触发 · 保持 10 连斩";
  if(id==="openingStrike")return "对高气血目标增伤 +"+Math.round(stat(id)*100)+"%";
  if(id==="lastStand")return (h.hp<=h.max*.35?"背水生效":"待触发 · 气血不高于 35%")+" · 增伤 +"+Math.round(stat(id)*100)+"%";
  if(id==="steadyGuard")return h.hp>=h.max*.8?"定心生效 · 额外减伤中":"待触发 · 气血不低于 80%";
  if(id==="dashHeal")return "每次基础回复 "+Math.min(12,stat(id))+" · "+((h.dashHealReadyAt??0)>game.time?"回气冷却 "+Math.ceil(h.dashHealReadyAt-game.time)+" 秒":"回气就绪");
  return "";
}
const buffFeedback={
  pickup:()=>["拾取距离",stat("pickup"),""],
  qiWidth:()=>["剑气宽度",stat("qiWidth"),""],
  qiRange:()=>["射程属性",stat("qiRange"),""],
  qiPower:()=>["基础剑法伤害",100*stat("qiPower"),"%"],
  swordSize:()=>["基础剑法大小",100*softBuff("swordSize",.55),"%"],
  attackSpeed:()=>["攻速",100*(attackSpeed()-1),"%"],
  battleTempo:()=>["连斩攻速加成",100*softBuff("battleTempo",.5),"%"]
};
function artAvailable(id){
  return artRank(id)<3;
}
function buffCard(id){
  const [name,rarity,value,detail]=buffs[id];
  const rank=(game.buffRanks[id]||0)+1;
  return card(name+" · "+rank+" 层",detail,(after=()=>{})=>{
    const feedback=buffFeedback[id],previous=feedback?.()[1]??0;
    const speedBuff=id==="attackSpeed"||id==="battleTempo";
    const oldSpeed=speedBuff?attackSpeed():1;
    game.buffRanks[id]=rank;
    if(speedBuff){
      const ratio=oldSpeed/attackSpeed(),h=game.hero;
      game.blade*=ratio;
      for(const key of Object.keys(h.artTimers))if(battleArt(key)&&!arts[key].dash)h.artTimers[key]*=ratio;
      for(const [key,saved] of Object.entries(game.reserve))if(!arts[key].dash)saved.wait*=ratio;
    }
    if(id==="vitality"){
      game.hero.max+=value;healHero(value);
    }
    if(id==="rebirth")game.rebirth++;
    if(id==="barrier")game.hero.guard+=value;
    if(id==="pickup"){
      for(const mote of game.motes)if(distance(mote,game.hero)<235+stat("pickup"))mote.pull=true;
    }
    const [label,newValue,unit]=feedback?.()??[];
    const change=label?" · "+label+" +"+(newValue-previous).toFixed(unit?1:0)+unit:"";
    resume();sound("pick");announce("领悟 · "+name+change,1.55);
    buffVisual(id,rank);hud();after();
  },rarity,"增益",id);
}
