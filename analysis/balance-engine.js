// Injected into an isolated browser page. Combat rules are the game's own functions.
(() => {
  const noop=()=>{};
  for(const name of ["hud","announce","sound","soundCutScrape","effect","paintFx","sparks","flourish","buffVisual","artVisual","draw","achievementProgress","achievementDefeat","achievementFusion","saveAchievements","saveCheckpoint","clearCheckpoint"]){
    try{eval(name+"=noop");}catch(error){throw new Error(name+": "+error.message);}
  }
  window.requestAnimationFrame=()=>0;frame=noop;muted=true;
  resume=()=>{game.mode="play";};
  let choices=[],metrics=null,vector=[0,0],config={},spawnRandom,draftRandom,leechPending=false,leechWindow=-1,leechUsed=0;
  screen=(mode,seal,title,body,list)=>{game.mode=mode;choices=list;};
  direction=()=>vector;
  const rng=seed=>()=>{seed=(seed+0x6D2B79F5)|0;let n=Math.imul(seed^seed>>>15,1|seed);n^=n+Math.imul(n^n>>>7,61|n);return((n^n>>>14)>>>0)/4294967296;};
  const withRng=(random,fn,args)=>{const prior=Math.random;Math.random=random;try{return fn(...args);}finally{Math.random=prior;}};
  const nativeSpawn=spawn,nativeDirect=directEnemies,nativeDraft=draftChoices,nativeHit=hit,nativeHeal=healHero,nativeHurt=hurt,nativeBoss=defeatBoss,nativeSample=samplePressure,nativeVenom=applyVenom,nativeSlash=slash;
  spawn=(...args)=>{const result=withRng(spawnRandom,nativeSpawn,args);if(metrics&&args[0]==="boss")metrics.bossStart=game.time;return result;};
  directEnemies=(...args)=>withRng(spawnRandom,nativeDirect,args);
  draftChoices=(...args)=>withRng(draftRandom,nativeDraft,args);
  hit=(enemy,...args)=>{
    if(config.chargeBossMultiplier&&game.school==="charge"&&enemy.kind==="boss")args[0]*=config.chargeBossMultiplier;
    const prior=leechPending;leechPending=game.school==="charge"&&game.hero.hp<game.hero.max;
    const before=enemy.hp;try{nativeHit(enemy,...args);}finally{leechPending=prior;}
    if(metrics){const actual=Math.max(0,before-Math.max(0,enemy.hp));metrics.damage+=actual;metrics[enemy.kind==="boss"?"bossDamage":"mobDamage"]+=actual;if(args[5])metrics.dotDamage+=actual;}
  };
  healHero=amount=>{
    if(leechPending){
      leechPending=false;
      if(config.leechCap){
        const bucket=Math.floor(game.time);if(bucket!==leechWindow){leechWindow=bucket;leechUsed=0;}
        const permitted=Math.max(0,game.hero.max*config.leechCap-leechUsed),boost=1+stat("healing");
        amount=Math.min(amount,permitted/boost);leechUsed+=amount*boost;
      }
    }
    const before=game.hero.hp;nativeHeal(amount);if(metrics)metrics.healing+=Math.max(0,game.hero.hp-before);
  };
  hurt=amount=>{const before=game.hero.hp;nativeHurt(amount);if(metrics)metrics.taken+=Math.max(0,before-game.hero.hp);};
  finish=won=>{game.mode="end";if(metrics)metrics.win=!!won;};
  defeatBoss=()=>{
    if(metrics){metrics.bossTimes.push({wave:game.wave,seconds:game.time-metrics.bossStart});metrics.cleared=game.wave;}
    if(config.maxWaves&&game.wave>=config.maxWaves){finish(true);return;}
    nativeBoss();
  };
  samplePressure=dt=>{if(config.adaptive!==false)nativeSample(dt);else game.pressure=freshPressure(1);};
  const originalBonuses=Object.fromEntries(Object.entries(schools).map(([id,s])=>[id,{attackBonus:s.attackBonus,lifesteal:s.lifesteal,eliteBossBonus:s.eliteBossBonus}]));
  function reset(school,seed,options={}){
    config=options;spawnRandom=rng(seed^0x93E512A1);draftRandom=rng(seed^0x6C8E9CF5);Math.random=rng(seed);
    for(const [id,values] of Object.entries(originalBonuses))Object.assign(schools[id],values,options.bonuses?.[id]||{});
    applyVenom=options.smoothVenom?(0,eval)('('+nativeVenom.toString().replace('rank>=3?5:2','[2,2,3,4,5][rank-1]')+')'):nativeVenom;
    slash=options.venomPierce?(0,eval)('('+nativeSlash.toString().replace('venom?1:charged?99','venom?'+options.venomPierce+':charged?99')+')'):nativeSlash;
    leechPending=false;leechWindow=-1;leechUsed=0;
    game=fresh();game.school=school;vector=[0,0];choices=[];
    metrics={school,seed,win:false,cleared:0,damage:0,bossDamage:0,mobDamage:0,dotDamage:0,taken:0,healing:0,bossTimes:[],bossStart:0,pressureSum:0,healthSum:0,criticalSteps:0,minHealth:1,enemySum:0,visibleSum:0,maxEnemies:0,firstFusionAt:null,form5At:null,steps:0};
    return game.hero;
  }
  function cardScore(card){
    const id=card.illustration,h=game.hero,parts=schoolFusion()[1].recipe;
    if(card.type==="基础剑法")return 250;
    if(card.type==="合招")return 230;
    if(id===schoolSignature[game.school])return 180;
    if(parts.includes(id))return 155+(h.arts[id]?8:0);
    if(schoolArts[id]?.school===game.school)return 105+(h.arts[id]?14:0);
    const survival=h.hp/h.max<.55;
    const scores={regen:survival?145:115,rebirth:140,armor:110,vitality:survival?140:80,healing:75,leech:85,barrier:100,dashHeal:95,
      edge:100,qiPower:102,qiRate:100,attackSpeed:110,battleTempo:65,bossPower:100,artRate:85,xp:game.wave<=3?110:70,pickup:game.wave<=3?90:45,
      swordSize:90,qiPierce:game.school==="charge"?25:85,qiRange:85,pace:60,dashRate:75,openingStrike:80,lastStand:45,steadyGuard:75,
      wind:95,rain:90,thunder:88,dragon:95,swords:98,heal:100,ward:95,magnet:65,tempo:95,tempest:90,stormsteel:90};
    return (scores[id]??55)+(h.arts[id]?10:0)+(card.rarity??0)*1.5-(game.buffRanks[id]??0)*3;
  }
  function decide(){
    if(!choices.length)throw Error("No choices for "+game.mode);
    let selected;
    if(game.mode==="replace"){
      const parts=schoolFusion()[1].recipe;
      const keep=card=>{const id=Object.keys(arts).find(id=>card.name.startsWith(arts[id].name+" ·"));return id?(schoolArts[id]?.recipe?1000:parts.includes(id)?900:cardScore({illustration:id,rarity:artRarity[id]})+(game.hero.arts[id]??0)*6):1e6;};
      selected=choices.reduce((a,b)=>keep(a)<=keep(b)?a:b);
    }else selected=choices.reduce((a,b)=>cardScore(a)>=cardScore(b)?a:b);
    selected.action();
  }
  function threatAt(x,y,enemy){
    if(enemy.wind<=0)return 0;
    if(enemy.shapes&&bossKit(enemy))return enemy.shapes.some(shape=>inShape(shape,{x,y},25))?40:0;
    if(enemy.attackStyle==="starfall")return (enemy.starTargets||[]).some(t=>Math.hypot(x-t.x,y-t.y)<t.radius+25)?40:0;
    if(enemy.attackStyle==="ironQuake")return Math.hypot(x-enemy.x,y-enemy.y)<enemy.ironRadius+25?35:0;
    const dx=x-enemy.x,dy=y-enemy.y,c=Math.cos(enemy.lock),s=Math.sin(enemy.lock),along=dx*c+dy*s,across=Math.abs(dy*c-dx*s);
    if(enemy.kind==="bow")return along>0&&along<380&&across<28?12:0;
    if(["rush","ironBash"].includes(enemy.attackStyle))return along>-20&&along<(enemy.rushRange||292)+45&&across<75?40:0;
    if(["starVolley","starEcho","burst"].includes(enemy.attackStyle))return Math.hypot(dx,dy)<180?12:0;
    return Math.hypot(dx,dy)<(enemy.kind==="boss"?280:155)&&Math.abs(delta(Math.atan2(dy,dx),enemy.lock))<1?35:0;
  }
  function steer(policy){
    const h=game.hero,foes=game.units.filter(e=>e.hp>0&&inBattle(e.x,e.y));
    let target=foes.find(e=>e.kind==="boss")||foes.reduce((a,b)=>!a||distance(h,b)<distance(h,a)?b:a,null);
    const desired=policy==="neutral"?190:game.school==="charge"?165:game.school==="venom"?260:300;
    const nearby=foes.filter(e=>distance(h,e)<600),motes=game.motes.filter(m=>distance(h,m)<360);
    if(policy==="casual"){
      const mote=motes.reduce((a,b)=>!a||distance(h,b)<distance(h,a)?b:a,null);
      let angle;
      if(mote)angle=bearing(h,mote);
      else if(target)angle=bearing(h,target)+(distance(h,target)<190?Math.PI/2:0);
      else angle=bearing(h,startPoint)+Math.PI/2;
      for(let turn=0;turn<8;turn++){
        const a=angle+turn*Math.PI/4;if(land(h.x+Math.cos(a)*160,h.y+Math.sin(a)*160)){vector=[Math.cos(a),Math.sin(a)];break;}
      }
      if(h.cd<=0&&nearby.some(e=>distance(h,e)<95))dodge();
      if(ultimateRemaining()<=0&&(game.boss||foes.length>=18))castUltimate();
      return;
    }
    let best=-Infinity,result=[0,0];
    for(let i=0;i<17;i++){
      const x=i===16?0:Math.cos(i*TAU/16),y=i===16?0:Math.sin(i*TAU/16),px=h.x+x*100,py=h.y+y*100;
      if(!land(px,py)||!land(h.x+x*170,h.y+y*170))continue;
      let score=-Math.hypot(px-startPoint.x,py-startPoint.y)*.00012;
      for(const e of nearby){const d=Math.hypot(px-e.x,py-e.y);score-=10*Math.exp(-d*d/(2*62*62));score-=threatAt(px,py,e);}
      for(const b of game.bolts){const bx=b.x+Math.cos(b.a)*110,by=b.y+Math.sin(b.a)*110;const d=lineDistance(px,py,b,{x:bx,y:by});if(d<42)score-=12*(1-d/42);}
      if(target)score-=Math.abs(Math.hypot(px-target.x,py-target.y)-desired)*.012;
      if(!game.boss&&motes.length){const nearest=motes.reduce((a,b)=>distance(h,a)<distance(h,b)?a:b);score-=Math.hypot(px-nearest.x,py-nearest.y)*.009;}
      if(score>best){best=score;result=[x,y];}
    }
    vector=result;
    const immediate=nearby.some(e=>distance(h,e)<70||threatAt(h.x,h.y,e)>0);
    if(h.cd<=0){
      if(immediate)dodge();
      else if(policy==="role"&&game.school==="charge"&&target&&distance(h,target)<300&&distance(h,target)>95){
        const a=bearing(h,target),landing={x:h.x+Math.cos(a)*145,y:h.y+Math.sin(a)*145};
        if(land(landing.x,landing.y)&&!nearby.some(e=>e.kind==="boss"&&e.wind>0)){
          const previous=vector;vector=[Math.cos(a),Math.sin(a)];dodge();vector=previous;
        }
      }
    }
    if(ultimateRemaining()<=0&&(game.boss||foes.length>=18||h.hp/h.max<.35&&foes.length>=5))castUltimate();
  }
  function campaign(options){
    const started=performance.now(),{school,seed=1,dt=1/30,maxTime=2700,policy="role"}=options;
    reset(school,seed,options);beginBattle();
    let steps=0,decisions=0;
    while(game.mode!=="end"&&game.time<maxTime&&steps<maxTime/dt+1000){
      if(game.mode==="finisher"){tickUltimate(dt);continue;}
      if(game.mode!=="play"){if(++decisions>2000)throw Error("Decision loop");decide();continue;}
      if(steps%(policy==="role"?6:18)===0)steer(policy);
      if(game.mode==="play")update(dt);
      tickUltimate(dt);metrics.pressureSum+=game.pressure.scale;
      const fraction=game.hero.hp/game.hero.max;metrics.healthSum+=fraction;metrics.minHealth=Math.min(metrics.minHealth,fraction);if(fraction<.35)metrics.criticalSteps++;
      metrics.enemySum+=game.units.length;metrics.visibleSum+=game.units.filter(e=>e.hp>0&&visiblePoint(e.x,e.y)).length;metrics.maxEnemies=Math.max(metrics.maxEnemies,game.units.length);
      if(metrics.firstFusionAt===null&&Object.keys(game.hero.arts).some(id=>schoolArts[id]?.recipe))metrics.firstFusionAt=game.time;
      if(metrics.form5At===null&&game.hero.swordForm===5)metrics.form5At=game.time;
      metrics.steps++;steps++;
    }
    const h=game.hero;
    return {...metrics,time:game.time,level:game.level,form:h.swordForm,wave:game.wave,kills:game.kills,hp:h.hp,maxHp:h.max,
      pressure:metrics.pressureSum/Math.max(1,metrics.steps),meanHealth:metrics.healthSum/Math.max(1,metrics.steps),criticalShare:metrics.criticalSteps/Math.max(1,metrics.steps),arts:{...h.arts},buffs:{...game.buffRanks},passives:Object.keys(game.schoolBuffs),
      meanEnemies:metrics.enemySum/Math.max(1,metrics.steps),meanVisible:metrics.visibleSum/Math.max(1,metrics.steps),timeout:game.mode!=="end",wallMs:performance.now()-started};
  }
  function benchmark(options){
    const {school,rank=1,stage="base",layout="boss",seed=1,seconds=45,distance:range=150,dt=1/60}=options;
    const h=reset(school,seed,{...options,adaptive:false});game.mode="play";game.wave=4;game.boss=true;h.swordForm=rank;game.draftAt=1e9;h.inv=1e9;
    if(stage!=="base")game.schoolBuffs[schoolSignature[school]]=true;
    if(stage==="fusion"){
      for(const [id,buff] of Object.entries(schoolBuffs[school]))if(rank>=(buff[4]||1))game.schoolBuffs[id]=true;
      equipArt(schoolFusion()[0],1);
    }
    const count=layout==="boss"?1:layout==="line"?12:24;
    for(let i=0;i<count;i++){
      const a=layout==="ring"?i*TAU/count:0;
      const x=h.x+(layout==="line"?80+i*26:Math.cos(a)*range),y=h.y+(layout==="line"?(i%2)*8:Math.sin(a)*range);
      nativeSpawn(layout==="boss"?"boss":"sword",null,[x,y]);
      Object.assign(game.units.at(-1),{x,y,hp:1e9,max:layout==="boss"?9000:150,speed:0,wait:1e9,kx:0,ky:0});
    }
    const enemies=game.units;
    // A damage fixture needs finite full health and no deaths; refill after every hit while retaining poison/bleed state.
    const tracking=hit;let total=0;
    hit=(e,...args)=>{const before=e.hp;tracking(e,...args);total+=Math.max(0,before-e.hp);e.hp=1e9;};
    const oldDirect=directEnemies,oldEnemy=enemyTick,oldCrowd=crowd;
    directEnemies=noop;enemyTick=noop;crowd=noop;
    try{
      for(let step=0;step<Math.round(seconds/dt);step++){
        for(const e of enemies){e.kx=0;e.ky=0;}
        // Trigger the actual charge talent without moving the fixed-distance fixture.
        if(school==="charge"&&step%Math.round(2.5/dt)===0){h.dashAngle=0;onSchoolDash(h,h,true);}
        update(dt);
      }
    }finally{hit=tracking;directEnemies=oldDirect;enemyTick=oldEnemy;crowd=oldCrowd;}
    return {school,rank,stage,layout,range,seed,seconds,dps:total/seconds,damage:total,casts:h.swordCasts};
  }
  window.balance={campaign,benchmark,source:"actual game combat functions, visual/DOM/persistence side effects disabled"};
})();
