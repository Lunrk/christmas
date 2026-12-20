// ASCII Winter — a procedural 3D point field rendered as text in Canvas 2D.
const canvas = document.querySelector("#winter");
const ctx = canvas.getContext("2d", { alpha: false });
const $ = s => document.querySelector(s);
const TAU = Math.PI * 2;
const clamp = (x, a=0, b=1) => Math.min(b, Math.max(a, x));
const mix = (a,b,t) => a+(b-a)*t;
const ease = (a,b,x) => {const t=clamp((x-a)/(b-a));return t*t*(3-2*t);};
const fract = x => x-Math.floor(x);
const hash = (x,y=0,z=0) => fract(Math.sin(x*127.1+y*311.7+z*74.7+13.8)*43758.5453);
const glyphs = "vVxXwW&%G";
const needles = ['#12432c','#175d37','#1c7844','#24834b','#2d9e59','#3eb36a','#54c57c','#79d299','#a3e4b7'];
const snowInk = ['#518b7a','#75b7aa','#9fd3cb','#c9eee5','#effdf3'];
const gold = ['#b98837','#d3ac51','#f4ce79','#ffe5a4','#fff4d0'];
const treeH=500, baseR=215, DX=6, DY=8;

const media=matchMedia("(prefers-reduced-motion: reduce)");
let W=1200,H=830,S=1,dpr=1,cx=600,base=640;
let background;
let groundY=0;
let pointerX=0,pointerY=0,curX=0,curY=0;
let running=!media.matches, time=media.matches?20:0, visual=time, last=performance.now(),lastDraw=0;
let bursts=[];
let gridCols=0,gridRows=0,gridLeft=0,gridTop=0,depths,owners;
const frameRate=40;

function text(char,x,y,color,opacity=1,size=9){
  ctx.globalAlpha=clamp(opacity);ctx.fillStyle=color;
  ctx.font=size+'px "Courier New",monospace';ctx.fillText(char,x,y);
}
function glow(x,y,r,color,intensity){
  if(intensity<=.015)return;
  ctx.globalAlpha=clamp(intensity);
  const a=ctx.createRadialGradient(x,y,0,x,y,r);a.addColorStop(0,color);a.addColorStop(1,"transparent");
  ctx.fillStyle=a;ctx.fillRect(x-r,y-r,r*2,r*2);
}
function resize(){
  dpr=Math.min(devicePixelRatio||1,2);
  const rw=canvas.clientWidth,rh=canvas.clientHeight;
  S=Math.min(rh/830,rw/530);
  W=rw/S;H=rh/S;cx=W/2;
  base=H*(W<680?.66:.77);
  // Keep the entire scene, including the star and the presents, inside the viewport.
  base=clamp(base,570,H-115);
  groundY=base-90;
  canvas.width=Math.round(rw*dpr);canvas.height=Math.round(rh*dpr);
  ctx.setTransform(S*dpr,0,0,S*dpr,0,0);
  ctx.textAlign="center";ctx.textBaseline="middle";
  gridLeft=cx-250;gridTop=base-treeH-35;
  gridCols=Math.ceil(500/DX)+1;gridRows=Math.ceil(580/DY)+1;
  depths=new Float32Array(gridCols*gridRows);owners=new Int32Array(depths.length);
  makeBackground();
  paint();
}

