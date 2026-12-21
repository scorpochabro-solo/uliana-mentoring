'use strict';

const limit = (v, min = 0, max = 1) => Math.min(max, Math.max(min, v));
function ease(start, end, value) {
  const x = limit((value - start) / (end - start));
  return x*x*(3 - 2*x);
}

// Object positions are percentages in the landscape and portrait artboards.
// The remaining fields describe roll, depth, curvature and defocus of the shot.
const flight = [
  [
    ['weight', [87.3,46,28.6], [54,27,51], -8, .91, 1, 0],
    ['disc', [13,60,17], [9,40,25], -31, .75, -1, 0],
    ['rock', [18,19,6.6], [15,16,15], 40, .42, 1, .6],
    ['rock', [98,92,22], [103,46,19], 126, 1.36, -1, 5],
    ['shard', [2,31,9.5], [86,15,12], -78, .67, -1, 1],
    ['shard', [64,83,4.6], [75,42,6.8], 38, .41, 1, .2],
    ['rock', [32,78,3.8], [32,40,8.5], -84, .28, -1, 1.3],
    ['shard', [64,18,3.1], [29,10,5.7], 129, .35, 1, .7],
    ['rock', [-2,90,15], [-6,93,15], 33, 1.33, 1, 4]
  ], [
    ['fig', [16,49,26.8], [36,26,41], -12, .95, -1, 0],
    ['orange', [87,62,20], [87,36,33], 26, .8, 1, 0],
    ['cherry', [76,26,10], [72,16,17], 8, .68, 1, 0],
    ['leaf', [19,12,17], [6,14,24], 80, 1.14, 1, 2.2],
    ['leaf', [72,83,10.5], [61,39,14], -62, .55, -1, .8],
    ['cherry', [5,86,17], [2,46,19], 61, 1.37, 1, 4],
    ['leaf', [101,28,21], [104,23,23], 147, 1.16, -1, 4],
    ['orange', [41,7,5], [42,7,10], -76, .35, -1, 2.5]
  ], [
    ['orchid', [86.5,66,23.5], [76,34.2,38], 14, .92, 1, 0],
    ['silk', [3,65,35], [3,24,44], 38, .62, -1, 1.5],
    ['feather', [15,31,16], [24,31,25], 5, .76, 1, 0],
    ['petal', [72,16,6.2], [85,15,12], -107, .47, -1, .8],
    ['petal', [31,76,6.3], [40,40,10], 78, .56, -1, .2],
    ['petal', [49,13,3.7], [57,11,6], 40, .29, 1, 1],
    ['petal', [98,90,14.7], [103,82,16], 103, 1.38, 1, 5.2],
    ['feather', [64,99,19], [-7,62,12], -155, 1.2, -1, 3.8]
  ]
];

