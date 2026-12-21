'use strict';

const $ = selector => document.querySelector(selector);
const header = $('.masthead');
const menu = $('.menu');
const story = $('.story');
const stage = $('.stage');
const scenes = [...document.querySelectorAll('.scene')];
const links = [...document.querySelectorAll('nav a')];
const sections = links.map(link => $(link.hash));
const reduced = matchMedia('(prefers-reduced-motion: reduce)');
const portrait = $('.bio-photo img');
const statusText = $('.sr');
const down = $('.down');
const narrow = matchMedia('(max-aspect-ratio: 9/10), (max-width: 600px) and (orientation: portrait)');
const last = scenes.length-1;
let current = -1;
let distance = 1;
let frame = 0;
let move = null;
let pauseTimer;
let pointerDown = false;
let lastY = scrollY;
let direction = 0;
let layout = true;
let viewHeight, areaHeight, scrollBounds;
let section = -1;
let time = 0;
let stamp = 0;
let eyeX = 0, eyeY = 0, pointerX = 0, pointerY = 0;
const visual = createMotion(stage, scenes, invalidate);
const editorial = createEditorial(invalidate);
document.documentElement.classList.add('enhanced');

function setMenu(open) {
  header.classList.toggle('open', open);
  document.body.classList.toggle('menu-open', open);
  menu.setAttribute('aria-expanded', String(open));
  menu.querySelector('span').textContent = open ? 'Закрыть' : 'Меню';
  $('main').inert = open;
  $('footer').inert = open;
  if (open) {
    cancelMove();
    links[0].focus({preventScroll: true});
  }
  invalidate();
}
menu.addEventListener('click', () => setMenu(!header.classList.contains('open')));
header.addEventListener('click', event => {
  if (event.target.closest('a')) setMenu(false);
});

function show(index) {
  if (current===index) return;
  const refocus = scenes[current]?.contains(document.activeElement);
  current = index;
  document.body.dataset.scene = index;
  scenes.forEach((element,i) => {
    element.classList.toggle('active', i===index);
    element.inert = i!==index;
  });
  const scene = scenes[index];
  statusText.textContent = scene.dataset.title;
  down.setAttribute('aria-label', index===last ? 'Об Ульяне' : 'Далее. '+scenes[index+1].dataset.title);
  if (refocus) scene.querySelector('a').focus({preventScroll:true});
}

function cancelMove() {
  clearTimeout(pauseTimer);
  move = null;
}

// A pause in the middle of a cut would leave all the text out of frame.
// Complete that cut only after the visitor releases the wheel or touch.
// Short scrolls at either end stay native, so small steps still accumulate.
function onScroll() {
  const y = scrollY;
  if (y!==lastY) direction = Math.sign(y-lastY);
  lastY = y;
  invalidate();
  clearTimeout(pauseTimer);
  if (move || pointerDown || reduced.matches || y<=0 || y>=last*distance) return;
  const raw = y/distance;
  const fraction = raw % 1;
  if (fraction<=.19 || fraction>=.81) return;
  pauseTimer = setTimeout(() => {
    if (pointerDown || move || header.classList.contains('open') || reduced.matches || document.hidden) return;
    if (Math.abs(scrollY-y)>1) return;
    const index = direction > 0 ? Math.ceil(raw) : Math.floor(raw);
    move = {index,from:y,target:index*distance,start:performance.now(),
      duration:440+800*Math.abs(index-raw),settling:true};
    invalidate();
  },420);
}
function go(direction) {
  const source = move?.settling ? current : (move?.index ?? current);
  cancelMove();
  const index = (source+direction+scenes.length) % scenes.length;
  const target = index*distance;
  if (reduced.matches) {
    window.scrollTo({top:target,behavior:'instant'});
    show(index);
  } else {
    move = {index, from:scrollY, target, start:performance.now(),
      duration:1120 + Math.abs(target-scrollY)/distance*360};
  }
  invalidate();
}
down.addEventListener('click', event => {
  if ((move?.index ?? current)<last) {
    event.preventDefault();
    go(1);
  } else {
    cancelMove();
  }
});
document.addEventListener('click',event => {
  const link = event.target.closest('a[href^="#"]');
  if (!link || link===down) return;
  cancelMove();
  const destination = $(link.hash);
  if (destination?.matches('details')) {
    destination.open = true;
    destination.querySelector('summary').focus({preventScroll:true});
  }
});
window.addEventListener('wheel',()=>{
  if (!move) return;
  cancelMove();
  // WebKit can update the scroll offset before it dispatches the wheel event.
  onScroll();
},{passive:true});
window.addEventListener('pointerdown', event=>{
  pointerDown = true;
  if (!event.target.closest('.rail')) cancelMove();
},{passive:true});
for (const name of ['pointerup','pointercancel','blur']) {
  window.addEventListener(name,()=>{
    if (!pointerDown) return;
    pointerDown = false;
    onScroll();
  },{passive:true});
}
document.addEventListener('keydown', event => {
  if (header.classList.contains('open')) {
    if (event.key === 'Escape') {
      setMenu(false);
      menu.focus();
    }
    return;
  }
  if (event.altKey || event.metaKey || event.ctrlKey) return;
  if (event.key === 'ArrowRight' || event.key === 'ArrowLeft') {
    if (scrollY>distance*last+1) return;
    event.preventDefault();
    go(event.key === 'ArrowRight' ? 1 : -1);
  } else if (['Tab','ArrowDown','ArrowUp','PageDown','PageUp','Home','End',' '].includes(event.key)) {
    cancelMove();
  }
});
let touch;
stage.addEventListener('touchstart', event => {
  touch = event.touches.length === 1 ? event.touches[0] : null;
}, {passive: true});
stage.addEventListener('touchend', event => {
  if (!touch || event.touches.length) return;
  const dx = touch.clientX - event.changedTouches[0].clientX;
  const dy = touch.clientY - event.changedTouches[0].clientY;
  if (Math.abs(dx) > 55 && Math.abs(dx) > 2 * Math.abs(dy)) go(Math.sign(dx));
  touch = null;
}, {passive: true});