// Fixed, softly layered terrain and distant ASCII forest.
function makeBackground(){
  background=document.createElement("canvas");
  background.width=Math.ceil(W);background.height=Math.ceil(H);
  const c=background.getContext("2d");
  let sky=c.createLinearGradient(0,0,0,H);
  sky.addColorStop(0,"#01070c");sky.addColorStop(.51,"#04151b");sky.addColorStop(.79,"#0a1c20");sky.addColorStop(1,"#02090a");
  c.fillStyle=sky;c.fillRect(0,0,W,H);
  let clearing=c.createRadialGradient(cx,base-220,20,cx,base-220,Math.max(330,W*.40));
  clearing.addColorStop(0,"#0c2627");clearing.addColorStop(.62,"#06161b");clearing.addColorStop(1,"#01070c00");
  c.fillStyle=clearing;c.fillRect(0,0,W,H);
  // Faint atmospheric ribbon, not a distracting graphic overlay.
  c.save();
  c.globalAlpha=.085;c.filter="blur(24px)";c.strokeStyle="#367d7a";c.lineWidth=28;c.beginPath();
  c.moveTo(-50,H*.19);c.bezierCurveTo(W*.24,H*.08,W*.46,H*.38,W*.66,H*.20);c.bezierCurveTo(W*.83,H*.07,W*.98,H*.30,W+50,H*.12);c.stroke();c.restore();

  c.font='7px "Courier New", monospace';c.textAlign="center";c.textBaseline="middle";
  for(let layer=0;layer<3;layer++){
    const step=[74,95,119][layer],horizon=groundY+layer*26;
    for(let i=-1;i<Math.ceil(W/step)+1;i++){
      const tx=(i+.45)*step+(hash(i,layer,4)-.5)*step*.9;
      const offset=Math.abs(tx-cx);
      // A subtle clearing directly behind the hero tree.
      const th=mix(85,226,hash(i,layer,9))*([.74,.90,1][layer])*(offset<W*.20?.61:1);
      const half=th*.25,tY=horizon-th+hash(i,layer,7)*37;
      for(let y=tY;y<horizon;y+=8){
        const p=(y-tY)/th;
        let r=half*p*(.86+.14*Math.sin(p*34));
        for(let x=tx-r;x<tx+r;x+=6){
          const n=hash(x,y,layer);
          if(n>.72||Math.abs(x-tx)>r*(.8+.2*n))continue;
          c.globalAlpha=(.38+layer*.13)*(.65+.35*n);
          c.fillStyle=layer===0?"#386772":layer===1?"#386767":"#44776a";
          c.fillText(n>.5?"v":"·",x,y);
        }
      }
    }
  }
  c.globalAlpha=1;
  // Snowfield's horizon and soft reflection beneath the tree.
  const floor=c.createLinearGradient(0,groundY,0,H);
  floor.addColorStop(0,"#06151900");floor.addColorStop(.27,"#0c2123a0");floor.addColorStop(1,"#031011");
  c.fillStyle=floor;c.fillRect(0,groundY,W,H-groundY);
  c.save();c.translate(cx,base+25);c.scale(1,.27);
  const reflect=c.createRadialGradient(0,0,15,0,0,320);
  reflect.addColorStop(0,"#af86401f");reflect.addColorStop(.45,"#607d5720");reflect.addColorStop(1,"#213a3400");
  c.fillStyle=reflect;c.fillRect(-340,-340,680,680);c.restore();
  for(let y=groundY;y<H;y+=7+Math.max(0,(y-groundY)*.014)){
    const p=(y-groundY)/(H-groundY);
    for(let x=2;x<W;x+=6+p*4){
      const n=hash(x*.13,y*.21);
      if(n>.67)continue;
      c.globalAlpha=mix(.20,.75,p)*(.43+.57*n);
      c.fillStyle=n>.48?"#b0c9bd":"#537b76";c.fillText(n>.6?"·":".",x,y);
    }
  }
  c.globalAlpha=1;
  const edge=c.createRadialGradient(cx,H*.5,Math.min(W,H)*.18,cx,H*.5,Math.max(W,H)*.65);
  edge.addColorStop(0,"transparent");edge.addColorStop(1,"#00080c88");
  c.fillStyle=edge;c.fillRect(0,0,W,H);
}