function createMotion(stage, scenes, invalidate) {
  const get = selector => stage.querySelector(selector);
  const introPhoto = get('.intro .visual');
  const introCopy = get('.intro .copy');
  const rail = get('.rail');
  const horizon = get('.horizon');
  const fallback = get('.backdrops');
  const plates = [...fallback.children];
  const renderHorizon = createHorizon(horizon, plates, invalidate);
  const layers = plates.map(image=>{
    const layer = document.createElement('div');
    image.replaceWith(layer);
    layer.append(image);
    return layer;
  });
  const air = get('.atmosphere').getContext('2d');
  const stars = get('.stardust').getContext('2d');
  const chapters = scenes.slice(1).map(scene => scene.querySelector('.chapter'));
  const flights = scenes.slice(1).map((scene, i) => {
    const group = scene.querySelector('.objects');
    const originals = Object.fromEntries([...group.children].map(node => [node.dataset.art, node]));
    const items = flight[i].map(([key, desktop, mobile, angle, depth, curl, blur], index) => {
      const img = originals[key].cloneNode();
      img.draggable = false;
      img.style.zIndex = depth > 1 ? '3' : '0';
      return {img, desktop, mobile, angle, depth, curl, blur, seed: index*2.7 + i*4};
    });
    group.replaceChildren(...items.map(item => item.img));
    return items;
  });
  let w, h, mobile, diagonal, widthFactor;
  function size(width, height, portrait) {
    w = width;
    h = height;
    mobile = portrait;
    diagonal = Math.hypot(w,h);
    widthFactor = mobile ? Math.min(w, h*.59) : Math.min(w,2.14*h);
    const density = Math.min(1.7,devicePixelRatio,Math.sqrt(1500000/(w*h)));
    for (const ctx of [air, stars]) {
      if (!ctx) continue;
      ctx.canvas.width = Math.round(w*density);
      ctx.canvas.height = Math.round(h*density);
      ctx.setTransform(density,0,0,density,0,0);
    }
    for (const group of flights) {
      for (const item of group) {
        const [x,y,width] = mobile ? item.mobile : item.desktop;
        item.x = w*x/100;
        item.y = h*y/100;
        item.img.style.width = widthFactor*width/100 + 'px';
        item.img.style.filter = item.blur ? 'blur('+item.blur*limit(w/1200,.55,1.5)+'px)' : '';
      }
    }
  }

  function fly(item, phase, time, eyeX, eyeY, still) {
    const {img, x, y, angle, depth, curl, seed} = item;
    const enter = 1-ease(.22 + depth*.09, .96, phase+1);
    const leave = ease(.015,.68 - depth*.1,phase);
    const opacity = (1-ease(.57,.98,enter)) * (1-ease(.62,.95,leave));
    if (opacity < .005) {
      img.style.visibility = 'hidden';
      return;
    }
    img.style.visibility = 'visible';
    img.style.opacity = opacity;
    const tempo = time*(.48 + depth*.21) + seed;
    const sway = still ? 0 : Math.sin(tempo);
    const pitch = still ? 0 : Math.cos(tempo*.88);
    // The projected size accelerates as a subject crosses the camera plane.
    const z = .79 * leave - 2.3*enter + sway * .018;
    const zoom = 1/(1-z);
    const dx = (x - w*.5);
    const dy = (y - h*(mobile ? .33 : .49));
    const bend = Math.sin((enter-leave)*Math.PI) * curl;
    const tx = x + dx*(zoom-1) + w*(.105*bend + depth*(eyeX*.026 + pitch*.009));
    const ty = y + dy*(zoom-1) + h*(bend*.16 + depth*(eyeY*.036 + sway*.018));
    const roll = angle + sway*5.4*curl + (enter*94 - leave*103)*curl;
    const yaw = pitch*7 + (enter*48 - leave*49)*curl;
    img.style.transform = 'translate3d('+tx+'px,'+ty+'px,0) translate(-50%,-50%) perspective('+diagonal+'px) rotateZ('+roll+'deg) rotateY('+yaw+'deg) rotateX('+(sway*4+22*bend)+'deg) scale('+zoom+')';
  }

  // CSS masks and a small luminous contour retain all three transitions
  // if the GPU is unavailable or the source folder is opened over file://.
  function cssCut(from, cut, time, x, y, drift) {
    for (let i=0; i<plates.length; ++i) {
      const incoming = i===from;
      const visible = (incoming && cut>0) || (i===from-1 && cut<1);
      const layer = layers[i];
      layer.style.opacity = visible ? '1' : '0';
      if (!visible) continue;
      const scale = (i===2 && !mobile ? 1.316 : 1.038) + .19 * Math.pow(incoming ? 1-cut : cut,2) + .09*drift;
      plates[i].style.transform = 'translate3d('+(-x*.9)+'%,'+(-y*.7)+'%,0) scale('+scale+')';
      if (!incoming || cut>=1) layer.style.clipPath = '';
    }
    if (cut<=0 || cut>=1) return;
    const edge = [];
    function point(px,py) {
      edge.push(Math.round(px)+'px '+Math.round(py)+'px');
      if (stars) stars.lineTo(px,py);
    }
    stars?.beginPath();
    if (from===1) point(-6, h+6);
    const count = from===1 ? 360 : 560;
    for (let j=0; j<=count; ++j) {
      const u = j/count;
      const a = u*2*Math.PI;
      const bump = Math.sin(4*a+time)*.015 + Math.sin(11*a-time)*.006 + Math.cos(24*a+time)*.004 +
        Math.sin(45*a)*.003 + Math.sin(193*a+time*4)*.003;
      if (from===1) {
        const swell = .074*Math.sin(u*6.6-cut*5.2) + .022*Math.sin(u*15+cut*9);
        const wave = 1.64-(u-.5)*.81+swell-1.66*cut-.36*cut**2 - .349*ease(.72,1,cut);
        point(u*(w+12)-6,h*wave+diagonal*bump);
      } else if (from===2) {
        const r = h*.35 - .08*diagonal + (Math.hypot(.63*w,1.35*h) - .35*h + .17*diagonal)*cut;
        point(w*.62+(r+diagonal*bump)*Math.cos(a),h*1.35+(r+diagonal*bump)*Math.sin(a));
      } else {
        const r = diagonal*Math.max(0,-.045+.725*cut+bump);
        point(w*.5 + r*Math.cos(a),h*(mobile ? .525 : .49)+r*Math.sin(a));
      }
    }
    if (from===1) point(w+6,h+6);
    layers[from].style.clipPath = 'polygon('+edge.join(',')+')';
    if (!stars) return;
    stars.save();
    stars.globalCompositeOperation = 'lighter';
    stars.globalAlpha = ease(0,.1,cut)*(1-ease(.81,1,cut));
    stars.lineWidth = 1.8;
    stars.shadowColor = ['#ffb35a','#ff4534','#72bbff'][from];
    stars.strokeStyle = stars.shadowColor;
    stars.shadowBlur = 14;
    stars.stroke();
    stars.shadowBlur = 4;
    stars.strokeStyle = '#fffbe6';
    stars.lineWidth = .85;
    stars.stroke();
    stars.restore();
  }

  function type(chapter, phase) {
    const rise = 1 - ease(.45,.855,phase+1);
    const away = ease(.0,.44,phase);
    const head = chapter.querySelector('h2');
    head.style.transform = 'translate3d(0,'+(rise*32 - away*20)+'vh,0) scale('+(1-.46*rise+3.1*away*away)+')';
    head.style.opacity = (1-ease(.32,.89,rise))*(1-ease(.27,.96,away));
    const fine = ease(.737,.963,phase+1) * (1-ease(.055,.25,phase));
    for (const el of chapter.children) {
      if (el===head) continue;
      el.style.opacity = fine;
      el.style.transform = 'translate3d(0,'+((1-fine)*Math.sign(-phase)*32)+'px,0)';
    }
  }
  const particles = createParticles();
  function paint(progress, travel, time, x, y, still) {
    const from = Math.min(2,Math.floor(progress));
    const p = progress - from;
    const cut = ease(.13,.825,p);
    const intro = progress < .83;
    const lit = (progress>.13 && travel<1);
    const animated = lit && !still;
    scenes.forEach((scene,i) => {
      const visible = i ? progress > i-.83 && progress < i+.72 : intro;
      scene.classList.toggle('in-view',visible);
    });
    if (progress>.005) scenes[0].classList.remove('arrive');
    if (intro) {
      const rush = ease(0,.65,p);
      const zoom = ease(.0,.42,p);
      introPhoto.style.transformOrigin = mobile ? '49% 24%' : '29% 42%';
      introPhoto.style.transform = 'scale('+(1+.78*rush)+')';
      introCopy.style.transform = 'scale('+(1+zoom*zoom*3.1)+')';
      introCopy.style.opacity = 1-ease(.17,.395,p);
      for (const child of introCopy.children) {
        if (child.tagName!=='H1') child.style.opacity = 1-ease(.04,.21,p);
      }
    }
    const gpu = lit && !still && renderHorizon(w,h,mobile,from,cut,time,x,y,travel);
    horizon.classList.toggle('lit',gpu);
    fallback.classList.toggle('lit',lit && !gpu);
    for (let i=0; i<3; ++i) {
      const phase = progress-(i+1) + (i===2 && !still ? travel*.68 : 0);
      if (phase<=-.84 || phase>.74) continue;
      type(chapters[i],phase);
      for (const item of flights[i]) fly(item,phase,time,x,y,still);
    }
    rail.style.opacity = still ? 1 : 1-ease(0,.27,travel);
    rail.inert = travel>.27;
    for (const ctx of [air,stars]) if (ctx) ctx.canvas.classList.toggle('lit',animated);
    if (animated && air && stars) {
      particles(air, stars, w, h, mobile, progress, from, cut, time, x, y, travel);
    }
    if (lit && !gpu) cssCut(from,cut,time,x,y,travel);
  }
  return {size, paint};
}

