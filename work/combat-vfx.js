const combatTexture=new Image();
combatTexture.src="__COMBAT_TEXTURE__";
const fxFamilies={
  blade:{tile:0,color:"#c6edff",scale:1.35,stretch:.62},
  earth:{tile:1,color:"#d8ab86",scale:1.2,stretch:.74},
  gold:{tile:2,color:"#ffd98f",scale:1,stretch:.83},
  spirit:{tile:3,color:"#a5f7c4",scale:1.15,stretch:.93},
  thunder:{tile:4,color:"#dcc2ff",scale:1.17,stretch:.89},
  fire:{tile:5,color:"#ffb184",scale:1.12,stretch:.97},
  frost:{tile:6,color:"#b4eaff",scale:1.12,stretch:.91},
  wind:{tile:7,color:"#a1ece0",scale:1.27,stretch:.76}
};
const artFx={
  wind:"wind",rain:"blade",thunder:"thunder",swords:"gold",frost:"frost",fire:"fire",dragon:"wind",
  needles:"blade",spike:"gold",swallow:"wind",cloudArrow:"blade",mountainCut:"blade",shockPalm:"earth",
  plum:"gold",tendon:"thunder",star:"thunder",fireflies:"spirit",poison:"spirit",rocks:"earth",
  ward:"gold",heal:"spirit",steps:"wind",moon:"frost",mirror:"blade",chase:"wind",axe:"gold",
  iron:"earth",riposte:"gold",magnet:"spirit",sand:"earth",hook:"gold"
};
const buffFx={
  edge:"blade",qiPower:"blade",qiSpeed:"wind",qiWidth:"blade",qiRange:"blade",qiPierce:"gold",
  qiRate:"wind",artRate:"thunder",vitality:"spirit",healing:"spirit",regen:"spirit",armor:"earth",
  pace:"wind",dashRate:"wind",dashTime:"wind",grace:"gold",xp:"spirit",pickup:"spirit",
  leech:"spirit",execution:"fire",bossPower:"fire",elitePower:"gold",force:"earth",slow:"frost",
  chain:"gold",rebirth:"fire",waveHeal:"spirit",area:"wind",fortune:"thunder",barrier:"gold"
};
const roamingFx=new Set(["volley","echo","fan","mark","orbit","guard","heal","speed","armor","reflect","magnet"]);
const lowFx=matchMedia("(pointer: coarse)").matches;
const textureLimit=lowFx?24:36;
let fxSeed=0x8f49e07;
function fxRandom(){
  fxSeed=(Math.imul(fxSeed,1664525)+1013904223)>>>0;
  return fxSeed/4294967296;
}
function paintFx(family,x,y,size,angle=0,strength=.8,life=.45,priority=false){
  const effects=game.textures;
  if(effects.length>=textureLimit){
    if(!priority)return;
    const replace=effects.findIndex(effect=>!effect.priority);
    if(replace<0)return;
    effects.splice(replace,1);
  }
  effects.push({family,...battlePoint(x,y),size,angle,strength,life,total:life,priority});
}
function artVisual(id,art,origin,area,rank){
  const family=artFx[id],a=bearing(origin,area);
  const fromCaster=roamingFx.has(art.mode)||id==="dragon";
  const point=fromCaster?origin:area;
  const size=(fromCaster?102:168)+rank*31+(id==="swords"?36:0);
  paintFx(family,point.x,point.y,size,a,.83,.43+rank*.07,true);
  if(rank===3)paintFx(family,area.x,area.y,size*1.17,a+.38,.56,.68,true);
}
function buffVisual(id,rank){
  const h=game.hero,family=buffFx[id],color=fxFamilies[family].color;
  paintFx(family,h.x,h.y,135+Math.min(rank,6)*12,h.a,.86,.72,true);
  effect("ward",h.x,h.y,h.a,63+Math.min(rank,6)*3,0,6,color,.63);
  sparks(h.x,h.y,color,14,156);
}
function drawTexture(family,x,y,width,height,angle,opacity){
  if(!combatTexture.complete||!combatTexture.naturalWidth||opacity<=0)return;
  const {tile}=fxFamilies[family];
  const tw=combatTexture.naturalWidth/4,th=combatTexture.naturalHeight/2,margin=tw*.018;
  ctx.save();ctx.translate(x,y);ctx.rotate(angle);
  ctx.globalCompositeOperation="screen";ctx.globalAlpha=Math.min(1,opacity);
  ctx.drawImage(combatTexture,(tile%4)*tw+margin,Math.floor(tile/4)*th+margin,tw-margin*2,th-margin*2,
    -width/2,-height/2,width,height);
  ctx.restore();
}
function drawTextures(){
  for(const v of game.textures){
    const progress=1-v.life/v.total,material=fxFamilies[v.family];
    const ease=1-(1-progress)**3,size=v.size*material.scale*(.57+ease*.56);
    const fade=Math.min(1,progress*22+.32)*(1-progress)**1.45;
    drawTexture(v.family,v.x,v.y,size,size*material.stretch,
      v.angle+(reduceMotion?0:ease*.14),v.strength*fade);
  }
}
function drawDust(){
  for(const p of game.dust){
    const fade=clamp(p.life/p.total,0,1);
    ctx.globalAlpha=fade;
    if(p.r>=2.5&&p.color!=="#142d2c"&&p.color!=="#23352f"){
      ctx.lineWidth=Math.max(.8,p.r*.71);ctx.strokeStyle=p.color;
      ctx.beginPath();ctx.moveTo(p.x,p.y);
      ctx.lineTo(p.x-p.vx*.027*fade,p.y-p.vy*.027*fade);ctx.stroke();
    }else oval(p.x,p.y,p.r,p.r*.63,p.color);
  }
  ctx.globalAlpha=1;
}
