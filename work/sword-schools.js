const schoolForms=(names,details,images)=>names.map((name,i)=>({
  name,level:[1,2,4,7,10][i],detail:details[i],image:images[i],rarity:i
}));
const schools={
  hidden:{name:"藏锋",formName:"藏锋剑诀",color:"#69e9ff",image:"qiPierce",talent:"藏剑出鞘",
    shortDescription:"拉怪成线，第四剑贯穿后排。可领悟「流血」。",
    openingHint:"拉成一列 · 第四剑优先贯穿成排敌人",
    attackBonus:.05,
    description:"每三次基础出剑后，第四剑优先打向最近敌人附近最密的一列。贯穿后排的伤害逐段提高，最高 +24%。",
    selectionDescription:"第四剑优先贯穿成排敌人，后排伤害最高 +24%。",
    forms:schoolForms(["一线","双锋","贯石","回鞘","断岳"],[
      "自动发出细长剑气，贯穿两名敌人。","第二道短剑气沿着主剑路追斩。",
      "主剑气贯穿四名敌人，后排也会中剑。","主剑气抵达尽头后折返，沿途再斩一次。",
      "蓄势剑气左右各补一道剑痕。"
    ],["qiRange","qiWidth","qiPierce","swallow","swords"])},
  charge:{name:"血战",formName:"破阵剑诀",color:"#ffb454",image:"mountainCut",talent:"冲阵",
    shortDescription:"轻功后重斩。吸血每秒上限0.5%气血。可领悟「斩杀」。",
    openingHint:"朝怪群按空格或点轻功 · 落地接重斩",
    lifesteal:.05,
    lifestealCap:.005,
    selectionDescription:"轻功结束后接重斩，击退小怪并打断蓄力。吸血每秒上限为最大气血的 0.5%。",
    description:"轻功结束后，下一剑朝冲刺方向重斩，击退小怪并打断蓄力。吸血 5%，每秒吸血结算上限为最大气血的 0.5%（包含治疗加成，溢出也消耗额度）。",
    forms:schoolForms(["横扫","阔刃","断势","回身","踏碎千军"],[
      "自动朝近身敌人挥出扇形剑气。","横扫张开更宽的扇面。",
      "横扫外缘追加一道冲击，把敌人震开。","前斩后接一剑，扫过身后的追兵。",
      "轻功后的重斩向前推出一道剑浪。"
    ],["mountainCut","shockPalm","axe","mirror","rocks"])},
  venom:{name:"蚀骨",formName:"蛇息剑诀",color:"#b0ff65",image:"poison",talent:"蛇息",
    shortDescription:"剑气贯穿两名敌人并叠毒。可领悟「传染」。",
    openingHint:"基础剑气叠毒 · 战斗中可领悟传染",
    eliteBossBonus:.05,basePierces:2,
    description:"基础剑气贯穿两名敌人并附毒。中毒后持续失血直到倒下。",
    forms:schoolForms(["点毒","蛇信","渗骨","腐痕","百蛊归巢"],[
      "自动发出轻快剑气，贯穿两名敌人并附毒。","首个目标中剑时，剑气分向旁边一人。",
      "毒的层数上限提高，反复命中可叠毒。","毒叠满时，在敌人脚下生成小片毒雾。",
      "叠满毒的目标会间歇炸开绿墨，学会传染后绿墨还会给附近敌人挂毒。"
    ],["poison","needles","tendon","sand","fireflies"])}
};
function school(){return schools[game.school];}
function exclusiveSchool(id,type=""){
  if(["basic","talent","ultimate"].includes(id)||type==="基础剑法")return game.school;
  return schoolArts[id]?.school||(schoolBuffs[game.school]?.[id]?game.school:null);
}
const openingFormations={
  hidden:[[0,-104],[7,-152],[-6,-202],[8,-255],[-8,-305],[182,58],[225,93],[-197,98]],
  charge:[[-52,-184],[0,-172],[55,-193],[-11,-235],[176,55],[191,107],[-174,54],[-192,116]],
  venom:[[0,-103],[-38,-133],[41,-137],[6,-171],[78,-161],[121,-119],[141,-167],[167,-147]]
};
function schoolBonuses(style){
  const percent=value=>Math.round(value*100)+"%";
  const {attackBonus,lifesteal,eliteBossBonus}=style;
  return [
    attackBonus&&"攻击伤害 +"+percent(attackBonus),
    lifesteal&&"吸血 "+percent(lifesteal),
    eliteBossBonus&&"对首领和精英伤害 +"+percent(eliteBossBonus)
  ].filter(Boolean).join(" · ");
}
function schoolLifesteal(amount){
  const h=game.hero,cap=school().lifestealCap;
  if(cap){
    const bucket=Math.floor(game.time);
    if(h.leechWindow!==bucket){h.leechWindow=bucket;h.leechUsed=0;}
    const boost=1+stat("healing"),remaining=Math.max(0,h.max*cap-(h.leechUsed||0));
    amount=Math.min(amount,remaining/boost);
    h.leechUsed=(h.leechUsed||0)+amount*boost;
  }
  healHero(amount);
}
const schoolArts={
  sheathe:{school:"hidden",name:"回鞘剑",image:"swallow",fx:"wind",rarity:1,interval:4.1,range:410,
    detail:"细剑沿直线投出，抵达尽头后回身再斩。"},
  shadowBlade:{school:"hidden",name:"藏影剑",image:"mirror",fx:"blade",rarity:2,interval:4.7,range:405,
    detail:"从侧面投出剑影，夹击正面的敌人。"},
  stonePierce:{school:"hidden",name:"贯石剑",image:"spike",fx:"blade",rarity:2,interval:5.1,range:490,
    detail:"选择敌人排得最密的方向，打出一发直线破盾剑气。"},
  fixWind:{school:"hidden",name:"定风剑",image:"hook",fx:"wind",rarity:1,interval:5.2,range:395,
    detail:"把剑路两侧的敌人拉向中线，为下一剑聚怪。"},
  mountainBreak:{school:"charge",name:"开山斩",image:"axe",fx:"gold",rarity:1,interval:4.3,range:210,
    detail:"朝近身敌人重劈，扫开前方怪群。"},
  trailBlade:{school:"charge",name:"踏阵剑",image:"steps",fx:"wind",rarity:2,interval:4.4,range:260,dash:true,
    detail:"轻功结束时发动。沿冲刺路径斩伤经过的敌人。"},
  quakeBlade:{school:"charge",name:"震岳剑",image:"shockPalm",fx:"earth",rarity:2,interval:5.4,range:195,
    detail:"震退身边的敌人，命中蓄力小怪时打断出招。"},
  armorCut:{school:"charge",name:"断甲剑",image:"spike",fx:"gold",rarity:2,interval:5.8,range:310,
    detail:"以剑标记目标。重甲、精英和首领在数秒内承受更多伤害。"},
  fangBlade:{school:"venom",name:"蛇牙剑",image:"needles",fx:"spirit",rarity:1,interval:3.4,range:370,
    detail:"连续发出快剑，为同一目标快速叠毒。"},
  boneNeedle:{school:"venom",name:"腐骨针",image:"tendon",fx:"spirit",rarity:2,interval:4.8,range:475,
    detail:"远处飞针钉住一名敌人并叠毒。"},
  bloodMist:{school:"venom",name:"化血雾",image:"poison",fx:"spirit",rarity:2,interval:4.5,range:320,
    detail:"标记附近的中毒敌人。被标记敌人在印记消失前倒下时留下毒雾。"},
  soulGu:{school:"venom",name:"追魂蛊",image:"fireflies",fx:"spirit",rarity:2,interval:5,range:395,
    detail:"毒蛊追踪场上中毒最深的目标，命中后立即结算一轮毒伤。"},
  dividePeak:{school:"hidden",name:"一线断岳",image:"swords",fx:"blade",rarity:5,interval:5,range:570,
    recipe:["sheathe","stonePierce"],detail:"蓄出一道破盾长剑气，贯穿整列，回程再斩。"},
  openRanks:{school:"charge",name:"破阵开山",image:"rocks",fx:"gold",rarity:5,interval:4.6,range:310,dash:true,
    recipe:["trailBlade","mountainBreak"],detail:"轻功斩穿路径，到落点接一记开山重斩。"},
  guCity:{school:"venom",name:"万蛊连城",image:"poison",fx:"spirit",rarity:5,interval:5.1,range:420,
    recipe:["fangBlade","bloodMist"],detail:"给一片敌群叠毒。受印敌人倒下时爆出毒雾。"},
  windRain:{name:"风雨卷山",image:"wind",fx:"wind",rarity:5,interval:7,range:435,
    recipe:["wind","rain"],detail:"移动龙卷一路聚怪，雨刃随风眼前进并持续斩击。"},
  thunderDragon:{name:"雷龙破阵",image:"dragon",fx:"thunder",rarity:5,interval:7.4,range:515,
    recipe:["dragon","thunder"],detail:"墨龙贯穿敌阵，落雷沿龙身依次劈下。"}
};
const schoolBuffs={
  hidden:{
    bleed:["流血",2,"基础剑气让敌人持续流血 3 秒。再次命中刷新持续时间。","swords"],
    lineAim:["辨势",1,"蓄势剑气可从四周挑选最密的剑路，远侧和身后的怪群也能成为目标。","qiRange"],
    shieldGap:["借隙",2,"蓄势剑气能破盾，并继续贯穿盾兵身后的敌人。","spike"],
    afterLine:["留痕",2,"蓄势剑气留下一道短暂剑痕，后来踏入的敌人也会受伤。","qiWidth"],
    chargeLine:["聚锋",1,"普通主剑气贯穿至少三名敌人时额外积一格蓄势。同一剑最多积一次。","qiPierce",3],
    steerReturn:["回鞘引身",2,"折返剑气会追随剑客的当前位置，移动时可拉出新的剑路。","swallow",4],
    endBlade:["末锋",3,"蓄势剑气抵达终点时爆开，扫中末端附近的敌人。","swords"]
  },
  charge:{
    finishingCut:["斩杀",2,"命中后，小怪气血剩 12% 或以下、精英剩 8% 或以下时立即斩杀。","execution"],
    dashGuard:["踏尘护身",1,"轻功后的重斩命中敌人时，获得短暂护体。","ward"],
    bodyCrash:["撞阵",2,"被横扫推开的敌人撞到另一名小怪时，会打断后者的动作。","shockPalm"],
    dashLane:["借道",1,"轻功穿过小怪时把它们拨向两侧。","steps"],
    dashRefund:["收势",2,"一次轻功后的重斩击败至少三名敌人时，返还部分轻功冷却。","dashRate"],
    breakCast:["立刃",3,"被重斩打断的敌人需要更久才能重新出招。首领的横扫蓄力也可被打断。","tendon"],
    backStrike:["反战",2,"「回身」只有背后一剑命中时，下一次重斩反向出手。","mirror",4]
  },
  venom:{
    contagion:["传染",2,"中毒敌人倒下后，将一层毒传给附近最多三名敌人。传染可继续连锁。","poison"],
    freshPoison:["寻新",1,"传毒优先寻找尚未中毒的敌人。","chase"],
    moveGu:["移蛊",2,"带毒敌人倒下时，给附近毒最深的存活敌人额外叠一层毒。","fireflies"],
    latentPoison:["潜伏",2,"同一敌人持续中毒两秒后，下一次基础剑气会提前引爆一轮毒伤。","tendon"],
    slowPoison:["断足",1,"传来的毒首次造成伤害时，短暂拖慢敌人。","slow"],
    mistGuide:["毒引",3,"传毒撞上腐痕毒雾时，沿雾边再撒一圈薄雾。同团毒雾只触发一次。","sand",4],
    poisonBead:["回毒",3,"叠满毒的敌人倒下时留下毒珠，剑气穿过后把毒带给下个目标。","poison",3]
  }
};
const schoolHas=id=>!!game.schoolBuffs[id];
const schoolSignature={hidden:"bleed",charge:"finishingCut",venom:"contagion"};
const contagionPassives=new Set(["freshPoison","moveGu","slowPoison","mistGuide"]);
function schoolBuffAvailable(id){
  const buff=schoolBuffs[game.school][id];
  return !!buff&&!schoolHas(id)&&game.hero.swordForm>=(buff[4]||1)&&
    (!contagionPassives.has(id)||schoolHas("contagion"));
}
function schoolSelection(){
  const choices=Object.entries(schools).map(([id,style])=>({...card(
    style.name,(style.selectionDescription??style.description)+" 战斗中可领悟「"+schoolBuffs[id][schoolSignature[id]][0]+"」。",()=>{
    game.school=id;beginBattle();
  },id==="hidden"?2:id==="charge"?4:1,style.talent,style.image),bonus:schoolBonuses(style),schoolId:id}));
  screen("school","松 风 试 炼","选择剑客流派","流派决定本局的基础剑法、天赋、专属武学与合招。",choices,"点击选择流派");
}
function livingNear(center,range){
  return game.units.filter(e=>e.hp>0&&inBattle(e.x,e.y)&&distance(e,center)<range+e.r);
}
function lineDistance(x,y,from,to){
  const dx=to.x-from.x,dy=to.y-from.y;
  const p=clamp(((x-from.x)*dx+(y-from.y)*dy)/(dx*dx+dy*dy||1),0,1);
  return Math.hypot(x-from.x-p*dx,y-from.y-p*dy);
}
function crowdedLine(origin,range,width,target,turnLimit=Math.PI){
  const units=livingNear(origin,range);
  const forward=bearing(origin,target);
  const count=angle=>{
    const c=Math.cos(angle),s=Math.sin(angle),limit=Math.min(range,battleRay(origin.x,origin.y,c,s));
    let hits=0;
    for(const e of units){
      const x=e.x-origin.x,y=e.y-origin.y,along=x*c+y*s;
      if(along>=-e.r&&along<=limit+e.r&&Math.abs(x*s-y*c)<width+e.r)hits++;
    }
    return hits;
  };
  let aim=forward,best=count(forward);
  for(const candidate of units.slice(0,32)){
    const a=bearing(origin,candidate);
    if(Math.abs(delta(a,forward))>turnLimit)continue;
    const score=count(a);
    if(score>best){aim=a;best=score;}
  }
  return aim;
}
function fanSword(origin,a,reach,spread,power,color,{force=90,heavy=false,breaks=false,interrupt=false,bossInterrupt=false,inner=0}={}){
  effect("arc",origin.x,origin.y,a,reach,spread*2,heavy?30:18,color,.32);
  let hits=0,kills=0;
  for(const e of livingNear(origin,reach)){
    if(Math.abs(delta(bearing(origin,e),a))>spread||distance(origin,e)<inner-e.r)continue;
    hits++;
    if(interrupt)interruptSword(e,bossInterrupt);
    hit(e,power,bearing(origin,e),force,breaks,heavy);
    if(e.hp<=0)kills++;
    else if(game.school==="charge"&&schoolHas("bodyCrash")&&e.kind!=="boss")e.bodyCrash=game.time+.24;
  }
  return {hits,kills};
}
function interruptSword(e,hard=false){
  if(e.wind<=0||(e.kind==="boss"&&(!hard||e.attackStyle!=="sweep")))return;
  if(hard){e.wind=0;e.wait=Math.max(e.wait,.9);}
  else{e.wind=0;e.wait=Math.max(e.wait,.4);}
}
function slash(){
  const h=game.hero,rank=h.swordForm,color=school().color;
  const size=1+softBuff("swordSize",.55),power=(openingMomentum()?47:41)*(1+stat("qiPower"));
  let a,fx="blade";
  if(game.school==="charge"){
    if(h.dash>0)return false;
    const reach=([216,220,227,235,251][rank-1]+stat("qiRange")*.46)*size;
    const heavyAngle=h.dashAngle+(h.reverseStrike?Math.PI:0);
    if(h.chargeReady&&game.time>=h.chargeUntil)h.chargeReady=false;
    const heavy=h.chargeReady&&livingNear(h,reach*1.24).some(e=>Math.abs(delta(bearing(h,e),heavyAngle))<.98);
    const radius=reach*(heavy?1.24:1),target=closest(h,radius+26);
    if(!target)return false;
    a=heavy?heavyAngle:bearing(h,target);
    if(heavy){h.reverseStrike=false;h.chargeReady=false;}
    const spread=(rank>=2?.92:.72)+(heavy?.26:0)+Math.min(.35,(stat("qiWidth")/175)+(size-1)*.35);
    const first=fanSword(h,a,radius,spread,power*(heavy?1.88:1.28),color,
      {force:heavy?345:100,heavy,breaks:heavy,interrupt:heavy,bossInterrupt:schoolHas("breakCast")});
    if(rank>=3)fanSword(h,a,radius+27,spread*.91,power*.34,color,{force:185,inner:radius*.79});
    if(rank>=4){
      const back=fanSword(h,a+Math.PI,radius*.76,spread*.77,power*.68,color);
      if(back.hits&&!first.hits&&schoolHas("backStrike"))h.reverseStrike=true;
    }
    if(heavy){
      if(first.hits)recordSchoolCue("冲阵 · 重斩",first.hits);
      achievementProgress("rush5",first.hits);
      if(rank===5)launchQi(h,a,radius*1.64,42*size,power*.9,color,12,false,{base:true,breaks:true});
      if(first.hits&&schoolHas("dashGuard"))h.schoolGuard=game.time+1.75;
      if(first.kills>=3&&schoolHas("dashRefund"))h.cd=Math.max(0,h.cd-.72);
      fx="gold";game.shake=Math.max(game.shake,.12);
    }
  }else{
    const venom=game.school==="venom",reach=(venom?465:rank>=3?625:540)+stat("qiRange");
    const target=closest(h,reach-16);
    if(!target)return false;
    const charged=!venom&&h.talentCharge>=3;
    const width=((venom?16:charged?52:rank>=3?27:20)+stat("qiWidth"))*size;
    a=charged?crowdedLine(h,reach,width,target,schoolHas("lineAim")?Math.PI:.62):bearing(h,target);
    const pierces=(venom?school().basePierces:charged?99:rank>=3?4:2)+stat("qiPierce");
    const style={base:true,venom,charged,main:true,returns:!venom&&rank>=4,breaks:charged&&schoolHas("shieldGap")};
    launchQi(h,a,reach,width,power*(charged?1.85:venom?.91:1.04),color,pierces,false,style);
    if(!venom){
      h.talentCharge=charged?0:h.talentCharge+1;
      if(rank>=2)launchQi(h,a,reach*.76,width*.45,power*.54,"#b1e5dd",2+stat("qiPierce"),false,{base:true,delay:.08});
      if(charged){
        effect("arc",h.x,h.y,a,115,1.35,24,color,.34);
        if(rank===5)for(const side of [-1,1])launchQi(h,a+side*.28,reach*.75,width*.47,power*.79,color,8,false,{base:true});
      }
      fx=charged?"wind":"blade";
    }else fx="spirit";
  }
  h.swordCasts++;h.strikeAngle=a;h.strikeUntil=game.time+.21;
  paintFx(fx,h.x+Math.cos(a)*34,h.y+Math.sin(a)*34,94,a,.72,.24);
  sound("blade");return true;
}
function schoolProjectileHit(q,e){
  const style=q.style;
  if(style?.charged&&!q.returning)achievementProgress("sword4",q.hits.size);
  if(style?.fusionReturn){
    if(q.returning&&q.outwardHit)achievementProgress("returnCut",1);
    if(!q.returning)q.outwardHit=true;
  }
  if(game.school==="hidden"&&style?.base&&schoolHas("bleed")){
    if(!e.bleed){e.bleed={tick:game.time+.5};recordSchoolCue("流血",1);}
    e.bleed.until=game.time+3;
    effect("ink",e.x,e.y,q.a,29,0,3,"#c95852",.27);
  }
  if(q.poisonCargo){applyVenom(e,q.poisonCargo);q.poisonCargo=0;}
  if(style?.venom){
    const latent=e.poison?.since<=game.time-2&&style.main&&schoolHas("latentPoison");
    applyVenom(e,style.stacks||1);
    if(latent&&e.hp>0){e.poison.since=game.time;poisonDamage(e);}
    if(style.triggerPoison)poisonDamage(e);
    if(style.main&&game.hero.swordForm>=2&&q.hits.size===1){
      const next=closest(e,130,q.hits);
      if(next)launchQi(e,bearing(e,next),distance(e,next)+22,11,q.power*.41,q.color,1,false,{base:true,venom:true});
    }
  }
  if(style?.main&&!style.charged&&!style.venom&&!q.returning&&q.hits.size===3&&schoolHas("chargeLine"))
    game.hero.talentCharge=Math.min(3,game.hero.talentCharge+1);
  if(style?.main&&style.charged)recordSchoolCue("藏剑出鞘",1);
}
function pickUpPoisonBeads(q,from,to){
  if(q.style?.base&&game.school==="venom"&&schoolHas("poisonBead")){
    game.schoolZones=game.schoolZones.filter(zone=>{
      if(zone.kind!=="bead"||lineDistance(zone.x,zone.y,from,to)>q.width+14)return true;
      q.poisonCargo=2;return false;
    });
  }
}
function schoolProjectileEnd(q,to,ends){
  if(!q.style?.charged||q.returning)return;
  if(schoolHas("afterLine")&&!q.scar&&distance(q,to)>40){
    q.scar={kind:"line",from:{x:q.x,y:q.y},x:to.x,y:to.y,life:.72,power:q.power*.26,seen:new Set(q.hits)};
    game.schoolZones.push(q.scar);
  }else if(q.scar){
    q.scar.x=to.x;q.scar.y=to.y;q.scar.life=.72;
    for(const e of q.hits)q.scar.seen.add(e);
  }
  if(ends&&schoolHas("endBlade")){
    effect("burst",to.x,to.y,q.a,76,0,6,q.color,.35);
    paintFx("blade",to.x,to.y,140,q.a,.86,.4);
    for(const e of livingNear(to,67*impactScale()))hit(e,q.power*.58,q.a,82,true);
  }
}
function applyVenom(e,stacks=1,spread=false){
  if(e.hp<=0||game.mode!=="play"||!inBattle(e.x,e.y))return;
  const rank=game.hero.swordForm,max=rank>=3?5:2;
  if(!game.schoolCue&&game.wave===1&&game.waveTime<16)recordSchoolCue("蛇息 · 附毒",1);
  const p=e.poison??={stacks:0,since:game.time,tick:game.time+.44,flashUntil:0};
  const wasFull=p.stacks>=max;
  p.stacks=Math.min(max,p.stacks+stacks);
  achievementProgress("poison5",p.stacks);
  if(spread&&schoolHas("slowPoison"))p.slowNext=true;
  if(spread&&schoolHas("mistGuide")){
    const mist=game.schoolZones.find(z=>z.kind==="mist"&&!z.thin&&!z.guided&&distance(z,e)<z.radius);
    if(mist){mist.guided=true;makePoisonMist(mist,mist.radius*1.55,1.1,true);}
  }
  if(!wasFull&&p.stacks===max&&rank>=4)makePoisonMist(e,68,1.65);
  if(rank===5&&p.stacks===max&&(e.guBurst??0)<=game.time){
    e.guBurst=game.time+4;effect("ink",e.x,e.y,0,106,0,6,"#9ad676",.46);
    if(schoolHas("contagion"))
      for(const target of livingNear(e,110))if(target!==e&&(!target.poison||target.poison.stacks<max-1))applyVenom(target);
  }
  if(!wasFull||spread)effect("ink",e.x,e.y,0,33,0,3,"#87d952",.28);
}
function poisonDamage(e){
  const p=e.poison;
  if(!p||e.hp<=0||game.mode!=="play")return;
  if(p.slowNext){e.slow=Math.max(e.slow||0,.6*(1+stat("slow")));p.slowNext=false;}
  p.flashUntil=game.time+.22;
  const dose=e.kind==="boss"?6.2+Math.min(e.max*.0015,5):5.4+Math.min(e.max*.016,10);
  hit(e,p.stacks*dose,0,0,true,false,true);
}
function makePoisonMist(point,radius,life,thin=false,fusion=false){
  if(game.schoolZones.filter(zone=>zone.kind==="mist").length>=24)return;
  game.schoolZones.push({kind:"mist",...battlePoint(point.x,point.y),radius:radius*impactScale(),life,tick:0,thin,
    badgeTargets:fusion?new Set():null});
}
function schoolEnemyDefeat(e){
  if(game.school!=="venom"||!e.poison||e.kind==="boss")return;
  const p=e.poison,color=school().color;
  const targets=(schoolHas("contagion")?livingNear(e,143):[]).sort((a,b)=>
    (schoolHas("freshPoison")?Number(!!a.poison)-Number(!!b.poison):0)||distance(e,a)-distance(e,b));
  let newHosts=0;
  const branch=p.badgeBranch??={count:0};
  for(const target of targets.slice(0,3)){
    const fresh=!target.poison;
    if(fresh)newHosts++;
    effect("needle",e.x,e.y,bearing(e,target),distance(e,target),0,6,color,.34);
    applyVenom(target,1,true);
    if(fresh&&target.poison){
      target.poison.badgeBranch=branch;
      achievementProgress("spread10",++branch.count);
    }
  }
  if(newHosts)recordSchoolCue("传染 · 新染",newHosts);
  if(targets.length&&inBattle(e.x,e.y))effect("poison",e.x,e.y,0,78,0,6,color,.51);
  if(schoolHas("moveGu")&&targets.length){
    const best=targets.reduce((a,b)=>(a.poison?.stacks||0)>=(b.poison?.stacks||0)?a:b);
    applyVenom(best);
  }
  if(e.bloodMark>game.time)makePoisonMist(e,e.fusionMark?112:81,2.05,false,e.fusionMark);
  if(schoolHas("poisonBead")&&p.stacks>=5)
    game.schoolZones.push({kind:"bead",x:e.x,y:e.y,life:3.5});
}
function onSchoolDash(start,end,finished){
  if(game.school==="charge"&&!finished&&schoolHas("dashLane")){
    for(const e of livingNear(end,62)){
      if(e.kind==="boss"||lineDistance(e.x,e.y,start,end)>e.r+23)continue;
      const aim=bearing(start,end),side=delta(bearing(start,e),aim)>0?1:-1;
      e.kx=Math.cos(aim+side*Math.PI/2)*220;e.ky=Math.sin(aim+side*Math.PI/2)*220;
    }
  }
  if(!finished)return;
  const h=game.hero;
  if(stat("dashPickup")){
    const range=230*stat("dashPickup")/(80+stat("dashPickup"));
    for(const mote of game.motes)if(distance(end,mote)<range)mote.pull=true;
  }
  if(game.school!=="charge")return;
  h.chargeReady=true;h.chargeUntil=game.time+1.35;
  for(const id of ["trailBlade","openRanks"])if(h.arts[id]&&(h.artTimers[id]??0)<=0)castArt(id,false,true);
}
function tickSchool(dt){
  const t=game.time;
  for(const e of game.units){
    if(e.hp<=0)continue;
    if(e.bleed){
      if(e.bleed.tick<=t&&e.bleed.tick<=e.bleed.until){
        e.bleed.tick+=.5;
        hit(e,7+Math.min(5,e.max*.01),0,0,true,false,"bleed");
      }
      if(e.bleed.until<=t)e.bleed=null;
    }
    if(game.mode!=="play")return;
    if(e.poison&&e.poison.tick<=t){
      e.poison.tick+=.44;
      poisonDamage(e);
    }
    if(game.mode!=="play")return;
    if(e.hp>0&&e.bodyCrash>t&&inBattle(e.x,e.y)){
      const other=livingNear(e,26).find(target=>target!==e&&target.kind!=="boss");
      if(other&&Math.hypot(e.kx,e.ky)>90){interruptSword(other,true);e.bodyCrash=0;}
    }
  }
  // Secondary effects can add a mist while a target is being hit.
  for(const zone of [...game.schoolZones]){
    zone.life-=dt;
    if(zone.life<=0)continue;
    if(zone.kind==="line"){
      for(const e of game.units)if(e.hp>0&&inBattle(e.x,e.y)&&!zone.seen.has(e)&&lineDistance(e.x,e.y,zone.from,zone)<e.r+12){
        zone.seen.add(e);hit(e,zone.power,bearing(zone.from,zone),45,true);
      }
    }else if(zone.kind==="mist"&&(zone.tick-=dt)<=0){
      zone.tick=.64;
      for(const e of livingNear(zone,zone.radius)){
        applyVenom(e);
        if(zone.badgeTargets){
          zone.badgeTargets.add(e);
          achievementProgress("mist8",zone.badgeTargets.size);
        }
      }
    }
  }
  game.schoolZones=game.schoolZones.filter(zone=>zone.life>0);
}
function drawSchoolGround(){
  for(const zone of game.schoolZones){
    if(zone.kind==="line"){
      ctx.strokeStyle="#84ccc5a0";ctx.lineWidth=3;ctx.beginPath();
      ctx.moveTo(zone.from.x,zone.from.y);ctx.lineTo(zone.x,zone.y);ctx.stroke();
    }else if(zone.kind==="mist"){
      weatherArt("mist",zone.x,zone.y,zone.radius*2,zone.radius*.74,.28);
      for(let i=0;i<6;i++){
        const a=i*2.39996+game.time*.44,r=zone.radius*(.3+i%3*.24);
        oval(zone.x+Math.cos(a)*r,zone.y+Math.sin(a)*r*.51,8+i%3*4,3+i%3*2,"#78934f45");
      }
    }else oval(zone.x,zone.y,6,5,"#c5e784");
  }
}
function drawPoisonAura(e){
  const {x,y,r,poison}=e;
  const pulse=clamp((poison.flashUntil-game.time)/.22,0,1);
  oval(x,y+r*.36,r*1.34,r*.79,"#19320d85");
  oval(x,y+r*.36,r*(1.06+pulse*.2),r*.59,"#75c63176");
  oval(x,y+r*.35,r*.7,r*.4,"#b4f05b45");
}
function drawPoisonMark(e){
  const {x,y,r,poison}=e;
  const pulse=clamp((poison.flashUntil-game.time)/.22,0,1);
  const heavy=e.kind==="boss"||e.kind==="elite";
  const width=heavy?60:29;
  const barY=y-r-(heavy?20:17);
  if(!heavy){
    ctx.fillStyle="#172b1adf";ctx.fillRect(x-width/2-1,barY-1,width+2,6);
    ctx.fillStyle=pulse>.25?"#c4ff71":"#8bdd45";
    ctx.fillRect(x-width/2,barY,width*clamp(e.hp/e.max,0,1),4);
  }
  for(let i=0;i<poison.stacks;i++){
    const dotX=x+(i-(poison.stacks-1)/2)*5;
    oval(dotX,barY-5,2.75,2.65,"#24441b");
    oval(dotX,barY-5.5,1.8,1.8,"#b7fa64");
  }
  for(let i=0;i<(lowFx?2:3);i++){
    const drift=reduceMotion?.4:((game.time*(.85+i*.17)+i*.33+(x+y)*.018)%1);
    const dotX=x+(i-1)*r*.85+Math.sin(drift*4+i)*4;
    const dotY=y+r*.48-drift*(24+r*.48);
    oval(dotX,dotY,3.5-drift,3.2-drift,"#467323a8");
    oval(dotX,dotY-1,1.6+pulse,.9+pulse,"#b6f746");
  }
}
function dashSwordTrail(h,power,range,color,previewAngle=null){
  const angle=previewAngle??h.dashAngle;
  const origin=previewAngle===null?h.dashStart:h;
  const finish=previewAngle===null?h:{x:h.x+Math.cos(angle)*128,y:h.y+Math.sin(angle)*128};
  if(!origin)return;
  const end=battlePoint(finish.x,finish.y),start=battlePoint(origin.x,origin.y);
  const length=distance(start,end);
  effect("needle",start.x,start.y,angle,length,0,17,color,.35);
  for(const e of livingNear(end,length+range)){
    if(lineDistance(e.x,e.y,start,end)<e.r+range)hit(e,power,angle,135,true);
  }
}
function castSchoolArt(id,art,h,target,area,rank,fromDash){
  const a=bearing(h,area),color=art.color,n=rank-1;
  const project=(origin,angle,reach,width,power,pierces,style={})=>
    launchQi(origin,angle,reach*projectileScale(),width,power,color,pierces,false,style);
  switch(id){
    case "sheathe":
      project(h,a,450+n*37,22+n*3,44+n*11,18,{returns:true});break;
    case "shadowBlade":
      for(const side of [-1,1]){
        const origin=battlePoint(h.x-Math.sin(a)*side*76,h.y+Math.cos(a)*side*76);
        project(origin,bearing(origin,area),475+n*38,17+n*4,29+n*9,3+n,{delay:side>0?.09:0});
      }
      break;
    case "stonePierce":
    case "dividePeak":
      project(h,target?crowdedLine(h,art.range,27+n*5,target):a,art.range+88+n*35,
        id==="dividePeak"?48+n*8:24+n*4,(id==="dividePeak"?103:61)+n*13,99,
        {breaks:true,returns:id==="dividePeak",fusionReturn:id==="dividePeak"});
      break;
    case "fixWind": {
      const reach=art.range+n*28,end=battlePoint(h.x+Math.cos(a)*reach,h.y+Math.sin(a)*reach);
      project(h,a,reach,23+n*5,30+n*8,18);
      for(const e of livingNear(h,reach)){
        if(lineDistance(e.x,e.y,h,end)>108+n*22||e.kind==="boss")continue;
        const side=delta(bearing(h,e),a)>0?1:-1;
        e.kx=Math.cos(a-side*Math.PI/2)*275;e.ky=Math.sin(a-side*Math.PI/2)*275;
      }
      break;
    }
    case "mountainBreak":
      fanSword(h,a,(220+n*23)*impactScale(),.96+n*.13,64+n*14,color,{force:325,breaks:true,heavy:true});
      break;
    case "trailBlade":
    case "openRanks":
      dashSwordTrail(h,47+n*13,38+n*8,color,fromDash?null:a);
      if(id==="openRanks")
        fanSword(h,fromDash?h.dashAngle:a,(281+n*25)*impactScale(),1.02+n*.12,112+n*22,color,{force:430,breaks:true,heavy:true,interrupt:true});
      break;
    case "quakeBlade":
      effect("ink",h.x,h.y,a,149+n*24,0,6,color,.48);
      fanSword(h,a,(153+n*23)*impactScale(),Math.PI,35+n*10,color,{force:355,interrupt:true});
      break;
    case "armorCut":
      if(target){
        target.armorMark=game.time+3+n*.7;target.armorAmp=.12+n*.05;
        hit(target,51+n*13,a,60,true,true);
        effect("needle",h.x,h.y,a,distance(h,target),0,7,color,.32);
      }
      break;
    case "fangBlade":
      for(let i=0;i<2+n;i++)project(h,a,406+n*17,13+n*3,24+n*5,1,{venom:true,delay:i*.076});
      break;
    case "boneNeedle":
      project(h,a,515+n*25,14+n*3,51+n*9,1,{venom:true,stacks:2+n,breaks:true});break;
    case "bloodMist": {
      const nearby=livingNear(area,125*impactScale()).filter(e=>e.poison).slice(0,4+n*2);
      if(!nearby.length&&target){applyVenom(target);nearby.push(target);}
      for(const e of nearby){
        e.bloodMark=game.time+3+n*.6;effect("ink",e.x,e.y,0,49,0,3,color,.34);
        hit(e,26+n*7,bearing(h,e),18,true);
      }
      break;
    }
    case "soulGu": {
      const victim=livingNear(h,art.range*targetScale()).filter(e=>e.poison)
        .sort((e,f)=>f.poison.stacks-e.poison.stacks)[0]??target;
      if(victim)project(h,bearing(h,victim),art.range+73+n*29,16,35+n*9,1,
        {venom:true,stacks:2+n,tracks:true,triggerPoison:true,focus:victim});
      break;
    }
    case "guCity":
      effect("ink",area.x,area.y,0,151+n*22,0,8,color,.57);
      for(const e of livingNear(area,(141+n*19)*impactScale())){
        e.bloodMark=game.time+4+n*.8;e.fusionMark=true;
        applyVenom(e,3+n);hit(e,55+n*16,bearing(area,e),46,true);
      }
      break;
    case "windRain": {
      const duration=2.55+n*.38,heading=target?bearing(h,target):h.a;
      game.zones.push({...area,id:"wind",fusion:true,rank,radius:(126+rank*21)*(1+stat("area")),life:duration,
        total:duration,tick:0,heading,goal:heading,steerAt:0,trailX:area.x,trailY:area.y});
      soundWeather("wind");soundWeather("rain");break;
    }
    case "thunderDragon":
      launchQi(h,a,(590+n*60)*projectileScale(),44+n*8,76+n*19,color,99,true,{thunderTrail:true});
      effect("ink",h.x,h.y,a,116,0,8,color,.39);
      break;
  }
}
const softBuff=(id,cap)=>{const value=stat(id);return cap*value/(cap+value);};
const targetScale=()=>1+softBuff("targetReach",.5);
const projectileScale=()=>1+softBuff("flightReach",.62);
const impactScale=()=>1+softBuff("impactSize",.6);
function schoolBuffCard(id){
  const selected=game.school;
  const [name,rarity,detail]=schoolBuffs[selected][id];
  return card(name,detail,(after=()=>{})=>{
    if(game.school!==selected||!schoolBuffAvailable(id))return;
    game.schoolBuffs[id]=true;resume();sound("pick");
    announce("领悟 · "+name,1.3);buffVisual(id,1);hud();after();
  },rarity,id===schoolSignature[selected]?"流派专属":"流派被动",id);
}
function schoolArtsAvailable(id){
  const art=arts[id];
  return (!art.school||art.school===game.school)&&!game.consumedArts.has(id)&&(!art.recipe||artRank(id)>0);
}
function fusionReady(id){
  const art=schoolArts[id],h=game.hero;
  return (!art.school||art.school===game.school)&&!artRank(id)&&
    art.recipe.every(part=>(h.arts[part]||0)>=2);
}
function recipeMaterials(id){
  const fused=artRank(id)>0;
  return schoolArts[id].recipe.map(part=>{
    const rank=artRank(part);
    const state=fused?"used":!rank?"missing":!game.hero.arts[part]?"stored":rank<2?"training":"ready";
    const status={used:"已合入",missing:"未学 · 0/2",stored:rank+"重 · 待换入",training:rank+"/2 · 缺"+(2-rank)+"重",ready:rank+"重"};
    return {name:arts[part].name,state,text:status[state]};
  });
}
function renderRecipeMaterials(el,materials){
  el.replaceChildren();
  for(const [index,material] of materials.entries()){
    if(index)el.append(" ＋ ");
    const part=document.createElement("span");
    part.className="recipe-part "+material.state;
    part.textContent=material.name+"（"+material.text+"）";
    el.append(part);
  }
}
function recipePreviewForCard(part,rank){
  if(rank<2||needsSwap(part))return "";
  return Object.keys(schoolArts).filter(id=>{
    const art=schoolArts[id];
    return art.recipe?.includes(part)&&(!art.school||art.school===game.school)&&
      !artRank(id)&&!fusionReady(id)&&art.recipe.every(key=>key===part||game.hero.arts[key]>=2);
  }).map(id=>schoolArts[id].name).join("、");
}
function fusionCard(id){
  const art=schoolArts[id];
  return {...card(art.name,art.detail,(after=()=>{})=>{
    if(game.mode!=="bossPrize"||!fusionReady(id))return;
    for(const part of art.recipe){
      removeArt(part);game.consumedArts.add(part);
    }
    equipArt(id,1);achievementFusion(id);resume();hud();after();
    if(game.mode==="play"){
      if(game.wave!==2)announce("合招 · "+art.name,2.2);
      paintFx(art.fx,game.hero.x,game.hero.y,182,0,.89,.7,true);
    }
  },art.rarity,"合招",id),fusionTag:"可合成",fusionParts:art.recipe.map(part=>arts[part].name).join(" ＋ ")};
}
function recipeStatus(){
  return Object.entries(schoolArts).filter(([,art])=>art.recipe&&(!art.school||art.school===game.school))
    .map(([id,art])=>{
      const fused=artRank(id)>0;
      const ready=fusionReady(id);
      const note=fused?"已合成。":ready?"可合成 · 可在下一次首领奖励中选择。":
        "两门武学练到二重并装备后，可在首领奖励中合成。";
      return {id:"recipe-"+id,image:id,name:art.name,rarity:5,badge:ready?"可合":"合招",kind:"合成配方",
        detail:art.detail,materials:recipeMaterials(id),note};
    });
}
function schoolFusion(){
  return Object.entries(schoolArts).find(([,art])=>art.recipe&&art.school===game.school);
}
function renderRecipeReadout(el,includeAllReady=false){
  const [id,recipe]=schoolFusion();
  const ready=Object.keys(schoolArts).filter(key=>schoolArts[key].recipe&&fusionReady(key));
  const names=(includeAllReady?ready:ready.filter(key=>key===id)).map(key=>schoolArts[key].name);
  const visible=names.length>0||(!artRank(id)&&(includeAllReady||game.wave===1));
  el.hidden=!visible;
  if(!visible){delete el.dataset.recipeState;return;}
  const materials=names.length?[]:recipeMaterials(id);
  const key=JSON.stringify([recipe.name,names,materials]);
  if(el.dataset.recipeState===key)return;
  el.dataset.recipeState=key;
  const title=document.createElement("span");
  title.className=names.length?"recipe-available":"";
  title.textContent=names.length?"可合成 · "+names.join("、")+"（首领奖励）":"合招 · "+recipe.name+" · ";
  el.replaceChildren(title);
  if(materials.length){
    const group=document.createElement("span");renderRecipeMaterials(group,materials);el.append(group);
  }
}
function recordSchoolCue(label,count){
  const cue=game.schoolCue;
  const total=cue?.label===label&&cue.until>game.time?cue.count:0;
  game.schoolCue={label,count:total+count,until:game.time+1.7};
}
function updateFirstWaveHud(){
  const track=$("recipeTrack"),beat=$("waveBeat"),cue=$("schoolCue");
  renderRecipeReadout(track);
  const phase=!game.boss&&waveBeat(game.waveTime,game.wave);
  beat.hidden=!phase;
  if(phase)beat.textContent=phase.label;
  const action=game.schoolCue?.until>game.time?game.schoolCue:null;
  const heal=game.healCue?.until>game.time?game.healCue.amount:0;
  $("life").classList.toggle("recovered",heal>0);
  cue.hidden=!action&&heal<=0;
  if(!cue.hidden){
    cue.textContent=[action&&action.label+" "+action.count+" 敌",heal>0&&"吸血 +"+Math.max(.1,heal).toFixed(1)].filter(Boolean).join(" · ");
    cue.style.setProperty("--school-cue",heal>0?"#a7eec8":school().color);
  }
}
function schoolTalentText(){
  const h=game.hero;
  if(game.school==="hidden")return "藏剑出鞘 "+(h.talentCharge>=3?"已蓄满":"◆".repeat(h.talentCharge)+"◇".repeat(3-h.talentCharge));
  if(game.school==="charge")return "冲阵 "+(h.chargeReady?"重斩就绪":"轻功后触发");
  return schoolHas("contagion")?"蛇息 · 已领悟传染":"蛇息 · 剑气叠毒";
}
