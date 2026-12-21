'use strict';

// The photographs and typography stay in the DOM. Only the landscape and
// the refracting edge between two landscapes pass through the GPU.
function createHorizon(canvas, plates, invalidate) {
  const vertex = `
    attribute vec2 point;
    varying vec2 uv;
    void main() {
      uv = vec2(0.5 + 0.5 * point.x, 0.5 - 0.5 * point.y);
      gl_Position = vec4(point, 0.0, 1.0);
    }
  `;
  const fragment = `
    precision highp float;
    varying vec2 uv;
    uniform sampler2D beforeMap, afterMap, grainMap;
    uniform vec2 size, eye;
    uniform float t, world, cut, portrait, drift;

    float noise(vec2 p) { return texture2D(grainMap, p * 0.00390625).x; }

    vec4 plate(sampler2D source, float id, vec2 st, float zoom) {
      if (id < 0.5) return vec4(0.0);
      bool lava = id < 1.5;
      bool berry = id > 1.5 && id < 2.5;
      vec2 fit = vec2(size.x / size.y * (941.0 / 1672.0), 1.0);
      fit /= max(fit.x, fit.y);
      vec2 focal = vec2(berry ? 0.51 : (lava ? .64 : mix(.74,.912,portrait)), 0.50);
      vec2 p = (st - 0.5) * fit / zoom + mix(focal, vec2(.5), fit);
      if (id > 2.5) {
        // Keep the shoreline below the flower and retain the bend of the aurora on narrow screens.
        p.y = (st.y - mix(.65,.505,portrait))*fit.y/zoom + .665;
        if (p.y>.79) p.y = .79+.206*(1.-exp(-4.85*(p.y-.79)));
      }
      p += eye * vec2(.009,.007) + vec2(.003 * sin(t*.16), .002 * cos(t*.24));
      float flash = 0.0;
      if (berry) {
        float stream = .65 * sin(11.0 * p.x + 7.0 * p.y - t * .85)
          + .35 * sin(22.0 * p.x - t * 1.2 + p.y * 12.0);
        p.xy += vec2(.003, .005) * stream;
        flash = .07 * sin(p.x*7.0 + p.y*3.1 - t*1.1);
      } else {
        float y = p.y - (lava ? .626 : .665);
        if (y > 0.0) {
          float turbulence = noise(vec2(p.x*33.0+t*.32, p.y*460.0+t*4.8))-.5;
          float ripple = sin(147.0*y - t*2.15 + p.x*15.0 + turbulence*4.6);
          p.y += y*(.009*ripple + turbulence*.026);
          p.x += turbulence*.012*smoothstep(0.0, .08, y);
          flash = .16 * ripple * smoothstep(0.0,.08,y);
        } else if (lava) {
          p.x += sin(t*.084)*.013*smoothstep(.22,.6,-y);
        } else {
          // A slow sweep of light along the curtain, fading out above the peaks.
          float sky = smoothstep(.10,.31,-y);
          float fold = sin(p.x*10.0 - t*.43 + p.y*3.0);
          float glow = sin(p.x*22.0 + p.y*4.0 - t*.78);
          p += vec2(.011*fold, .015*fold+.005*glow)*sky;
          flash = (.15*glow+.12*fold)*sky;
        }
      }
      vec3 color = texture2D(source, p).rgb * (1.0 + flash);
      vec2 center = st - vec2(.5,.57);
      float vignette = dot(center,center);
      float letters = 1.0 - smoothstep(.08,.47,length(center*vec2(1.34,.83)));
      float shade = mix(letters, smoothstep(.32,.68,st.y),portrait);
      float dim = (1.0-.54*vignette) * (1.0 - shade * mix(berry ? .71 : .60, .85, portrait));
      dim *= id > 2.5 ? .32 + .68*smoothstep(.03,.207,st.y)
                      : .69 + .31*smoothstep(.0,.215,st.y);
      dim *= 1.0 - .41*smoothstep(.74, 1.02, st.y);
      return vec4(color*dim, 1.0);
    }

    void main() {
      float leave = 1.034 + .38 * cut*cut + .09 * drift;
      float enter = 1.034 + .26 * (1.0-cut)*(1.0-cut) + .09 * drift;
      if (cut < .001) { gl_FragColor = plate(beforeMap,world,uv,leave); return; }
      if (cut > .999) { gl_FragColor = plate(afterMap,world+1.0,uv,enter); return; }

      vec2 center = vec2(.50+.075*sin(world*4.0),mix(.49,.525,portrait));
      vec2 dir = (uv-center) * size / length(size);
      float r = length(dir);
      vec2 p = dir*vec2(9.4,8.0) + vec2(6.7*world,t*.29);
      float n = .46*noise(p) + .26*noise(p*2.36+1.4) + .16*noise(p*5.66)
              + .075*noise(p*14.75) + .045*noise(p*35.2 + t*.6);
      float grit = texture2D(grainMap,gl_FragCoord.xy*.00390625).y;
      float shape = (n-.5) * .176 + (grit-.5) * .004;
      float radius = -.045 + cut * .725;
      float field = r - radius + shape * smoothstep(.0,.11,cut);
      if (world > .5 && world < 1.5) {
        // A diagonal wave runs along the line of the red silk.
        float swell = .074*sin(uv.x*6.6-cut*5.2) + .022*sin(uv.x*15.0+cut*9.0);
        field = .43*(1.46-uv.y - (uv.x-.5)*.81 + swell - (1.66*cut+.36*cut*cut-.18))
          + shape*.81;
        field -= .15*smoothstep(.72,1.0,cut);
      }
      if (world > 1.5) {
        // The cool wave rises from below the horizon.
        vec2 wave = (uv - vec2(.62,1.35))*size/length(size);
        float start = .35*size.y/length(size);
        float end = length(vec2(.63,1.35)*size)/length(size);
        field = length(wave)-mix(start-.08,end+.09,cut) + shape*.58;
      }
      float d = abs(field);
      float activity = smoothstep(.0,.10,cut)*(1.0-smoothstep(.89,1.0,cut));
      float halo = exp(-d * 48.0) * activity;
      float mist = exp(-d * 13.0) * activity;
      vec2 normal = dir/max(r,.006);
      vec2 lens = normal * (field*1.43 * halo - .009*mist) + (n-.5)*.032*mist;
      vec4 base;
      if (field > 0.0) base = plate(beforeMap,world,uv+lens,leave);
      else base = plate(afterMap,world+1.0,uv+lens,enter);
      float rim = (1.0-smoothstep(.00035,.0029,d)) * activity;
      vec3 tint = world < .5 ? vec3(1.,.63,.32) :
                  (world < 1.5 ? vec3(1.,.31,.16) : vec3(.55,.78,1.));
      float fire = texture2D(grainMap,dir*2.47 + t*.009).z;
      float spark = pow(fire,10.)*mist*(.5+1.8*grit);
      float energy = .26*mist + (.15+fire*.44)*halo + rim + spark;
      float alpha = min(1.,base.a + energy);
      vec3 glow = tint * energy + (rim*.68+spark*.8);
      gl_FragColor = vec4(min(vec3(alpha),base.rgb*(1.-rim*.66) + glow),alpha);
    }
  `;

  let gl, program, locations, textures;
  let ready = false;
  function shader(type, source) {
    const s = gl.createShader(type);
    gl.shaderSource(s, source);
    gl.compileShader(s);
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw Error(gl.getShaderInfoLog(s));
    return s;
  }
  function texture() {
    const map = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, map);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    return map;
  }
  function initialize() {
    // Browsers protect file:// images from texture readback. The self-contained
    // edition uses embedded data URLs, and the folder also has a CSS renderer.
    if (location.protocol === 'file:' && !plates[0].src.startsWith('data:')) return;
    if (!plates.every(img => img.naturalWidth)) return;
    try {
      gl = canvas.getContext('webgl', {
        alpha: true, antialias: false, depth: false, stencil: false, premultipliedAlpha: true
      });
      if (!gl) return;
      program = gl.createProgram();
      gl.attachShader(program, shader(gl.VERTEX_SHADER, vertex));
      gl.attachShader(program, shader(gl.FRAGMENT_SHADER, fragment));
      gl.linkProgram(program);
      if (!gl.getProgramParameter(program, gl.LINK_STATUS)) throw Error(gl.getProgramInfoLog(program));
      gl.useProgram(program);
      const names = ['size','eye','t','world','cut','portrait','drift','beforeMap','afterMap','grainMap'];
      locations = Object.fromEntries(names.map(name => [name, gl.getUniformLocation(program, name)]));
      gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
      gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1,-1, 3,-1, -1,3]), gl.STATIC_DRAW);
      const a = gl.getAttribLocation(program, 'point');
      gl.enableVertexAttribArray(a);
      gl.vertexAttribPointer(a, 2, gl.FLOAT, false, 0, 0);
      textures = plates.map(image => {
        const map = texture();
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, image);
        return map;
      });
      const grain = new Uint8Array(256 * 256 * 4);
      let seed = 98421;
      for (let i=0; i<grain.length; ++i) {
        seed = (Math.imul(seed,1664525) + 1013904223) >>> 0;
        grain[i] = seed >>> 24;
      }
      gl.activeTexture(gl.TEXTURE2);
      texture();
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 256, 256, 0, gl.RGBA, gl.UNSIGNED_BYTE, grain);
      gl.uniform1i(locations.beforeMap, 0);
      gl.uniform1i(locations.afterMap, 1);
      gl.uniform1i(locations.grainMap, 2);
      ready = true;
      invalidate();
    } catch (error) {
      console.warn('Landscape renderer using CSS', error);
      ready = false;
    }
  }

  canvas.addEventListener('webglcontextlost', event => {
    event.preventDefault();
    ready = false;
    invalidate();
  });
  canvas.addEventListener('webglcontextrestored', initialize);
  Promise.all(plates.map(img => img.decode())).then(initialize).catch(invalidate);
  return function draw(width, height, portrait, from, cut, time, x, y, drift) {
    if (!ready) return false;
    const density = Math.min(devicePixelRatio, 1.75, Math.sqrt(1840000 / (width*height)));
    const w = Math.round(width * density);
    const h = Math.round(height * density);
    if (canvas.width !== w || canvas.height !== h) {
      canvas.width = w;
      canvas.height = h;
    }
    gl.viewport(0,0,w,h);
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, textures[Math.max(0,from-1)]);
    gl.activeTexture(gl.TEXTURE1);
    gl.bindTexture(gl.TEXTURE_2D, textures[from]);
    gl.uniform2f(locations.size, w, h);
    gl.uniform2f(locations.eye, x, y);
    gl.uniform1f(locations.world, from);
    gl.uniform1f(locations.cut, cut);
    gl.uniform1f(locations.t, time);
    gl.uniform1f(locations.drift, drift);
    gl.uniform1f(locations.portrait, portrait ? 1 : 0);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    return true;
  };
}
