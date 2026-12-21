'use strict';

function createEditorial(invalidate) {
  const bio = document.querySelector('.bio');
  const foam = bio.querySelector('.crest');
  const crest = foam.getContext('2d');
  const instrument = document.querySelector('.instrument');
  const items = [...instrument.querySelectorAll('img')];
  const topics = [...document.querySelectorAll('.topics details')];
  const sculpture = createSculpture(instrument,invalidate);
  const statement = document.querySelector('.statement');
  const quote = [...statement.querySelectorAll('span')];
  const pool = document.querySelector('.pool');
  const water = pool.querySelector('.water');
  const liquid = createLiquid(document.querySelector('.jewel'),invalidate);
  const guide = document.querySelector('.syllabus');
  let active = 0, turn = 0, angle = 0, lastChoice = 0, lastTime = 0;
  let w, h, sheet, wheelSize, wheelArt, guideTop, guideHeight, quoteTop, quoteHeight, contactTop;
  let painted = false;

  function select(index) {
    if (active===index) return;
    turn += .9 + .16*Math.abs(index-active);
    items[active].classList.remove('selected');
    active = index;
    items[index].classList.add('selected');
    invalidate();
  }
  topics.forEach((topic,i)=>{
    const image = items[i].cloneNode();
    image.className = 'topic-art';
    topic.querySelector('p').prepend(image);
    const summary = topic.querySelector('summary');
    // A row sliding under an idle mouse during an anchor jump isn't a hover.
    summary.addEventListener('pointermove',event=>{
      if (event.pointerType==='mouse' && (event.movementX || event.movementY)) select(i);
    });
    summary.addEventListener('focus',()=>select(i));
    topic.addEventListener('toggle',()=>{
      if (topic.open) {
        lastChoice = i;
        select(i);
      } else {
        const lastOpen = topics.findLastIndex(el => el.open);
        lastChoice = lastOpen<0 ? 0 : lastOpen;
        select(lastChoice);
      }
    });
  });
  document.querySelector('.topics').addEventListener('pointerleave',()=>select(lastChoice));

  function sizeCanvas(canvas,ctx,width,height) {
    if (!ctx) return;
    const density = Math.min(1.7,devicePixelRatio,Math.sqrt(1610000/(width*height)));
    canvas.width = Math.round(width*density);
    canvas.height = Math.round(height*density);
    ctx.setTransform(density,0,0,density,0,0);
  }
  function size(width,height) {
    w=width;
    h=height;
    sheet=Math.round(Math.min(w*.16,h*.165,170));
    foam.style.height = sheet+'px';
    sizeCanvas(foam,crest,w,sheet);
    wheelSize = instrument.offsetHeight;
    wheelArt = items.map(img=>[img.offsetWidth/wheelSize, img.offsetHeight/wheelSize]);
    guideTop = guide.getBoundingClientRect().top + scrollY;
    guideHeight = guide.offsetHeight;
    quoteTop = statement.getBoundingClientRect().top + scrollY;
    quoteHeight = statement.offsetHeight;
    contactTop = document.querySelector('#contact').getBoundingClientRect().top + scrollY;
    liquid.resize();
  }

  // The cut follows the same waterline in both the DOM silhouette and its highlights.
  function tide(travel, time, still) {
    if (still || travel<=0 || travel>=1 || !crest) {
      if (painted) {
        painted = false;
        bio.style.clipPath = '';
        crest.clearRect(0,0,w,sheet);
      }
      return;
    }
    const span = 1-ease(.53,.98,travel);
    const edge = [];
    const count = Math.ceil(w/4);
    crest.clearRect(0,0,w,sheet);
    crest.beginPath();
    for (let i=0;i<=count;++i) {
      const t = i/count;
      const a = 9*t + 1.7*travel + time*.11;
      const swell = .51+.18*Math.sin(a)+.11*Math.sin(1.58*a) + .043*Math.sin(6*a)
                  + .025*Math.cos(23*a+2*time)+.018*Math.sin(i*17.53);
      const x = Math.round(t*w), y = Math.round(sheet*swell*span);
      edge.push(x+'px '+y+'px');
      crest.lineTo(x,y);
    }
    crest.strokeStyle = '#bcdfff';
    crest.lineWidth = 2.2;
    crest.shadowBlur = 12;
    crest.shadowColor = '#81b8ff';
    crest.globalAlpha = span;
    crest.stroke();
    crest.shadowBlur = 0;
    bio.style.clipPath = 'polygon('+edge.join(',')+',100% 100%,0 100%)';
    painted = true;
  }

  function poolFrame(y,time,dt,still) {
    const focus = ease(quoteTop - h*.35, quoteTop+quoteHeight*.14, y);
    const away = ease(quoteTop + quoteHeight*.1,contactTop - h*.08,y);
    const show = ease(contactTop-h*.9,contactTop-h*.21,y);
    if (!still) {
      for (let i=0; i<quote.length; ++i) {
        const start = quoteTop-h*(.77-i*.19);
        const arrive = ease(start,start+.49*h,y);
        quote[i].style.opacity = arrive;
        quote[i].style.transform = 'translateY('+((1-arrive)*45)+'px) scale('+(1+.15*away)+')';
      }
      statement.style.opacity = 1-away;
    } else {
      statement.style.opacity = '';
      quote.forEach(line=>line.removeAttribute('style'));
    }
    water.style.opacity = .44*(1-show);
    water.style.transform = still ? '' : 'scale('+(1+(1-show)*.32+.015*focus*Math.sin(time*.49))+')';
    const live = liquid.draw(show,dt,still);
    return show<1 || live;
  }

  function draw(y,travel,time,still) {
    const dt = limit(time-lastTime,0,.05);
    lastTime = time;
    tide(travel,time,still);
    const middle = y+h>guideTop && y<guideTop+guideHeight;
    if (middle) {
      angle = still ? 0 : angle+(turn-angle)*(1-Math.exp(-5.4*dt));
      const lift = still ? 0 : Math.sin(time*1.44)*.042;
      instrument.style.setProperty('--levitate',lift*100+'%');
      sculpture(wheelSize,time,angle,still ? .5 : (y-guideTop)/h,items[active],wheelArt[active],lift);
    }
    const bottom = y+h>quoteTop;
    const closing = bottom && poolFrame(y,time,dt,still);
    return !still && (middle || closing);
  }
  return {size,draw};
}
