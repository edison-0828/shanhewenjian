const metaKey="jianzou-pianfeng-meta-v1";
const metaNodes={
  rootBone:{name:"根骨",illustration:"vitality",rarity:0,per:8,costs:[20,40,65,95,130],
    effect:value=>"开局气血上限 +"+value},
  swordIntent:{name:"剑意",illustration:"edge",rarity:2,per:.03,costs:[25,45,70,100,140],
    effect:value=>"所有伤害 +"+Math.round(value*100)+"%"},
  lightStep:{name:"身法",illustration:"dashRate",rarity:1,per:.06,costs:[20,45,80],
    effect:value=>"轻功冷却缩短（相当于流光步 +"+Math.round(value*100)+"%）"},
  insight:{name:"悟性",illustration:"xp",rarity:2,per:.05,costs:[30,60,100],
    effect:value=>"修为获取 +"+Math.round(value*100)+"%"},
  fortune:{name:"机缘",illustration:"fortune",rarity:3,per:1,costs:[40,80,130],
    effect:value=>"每局可将升级三选一换一批 "+value+" 次"},
  ironSkin:{name:"护体",illustration:"barrier",rarity:3,per:1,costs:[50,110],
    effect:value=>"每波开场护体抵挡 +"+value+" 次"},
  rebirth:{name:"续命",illustration:"rebirth",rarity:5,per:1,costs:[160],
    effect:value=>"每局开场自带 "+value+" 次涅槃续命"}
};
function readMetaRecord(){
  try{
    const raw=JSON.parse(localStorage.getItem(metaKey)||"{}");
    const levels={};
    for(const [id,node] of Object.entries(metaNodes)){
      const level=raw.levels?.[id];
      if(Number.isInteger(level)&&level>0)levels[id]=Math.min(level,node.costs.length);
    }
    const number=value=>Number.isFinite(value)&&value>=0?Math.floor(value):0;
    return {insight:number(raw.insight),earned:number(raw.earned),runs:number(raw.runs),levels};
  }catch(_){return {insight:0,earned:0,runs:0,levels:{}};}
}
const metaRecord=readMetaRecord();
function saveMeta(){
  try{localStorage.setItem(metaKey,JSON.stringify(metaRecord));return true;}catch(_){return false;}
}
function metaSpent(id){
  return metaNodes[id].costs.slice(0,metaRecord.levels[id]||0).reduce((sum,cost)=>sum+cost,0);
}
function metaValue(id){
  return (game.meta?.[id]||0)*metaNodes[id].per;
}
function applyMetaToRun(){
  game.meta={...metaRecord.levels};
  const h=game.hero,vitality=metaValue("rootBone");
  h.max+=vitality;h.hp+=vitality;
  game.rebirth+=metaValue("rebirth");
  game.rerolls=metaValue("fortune");
  h.guard=Math.max(h.guard,metaValue("ironSkin"));
}
function runInsight(won){
  const cleared=won?totalWaves:game.wave-1;
  return 6+4*game.wave+10*cleared+Math.min(60,Math.floor(game.kills/250))+(won?40:0)+(game.insightBonus||0);
}
function settleInsight(won){
  const gained=runInsight(won);
  metaRecord.insight+=gained;metaRecord.earned+=gained;metaRecord.runs++;
  saveMeta();
  return gained;
}
function openMetaTree(){
  const choices=Object.entries(metaNodes).map(([id,node])=>{
    const level=metaRecord.levels[id]||0,max=node.costs.length,cost=node.costs[level];
    const now=level?"当前："+node.effect(level*node.per):"尚未修习";
    const next=level<max?"下一重："+node.effect((level+1)*node.per):"已臻圆满";
    return {...card(node.name+" · "+level+" / "+max,now+"。"+next+"。",()=>{
      if(game.mode!=="meta"||level>=max||metaRecord.insight<cost)return;
      metaRecord.insight-=cost;metaRecord.levels[id]=level+1;saveMeta();
      openMetaTree();
      sound("pick");
    },node.rarity,level>=max?"圆满":"修习需 "+cost+" 悟性",node.illustration),disabled:level>=max||metaRecord.insight<cost};
  });
  const spent=Object.keys(metaNodes).reduce((sum,id)=>sum+metaSpent(id),0);
  choices.push({name:"散功重修 · 返还 "+spent+" 悟性",disabled:!spent,action:()=>{
    if(game.mode!=="meta"||!spent)return;
    metaRecord.insight+=spent;metaRecord.levels={};saveMeta();openMetaTree();
  }});
  choices.push({name:"返回首页",action:menu});
  screen("meta","局 外 修 炼 · 心 法","心法","现有悟性 "+metaRecord.insight+" · 每局结算获得悟性，修习后对之后每一局生效。",
    choices,"每次试炼结束都会获得悟性；走得越远、击败越多，悟性越多。");
}
const encounters={
  seclusion:{name:"闭关",tag:"稳妥",rarity:3,illustration:"artRate",
    detail:"从在用的战斗武学中选一门，提升 1 重。",
    available:()=>upgradableArts().length>0},
  library:{name:"藏经阁",tag:"以血换经",rarity:4,illustration:"qiPower",
    detail:"失去 30% 当前气血，再进行一次首领绝学三选一。",
    available:()=>game.hero.hp>game.hero.max*.3},
  apothecary:{name:"药庐",tag:"稳妥",rarity:2,illustration:"heal",
    detail:"气血上限 +12，并回满气血。"},
  arena:{name:"擂台",tag:"冒险",rarity:3,illustration:"elitePower",
    detail:"下一波开场就有两名剑师上门挑战。击败下一波首领后，额外获得 15 悟性。"},
  innerDemon:{name:"心魔",tag:"高风险",rarity:5,illustration:"fire",
    detail:"下一波敌人气血 +30%、来势 +20%，修为获取 +40%。击败下一波首领后，额外获得 30 悟性。"}
};
let encounterNext=null;
function upgradableArts(){
  return Object.entries(game.hero.arts).filter(([id,rank])=>battleArt(id)&&rank<3&&schoolArtsAvailable(id)).map(([id])=>id);
}
function shuffled(values){
  const list=[...values];
  for(let i=list.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[list[i],list[j]]=[list[j],list[i]];}
  return list;
}
function leaveEncounter(){
  const next=encounterNext;encounterNext=null;
  next?.();
}
function openEncounter(rewardArt){
  encounterNext=()=>advanceWave(rewardArt);
  const ids=shuffled(Object.keys(encounters).filter(id=>encounters[id].available?.()??true)).slice(0,3);
  const choices=ids.map(id=>{
    const item=encounters[id];
    return card(item.name,item.detail,()=>{
      if(game.mode!=="encounter")return;
      takeEncounter(id);
    },item.rarity,"江湖奇遇 · "+item.tag,item.illustration);
  });
  screen("encounter","第 "+game.wave+" 波已过 · 江 湖 奇 遇","前路三岔","择一处落脚，再赴第 "+(game.wave+1)+" 波。",
    choices,"按 1 / 2 / 3 或点击选择");
}
function takeEncounter(id){
  const h=game.hero;
  if(id==="apothecary"){
    h.max+=12;h.hp=h.max;
    leaveEncounter();announce("药庐 · 气血上限 +12，气血回满",2.2);
  }else if(id==="arena"){
    game.waveMod={arena:true,insight:15};
    leaveEncounter();
  }else if(id==="innerDemon"){
    game.waveMod={hp:1.3,rate:1.2,xp:1.4,insight:30};
    leaveEncounter();
  }else if(id==="library"){
    h.hp=Math.max(1,h.hp*.7);
    bossPrizeScreen("江 湖 奇 遇 · 藏 经 阁","藏经阁 · 绝学三选一","以三成气血换来一次选宝。至少一项为紫色以上。",
      leaveEncounter);
  }else if(id==="seclusion"){
    const picks=shuffled(upgradableArts()).slice(0,3).map(art=>{
      const offer=artCard(art);
      return {...offer,action:()=>{if(game.mode==="encounter")offer.action(leaveEncounter);}};
    });
    screen("encounter","江 湖 奇 遇 · 闭 关","闭关参悟","选一门在用的战斗武学，提升 1 重。",picks,"按 1 / 2 / 3 或点击选择");
  }
}
function startWaveEncounter(){
  if(!game.waveMod?.arena)return;
  for(let i=0;i<2;i++)spawn("elite");
  announce("第 "+game.wave+" 波 · 擂台 · 两名剑师上门挑战",2.4);
}
function waveModText(){
  const mod=game.waveMod;
  if(!mod)return "";
  return mod.arena?"擂台":mod.hp?"心魔":"";
}