stage.addEventListener('touchcancel', () => { touch=null; }, {passive:true});
stage.addEventListener('pointermove', event => {
  if (event.pointerType!=='mouse' || reduced.matches) return;
  pointerX = event.clientX/innerWidth*2-1;
  pointerY = event.clientY/innerHeight*2-1;
}, {passive:true});
stage.addEventListener('pointerleave', () => { pointerX=pointerY=0; });

function invalidate() {
  if (!frame && !document.hidden) frame = requestAnimationFrame(render);
}
function measure() {
  layout = true;
  invalidate();
}
function measureLayout() {
  layout = false;
  if (header.classList.contains('open') && !menu.offsetWidth) setMenu(false);
  areaHeight = stage.offsetHeight;
  viewHeight = innerHeight;
  distance = Math.max(1,(story.offsetHeight - 2*areaHeight)/last);
  scrollBounds = sections.map(el => el.getBoundingClientRect().top + scrollY);
  scrollBounds[scrollBounds.length-1] = $('.closing').getBoundingClientRect().top + scrollY;
  scrollBounds.push(document.documentElement.scrollHeight);
  visual.size(stage.offsetWidth,areaHeight,narrow.matches);
  editorial.size(stage.offsetWidth,viewHeight);
}

function render(now) {
  frame = 0;
  if (layout) measureLayout();
  const still = reduced.matches;
  const delta = limit((now-stamp)*.001,0,.052);
  stamp = now;
  time += delta;
  if (move) {
    const t = limit((now-move.start)/move.duration);
    const top = move.from+(move.target-move.from)*ease(0,1,t);
    const arrived = Math.abs(move.target-top)<1.9;
    window.scrollTo({top:arrived ? move.target : top,behavior:'instant'});
    if (arrived) cancelMove();
  }
  const y = Math.max(0,scrollY);
  const raw = limit(y/distance,0,last);
  const origin = Math.floor(raw);
  const progress = still ? Math.round(raw) : origin+limit((raw-origin-.13)/.74);
  const travel = (y-scrollBounds[1]+areaHeight)/areaHeight;
  const atBottom = scrollBounds.at(-1)-viewHeight-y<3;
  const activeSection = atBottom ? sections.length-1 : Math.max(0,scrollBounds.filter(top=>top<y+viewHeight*.33).length-1);
  if (section!==activeSection) {
    section = activeSection;
    links.forEach((link,i) => {
      if (i===section) link.setAttribute('aria-current','location');
      else link.removeAttribute('aria-current');
    });
  }
  header.classList.toggle('compact',travel>.73);
  story.classList.toggle('journey',progress>.36);
  show(Math.round(progress));
  if (travel<=1.05) {
    eyeX = still ? 0 : eyeX+(pointerX-eyeX)*(1-Math.exp(-4.2*delta));
    eyeY = still ? 0 : eyeY+(pointerY-eyeY)*(1-Math.exp(-4.2*delta));
    visual.paint(progress,limit(travel),still?0:time,eyeX,eyeY,still);
  }
  portrait.style.setProperty('--portrait',still ? 1 : 1+limit(travel,0,2)*.08);
  const animating = !still && progress>.12 && travel<1;
  const journal = editorial.draw(y,travel,still?0:time,still);
  if (move || ((animating || journal) && !header.classList.contains('open'))) invalidate();
}

if (location.hash) {
  const item = document.getElementById(location.hash.slice(1));
  if (item?.matches('details')) item.open = true;
}
if (!scrollY && !location.hash) scenes[0].classList.add('arrive');
show(0);
measure();
window.addEventListener('resize',measure);
window.addEventListener('pageshow',measure);
window.addEventListener('scroll',onScroll,{passive:true});
document.addEventListener('visibilitychange',invalidate);
document.addEventListener('toggle',measure,true);
document.fonts.ready.then(measure);
reduced.addEventListener('change',()=> {cancelMove();measure();});
if ('ResizeObserver' in window) {
  const observer = new ResizeObserver(measure);
  sections.slice(1).forEach(el => observer.observe(el));
}
if ('IntersectionObserver' in window) {
  const observer = new IntersectionObserver(entries => {
    entries.forEach(entry => {
      if (!entry.isIntersecting) return;
      entry.target.classList.remove('pending');
      observer.unobserve(entry.target);
    });
  }, {rootMargin: '0px 0px -5%'});
  document.querySelectorAll('.reveal').forEach(element => {
    element.classList.add('pending');
    observer.observe(element);
  });
}
