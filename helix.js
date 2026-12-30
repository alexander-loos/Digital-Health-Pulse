// Digital Health Pulse: the 3D DNA helix on the homepage.
// Plain WebGL2, no libraries. Every atom is a small lit sphere.
// Real DNA proportions: right-handed, 10.5 base pairs per turn, 2 nm wide,
// strands offset by 135 degrees so there is a wide groove and a narrow one.
(function () {
  var S = {                        // settings that are safe to tweak
    growSeconds: 3.4,              // how long the helix takes to grow in
    turnSeconds: 13,               // one full turn once it is grown
    tilt: [-1, 1.12, -0.95],       // direction it grows: left, up, away from the viewer
    pitch: 3.6, offset: 135, pairsPerTurn: 10.5
  };
  var host = document.getElementById('helix');
  if (!host) return;
  var still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  var frozen = /[?&]helix=([\d.]+)/.exec(location.search); // ?helix=2.5 freezes the clock, for checking a frame
  var cv = document.createElement('canvas');
  var gl = cv.getContext('webgl2', { alpha: true, antialias: true, premultipliedAlpha: true, powerPreference: 'high-performance' });
  function fallback() { cv.remove(); host.classList.add('helix-static'); }
  if (!gl) { fallback(); return; }

  // ---------- Build the molecule ----------
  var seed = 7; function rnd() { seed = (seed * 16807) % 2147483647; return seed / 2147483647; }
  var LEN = 21, W = 2 * Math.PI / S.pitch, OFF = S.offset * Math.PI / 180;
  var big = [], small = [];
  // one atom: position(3) radius | outward direction(3) kind | place along strand, shade
  function atom(list, x, y, z, r, ox, oy, oz, kind, t, shade) { list.push(x, y, z, r, ox, oy, oz, kind, t, shade); }
  for (var s = 0; s < 2; s++) {
    var arc = Math.sqrt(1 + W * W), n = Math.round(LEN * arc * 66), ph = s * OFF;
    for (var i = 0; i < n; i++) {
      var z = (i + rnd()) / n * LEN, a = z * W + ph, ca = Math.cos(a), sa = Math.sin(a);
      var T = [-sa * W / arc, ca * W / arc, 1 / arc], N = [ca, sa, 0];
      var B = [T[1] * N[2] - T[2] * N[1], T[2] * N[0] - T[0] * N[2], T[0] * N[1] - T[1] * N[0]];
      var q = i * 2.39996 + rnd() * 0.9, d = 0.135 + rnd() * 0.055;
      var r = 0.066 + Math.pow(rnd(), 1.8) * 0.062;
      var o = [0, 1, 2].map(function (k) { return N[k] * Math.cos(q) + B[k] * Math.sin(q); });
      atom(big, ca + o[0] * d, sa + o[1] * d, z, r, o[0], o[1], o[2], s, z, rnd());
      big[big.length - 8] += o[2] * d;
    }
  }
  var step = S.pitch / S.pairsPerTurn;
  for (var p = 0.12; p < LEN; p += step) {
    var a1 = p * W, a2 = a1 + OFF, P = [Math.cos(a1), Math.sin(a1)], Q = [Math.cos(a2), Math.sin(a2)];
    var dx = Q[0] - P[0], dy = Q[1] - P[1], L = Math.hypot(dx, dy); dx /= L; dy /= L;
    var split = rnd() < 0.5 ? 0.57 : 0.43, m = 104, flip = rnd() < 0.5 ? 0 : 1;
    for (var j = 0; j < m; j++) {
      var u = (j + rnd() * 0.8) / m; if (Math.abs(u - split) < 0.012) continue;
      var g = j * 2.39996 + rnd(), wob = 0.052 + rnd() * 0.022;
      var ox = -dy * Math.cos(g), oy = dx * Math.cos(g), oz = Math.sin(g);
      atom(small, P[0] + dx * u * L + ox * wob * 1.35, P[1] + dy * u * L + oy * wob * 1.35, p + oz * wob,
        0.03 + rnd() * 0.024, ox, oy, oz, (u < split ? 2 : 3) + 0, p, flip ? rnd() * 0.5 : 0.5 + rnd() * 0.5);
    }
  }

  // ---------- Shaders ----------
  var COMMON = '#version 300 es\nprecision highp float;\n' +
    'uniform mat3 uR; uniform vec3 uP; uniform float uSpin, uGrow;\n' +
    'layout(location=0) in vec3 aDome; layout(location=1) in vec4 aPos; layout(location=2) in vec4 aOut; layout(location=3) in vec2 aT;\n' +
    // place an atom: it swirls in and swells as the growing tip passes it, then turns with the helix
    'float place(out vec3 c, out vec3 o){ float k=clamp((uGrow-aT.x)/1.5,0.,1.); k=k*k*(3.-2.*k);' +
    ' float a=uSpin-(1.-k)*2.2; mat2 m=mat2(cos(a),sin(a),-sin(a),cos(a)); vec3 q=aPos.xyz; q.xy=m*q.xy*mix(.25,1.,k); q.z-=(1.-k)*.7;' +
    ' o=aOut.xyz; o.xy=m*o.xy; c=uR*q+uP; o=uR*o; return aPos.w*k; }\n';
  var LIGHT = 'const vec3 KEY=vec3(-.42,.72,.55);\nvec3 toLight(vec3 p){ vec3 z=normalize(KEY),x=normalize(cross(vec3(0,1,0),z)),y=cross(z,x); return vec3(dot(p,x),dot(p,y),dot(p,z)); }\n';
  var VS = COMMON + LIGHT + 'uniform vec4 uProj; uniform vec4 uBox; uniform vec3 uBoxC;\n' +
    'out vec3 vN,vV,vO,vS; out float vT; flat out vec2 vK;\n' +
    'void main(){ vec3 c,o; float r=place(c,o); vec3 f=normalize(-c),x=normalize(cross(vec3(0,1,0),f)),y=cross(f,x);' +
    ' vec3 n=x*aDome.x+y*aDome.y+f*aDome.z; vec3 p=c+n*r; vN=n; vV=-p; vO=o; vT=aT.x; vK=vec2(aOut.w,aT.y);' +
    ' vS=(toLight(p+n*.03)-uBoxC)*uBox.xyz*.5+.5;' +
    ' gl_Position=vec4(p.x*uProj.x,p.y*uProj.y,p.z*uProj.z+uProj.w,-p.z); if(r<=.001) gl_Position=vec4(2,2,2,1); }';
  var SVS = COMMON + LIGHT + 'uniform vec4 uBox; uniform vec3 uBoxC;\n' +
    'void main(){ vec3 c,o; float r=place(c,o); vec3 f=normalize(KEY),x=normalize(cross(vec3(0,1,0),f)),y=cross(f,x);' +
    ' vec3 p=c+(x*aDome.x+y*aDome.y+f*aDome.z)*r; vec3 q=(toLight(p)-uBoxC)*uBox.xyz; gl_Position=vec4(q.xy,-q.z,1); if(r<=.001) gl_Position=vec4(2,2,2,1); }';
  var FS = '#version 300 es\nprecision highp float; precision highp sampler2DShadow;\n' + LIGHT +
    'uniform sampler2DShadow uSh; uniform float uSpin,uDark,uFar; in vec3 vN,vV,vO,vS; in float vT; flat in vec2 vK; out vec4 frag;\n' +
    'vec3 lin(vec3 c){ return c*c; }\n' +
    // the holographic ramp: only blues and purples, never a full rainbow
    'vec3 holo(float x){ x=fract(x)*4.; vec3 a=lin(vec3(.13,.27,.90)),b=lin(vec3(.26,.74,1.)),c=lin(vec3(.42,.33,.90)),d=lin(vec3(.76,.50,1.));' +
    ' float f=smoothstep(0.,1.,fract(x)); return x<1.?mix(a,b,f):x<2.?mix(b,c,f):x<3.?mix(c,d,f):mix(d,a,f); }\n' +
    // a photo studio: big softbox above, strip light at the side, deep navy cards for contrast
    'vec3 studio(vec3 r){ vec3 e=mix(lin(vec3(.10,.12,.34)),lin(vec3(.62,.68,.96)),smoothstep(-.7,.9,r.y));' +
    ' e+=vec3(4.2)*smoothstep(.80,.93,dot(r,normalize(vec3(-.45,.75,.5))));' +
    ' e+=lin(vec3(.55,.85,1.))*1.1*smoothstep(.55,.95,dot(r,normalize(vec3(.85,.1,.45)))); return e; }\n' +
    'void main(){ vec3 N=normalize(vN),V=normalize(vV),O=normalize(vO),L=normalize(KEY); float nv=max(dot(N,V),0.);' +
    ' float sh=0.; for(int i=0;i<9;i++){ vec2 o=vec2(float(i%3)-1.,float(i/3)-1.)/1024.*1.3; sh+=texture(uSh,vec3(vS.xy+o,1.-vS.z-.0025)); } sh/=9.;' +
    ' float ao=mix(.20,1.,smoothstep(-.35,.85,dot(N,O)));' +
    ' bool rung=vK.x>1.5; vec3 base;' +
    ' if(!rung){ vec3 bl=lin(vec3(.13,.27,.88)),pu=lin(vec3(.39,.29,.86)); base=mix(bl,pu,vK.x); base*=mix(.78,1.25,vK.y); }' +
    ' else base=vK.x<2.5?mix(lin(vec3(.36,.52,.95)),lin(vec3(.46,.72,.97)),vK.y):mix(lin(vec3(.52,.44,.93)),lin(vec3(.70,.58,.97)),vK.y);' +
    // color drifts along the strand and slides as the helix turns: the hologram effect
    ' float ph=vT*.24+vK.x*.5+dot(O,V)*.42+(1.-nv)*.55-uSpin*.32; vec3 film=holo(ph);' +
    ' base=mix(base,film,rung?.30:.66);' +
    ' float d=max(dot(N,L)*.8+.2,0.); vec3 amb=mix(lin(vec3(.28,.27,.66)),lin(vec3(.80,.86,1.)),N.y*.5+.5);' +
    ' vec3 col=base*(amb*.80*ao+vec3(1.75)*d*mix(.16,1.,sh)*mix(.6,1.,ao));' +
    ' vec3 R=reflect(-V,N); float fr=pow(1.-nv,4.); vec3 sp=studio(R)*mix(.35,1.,sh);' +
    ' vec3 sheen=holo(ph+.42+N.y*.22); col+=sp*mix(vec3(.16),sheen*1.2+.10,.55)*(.85+1.9*fr)*ao; col+=sheen*pow(1.-nv,2.2)*.55*ao*mix(.5,1.,sh);' +
    ' float far=smoothstep(uFar,uFar+17.,length(vV)); col=mix(col,mix(lin(vec3(.80,.84,.98)),lin(vec3(.10,.11,.18)),uDark),far*.26);' +
    ' col=col/(1.+max(max(col.r,col.g),col.b)*.16); frag=vec4(sqrt(clamp(col,0.,1.)),1.); }';
  function prog(v, f) {
    var g = gl.createProgram();
    [[gl.VERTEX_SHADER, v], [gl.FRAGMENT_SHADER, f]].forEach(function (x) { var h = gl.createShader(x[0]); gl.shaderSource(h, x[1]); gl.compileShader(h); if (!gl.getShaderParameter(h, gl.COMPILE_STATUS) && !gl.isContextLost()) console.warn('helix shader', gl.getShaderInfoLog(h)); gl.attachShader(g, h); });
    gl.linkProgram(g); if (!gl.getProgramParameter(g, gl.LINK_STATUS)) return null;
    var u = {}, c = gl.getProgramParameter(g, gl.ACTIVE_UNIFORMS); for (var i = 0; i < c; i++) { var nm = gl.getActiveUniform(g, i).name; u[nm] = gl.getUniformLocation(g, nm); }
    return { p: g, u: u };
  }
  var main, shade, sets, lite, tex, fbo, SM = 1024;
  // half a ball that always faces the viewer: looks like a full sphere for half the work
  function dome(rings, seg) {
    var v = [0, 0, 1], ix = [], r, k;
    for (r = 1; r <= rings; r++) for (k = 0; k < seg; k++) { var t = r / rings * 1.66, q = k / seg * 6.28319; v.push(Math.sin(t) * Math.cos(q), Math.sin(t) * Math.sin(q), Math.cos(t)); }
    for (k = 0; k < seg; k++) ix.push(0, 1 + k, 1 + (k + 1) % seg);
    for (r = 0; r < rings - 1; r++) for (k = 0; k < seg; k++) { var A = 1 + r * seg + k, B = 1 + r * seg + (k + 1) % seg; ix.push(A, A + seg, B, B, A + seg, B + seg); }
    return { v: new Float32Array(v), i: new Uint16Array(ix) };
  }
  function mesh(d, data) {
    var vao = gl.createVertexArray(); gl.bindVertexArray(vao);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, d.v, gl.STATIC_DRAW); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 0, 0);
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, d.i, gl.STATIC_DRAW);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(data), gl.STATIC_DRAW);
    [[1, 4, 0], [2, 4, 16], [3, 2, 32]].forEach(function (a) { gl.enableVertexAttribArray(a[0]); gl.vertexAttribPointer(a[0], a[1], gl.FLOAT, false, 40, a[2]); gl.vertexAttribDivisor(a[0], 1); });
    return { vao: vao, n: d.i.length, c: data.length / 10 };
  }
  function init() {
    main = prog(VS, FS); shade = prog(SVS, '#version 300 es\nprecision lowp float; void main(){}');
    if (!main || !shade) return false;
    sets = [mesh(dome(4, 18), big), mesh(dome(3, 10), small)]; lite = [mesh(dome(2, 7), big), mesh(dome(1, 5), small)];
    tex = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.texStorage2D(gl.TEXTURE_2D, 1, gl.DEPTH_COMPONENT24, SM, SM);
    [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE], [gl.TEXTURE_COMPARE_MODE, gl.COMPARE_REF_TO_TEXTURE], [gl.TEXTURE_COMPARE_FUNC, gl.LEQUAL]].forEach(function (a) { gl.texParameteri(gl.TEXTURE_2D, a[0], a[1]); });
    fbo = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, fbo); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, tex, 0); gl.drawBuffers([gl.NONE]);
    gl.enable(gl.DEPTH_TEST); gl.enable(gl.CULL_FACE); return true;
  }
  if (!init()) { fallback(); return; }
  host.appendChild(cv);

  // ---------- Camera and layout ----------
  function unit(v) { var l = Math.hypot(v[0], v[1], v[2]); return [v[0] / l, v[1] / l, v[2] / l]; }
  function cross(a, b) { return [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]; }
  var ax, R, P, proj, box, boxC, far, W0 = 0, H0 = 0;
  function layout() {
    W0 = host.clientWidth; H0 = host.clientHeight; if (!W0 || !H0) return;
    var dpr = Math.min(window.devicePixelRatio || 1, W0 < 500 ? 2 : 1.75); if (frozen) dpr = window.devicePixelRatio || 1;
    cv.width = Math.round(W0 * dpr); cv.height = Math.round(H0 * dpr);
    var css = getComputedStyle(host), num = function (k) { return parseFloat(css.getPropertyValue(k)); };
    var tipX = num('--tip-x'), tipY = num('--tip-y'), size = num('--tip-size'); // where the far tip sits, and its width in pixels
    var t = S.tilt; ax = unit(W0 < 700 && W0 / H0 > 1.05 ? [t[0] * 1.35, t[1], t[2]] : t);
    var x = unit(cross([0, 1, 0], ax)), y = cross(ax, x); R = [].concat(x, y, ax);
    var f = 1 / Math.tan(15 * Math.PI / 180), D = H0 * f / 2 / (size / 2.4);
    var tip = [(tipX - W0 / 2) * D / (H0 * f / 2), (H0 / 2 - tipY) * D / (H0 * f / 2), -D];
    // start the strand just past the camera frame so only what is visible gets grown
    P = [0, 1, 2].map(function (k) { return tip[k] - ax[k] * LEN; });
    var n = 1, fr = D + 6; proj = [f * H0 / W0, f, -(fr + n) / (fr - n), -2 * fr * n / (fr - n)]; far = D - 11;
    // light box around the visible stretch
    var lz = unit([-.42, .72, .55]), lx = unit(cross([0, 1, 0], lz)), ly = cross(lz, lx);
    var lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9];
    [visible(), LEN].forEach(function (q) { var c = [0, 1, 2].map(function (k) { return P[k] + ax[k] * q; }); [lx, ly, lz].forEach(function (b, k) { var v = c[0] * b[0] + c[1] * b[1] + c[2] * b[2]; lo[k] = Math.min(lo[k], v - 1.5); hi[k] = Math.max(hi[k], v + 1.5); }); });
    boxC = [0, 1, 2].map(function (k) { return (lo[k] + hi[k]) / 2; }); box = [0, 1, 2].map(function (k) { return 2 / (hi[k] - lo[k]); });
  }
  // how far back along the strand the frame edge is
  function visible() {
    var f = 1 / Math.tan(15 * Math.PI / 180);
    for (var q = LEN; q > 0; q -= 0.25) { var c = [0, 1, 2].map(function (k) { return P[k] + ax[k] * q; }); if (-c[2] < 3 || Math.abs(c[1]) * f > -c[2] + 1.6 * f || Math.abs(c[0]) * f * H0 / W0 > -c[2] + 1.6 * f * H0 / W0) return Math.max(0, q); }
    return 0;
  }
  function draw(sec) {
    if (!W0) return;
    var g = Math.min(1, sec / S.growSeconds), e = 1 - Math.pow(1 - g, 2.4), v0 = visible();
    var grow = v0 + (LEN + 1.6 - v0) * e;
    // it spins faster while growing, then eases into a slow steady turn. Negative = coils climb up and left.
    var spin = -(sec * 2 * Math.PI / S.turnSeconds + 2.6 * e);
    var dark = document.documentElement.getAttribute('data-theme') === 'dark' ? 1 : 0;
    [shade, main].forEach(function (pr, pass) {
      gl.bindFramebuffer(gl.FRAMEBUFFER, pass ? null : fbo); gl.viewport(0, 0, pass ? cv.width : SM, pass ? cv.height : SM);
      gl.clearColor(0, 0, 0, 0); gl.clear(pass ? gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT : gl.DEPTH_BUFFER_BIT);
      gl.useProgram(pr.p); var u = pr.u;
      gl.uniformMatrix3fv(u.uR, false, R); gl.uniform3fv(u.uP, P); gl.uniform1f(u.uSpin, spin); gl.uniform1f(u.uGrow, grow);
      gl.uniform4f(u.uBox, box[0], box[1], box[2], 0); gl.uniform3fv(u.uBoxC, boxC);
      if (pass) { gl.uniform4fv(u.uProj, proj); gl.uniform1f(u.uDark, dark); gl.uniform1f(u.uFar, far); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, tex); gl.uniform1i(u.uSh, 0); }
      else gl.bindTexture(gl.TEXTURE_2D, null);
      (pass ? sets : lite).forEach(function (m) { gl.bindVertexArray(m.vao); gl.drawElementsInstanced(gl.TRIANGLES, m.n, gl.UNSIGNED_SHORT, 0, m.c); });
    });
  }

  // ---------- Run: only while it is on screen ----------
  var clock = still ? S.growSeconds + 1 : 0, last = 0, on = false, raf = 0;
  if (frozen) clock = parseFloat(frozen[1]);
  function tick(t) { raf = 0; if (!on || document.hidden) return; clock += Math.min(0.05, (t - last) / 1000 || 0); last = t; draw(clock); raf = requestAnimationFrame(tick); }
  function wake() { if (still || frozen) { draw(clock); return; } if (on && !document.hidden && !raf) { last = performance.now(); raf = requestAnimationFrame(tick); } }
  layout();
  new ResizeObserver(function () { layout(); draw(clock); }).observe(host);
  new IntersectionObserver(function (en) { on = en[0].isIntersecting; wake(); }).observe(host);
  document.addEventListener('visibilitychange', wake);
  new MutationObserver(function () { if (still || frozen) draw(clock); }).observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
  cv.addEventListener('webglcontextlost', function (e) { e.preventDefault(); on = false; });
  cv.addEventListener('webglcontextrestored', function () { if (init()) { layout(); on = true; wake(); } else fallback(); });
})();
