'use strict';

// The still is also a material capture. Look up the light for the surface
// normal at each intersection, both above the water and in its reflection.
function createLiquid(layer, invalidate) {
  const canvas = layer.querySelector('canvas');
  const amber = layer.querySelector('.amber');
  const lake = layer.querySelector('.lake');
  const vertex = `
    attribute vec2 point;
    varying vec2 uv;
    void main() {
      uv=vec2(.5+point.x*.5,.5-point.y*.5);
      gl_Position=vec4(point,0.,1.);
    }
  `;
  const fragment = `
    precision highp float;
    varying vec2 uv;
    uniform sampler2D studio, pool;
    uniform vec2 fit;
    uniform vec3 body, touch;
    uniform vec4 jet;
    uniform float t, age;
    const float ratio = 1672./941.;
    const vec3 eye = vec3(0.,.216,.97639);
    const vec3 up = vec3(0.,.97639,-.216);
    const vec3 honey = vec3(1.,.51,.128);

    float sq(float x) {return x*x;}
    float bell(float x) {return exp(-x*x);}
    float join(float a, float b, float k) {
      return min(a,b) - .25/k*sq(max(0.,k-abs(a-b)));
    }

    // One connected surface for the falling volume, capillary neck and crown.
    float field(vec3 p) {
      float r=length(p.xz);
      float y=p.y-body.x;
      float sphere=length(vec2(r*body.y, y*body.z))-.126;
      float taper=.026*exp(-31.*max(p.y,0.))*smoothstep(-.05,.05,jet.x);
      float stalk=length(vec2(r,max(p.y-jet.x,0.)))-jet.y-taper;
      float tip=length(vec2(r,p.y-jet.x))-jet.y*1.55;
      float d=join(sphere,join(stalk,tip,.01),.038);
      if (jet.w>.001) {
        float a=atan(p.z,p.x);
        float teeth=.5+.5*cos(11.*a+.34*sin(5.*a));
        float crest=jet.w*(.038+.024*teeth*teeth+.013*sin(5.*a+.4)+.003*cos(16.*a));
        float radial=r-jet.z-.35*p.y;
        float wall=length(vec2(radial,max(0.,p.y-crest)))-.009*jet.w;
        d=join(d,wall,.043*jet.w);
        float flight=(age-.21)*1.32;
        float rise=.43*flight-.70*flight*flight;
        vec3 bead=vec3(.132+.155*flight,rise+.048,-.035);
        float satellites=min(length(p-bead),length(p-bead*vec3(-1.14,.81,-1.69))+.0015);
        d=min(d,satellites-.007*jet.w);
      }
      return join(d,p.y,.055);
    }

    vec3 surface(vec3 p) {
      vec2 e=vec2(.00033,0.);
      return normalize(vec3(
        field(p+e.xyy)-field(p-e.xyy),
        field(p+e.yxy)-field(p-e.yxy),
        field(p+e.yyx)-field(p-e.yyx)));
    }
    vec3 shade(vec3 n,float blur) {
      vec3 v=vec3(n.x,dot(n,up),dot(n,eye));
      float a=.12*sin(1.0472*t)+.18*(.32-body.x);
      float b=.053*sin(2.0944*t+.2);
      v.xz=mat2(cos(a),sin(a),-sin(a),cos(a))*v.xz;
      v.yz=mat2(cos(b),sin(b),-sin(b),cos(b))*v.yz;
      vec2 m=vec2(.75275,.2974)+v.xy*vec2(.0753,-.1258);
      vec3 color=texture2D(studio,m).rgb;
      if (blur>.0) {
        vec2 k=vec2(.0038,.008)*blur;
        color=(color*2.+texture2D(studio,m+k).rgb+texture2D(studio,m-k).rgb
          +texture2D(studio,m+vec2(-k.x,k.y)).rgb+texture2D(studio,m+vec2(k.x,-k.y)).rgb)/6.;
      }
      float softbox=pow(max(0.,dot(v,normalize(vec3(.402,.84,.39)))),350.);
      float fresnel=pow(1.-clamp(dot(n,eye),0.,1.),4.);
      return color+vec3(1.,.9,.7)*(.48*softbox+.2*fresnel);
    }
    vec4 trace(vec2 q,float blur) {
      float z=.38;
      vec3 origin=vec3(q.x,0.,0.)+up*q.y;
      for (int i=0;i<56;++i) {
        vec3 p=origin+eye*z;
        if (p.y<.00029 || z<-.308) break;
        float d=field(p);
        if (d<.00028) {
          vec3 n=surface(p);
          float seam=smoothstep(.0004,.0032,p.y);
          return vec4(shade(n,blur),seam);
        }
        z-=min(.16,d*.88);
      }
      return vec4(0.);
    }
    // A packet disperses radially. Its changing slope also redirects the
    // mirrored view, breaking the reflection exactly along the bright rims.
    float packet(float r,float seconds) {
      float u=r-.37*seconds;
      float width=.095+.059*seconds;
      return sin((63.-seconds*4.)*u)*bell(u/width)*smoothstep(0.,.26,seconds)
        *exp(-.51*seconds)*(1.-smoothstep(3.,4.8,seconds));
    }
    void main() {
      vec2 pivot=vec2(.75,.22);
      vec2 st=(uv-pivot)*fit+pivot;
      vec2 q=(st-vec2(.75275,.614))*vec2(ratio,-1.);
      vec2 ground=vec2(q.x,-q.y/eye.y);
      float r=length(ground);
      float local=length((st-touch.xy)*vec2(ratio,1./eye.y));
      float ripple=packet(r,age)+.63*packet(r,mod(age+5.0,6.))
        +.64*packet(local,touch.z);
      float wave=sin(73.*r-t*2.0944+.6*sin(12.*q.x-2.*r));
      float light=smoothstep(-.21,-.055,-q.y);
      float slope=(ripple+.21*wave*exp(-1.9*r))*light;
      vec2 flow=ground/max(r,.01)*vec2(.007,-.021)*slope;
      vec3 color=texture2D(pool,st+flow).rgb;
      color*=1.+.32*slope;
      float beam=.24+.76*sq(sin(13.*q.x+3.*ground.y+.35));
      float ring=sin(47.*r+5.1*sin(6.7*r+.7)-t*2.0944+2.6*slope+.4*ground.y);
      float flash=pow(max(0.,ring),22.)*.73+pow(abs(slope),3.)*2.38;
      float energy=light*beam*exp(-sq(r*1.91));
      color+=energy*flash*vec3(1.,.71,.38);
      color+=honey*((.23+.41*jet.w)*exp(-sq(r*5.7))+
        .21*bell((q.x+.02)*14.)*bell((q.y+.16)*6.));
      if (abs(q.x)<(jet.w>.001?.32:.173) && q.y<.48) {
        if (q.y<0.) {
          vec2 mirror=vec2(q.x,-q.y);
          mirror.y*=1.24;
          mirror+=flow*vec2(2.1,-1.43);
          mirror.y+=.003*sin(q.y*286.+t*2.0944)*exp(-r);
          vec4 reflected=trace(mirror,smoothstep(.01,.3,-q.y));
          float gloss=reflected.a*(.76-.12*smoothstep(.02,.36,-q.y));
          color=mix(color,reflected.rgb*vec3(1.11,.88,.61)+color*.64,gloss);
        }
        if(q.y>-.082) {
          vec4 front=trace(q,0.);
          color=mix(color,front.rgb,front.a);
        }
      }
      float glow=bell(q.x*5.7)*bell((q.y-body.x+.082)*8.);
      color+=honey*.048*glow;
      gl_FragColor=vec4(color,1.);
    }
  `;

  // Match the macro lens to the water. Keep the impact in focus and broaden
  // highlights as the rippled reflection approaches the camera.
  const lens = `
    precision highp float;
    varying vec2 uv;
    uniform sampler2D frame;
    uniform vec2 fit, pixel;
    vec3 fetchColor(vec2 p) { return texture2D(frame,vec2(p.x,1.-p.y)).rgb; }
    void main() {
      vec2 p=(uv-vec2(.75,.22))*fit+vec2(.75,.22);
      float depth=smoothstep(.618,.937,p.y);
      float radius=(.00028+depth*.0093)*(1.-smoothstep(.06,.21,abs(p.x-.75275)));
      vec2 extent=vec2(.563,1.)*radius/fit;
      vec2 blur=vec2(.38)*pixel+extent;
      vec3 color=fetchColor(uv);
      if(abs(p.x-.75275)<.21 && p.y>.10) {
        vec3 total=vec3(0.);
        vec3 highlights=vec3(0.);
        vec2 d=vec2(1.,0.);
        for(int i=0;i<12;i++){
          vec2 offset=d*sqrt((float(i)+.5)/12.);
          vec3 sampleColor=fetchColor(uv+offset*blur);
          total+=sampleColor*sampleColor;
          vec3 glow=fetchColor(uv+offset*max(blur,vec2(.005,.009)/fit));
          highlights+=max(glow-.61,vec3(0.));
          d=mat2(-.73737,.67549,-.67549,-.73737)*d;
        }
        color=sqrt(total/12.)+highlights*.020;
      }
      gl_FragColor=vec4(color,1.);
    }
  `;

  let gl, program, finish, locations, finalFit, pixel, target, colorMap;
  let started=false, ready=false;
  let width, height, sx, sy;
  let elapsed=0, tapTime=-10, tapX=0, tapY=0;

  function compile(type, source) {
    const shader=gl.createShader(type);
    gl.shaderSource(shader,source);
    gl.compileShader(shader);
    if (!gl.getShaderParameter(shader,gl.COMPILE_STATUS)) throw Error(gl.getShaderInfoLog(shader));
    return shader;
  }
  function link(source) {
    const pair=gl.createProgram();
    gl.attachShader(pair,compile(gl.VERTEX_SHADER,vertex));
    gl.attachShader(pair,compile(gl.FRAGMENT_SHADER,source));
    gl.bindAttribLocation(pair,0,'point');
    gl.linkProgram(pair);
    if (!gl.getProgramParameter(pair,gl.LINK_STATUS)) throw Error(gl.getProgramInfoLog(pair));
    return pair;
  }
  function texture(unit) {
    gl.activeTexture(gl.TEXTURE0+unit);
    const map=gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D,map);
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR);
    return map;
  }
  function init() {
    try {
      gl=canvas.getContext('webgl',{alpha:false, antialias:false, depth:false, stencil:false});
      if (!gl) return;
      program=link(fragment);
      finish=link(lens);
      gl.useProgram(program);
      const names=['fit','body','jet','touch','t','age','studio','pool'];
      locations=Object.fromEntries(names.map(name=>[name,gl.getUniformLocation(program,name)]));
      gl.bindBuffer(gl.ARRAY_BUFFER,gl.createBuffer());
      gl.bufferData(gl.ARRAY_BUFFER,new Float32Array([-1,-1,3,-1,-1,3]),gl.STATIC_DRAW);
      const point=gl.getAttribLocation(program,'point');
      gl.enableVertexAttribArray(point);
      gl.vertexAttribPointer(point,2,gl.FLOAT,false,0,0);
      [amber,lake].forEach((image,i)=>{
        texture(i);
        gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,image);
      });
      gl.uniform1i(locations.studio,0);
      gl.uniform1i(locations.pool,1);
      gl.useProgram(finish);
      gl.uniform1i(gl.getUniformLocation(finish,'frame'),2);
      finalFit=gl.getUniformLocation(finish,'fit');
      pixel=gl.getUniformLocation(finish,'pixel');
      target=gl.createFramebuffer();
      colorMap=texture(2);
      canvas.width=1;
      ready=true;
      invalidate();
    } catch (error) {
      console.warn('Using the still in the contact section',error);
    }
  }

  function resize() {
    const w=layer.offsetWidth, h=layer.offsetHeight;
    const density=Math.min(Math.max(1.35,devicePixelRatio),2,Math.sqrt(2700000/(w*h)));
    width=Math.max(1,Math.round(w*density));
    height=Math.max(1,Math.round(h*density));
    const aspect=width/height*941/1672;
    sx=Math.min(1,aspect);
    sy=Math.min(1,1/aspect);
  }
  canvas.addEventListener('webglcontextlost',event=>{
    event.preventDefault();
    canvas.classList.remove('lit');
    ready=false;
  });
  canvas.addEventListener('webglcontextrestored',init);
  layer.parentElement.addEventListener('pointerdown',event=>{
    if (!ready || event.target.closest('a,button')) return;
    const box=layer.getBoundingClientRect();
    tapX=((event.clientX-box.left)/box.width-.75)*sx+.75;
    tapY=((event.clientY-box.top)/box.height-.22)*sy+.22;
    tapTime=elapsed;
    invalidate();
  });
  function draw(show,dt,still) {
    layer.style.opacity=show;
    if (!show) { elapsed=0; tapTime=-10; return false; }
    if (!started && !still) {
      started=true;
      if (location.protocol==='file:' && !amber.src.startsWith('data:')) return;
      // Postpone the last WebGL context and texture uploads until this chapter.
      amber.loading=lake.loading='eager';
      Promise.all([amber.decode(),lake.decode()]).then(init).catch(error=>{
        console.warn('Contact image unavailable',error);
      });
    }
    if (!ready || still) {
      canvas.classList.remove('lit');
      return;
    }
    if (canvas.width!==width || canvas.height!==height) {
      canvas.width=width;
      canvas.height=height;
      gl.viewport(0,0,width,height);
      gl.bindFramebuffer(gl.FRAMEBUFFER,target);
      gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,width,height,0,gl.RGBA,gl.UNSIGNED_BYTE,null);
      gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.TEXTURE_2D,colorMap,0);
      if (gl.checkFramebufferStatus(gl.FRAMEBUFFER)!==gl.FRAMEBUFFER_COMPLETE) {
        console.warn('Using the still in the contact section because the display buffer is unavailable');
        ready=false;
        canvas.classList.remove('lit');
        return;
      }
    }
    elapsed+=dt*show;
    const t=elapsed%6, age=(t+6-2.33)%6;
    const plunge=Math.max(0,Math.min(t,6-t)-1.51);
    const y=.326+.008*Math.sin(t*Math.PI/3)-.287*plunge*plunge;
    const stretch=1+.088*plunge+.024*Math.sin(t*Math.PI);
    const out=ease(3.13,3.98,t);
    const stem=.14-.246*ease(.16,1.86,t)+.294*out-.075*ease(4.08,4.87,t)+.027*ease(4.96,6,t);
    const neck=.011+.043*out*(1-ease(3.95,4.47,t));
    const crown=ease(.01,.38,age)*(1-ease(.48,1.12,age));
    gl.bindFramebuffer(gl.FRAMEBUFFER,target);
    gl.useProgram(program);
    gl.uniform2f(locations.fit,sx,sy);
    gl.uniform3f(locations.body,y,Math.sqrt(stretch),1/stretch);
    gl.uniform4f(locations.jet,stem,neck,.094+.094*age,crown);
    gl.uniform3f(locations.touch,tapX,tapY,elapsed-tapTime);
    gl.uniform1f(locations.t,t);
    gl.uniform1f(locations.age,age);
    gl.drawArrays(gl.TRIANGLES,0,3);
    gl.bindFramebuffer(gl.FRAMEBUFFER,null);
    gl.useProgram(finish);
    gl.uniform2f(finalFit,sx,sy);
    gl.uniform2f(pixel,1/width,1/height);
    gl.drawArrays(gl.TRIANGLES,0,3);
    canvas.classList.add('lit');
    return true;
  }
  return {resize,draw};
}