// Tree whorls. Each layer has a curved tip, an overlapping skirt, and
// individual branch lobes. Points are stored in cylindrical coordinates.
const whorls=[
  {top:0,bottom:112,r:45,branches:5},
  {top:60,bottom:186,r:77,branches:7},
  {top:125,bottom:252,r:111,branches:8},
  {top:193,bottom:320,r:144,branches:9},
  {top:259,bottom:390,r:176,branches:11},
  {top:326,bottom:455,r:198,branches:12},
  {top:385,bottom:502,r:216,branches:13}
];
const points=[];
for(let k=0;k<whorls.length;k++){
  const tier=whorls[k];
  for(let h=tier.top;h<=tier.bottom;h+=4.5){
    const p=(h-tier.top)/(tier.bottom-tier.top);
    // Broaden smoothly, curl inward at the very tips.
    const skirt=Math.pow(p,.91)*(1-.18*ease(.84,1,p));
    let r=Math.max(3,tier.r*skirt);
    const count=Math.max(10,Math.round(TAU*r/3.5));
    for(let j=0;j<count;j++){
      const a=j/count*TAU +(k*.78);
      const n=hash(j,h,k);
      const scallop=.89+.11*Math.pow(.5+.5*Math.cos(a*tier.branches+k*.93),1.6);
      const rr=r*scallop*(.93+.1*n);
      // Branch tips droop independently, creating a more organic silhouette.
      const droop=5.6*Math.sin(a*tier.branches+k)*Math.pow(p,1.8);
      const y=h+droop+(hash(j,k,h)-.5)*5;
      const snow=(p>.65&&n>.89)||((Math.cos(a*tier.branches+k)>.65)&&n>.88);
      points.push({x:Math.cos(a)*rr,z:Math.sin(a)*rr,y,
        n, snow, glyph:glyphs[Math.floor(hash(k,h,j+25)*glyphs.length)],
        birth:(1-y/treeH)*5.5+.45+hash(j,h,k)*.62});
    }
  }
}
// An inner core prevents dark gaps when branches overlap and rotate.
for(let h=10;h<treeH;h+=6){
  const r=h/treeH*baseR*.70;
  const count=Math.max(12,Math.ceil(TAU*r/4.5));
  for(let j=0;j<count;j++){
    const a=TAU*j/count,n=hash(j,h,15);
    points.push({x:Math.cos(a)*r,z:Math.sin(a)*r,y:h,n,snow:false,glyph:glyphs[Math.floor(n*glyphs.length)],birth:(1-h/treeH)*5.5+.45});
  }
}

function project(x,y,z,angle){
  const c=Math.cos(angle),s=Math.sin(angle),xx=x*c-z*s,zz=x*s+z*c;
  const perspective=1+zz/2200;
  return {x:cx+xx*perspective,y:base-treeH+y+zz*.13,z:zz};
}
function drawTree(t,clock,angle){
  const c=Math.cos(angle),s=Math.sin(angle);
  const growth=ease(.1,6.1,t);
  const trunkHeight=54*ease(.06,.92,t);
  for(let y=base+37-trunkHeight;y<base+37;y+=DY)for(let x=cx-17;x<cx+18;x+=DX){
    const n=hash(x,y);if(n<.08)continue;text(n>.5?"H":"|",x,y,["#805139","#a66e42","#d3a46a"][Math.floor(n*3)],.85);
  }
  depths.fill(-Infinity);owners.fill(-1);
  // Z-buffer at the text-cell resolution. Hidden points never draw over the front.
  for(let i=0;i<points.length;i++){
    const p=points[i];if(t<p.birth)continue;
    const rx=p.x*c-p.z*s,rz=p.x*s+p.z*c;
    const x=cx+rx*(1+rz/2200),y=base-treeH+p.y+rz*.13;
    const col=Math.round((x-gridLeft)/DX),row=Math.round((y-gridTop)/DY);
    if(col<0||row<0||col>=gridCols||row>=gridRows)continue;
    const id=row*gridCols+col;
    if(rz>depths[id]){depths[id]=rz;owners[id]=i;}
  }
  ctx.font='9px "Courier New",monospace';
  for(let id=0;id<owners.length;id++){
    if(owners[id]<0)continue;
    const p=points[owners[id]];
    const col=id%gridCols,row=(id/gridCols)|0;
    const x=gridLeft+col*DX,y=gridTop+row*DY;
    const z=depths[id],surface=clamp(.5+z/(Math.max(25,p.y*.44)*2));
    const direction=.75+.25*Math.sin((x-cx)*.013+clock*.18);
    const shade=clamp(.18+surface*.48+p.n*.34)*direction;
    const blooming=1-ease(.15,.8,t-p.birth);
    const frosted=p.snow&&t>3.1;
    const color=blooming>.25
      ? snowInk[clamp(Math.round(blooming*4),0,4)]
      : frosted?snowInk[clamp(Math.floor(p.n*4)-1,0,4)]
      : needles[clamp(Math.round(shade*(needles.length-1)),0,needles.length-1)];
    ctx.globalAlpha=blooming>.25?.92:.82+.18*p.n;ctx.fillStyle=color;
    ctx.fillText(blooming>.35?"#":frosted?"*":p.glyph,x,y);
  }
  if(growth>.99){
    glow(cx,base-160,165,"#176535",.044);
  }
}

