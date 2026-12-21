'use strict';

// Three concentric rings of bevelled metal. The normals, reflected softboxes
// and occlusion are calculated in view space, independently of the still lifes.
function createSculpture(parent, invalidate) {
  const canvas = parent.querySelector('canvas');
  let gl, program, pose, form, light, cutout;
  const masks = new Map();
  const vertex = `
    attribute vec2 theta;
    uniform vec3 spin;
    uniform vec3 ring;
    varying vec3 normal, position;
    varying vec2 band;
    mat2 rotation(float a) { return mat2(cos(a),sin(a),-sin(a),cos(a)); }
    vec3 rotate(vec3 p) {
      p.xy = rotation(spin.x)*p.xy;
      p.xz = rotation(spin.y)*p.xz;
      p.xy = rotation(spin.z)*p.xy;
      return p;
    }
    void main() {
      vec3 dir = vec3(cos(theta.x),sin(theta.x),0.);
      vec3 n = cos(theta.y)*dir + vec3(0.,0.,sin(theta.y));
      float rib = .00055*cos(24.*theta.x);
      position = rotate(dir*(ring.x+rib) + n*vec3(ring.y,ring.y,ring.z));
      normal = rotate(n/vec3(ring.y,ring.y,ring.z));
      band = theta;
      float w = 1.-position.z*.16;
      gl_Position = vec4(position.xy, -position.z*.63, w);
    }
  `;
  const fragment = `
    precision highp float;
    varying vec3 normal, position;
    varying vec2 band;
    uniform vec3 studio;
    uniform sampler2D silhouette;
    uniform vec4 art;
    float strip(float v, float width, float feather) {
      return 1.-smoothstep(width,width+feather,abs(v));
    }
    void main() {
      // Only a far arc can be hidden behind the selected object.
      if (position.z < 0. && art.x > 0.) {
        vec2 st = gl_FragCoord.xy / art.w - .5;
        st.y = -st.y - art.z;
        st = mat2(.994522,.104528,-.104528,.994522)*st;
        st = st/art.xy + .5;
        if (all(greaterThan(st,vec2(0.))) && all(lessThan(st,vec2(1.))) &&
            texture2D(silhouette,st).a > .46) discard;
      }
      vec3 n = normalize(normal);
      vec3 view = normalize(vec3(0.,0.,6.25)-position);
      vec3 r = reflect(-view,n);
      float env = .045 + .17*smoothstep(-.4,.85,r.y);
      env += 1.57 * strip(r.y-.52+.2*r.x,.12,.19);
      env += 1.35 * strip(r.x+.68,.019,.08) * smoothstep(-1.,0.,r.z);
      env += .58 * strip(r.y+.65,.12,.14);
      env += 1.84 * strip(r.x-.15-.36*r.z,.05,.12) * smoothstep(-.5,1.,r.y);
      env += 1.72 * strip(r.y+.22-.14*r.x,.014,.028);
      float fresnel = pow(1.-max(0.,dot(n,view)), 3.);
      float spark = pow(max(0.,dot(r,normalize(vec3(.45,.7,.54)))),90.);
      float grain = cos(band.y*57.0)*.011 + cos(band.x*90.)*.014;
      vec3 base = mix(vec3(1.,.61,.29), vec3(.97,.84,.64), studio.y);
      vec3 color = base*(env + .16*fresnel + grain) + vec3(1.,.89,.71)*spark*2.7;
      float etch = strip(cos(band.y)-.42,.032,.023);
      color *= mix(1.,.32,etch*studio.z);
      color += .047*base;
      gl_FragColor = vec4(color*studio.x,1.);
    }
  `;
  const major = 164, minor = 24;
  function shader(type, source) {
    const obj = gl.createShader(type);
    gl.shaderSource(obj, source);
    gl.compileShader(obj);
    if (!gl.getShaderParameter(obj, gl.COMPILE_STATUS)) throw Error(gl.getShaderInfoLog(obj));
    return obj;
  }
  function setup() {
    gl = canvas.getContext('webgl', {alpha:true, depth:true, antialias:true});
    if (!gl) return;
    try {
      program = gl.createProgram();
      gl.attachShader(program,shader(gl.VERTEX_SHADER,vertex));
      gl.attachShader(program,shader(gl.FRAGMENT_SHADER,fragment));
      gl.linkProgram(program);
      if (!gl.getProgramParameter(program,gl.LINK_STATUS)) throw Error(gl.getProgramInfoLog(program));
      gl.useProgram(program);
      const uv = [], faces = [];
      for (let i=0; i<=major; ++i) {
        for (let j=0; j<=minor; ++j) {
          uv.push(i*2*Math.PI/major,j*2*Math.PI/minor);
          if (i===major || j===minor) continue;
          const index = i*(minor+1)+j;
          const next = index+minor+1;
          faces.push(index,next,index+1,next,next+1,index+1);
        }
      }
      gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
      gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(uv),gl.STATIC_DRAW);
      gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,gl.createBuffer());
      gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,new Uint16Array(faces),gl.STATIC_DRAW);
      const loc = gl.getAttribLocation(program,'theta');
      gl.enableVertexAttribArray(loc);
      gl.vertexAttribPointer(loc,2,gl.FLOAT,false,0,0);
      form = gl.getUniformLocation(program,'ring');
      pose = gl.getUniformLocation(program,'spin');
      light = gl.getUniformLocation(program,'studio');
      cutout = gl.getUniformLocation(program,'art');
      masks.clear();
      gl.bindTexture(gl.TEXTURE_2D,gl.createTexture());
      gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,1,1,0,gl.RGBA,gl.UNSIGNED_BYTE,new Uint8Array(4));
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
      gl.enable(gl.DEPTH_TEST);
      gl.enable(gl.CULL_FACE);
      gl.clearColor(0,0,0,0);
      parent.classList.add('spinning');
    } catch (error) {
      console.warn('Using still artwork', error);
      program = null;
    }
  }
  function ring(radius, width, thick, tilt, roll, angle, brightness, alloy, engraved) {
    gl.uniform3f(form,radius,width,thick);
    gl.uniform3f(pose,angle,tilt,roll);
    gl.uniform3f(light,brightness,alloy,engraved);
    gl.drawElements(gl.TRIANGLES,major*minor*6,gl.UNSIGNED_SHORT,0);
  }
  canvas.addEventListener('webglcontextlost',event=>{
    event.preventDefault();
    program = null;
    parent.classList.remove('spinning');
  });
  canvas.addEventListener('webglcontextrestored',()=>{setup(); invalidate();});
  function mask(img,width,height,offset,size) {
    if (!img.naturalWidth || (location.protocol==='file:' && !img.src.startsWith('data:'))) {
      gl.uniform4f(cutout,0,0,0,size);
      return;
    }
    if (!masks.has(img)) {
      const map = gl.createTexture();
      gl.bindTexture(gl.TEXTURE_2D,map);
      gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR);
      gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,img);
      masks.set(img,map);
    }
    gl.bindTexture(gl.TEXTURE_2D,masks.get(img));
    const ratio = Math.min(width/img.naturalWidth,height/img.naturalHeight);
    gl.uniform4f(cutout,img.naturalWidth*ratio,img.naturalHeight*ratio,height*offset,size);
  }
  let tried = false;
  return function draw(width, time, turn, scroll, image, box, offset) {
    if (!tried) { setup(); tried = true; }
    if (!program) return;
    const size = Math.round(Math.min(width*devicePixelRatio,1152));
    if (canvas.width!==size || canvas.height!==size) {
      canvas.width = canvas.height = size;
      gl.viewport(0,0,size,size);
    }
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    mask(image,box[0],box[1],offset,size);
    const a = .16*time + .36*turn + scroll*.91;
    const tilt = .72 + .34*Math.sin(a);
    const roll = .61 - a*.42;
    ring(.926,.009,.018, tilt,roll,a,.85,.82,0);
    ring(.869,.031,.023, tilt,roll,a,1.,.22,1);
    ring(.808,.005,.009, tilt,roll,a,.72,.95,0);
    ring(.742,.016,.028, .91+.39*Math.sin(a*1.84), .74+a*1.32,a,1.,.55,0);
    ring(.645,.007,.012, .4+.31*Math.cos(a*1.9), a*1.76-.4,a,.82,.16,0);
  };
}
