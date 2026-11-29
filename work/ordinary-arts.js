const ordinaryArts={
  needles:{name:"飞花针",color:"#f4bcdc",interval:3.2,range:305,mode:"volley",count:3,spread:.23,width:7,power:15,reach:355,pierces:1,detail:"朝敌群撒出一扇飞针，适合近中距离。"},
  spike:{name:"破甲锥",color:"#f3ce88",interval:4.5,range:440,mode:"volley",count:1,spread:0,width:13,power:64,reach:520,pierces:2,breaks:true,detail:"发射重锥，一线破盾。"},
  swallow:{name:"回燕刃",color:"#8ef1de",interval:4.4,range:320,mode:"volley",count:2,spread:.28,width:14,power:23,reach:315,pierces:18,returns:true,detail:"飞刃掠出后飞回你身边，往返都能命中。"},
  cloudArrow:{name:"穿云箭",color:"#f8e9b3",interval:4.2,range:610,mode:"volley",count:1,spread:0,width:8,power:38,reach:790,pierces:6,detail:"射出远距离长箭，贯穿排成一线的敌人。"},
  mountainCut:{name:"断岳斩",color:"#d7f2df",interval:4.1,range:265,mode:"fan",radius:245,spread:1.05,power:39,force:92,detail:"向面前劈出宽幅剑光，擅长打成片的敌人。"},
  shockPalm:{name:"震山掌",color:"#efc7a0",interval:4.5,range:165,mode:"fan",radius:170,spread:1.55,power:22,force:480,detail:"一掌把近身敌人推远，给自己腾出走位空间。"},
  plum:{name:"落梅剑",color:"#ffd0c3",interval:5.2,range:390,mode:"scatter",count:4,radius:129,power:26,delay:.22,detail:"多道红梅剑光分落敌群，连续爆开。"},
  tendon:{name:"截脉指",color:"#a9d6ff",interval:4.6,range:340,mode:"mark",count:3,power:24,slow:2.2,detail:"点中近处数名敌人，打断小怪蓄力并减速。"},
  star:{name:"碎星指",color:"#dec8ff",interval:5.1,range:420,mode:"mark",count:2,power:51,finish:true,detail:"优先攻击残血敌人，目标气血越低越疼。"},
  fireflies:{name:"流萤阵",color:"#e6ffac",interval:6.4,range:365,mode:"orbit",count:3,radius:115,power:17,pace:3.7,detail:"流萤绕身旋转，反复打击靠近的敌人。"},
  poison:{name:"毒砂",color:"#c5e18d",interval:5.9,range:365,mode:"field",radius:114,power:14,detail:"撒下毒雾，持续伤害滞留其中的敌人。"},
  rocks:{name:"落石符",color:"#ffca96",interval:6,range:420,mode:"scatter",count:3,radius:146,power:44,delay:.46,detail:"落石短暂蓄势后砸下，击退落点附近的敌人。"},
  ward:{name:"护体罡气",color:"#ffe6a3",interval:9.2,range:175,mode:"guard",amount:1,detail:"敌人贴近时获得罡气，可挡下一次伤害。"},
  heal:{name:"回春诀",color:"#aaffc2",interval:10.8,range:0,mode:"heal",amount:13,detail:"受伤时自动回气，恢复生命。"},
  steps:{name:"凌波步",color:"#b1f1ff",interval:8.8,range:270,mode:"speed",amount:2.6,detail:"敌人靠近时刷新轻功，并短暂提高移速。"},
  moon:{name:"寒月轮",color:"#b4deff",interval:6.8,range:360,mode:"orbit",count:2,radius:172,power:28,pace:2.6,slow:1.1,detail:"寒月刃在外圈旋斩，命中减速。"},
  mirror:{name:"镜影剑",color:"#ece0ff",interval:5.6,range:415,mode:"echo",power:36,detail:"两道剑影从你左右交错飞出，夹击敌群。"},
  chase:{name:"追风镖",color:"#a3efe0",interval:4,range:450,mode:"volley",count:2,spread:.32,width:9,power:24,reach:560,pierces:1,tracks:true,detail:"飞镖在半路转向，追击移动中的敌人。"},
  axe:{name:"破阵斧",color:"#ffbc93",interval:5.4,range:225,mode:"fan",radius:216,spread:.75,power:57,force:280,breaks:true,detail:"重斧劈开前方盾阵，把人劈退。"},
  iron:{name:"铁衣功",color:"#ebcaa2",interval:9.6,range:220,mode:"armor",amount:2.5,detail:"被围时自动运功，短时间只承受一半伤害。"},
  riposte:{name:"反震功",color:"#ffcfab",interval:8.9,range:185,mode:"reflect",amount:2.6,detail:"短时间内被打会反震，伤害并推开附近敌人。"},
  magnet:{name:"聚气诀",color:"#ffe99e",interval:8.6,range:0,mode:"magnet",radius:260,detail:"附近有修为时自动吸取，清完怪可以继续走位。"},
  sand:{name:"流沙掌",color:"#ead8a2",interval:4.8,range:215,mode:"fan",radius:212,spread:1.3,power:28,force:66,slow:2.4,detail:"扬出一片沙尘，拖慢前方一大片敌人。"},
  hook:{name:"勾月索",color:"#dbc9b0",interval:5.5,range:420,mode:"mark",count:3,power:24,pull:true,detail:"勾回远处敌人，优先把弩手拉进近战范围。"}
};
function ordinaryDetail(art,rank){
  if(rank===1)return art.detail;
  const n=rank-1;
  const effects={
    volley:art.count>1?"弹道更多，伤害提高。":"弹道更宽，伤害提高。",
    fan:"招式更宽，伤害提高。",
    mark:"多击中 "+n+" 名敌人，伤害提高。",
    scatter:"多 "+n+" 道落击，覆盖更广。",
    orbit:"多 "+n+" 个旋转刃，持续时间增加。",
    field:"毒雾更大，持续更久。",
    guard:"罡气可以挡 "+rank+" 次伤害。",
    heal:"恢复 "+(art.amount+7*n)+" 点气血。",
    speed:"加速持续 "+(art.amount+.68*n).toFixed(1)+" 秒。",
    echo:"剑影更宽，贯穿能力和伤害提高。",
    armor:"减伤持续 "+(art.amount+.75*n).toFixed(1)+" 秒。",
    reflect:"反震更重，维持更久。",
    magnet:"吸取范围增加 "+(n*80)+"。"
  };
  return (rank===3?"进阶 · ":"")+effects[art.mode];
}
function castOrdinary(art,h,area,rank){
  const n=rank-1,a=bearing(h,area),color=art.color;
  switch(art.mode){
    case "volley": {
      const count=art.count+(art.count>1?n:0);
      for(let i=0;i<count;i++){
        const angle=a+(i-(count-1)/2)*art.spread;
        const power=art.power+n*8+(openingMomentum()&&art===ordinaryArts.needles?7:0);
        launchQi(h,angle,(art.reach+n*26)*projectileScale(),art.width+n*3,power,color,art.pierces+n,false,art);
      }
      break;
    }
    case "echo":
      for(const side of [-1,1]){
        const x=h.x+Math.cos(a+Math.PI/2)*side*77,y=h.y+Math.sin(a+Math.PI/2)*side*77;
        const origin=battlePoint(x,y),angle=bearing(origin,area)-side*.052;
        effect("arc",x,y,angle,56,1.45,17,color,.35);
        launchQi(origin,angle,(530+n*44)*projectileScale(),19+n*7,art.power+n*11,color,3+n,false,art);
      }
      break;
    case "fan": {
      const radius=art.radius+n*24,spread=art.spread+n*.15;
      effect("arc",h.x,h.y,a,radius*.83,spread*2,21+n*6,color,.39);
      for(const e of game.units){
        const angle=bearing(h,e);
        if(distance(h,e)<radius+e.r&&Math.abs(delta(angle,a))<spread){
          const damage=art.power+n*9+(openingMomentum()&&art===ordinaryArts.shockPalm?8:0);
          hit(e,damage,angle,art.force,art.breaks,true);
          if(art.slow)e.slow=Math.max(e.slow||0,(art.slow+n*.34)*(1+stat("slow")));
        }
      }
      break;
    }
    case "mark": {
      const targets=game.units.filter(e=>e.hp>0&&inBattle(e.x,e.y)&&distance(h,e)<art.range*targetScale())
        .sort(art.finish?(a,b)=>a.hp/a.max-b.hp/b.max:(a,b)=>
          (art.pull?(b.kind==="bow")-(a.kind==="bow"):0)||distance(h,a)-distance(h,b));
      for(const e of targets.slice(0,art.count+n)){
        const a=bearing(h,e);
        effect("needle",h.x,h.y,a,distance(h,e),0,4+n,color,.27);
        if(art.slow){
          e.slow=(art.slow+n*.35)*(1+stat("slow"));
          if(e.kind!=="boss"&&e.wind>0){e.wind=0;e.wait=Math.max(e.wait,.8);}
        }
        const multiplier=art.finish?1+(.8*(1-e.hp/e.max)):1;
        hit(e,(art.power+8*n)*multiplier,art.pull?a+Math.PI:a,art.pull?530:75,true,true);
      }
      if(!targets.length)effect("needle",h.x,h.y,a,130,0,5,color,.27);
      break;
    }
    case "scatter":
      for(let i=0;i<art.count+n;i++){
        const theta=a+i*2.39996,r=art.radius*Math.sqrt(i/(art.count+n));
        const strike={...battlePoint(area.x+Math.cos(theta)*r,area.y+Math.sin(theta)*r),art,rank,wait:art.delay+i*.09};
        game.strikes.push(strike);
        effect(art===ordinaryArts.rocks?"rockfall":"needle",strike.x,strike.y,-Math.PI*.66,45+n*8,0,4,color,.45);
      }
      break;
    case "orbit":
      game.orbits.push({art,rank,age:0,life:2.3+n*.75,tick:0,count:art.count+n,radius:art.radius+n*13});
      break;
    case "field":
      game.zones.push({...area,id:"poison",rank,radius:(art.radius+n*20)*(1+stat("area")),life:2.4+n*.65,total:2.4+n*.65,tick:0});
      break;
    case "guard":
      h.guard=Math.max(h.guard,rank);effect("ward",h.x,h.y,a,54,0,6,color,.52);
      break;
    case "heal":
      healHero(art.amount+7*n);effect("ward",h.x,h.y,0,78,0,5,color,.71);
      sparks(h.x,h.y,color,20,115);
      break;
    case "speed":
      h.swift=art.amount+n*.68;h.cd=0;effect("dash",h.x,h.y,h.a,128,0,6,color,.56);
      break;
    case "armor":
      h.iron=art.amount+.75*n;effect("ward",h.x,h.y,0,80,0,6,color,.69);
      break;
    case "reflect":
      h.reflect=art.amount+.68*n;effect("ward",h.x,h.y,0,88,0,7,color,.74);
      break;
    case "magnet":
      for(const mote of game.motes)if(distance(h,mote)<art.radius+n*80)mote.pull=true;
      effect("ward",h.x,h.y,0,108,0,6,color,.61);
      break;
  }
}
function orbitPoint(orbit,index){
  const a=orbit.age*orbit.art.pace+index*TAU/orbit.count;
  return {...battlePoint(game.hero.x+Math.cos(a)*orbit.radius,game.hero.y+Math.sin(a)*orbit.radius),a};
}
function tickOrdinary(dt){
  for(const strike of game.strikes){
    strike.wait-=dt;
    if(strike.wait>0)continue;
    const {art,rank}=strike,radius=(47+rank*9)*impactScale();
    effect("burst",strike.x,strike.y,0,radius*.78,0,4,art.color,.31);
    paintFx(art===ordinaryArts.rocks?"earth":"gold",strike.x,strike.y,radius*2.3,0,.78,.43);
    if(art===ordinaryArts.rocks)effect("ink",strike.x,strike.y,0,radius,0,4,art.color,.31);
    sparks(strike.x,strike.y,art.color,7,170);
    for(const e of game.units)if(distance(strike,e)<radius+e.r)
      hit(e,art.power+rank*5,bearing(strike,e),art===ordinaryArts.rocks?280:82,true);
  }
  game.strikes=game.strikes.filter(strike=>strike.wait>0);
  for(const orbit of game.orbits){
    orbit.age+=dt;orbit.tick-=dt;
    if(orbit.tick>0)continue;
    orbit.tick=.23;
    for(let i=0;i<orbit.count;i++){
      const p=orbitPoint(orbit,i);
      for(const e of game.units)if(e.hp>0&&distance(p,e)<30+e.r){
        hit(e,orbit.art.power+orbit.rank*4,p.a,36,true);
        if(orbit.art.slow)e.slow=Math.max(e.slow||0,orbit.art.slow*(1+stat("slow")));
      }
    }
  }
  game.orbits=game.orbits.filter(orbit=>orbit.age<orbit.life);
}