// Preserve each fleck's place in space when the visitor scrubs back and forth.
function createParticles() {
  let seed = 12;
  const rand = () => (seed = Math.imul(48271,seed) >>> 0) / 4294967296;
  const tau = Math.PI*2;
  const palette = ['#ffc17a','#ff7764','#caeaff'];
  const points = Array.from({length: 630}, () => ({
    a: rand(), b: rand(), c: rand(), d: rand(), f: rand()*tau
  }));

  function tile(color, drop) {
    const bitmap = document.createElement('canvas');
    bitmap.width = bitmap.height = 96;
    const c = bitmap.getContext('2d');
    const g = c.createRadialGradient(48,48,0,48,48,48);
    if (!drop) {
      g.addColorStop(0,'#ffffff');
      g.addColorStop(.075,'#fffcebee');
      g.addColorStop(.17,color+'9c');
      g.addColorStop(.36,color+'33');
      g.addColorStop(1,color+'00');
      c.fillStyle = g;
      c.fillRect(0,0,96,96);
    } else {
      g.addColorStop(.0,'#46001032');
      g.addColorStop(.58,'#640316a8');
      g.addColorStop(.8,'#180309b3');
      g.addColorStop(.9,'#fe302974');
      g.addColorStop(.98,'#ffb4908e');
      g.addColorStop(1,'#48111400');
      c.fillStyle = g;
      c.fillRect(0,0,96,96);
      c.fillStyle = '#fff6e8ed';
      c.beginPath();
      c.ellipse(25,21,12,5.1,-.66,0,tau);
      c.ellipse(79,61,3,5,.65,0,tau);
      c.fill();
      c.strokeStyle = '#ffaa77';
      c.lineWidth = 2.7;
      c.beginPath();
      c.arc(48,48,37,.62,1.8);
      c.stroke();
    }
    return bitmap;
  }
  const flares = palette.map(c=>tile(c,false));
  const drop = tile(palette[1],true);
  function glint(ctx, sprite, x,y,r,opacity) {
    ctx.globalAlpha = limit(opacity);
    ctx.drawImage(sprite,x-r,y-r,r*2,r*2);
  }

  function orbit(ctx, cx, cy, width, time, turn, color, alpha) {
    ctx.save();
    ctx.translate(cx,cy);
    ctx.rotate(turn);
    const radius = width*.56;
    const minor = width*(.10+.014*Math.sin(time*.32));
    const a = time*.21;
    const beam = ctx.createLinearGradient(-radius,0,radius,0);
    beam.addColorStop(0, palette[color]+'30');
    beam.addColorStop(.19, palette[color]+'b0');
    beam.addColorStop(.52, palette[color]+'0a');
    beam.addColorStop(.94, palette[color]+'b0');
    beam.addColorStop(1, palette[color]+'19');
    ctx.strokeStyle = beam;
    ctx.globalAlpha = alpha;
    ctx.lineWidth = .78;
    ctx.beginPath();
    ctx.ellipse(0,0,radius,minor,0,0,tau);
    ctx.stroke();
    for (let i=0; i<68; ++i) {
      const t = a - i*.004;
      glint(ctx, flares[color], radius*Math.cos(t), minor*Math.sin(t), i===0 ? 18 : 2, alpha*(1-i/68));
    }
    ctx.restore();
  }

  return function draw(air, stars, w, h, mobile, progress, from, cut, time, x, y, travel) {
    const unit = Math.min(w,h);
    const diag = Math.hypot(w,h);
    const active = limit(Math.round(progress),1,3);
    const phase = progress-active;
    const scale = 1/(1-.72*phase);
    const color = active-1;
    const alpha = (1-ease(.19,.5,Math.abs(phase))) * (1-ease(.05,.7,travel));
    const offsetY = h*(mobile ? .3 : .5);
    for (const ctx of [air, stars]) {
      ctx.clearRect(0,0,w,h);
      ctx.globalCompositeOperation = 'lighter';
    }
    if (alpha>.001) {
      if (color!==1) {
        const extent = (mobile ? w*1.29 : w)*scale;
        const tilt = color===2 ? .27 : -.31;
        orbit(air,w*.5 + 13*x,offsetY + 9*y,extent,time,tilt+.045*Math.sin(time*.35),color,.74*alpha);
        orbit(air,w*.5 + 9*x,offsetY + 7*y,extent*.94,time+10,tilt+.11+.032*Math.sin(time*.3),color,.34*alpha);
      }
      const count = mobile ? 124 : 212;
      for (let i=0; i<count; ++i) {
        const v = points[i];
        const level = ((v.c+time*.014+phase*.47 + 1)%1);
        const zoom = scale/(1.22-level*.83);
        const px = w*(.5+((v.a-.5)*1.78 + x*.046 + .014*Math.sin(v.f+time*.59))*zoom);
        const py = offsetY + h*((v.b-.5)*1.5+y*.048+.029*Math.cos(v.f+time*.46))*zoom;
        if (px<0 || px>w || py<0 || py>h) continue;
        const fade = alpha * ease(0,.15,level)*(1-ease(.84,1,level));
        const inCopy = mobile ? py > h*.44 : Math.abs(px/w-.5)<.242 && py>h*.31;
        const op = (.63+.36*Math.sin(v.f+time*1.66))*fade*(inCopy ? .24 : 1);
        const spec = i%17===2;
        const r = (spec ? 8.5 : 1 + v.d*3.6)*zoom*(mobile ? .77 : 1);
        const ctx = level>.74 ? stars : air;
        if (color===1 && i%4===0) {
          ctx.globalCompositeOperation = 'source-over';
          glint(ctx,drop,px,py,(v.d*8+1.5)*zoom*(mobile ? .68 : 1),fade*(inCopy ? .1 : 1));
          ctx.globalCompositeOperation = 'lighter';
        } else {
          glint(ctx,flares[color],px,py,r,op);
          if (spec) {
            glint(ctx,flares[color],px,py,r*2,op*.32);
            ctx.drawImage(flares[color],px-r*1.7,py-1,r*3.4,2);
            ctx.drawImage(flares[color],px-1,py-r,2,r*2);
          }
        }
      }
    }
    if (cut>0 && cut<1) {
      const fade = ease(0,.12,cut)*(1-ease(.76,1,cut));
      const cx = w*(.5+.075*Math.sin(from*4));
      const cy = h*(mobile ? .525 : .49);
      const size = diag*(-.045+.725*cut);
      for (let i=0;i<points.length;++i) {
        const v = points[i];
        const a = v.f + time*(.05+v.d*.08);
        const pulse = (time*.31+v.a+cut*.78)%1;
        const distance = size + (v.b-.5)*unit*.08 + pulse*pulse*v.c*unit*.32;
        let px = cx+distance*Math.cos(a);
        let py = cy+distance*Math.sin(a);
        if (from===1) {
          const u = v.d;
          const swell = .074*Math.sin(u*6.6-cut*5.2) + .022*Math.sin(u*15+cut*9);
          px = u*w;
          py = h*(1.64-(u-.5)*.81+swell-1.66*cut-.36*cut**2 - .349*ease(.72,1,cut))
            + (v.b-.5)*unit*.16 - pulse*pulse*unit*.33;
        } else if (from===2) {
          const angle = -Math.PI * (.02 + .96*v.a);
          const radius = h*.35 - .08*diag + (Math.hypot(.63*w,1.35*h) - .35*h + .17*diag)*cut;
          const front = radius + (v.b-.5)*unit*.06 + pulse*pulse*unit*.26;
          px = .62*w + front*Math.cos(angle);
          py = 1.35*h + front*Math.sin(angle);
        }
        if (px<0 || px>w || py<0 || py>h) continue;
        const r = (i%24===0?14 : 1.6+v.d*6)*(mobile ? .72:1);
        glint(stars,flares[from],px,py,r,fade*(1-pulse)*(.5+v.c));
      }
    }
  };
}