function radiusAt(y){
  let r=0;
  for(const tier of whorls){
    if(y<tier.top||y>tier.bottom)continue;
    const p=(y-tier.top)/(tier.bottom-tier.top);
    r=Math.max(r,tier.r*Math.pow(p,.91)*(1-.18*ease(.84,1,p)));
  }
  return r;
}
function cell(p){return {x:gridLeft+Math.round((p.x-gridLeft)/DX)*DX,y:gridTop+Math.round((p.y-gridTop)/DY)*DY,z:p.z};}
function visible(p,margin=15){
  const col=Math.round((p.x-gridLeft)/DX),row=Math.round((p.y-gridTop)/DY);
  if(col<0||row<0||col>=gridCols||row>=gridRows)return false;
  return p.z>=depths[row*gridCols+col]-margin;
}

// A real helix winds around the surface of the model.
const rope=Array.from({length:760},(_,i)=>{
  const u=i/759,y=470-u*422,a=u*TAU*5.25+1.4,r=radiusAt(y)*.99+4;
  return {x:Math.cos(a)*r,z:Math.sin(a)*r,y,u,bulb:i%5===0,phase:hash(i,5)*TAU};
});
function drawGarland(t,clock,angle){
  const progress=ease(6,9.5,t),drawn=new Set();
  for(const g of rope){
    if(g.u>progress)break;
    const p=cell(project(g.x,g.y,g.z,angle));if(!visible(p,24)||p.z< -15)continue;
    const key=p.x+","+p.y;if(drawn.has(key)&&!g.bulb)continue;drawn.add(key);
    const wave=.5+.5*Math.sin(clock*2.7+g.u*53),spark=.5+.5*Math.sin(clock*3.1+g.phase);
    const power=clamp(.27+.5*wave+.23*spark);
    if(g.bulb){
      glow(p.x,p.y,25,"#ffd37b",.07+power*.22);
      glow(p.x,p.y,9,"#fff0c1",.12+power*.42);
      text(power>.65?"@":"o",p.x,p.y,power>.65?gold[4]:gold[2],.9,10);
    }else text("+",p.x,p.y,gold[1+Math.floor(wave*2)],.76+wave*.23,8);
  }
}

const ornaments=Array.from({length:70},(_,i)=>{
  const y=mix(67,475,hash(i,4)),a=hash(i,6)*TAU,r=radiusAt(y)*.98+5;
  return {x:Math.cos(a)*r,z:Math.sin(a)*r,y,phase:hash(i,2)*TAU,
    colour:i%5===0?["#79bfd1","#c8f2f5"]:i%4===0?["#ce8b35","#ffe0a2"]:["#b32e37","#ff7572"],born:mix(8.7,12.6,hash(i,10))};
});
function drawOrnaments(t,clock,angle){
  let entries=[];
  for(const o of ornaments){
    if(t<o.born)continue;
    const p=cell(project(o.x,o.y,o.z,angle));if(p.z<0||!visible(p,24))continue;
    entries.push({o,p});
  }
  entries.sort((a,b)=>a.p.z-b.p.z);
  for(const {o,p} of entries){
    const reveal=ease(o.born,o.born+.5,t),tw=.6+.4*Math.sin(clock*2.15+o.phase);
    glow(p.x,p.y,22,o.colour[1],reveal*(.055+.085*tw));
    for(let y=-1;y<=1;y++)for(let x=-1;x<=1;x++){
      const edge=Math.abs(x)+Math.abs(y);
      if(edge>1&&hash(p.x+x,p.y+y)>.65)continue;
      text(x===0&&y===0?"@":"o",p.x+x*DX,p.y+y*DY,
        x<0&&y<=0?o.colour[1]:x===0&&y===0?o.colour[1]:o.colour[0],reveal*(.85+.15*tw),9);
    }
  }
}

function inStar(x,y){
  let yes=false;const pts=[];
  for(let i=0;i<10;i++){let a=-Math.PI/2+i*Math.PI/5,r=i%2?17:40;pts.push([Math.cos(a)*r,Math.sin(a)*r]);}
  for(let i=0,j=9;i<10;j=i++){const [xi,yi]=pts[i],[xj,yj]=pts[j];if((yi>y)!==(yj>y)&&x<(xj-xi)*(y-yi)/(yj-yi)+xi)yes=!yes;}
  return yes;
}
const starCells=[];
for(let y=-40;y<=40;y+=6)for(let x=-40;x<=40;x+=6)if(inStar(x,y))starCells.push({x,y,n:hash(x,y,17)});
function drawStar(t,clock){
  if(t<12)return;
  const y=base-treeH-25,a=ease(12,13.2,t);
  const pulse=.83+.17*Math.sin(clock*1.6);
  glow(cx,y,86,"#d4a84e",a*.13*pulse);
  glow(cx,y,40,"#ffe7a4",a*.30*pulse);
  for(const p of starCells){
    const appear=ease(12+p.n*.55,12.8+p.n*.55,t);
    const tw=.70+.30*Math.sin(clock*2.5+p.n*TAU);
    const spread=(1-a)*95;
    text(p.n>.65?"@":p.n>.3?"*":"+",cx+p.x+Math.sin(p.n*TAU)*spread,y+p.y+Math.cos(p.n*TAU)*spread,"#fff0b0",appear*tw,10);
  }
  // Soft radial sparks fade away after the crown appears.
  for(let i=0;i<30;i++){
    const age=t-12.65-hash(i,12)*.36;if(age<0||age>1.8)continue;
    const a=hash(i,13)*TAU,r=age*mix(50,105,hash(i,14));
    text("*",cx+Math.cos(a)*r,y+Math.sin(a)*r,"#ffe5a0",1-age/1.8,8);
  }
}

const stars=Array.from({length:360},(_,i)=>({x:hash(i,61),y:hash(i,62),size:hash(i,63),phase:hash(i,64)*TAU}));
const flakes=Array.from({length:430},(_,i)=>({x:hash(i,71),y:hash(i,72),size:hash(i,73),speed:mix(8,41,hash(i,74)),drift:mix(7,28,hash(i,75)),phase:hash(i,76)*TAU}));
function drawSky(clock){
  const count=Math.floor(stars.length*clamp(W/1100,.54,1.3));
  for(let i=0;i<Math.min(stars.length,count);i++){
    const s=stars[i],x=s.x*W+curX*7,y=s.y*groundY*.95;
    const shimmer=.72+.28*Math.sin(clock*1.6+s.phase);
    const alpha=(.19+s.size*.7)*shimmer;
    if(s.size>.93){glow(x,y,7,"#b8e3f2",alpha*.15);text("+",x,y,"#d1e4eb",alpha,9);}
    else if(s.size>.62)text("·",x,y,"#9fbdc8",alpha,10);
    else {ctx.globalAlpha=alpha*.6;ctx.fillStyle="#a5cbce";ctx.fillRect(x,y,1,1);}
  }
  // An ASCII crescent moon in the clearing on wide screens.
  if(W>800){
    const x=cx-Math.min(W*.32,370),y=H*.16;
    glow(x,y,67,"#76bdc8",.07);
    for(let j=-31;j<=31;j+=6)for(let i=-31;i<=31;i+=6){
      if(i*i+j*j>31*31||(i-13)**2+(j+6)**2<28*28)continue;
      text(hash(i,j)>.7?"*":"+",x+i,y+j,"#b5d5d9",.40+.25*hash(i,j,7),8);
    }
  }
}
function drawSnow(clock,front){
  const num=Math.min(flakes.length,Math.round(flakes.length*clamp(W/1000,.55,1.3)));
  for(let i=0;i<num;i++){
    const f=flakes[i];if((f.size>.78)!==front)continue;
    let x=(f.x*W+Math.sin(clock*.29+f.phase)*f.drift+clock*3+W*100)%W,
    y=(f.y*H+clock*f.speed)%H;
    // Cursor parallax is deliberately gentle.
    x+=curX*(front?14:4);y+=curY*(front?8:3);
    const tw=.70+.30*Math.sin(clock*1.7+f.phase),alpha=(.18+.68*f.size)*tw;
    if(front){
      if(f.size>.94)glow(x,y,9,"#d1ebfa",.12*alpha);
      text(f.size>.91?"*":"+",x,y,"#dcebf0",alpha, f.size>.9?11:8);
    }else{
      ctx.globalAlpha=alpha*.8;ctx.fillStyle="#bbd9df";ctx.fillRect(x,y,f.size>.6?1.5:1,f.size>.6?1.5:1);
    }
  }
}

function gift(x,y,w,h,body,ribbon,fade,side=1){
  const gx=Math.floor(w/6),gy=Math.floor(h/7),depth=2;
  glow(x+w/2,y+2,41,ribbon,.105*fade);
  // A dim textile face separates each box from the foliage behind it.
  ctx.globalAlpha=fade*.88;ctx.fillStyle="#091d1e";ctx.fillRect(x-3,y-h-4,gx*6+1,gy*7+1);
  for(let col=0;col<gx;col++)for(let row=0;row<gy;row++){
    const rib=col===Math.floor(gx/2)||row===Math.floor(gy*.48);
    const edge=col===0||col===gx-1||row===0||row===gy-1;
    const px=x+col*6,py=y-h+row*7;
    text(rib?"+":edge?"#":hash(col,row)>.58?"x":"v",px,py,rib?ribbon:body,fade*(edge?.99:.91),9);
  }
  for(let col=0;col<gx;col++)for(let k=1;k<=depth;k++){
    const rib=col===Math.floor(gx/2);
    text(rib?"+":"=",x+col*6+side*k*3,y-h-k*5,rib?ribbon:body,fade*.82,9);
  }
  const edgeX=side>0?x+(gx-1)*6:x;
  for(let k=1;k<=depth;k++)for(let row=0;row<gy;row++){
    text(row===Math.floor(gy*.48)?"+":"#",edgeX+side*k*3,y-h+row*7-k*5,row===Math.floor(gy*.48)?ribbon:body,fade*.50,8);
  }
  const bowX=x+Math.floor(gx/2)*6;
  text("(",bowX-6,y-h-15,ribbon,fade,11);
  text(")",bowX+6,y-h-15,ribbon,fade,11);
  text("*",bowX,y-h-10,ribbon,fade,10);
}
function drawSnowbank(x,y,r,clock){
  for(let i=0;i<58;i++){
    const u=hash(i,x)-.5,v=hash(i,y)-.5;
    const px=x+u*r*2,py=y+v*26;
    text(i%9===0?"*":"·",px,py,"#b5d3cf",(.13+.32*hash(i,3))*(1-Math.abs(u)*1.5),9);
  }
  ctx.globalAlpha=.15;ctx.strokeStyle="#b6d5cd";ctx.lineWidth=1;
  ctx.beginPath();ctx.ellipse(x,y,r,13,0,0,Math.PI);ctx.stroke();
}
function drawGifts(t){
  const a=ease(10.3,12.2,t);if(a<=0)return;
  drawSnowbank(cx,base+109,204,t);
  // Front-row parcels, slightly asymmetrical, grounded in the clearing.
  gift(cx-163,base+89,72,48,"#ab4447","#f3c477",a,-1);
  gift(cx-97,base+102,48,35,"#247d73","#dbdfbe",ease(10.6,12.5,t),1);
  gift(cx+62,base+94,72,50,"#af8646","#f5e2a2",ease(10.8,12.7,t),1);
  gift(cx+134,base+84,43,38,"#9e454f","#efb972",ease(11.0,12.7,t),1);
  gift(cx+12,base+113,41,28,"#438c83","#f5d485",ease(11.2,12.9,t),-1);
}
function drawSnowman(t,clock){
  if(W<780)return;
  const a=ease(10.2,12.8,t),x=cx+Math.min(W*.32,355),y=base+101;
  if(a<=0)return;
  const balls=[{y:y-39,r:35},{y:y-88,r:24},{y:y-123,r:18}];
  drawSnowbank(x,y,49,clock);
  glow(x,y-48,82,"#789faf",a*.10);
  for(const b of balls){
    for(let yy=-b.r;yy<=b.r;yy+=7)for(let xx=-b.r;xx<=b.r;xx+=6){
      if(xx*xx+yy*yy>b.r*b.r)continue;
      const shade=clamp(1-Math.hypot(xx+b.r*.4,yy+b.r*.4)/(b.r*2.2));
      text(hash(xx,yy)>.7?"*":"o",x+xx,b.y+yy,shade>.65?"#c5e1df":shade>.4?"#83b1b8":"#527a83",a*(.62+shade*.34),8);
    }
  }
  for(let i=-2;i<=2;i++){text("#",x+i*6,y-142,"#334c58",a,10);text("=",x+i*8,y-138,"#6b8c91",a,9);}
  text("•",x-6,y-127,"#02070b",a,10);text("•",x+6,y-127,"#02070b",a,10);
  text(">",x+9,y-121,"#e3a15e",a,11);
  for(let i=-3;i<=3;i++)text("=",x+i*6,y-105,"#d15b5b",a,10);
  text("|",x+17,y-93,"#c75656",a,10);text("|",x+17,y-86,"#c75656",a,10);
  for(let i=0;i<3;i++)text("•",x,y-89+i*16,"#1d3641",a,10);
  for(let i=0;i<6;i++)text("/",x-24-i*5,y-84-i*5,"#916e4d",a,9);
  for(let i=0;i<6;i++)text("\\",x+24+i*5,y-84-i*5,"#916e4d",a,9);
}
function drawBursts(clock){
  bursts=bursts.filter(b=>clock-b.start<1.6);
  for(const b of bursts){
    const age=clock-b.start;
    for(let i=0;i<20;i++){
      const angle=i/20*TAU+hash(i,b.start)*.5,r=12+age*(45+hash(i,2)*65);
      text(i%3===0?"*":"+",b.x+Math.cos(angle)*r,b.y+Math.sin(angle)*r,"#ffe7a7",(1-age/1.6)*.8,9);
    }
    glow(b.x,b.y,70+age*50,"#fbd581",(1-age/1.6)*.12);
  }
}
function paint(){
  ctx.globalAlpha=1;
  ctx.drawImage(background,0,0,W,H);
  ctx.textAlign="center";ctx.textBaseline="middle";
  const angle=visual*.105+curX*.35;
  drawSky(visual);
  drawSnow(visual,false);
  drawSnowman(time,visual);
  drawTree(time,visual,angle);
  drawGarland(time,visual,angle);
  drawOrnaments(time,visual,angle);
  drawStar(time,visual);
  drawGifts(time);
  drawBursts(visual);
  drawSnow(visual,true);
  ctx.globalAlpha=1;
}
const pause='<svg viewBox="0 0 24 24" class="filled"><rect x="7" y="5" width="3" height="14" rx="1"/><rect x="14" y="5" width="3" height="14" rx="1"/></svg>';
const play='<svg viewBox="0 0 24 24" class="filled"><path d="M8 5.2v13.6L19 12z"/></svg>';
function setPlaying(value){
  running=value;$("#play").innerHTML=running?pause:play;
  $("#play").setAttribute("aria-label",running?"Pause animation":"Play animation");
  $("#play").title=running?"Pause (Space)":"Play (Space)";
}
function replay(){time=0;visual=0;bursts=[];setPlaying(true);paint();}
function fullscreen(){
  if(!document.fullscreenEnabled){$("#fullscreen").hidden=true;return;}
  if(document.fullscreenElement)document.exitFullscreen().catch(()=>{});
  else document.documentElement.requestFullscreen().catch(()=>{});
}
$("#play").addEventListener("click",()=>setPlaying(!running));
$("#replay").addEventListener("click",replay);
$("#fullscreen").addEventListener("click",fullscreen);
if(!document.fullscreenEnabled)$("#fullscreen").hidden=true;
canvas.addEventListener("pointermove",e=>{
  pointerX=(e.clientX/canvas.clientWidth-.5)*2;pointerY=(e.clientY/canvas.clientHeight-.5)*2;
});
canvas.addEventListener("pointerleave",()=>{pointerX=0;pointerY=0;});
canvas.addEventListener("pointerdown",e=>{
  if(!running)return;
  bursts.push({x:e.offsetX/S,y:e.offsetY/S,start:visual});
});
addEventListener("keydown",e=>{
  if(e.target instanceof HTMLButtonElement)return;
  if(e.code==="Space"){e.preventDefault();setPlaying(!running);}
  if(e.key.toLowerCase()==="r")replay();
  if(e.key.toLowerCase()==="f")fullscreen();
});
addEventListener("resize",resize);
media.addEventListener("change",e=>{if(e.matches){time=20;setPlaying(false);paint();}});
function frame(now){
  const dt=(now-last)/1000;last=now;
  if(running){
    time=Math.min(20,time+dt);visual+=dt;
    curX=mix(curX,pointerX,clamp(dt*2.0));curY=mix(curY,pointerY,clamp(dt*2.0));
    if(now-lastDraw>=1000/frameRate){paint();lastDraw=now;}
  }
  requestAnimationFrame(frame);
}
setPlaying(running);resize();requestAnimationFrame(frame);
