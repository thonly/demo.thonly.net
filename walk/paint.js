// The painted look, matched to the approved drawing (P1). No 2D canvas (it speckled on a real iPhone), no lights,
// shadows or post-processing: each surface paints itself from one shared noise texture fixed to the world.
import * as THREE from "../vendor/three-0.184.0/three.module.min.js";

export const C = { horizon: 0x3b4f86, mud: 0x4b3540, mudLight: 0x7a5a52, wood: 0x8a5f43, woodDark: 0x3b2a2c, roof: 0x7c4a3a, ridge: 0xb27a52,
    lamp: 0xffd48a, jar: 0xa4553a, pink: 0xf4aecb, pinkDeep: 0xe78fb5, pinkPale: 0xffd3e4, heart: 0xffd97a, pad: 0x1f6f66,
    trunk: 0x6d4633, paper: 0xf5ead0, ink: 0x7a5b30, blue: 0x3f7fbf, white: 0xfffdf6, fish: 0x7fd0c6, silhouette: 0x0a1030,
    hallBase: 0x2a2350, hallRoof: 0x3b2a5e, hallRoofTop: 0x4a3568, gold: 0xc99a5b, moon: 0xfbf3d2 };
export const MOON = new THREE.Vector3(.2, .34, -.92).normalize();

/** A hex color as the raw numbers the screen shows (the shaders here write screen color directly). */
const rgb = hex => new THREE.Vector3((hex >> 16 & 255) / 255, (hex >> 8 & 255) / 255, (hex & 255) / 255);
const raw = hex => new THREE.Color().setHex(hex, THREE.LinearSRGBColorSpace);

export function random(seed) { let s = seed % 2147483647 || 1; return () => (s = (s * 16807) % 2147483647) / 2147483647; }

// ------------------------------------------------------------ textures from numbers
export function dataTexture(data, w, h, repeat) {
    const t = new THREE.DataTexture(data, w, h);
    t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true;
    if (repeat) t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.needsUpdate = true;
    return t;
}
/** Value noise that tiles: `cells` lattice squares across the unit square. */
export function lattice(cells, seed) {
    const r = random(seed), v = Array.from({ length: cells * cells }, r), at = (x, y) => v[((y % cells + cells) % cells) * cells + (x % cells + cells) % cells];
    return (x, y) => {
        const gx = x * cells, gy = y * cells, ix = Math.floor(gx), iy = Math.floor(gy), fx = gx - ix, fy = gy - iy;
        const u = fx * fx * (3 - 2 * fx), w = fy * fy * (3 - 2 * fy);
        return (at(ix, iy) * (1 - u) + at(ix + 1, iy) * u) * (1 - w) + (at(ix, iy + 1) * (1 - u) + at(ix + 1, iy + 1) * u) * w;
    };
}
function noiseTexture(size = 256) {
    const layers = [[lattice(8, 11), lattice(16, 12)], [lattice(8, 21), lattice(32, 22)], [lattice(32, 31), lattice(64, 32)], [lattice(64, 41), lattice(128, 42)]];
    const data = new Uint8Array(size * size * 4);
    for (let y = 0; y < size; y++) for (let x = 0; x < size; x++)
        layers.forEach(([a, b], k) => { data[(y * size + x) * 4 + k] = Math.round(255 * (a(x / size, y / size) * .68 + b(x / size, y / size) * .32)); });
    return dataTexture(data, size, size, true);
}
export function softTexture(alpha, size = 64) {
    const data = new Uint8Array(size * size * 4).fill(255);
    for (let y = 0; y < size; y++) for (let x = 0; x < size; x++)
        data[(y * size + x) * 4 + 3] = Math.round(255 * alpha(Math.hypot(x + .5 - size / 2, y + .5 - size / 2) / (size / 2)));
    return dataTexture(data, size, size);
}
export const glowAlpha = r => r < .35 ? 1 - r / .35 * .65 : Math.max(0, .35 * (1 - (r - .35) / .65));
/** One leaf-shaped brush mark with a ragged edge. */
function leafTexture() {
    const w = 64, h = 32, n = lattice(12, 77), data = new Uint8Array(w * h * 4).fill(255);
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
        const u = (x + .5) / w * 2 - 1, v = (y + .5) / h * 2 - 1, edge = .92 - u * u + (n(x / w, y / h) - .5) * .5;
        data[(y * w + x) * 4 + 3] = Math.abs(v) < edge ? 255 : 0;
    }
    return dataTexture(data, w, h);
}
function moonTexture(size = 128) {
    const data = new Uint8Array(size * size * 4), cream = [251, 243, 210], spot = [226, 214, 172];
    const spots = [[-.3, -.2, .22, .19], [.25, .3, .16, .14], [.12, -.42, .09, .08]];
    for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
        const u = (x + .5) / size * 2 - 1, v = 1 - (y + .5) / size * 2, i = (y * size + x) * 4;
        let k = 0;
        for (const [sx, sy, rx, ry] of spots) k = Math.max(k, Math.min(1, Math.max(0, (1 - Math.hypot((u - sx) / rx, (v + sy) / ry)) * 3)));
        cream.forEach((c, j) => { data[i + j] = Math.round(c + (spot[j] - c) * k * .8); });
        data[i + 3] = Math.round(255 * Math.max(0, Math.min(1, (.95 - Math.hypot(u, v)) * size / 4)));
    }
    const t = dataTexture(data, size, size); t.colorSpace = THREE.SRGBColorSpace; return t;
}

// ------------------------------------------------------------ shared by every surface
export const U = {
    noise: { value: null }, t: { value: 0 }, moonDir: { value: MOON }, horizon: { value: rgb(C.horizon) },
    lamp: { value: new THREE.Vector3(0, 2.6, -38) }, lantern: { value: new THREE.Vector3() }, lanternGlow: { value: 1 },
};
const DITHER = "c += (fract(sin(dot(gl_FragCoord.xy, vec2(12.9898,78.233)))*43758.5453)-.5)/255.;";

const VERTEX = `
    varying vec3 vW, vN, vC; varying vec2 vUv; varying float vEdge;
    #ifdef GROUND
    attribute float edge;
    #endif
    void main() {
        vec4 p = vec4(position, 1.); vec3 n = normal; vC = vec3(1.); vEdge = 0.;
        #ifdef USE_INSTANCING
        p = instanceMatrix * p; n = mat3(instanceMatrix) * n;
        #endif
        #ifdef USE_INSTANCING_COLOR
        vC = instanceColor;
        #endif
        #ifdef GROUND
        vEdge = edge;
        #endif
        vec4 w = modelMatrix * p; vW = w.xyz; vN = normalize(mat3(modelMatrix) * n); vUv = uv;
        gl_Position = projectionMatrix * viewMatrix * w;
    }`;
const FRAGMENT = `
    uniform sampler2D noise; uniform vec3 base, tint, moonDir, horizon, lamp, lantern; uniform float tintAmt, scale, emit, lanternGlow;
    #ifdef LEAF
    uniform sampler2D leaf;
    #endif
    #ifdef MAP
    uniform sampler2D map;
    #endif
    varying vec3 vW, vN, vC; varying vec2 vUv; varying float vEdge;
    float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
    void main() {
        #ifdef LEAF
        if (texture2D(leaf, vUv).a < .5) discard;
        #endif
        vec3 n = normalize(vN); if (!gl_FrontFacing) n = -n;
        vec2 q = vec2(vW.x + vW.z * .62, vW.y * 1.9 + vW.z * .37 + vW.x * .11) * scale;
        float stroke = texture2D(noise, q * vec2(.09, .52)).r;
        float patchy = texture2D(noise, (vW.xz + vW.y) * .061 * scale).g;
        float fine = texture2D(noise, q * .55).b;
        vec3 c = mix(base * vC, tint, smoothstep(.48, .72, patchy) * tintAmt);
        #ifdef MAP
        c = texture2D(map, vUv).rgb;
        #endif
        float painted = 1. + (stroke - .5) * .42 + (fine - .5) * .14;
        float lit = dot(n, moonDir) + (stroke - .5) * .8;
        painted *= mix(.8, 1.13, smoothstep(-.05, .45, lit));
        c *= mix(painted, 1., emit);
        #ifdef THATCH
        float straw = texture2D(noise, vec2(vUv.x * .61, vUv.y * .07)).a;
        c *= 1. + (straw - .5) * .75;
        c *= 1. - .2 * step(fract(vUv.y * 4. + stroke * .5), .14);
        if (!gl_FrontFacing) c *= .62;
        #endif
        #ifdef GROUND
        vec2 g = vW.xz * 3.3; g.x += hash(vec2(floor(g.y), 3.)) * 7.;
        vec2 id = floor(g), f = fract(g) - .5;
        float pick = hash(id), stone = 1. - smoothstep(.8, 1.1, length(f / vec2(.3 + .14 * hash(id + 1.), .17 + .08 * hash(id + 2.))));
        vec3 pebble = pick < .08 ? vec3(.416,.294,.298) : pick < .16 ? vec3(.227,.161,.204) : vec3(.541,.416,.333);
        c = mix(c, pebble, stone * step(pick, .22) * .75);
        c = mix(c, vec3(.478,.353,.322), (1. - smoothstep(.05, .2, vEdge + (stroke - .5) * .12)) * .8);
        #endif
        #ifdef PAD
        float r = length(vUv - .5) * 2.;
        c = mix(c, c * 1.35 + .02, smoothstep(.7, .95, r));
        c *= 1. - .16 * step(.86, fract(atan(vUv.y - .5, vUv.x - .5) * 1.75 + .1)) * step(.15, r);
        #endif
        vec3 d = lamp - vW; float dl = length(d);
        c += vec3(1., .7, .34) * smoothstep(7.5, .5, dl) * (.3 + .7 * max(dot(n, d / dl), 0.)) * .34 * (c + .22) * (1. - emit);
        float near = length(lantern - vW);
        c += vec3(1., .72, .4) * smoothstep(3.6, .4, near) * .085 * lanternGlow * (1. - emit);
        float fog = 1. - exp(-pow(length(vW - cameraPosition) * .0098, 2.));
        c = mix(c, horizon, fog * (1. - emit * .75));
        ${DITHER}
        gl_FragColor = vec4(c, 1.);
    }`;

const cache = new Map();
/** A painted surface of one color. `define` adds a surface's own texture: THATCH, GROUND, PAD, LEAF. */
export function paint(hex, { tint = hex, tintAmt = 0, scale = 1, emit = 0, define = "", map = null, side = THREE.FrontSide } = {}) {
    if (map) define = "MAP";
    const key = [hex, tint, tintAmt, scale, emit, define, side, map?.uuid].join();
    if (!cache.has(key)) {
        const m = new THREE.ShaderMaterial({ vertexShader: VERTEX, fragmentShader: FRAGMENT, side, defines: define ? { [define]: "" } : {},
            uniforms: { ...U, base: { value: rgb(hex) }, tint: { value: rgb(tint) }, tintAmt: { value: tintAmt }, scale: { value: scale }, emit: { value: emit }, ...(map ? { map: { value: map } } : {}) } });
        cache.set(key, m);
    }
    return cache.get(key);
}

// ------------------------------------------------------------ small geometry helpers
export function mesh(geo, material, x = 0, y = 0, z = 0, parent) {
    const m = new THREE.Mesh(geo, material); m.position.set(x, y, z); parent?.add(m); return m;
}
export const box = (w, h, d) => new THREE.BoxGeometry(w, h, d);
export const cyl = (a, b, h, n = 8, hs = 1) => new THREE.CylinderGeometry(a, b, h, n, hs);
export const at = (x, y, z, rx = 0, ry = 0, rz = 0, sx = 1, sy = 1, sz = 1) =>
    new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz)), new THREE.Vector3(sx, sy, sz));
/** Many parts of one color as one draw. */
export function merge(parts) {
    const pos = [], nor = [], uv = [];
    for (const [geo, matrix] of parts) {
        const g = geo.index ? geo.toNonIndexed() : geo.clone();
        if (matrix) g.applyMatrix4(matrix);
        pos.push(...g.attributes.position.array); nor.push(...g.attributes.normal.array);
        uv.push(...(g.attributes.uv ? g.attributes.uv.array : new Float32Array(g.attributes.position.count * 2)));
        g.dispose();
    }
    const out = new THREE.BufferGeometry();
    out.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
    out.setAttribute("normal", new THREE.Float32BufferAttribute(nor, 3));
    out.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
    return out;
}
/** Move each vertex a little, the same way for vertices in the same place, so seams stay closed. */
export function wobble(geo, amount, seed = 1) {
    const n = lattice(32, 90 + seed), p = geo.attributes.position;
    for (let i = 0; i < p.count; i++) {
        const x = p.getX(i), y = p.getY(i), z = p.getZ(i);
        p.setXYZ(i, x + (n(x * .31 + y * .17, z * .29) - .5) * amount * 2, y + (n(z * .27, x * .33 + .5) - .5) * amount, z + (n(y * .37, x * .19 + z * .13) - .5) * amount * 2);
    }
    geo.computeVertexNormals();
    return geo;
}
export function instances(parent, geo, material, list) {
    const m = new THREE.InstancedMesh(geo, material, list.length);
    list.forEach(([matrix, color], i) => { m.setMatrixAt(i, matrix); if (color !== undefined) m.setColorAt(i, raw(color)); });
    parent.add(m);
    return m;
}

// ------------------------------------------------------------ the sky
const SKY = `
    uniform sampler2D noise; uniform vec3 horizon; varying vec3 vD;
    float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
    vec4 dabs(vec2 g, float round, float density) {          // soft horizontal brush marks that meet seamlessly around
        g.x += hash(vec2(floor(g.y), 5.)) * 3.;
        vec2 id = floor(g), f = fract(g) - .5; id.x = mod(id.x, round);
        float r = hash(id), ragged = textureLod(noise, g * vec2(floor(round * .21 + .5) / round, .9), 0.).b - .5;       // a whole number of repeats, so no seam behind you
        float e = length((f + vec2(0., ragged * .34)) / vec2(.3 + .18 * hash(id + 3.), .13 + .1 * hash(id + 7.)));
        vec3 col = hash(id + 11.) < .34 ? vec3(.31,.72,.69) : hash(id + 11.) < .67 ? vec3(.54,.48,.9) : vec3(.25,.35,.66);
        return vec4(col, step(r, density) * (1. - smoothstep(.55, 1.05, e)));
    }
    void main() {
        vec3 d = normalize(vD); float h = d.y, az = atan(d.x, -d.z) / 6.2831853;
        vec3 c = mix(horizon, vec3(.082,.133,.322), smoothstep(0., .17, h));
        c = mix(c, vec3(.027,.043,.133), smoothstep(.17, .72, h));
        float cloud = textureLod(noise, vec2(az * 5., h * 2.1), 0.).g;
        float teal = pow(max(dot(d, normalize(vec3(-.46,.3,-.84))), 0.), 9.) + pow(max(dot(d, normalize(vec3(.6,.3,.74))), 0.), 9.);
        float violet = pow(max(dot(d, normalize(vec3(.36,.15,-.92))), 0.), 11.) + pow(max(dot(d, normalize(vec3(-.8,.14,.58))), 0.), 11.);
        c = mix(c, vec3(.31,.82,.77), teal * (.09 + .2 * cloud));
        c = mix(c, vec3(.615,.55,1.), violet * (.11 + .24 * cloud));
        float band = smoothstep(.02, .09, h) * (1. - smoothstep(.34, .62, h));
        vec4 a = dabs(vec2(az * 34., h * 52.), 34., .5), b = dabs(vec2(az * 63. + .5, h * 88.), 63., .3);
        c = mix(c, a.rgb, a.a * band * .17);
        c = mix(c, b.rgb, b.a * band * .11);
        float hill = .016 + .034 * textureLod(noise, vec2(az * 6., .31), 0.).r + .012 * textureLod(noise, vec2(az * 29., .73), 0.).g;
        c = mix(vec3(.047,.078,.22), c, smoothstep(hill - .0015, hill + .0015, h));
        ${DITHER}
        gl_FragColor = vec4(c, 1.);
    }`;
function sky() {
    const m = new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, uniforms: { noise: U.noise, horizon: U.horizon },
        vertexShader: "varying vec3 vD; void main(){ vD = normalize(position); gl_Position = (projectionMatrix*modelViewMatrix*vec4(position,1.)).xyww; }",   // .xyww: at the far end of depth, so it never covers anything
        fragmentShader: SKY });
    const s = new THREE.Mesh(new THREE.SphereGeometry(180, 32, 20), m);
    s.renderOrder = 2; s.frustumCulled = false;                  // after everything solid, so only the sky you can see is painted
    return s;
}
function stars(ratio) {
    const r = random(4), pos = [], size = [], shade = [];
    for (let i = 0; i < 950; i++) {
        const a = r() * Math.PI * 2, h = .06 + .94 * r(), k = Math.sqrt(1 - h * h), big = r();
        pos.push(Math.cos(a) * k * 170, h * 170, Math.sin(a) * k * 170);
        size.push(big > .93 ? 4.4 + r() * 2.2 : 1.6 + r() * 1.9);
        shade.push(.42 + .58 * r() * (big > .5 ? 1 : .7), r() < .4 ? 1 : 0);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute("size", new THREE.Float32BufferAttribute(size, 1));
    g.setAttribute("shade", new THREE.Float32BufferAttribute(shade, 2));
    const m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { px: { value: ratio } },
        vertexShader: "uniform float px; attribute float size; attribute vec2 shade; varying vec2 s; void main(){ s = shade; gl_PointSize = size * px; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.); }",
        fragmentShader: "varying vec2 s; void main(){ float d = length(gl_PointCoord - .5) * 2.; gl_FragColor = vec4(mix(vec3(1.,.96,.85), vec3(.81,.88,1.), s.y), (1. - smoothstep(.3, 1., d)) * s.x); }" });
    const p = new THREE.Points(g, m); p.renderOrder = -2; p.frustumCulled = false;
    return p;
}
function moon() {
    const g = new THREE.Group();
    const sprite = (map, color, size, opacity, order) => {
        const s = new THREE.Sprite(new THREE.SpriteMaterial({ map, color, opacity, transparent: true, depthWrite: false }));
        s.scale.setScalar(size); s.renderOrder = order; g.add(s); return s;
    };
    sprite(softTexture(glowAlpha), C.moon, 36, .36, -1);
    sprite(moonTexture(), 0xffffff, 10.5, 1, 0);
    return g;
}

// ------------------------------------------------------------ the water
const HALLS = [[-30, -68, 1.3], [27, -84, 1.1], [-9, -98, .9], [-46, -30, 1]];
const WATER = `
    uniform sampler2D noise; uniform float t; uniform vec3 horizon, moonDir; uniform vec4 lights[5]; varying vec3 w;
    vec4 hash4(vec2 p) { return fract(sin(vec4(dot(p, vec2(127.1,311.7)), dot(p, vec2(269.5,183.3)), dot(p, vec2(419.2,371.9)), dot(p, vec2(97.3,157.9)))) * 43758.5453); }
    // short brush strokes that shimmer in place (a pond never streams); returns coverage and a random number
    vec2 strokes(vec2 p, vec2 cell, float density, float seed) {
        vec2 g = p / cell; g.x += hash4(vec2(floor(g.y), seed)).x * 7.;
        vec2 id = floor(g), f = fract(g) - .5; vec4 r = hash4(id + seed);
        f.y += (texture2D(noise, p * .23).b - .5) * .55;
        f.x += sin(t * (.6 + r.y * .8) + r.z * 6.283) * .14;
        float e = length(f / vec2(.23 + .22 * r.y, .1 + .08 * r.z)), aa = min(fwidth(p.y / cell.y) * 5., 1.5);
        float a = (1. - smoothstep(1. - aa * .5, 1. + aa * .5, e)) * step(r.x, density) * (.66 + .34 * sin(t * (.8 + r.w * 1.4) + r.y * 6.283));
        return vec2(a * clamp(1.35 - aa * .8, 0., 1.), r.w);
    }
    void main() {
        vec2 v = w.xz - cameraPosition.xz; float dist = length(v);
        vec3 c = mix(vec3(.043,.078,.2), vec3(.078,.137,.314), smoothstep(2., 14., dist));
        c = mix(c, vec3(.165,.235,.447), smoothstep(14., 60., dist));
        c *= .93 + .14 * texture2D(noise, w.xz * vec2(.02, .09)).r;
        vec2 a = strokes(w.xz, vec2(1.7, .46), .55, 1.), b = strokes(w.xz, vec2(.95, .27), .32, 9.);
        vec3 ca = a.y < .4 ? vec3(.239,.361,.604) : a.y < .7 ? vec3(.31,.718,.69) : vec3(.435,.384,.722);
        vec3 cb = b.y < .5 ? vec3(.239,.361,.604) : vec3(.435,.384,.722);
        c = mix(c, ca, a.x * .42); c = mix(c, cb, b.x * .34);
        vec2 m = normalize(moonDir.xz); float along = dot(v, m), side = v.x * m.y - v.y * m.x;
        float path = step(0., along) * exp(-pow(side / (.35 + along * .045), 2.));
        vec2 s = strokes(w.xz, vec2(.62, .24), .8, 23.);
        c = mix(c, vec3(.984,.953,.824), s.x * path * .85);
        c += vec3(.984,.953,.824) * path * .05;
        float warm = 0.;
        for (int i = 0; i < 5; i++) {
            vec2 L = lights[i].xz - cameraPosition.xz; float D = length(L); vec2 u = L / D;
            float al = dot(v, u), sd = v.x * u.y - v.y * u.x;
            warm += exp(-pow(sd / lights[i].w, 2.)) * smoothstep(D * .24, D * .5, al) * (1. - smoothstep(D * .84, D * .98, al));
        }
        vec2 g = strokes(w.xz, vec2(.9, .3), .85, 41.);
        c = mix(c, vec3(1.,.83,.54), min(warm, 1.) * g.x * .6);
        c += vec3(1.,.83,.54) * min(warm, 1.) * .055;
        c = mix(c, horizon, smoothstep(34., 130., dist) * .9);
        ${DITHER}
        gl_FragColor = vec4(c, 1.);
    }`;
function water() {
    const lights = [new THREE.Vector4(0, 2.6, -38, .9), ...HALLS.map(([x, z, k]) => new THREE.Vector4(x, 2, z, 2.4 * k))];
    const m = new THREE.ShaderMaterial({ uniforms: { noise: U.noise, t: U.t, horizon: U.horizon, moonDir: U.moonDir, lights: { value: lights } },
        vertexShader: "varying vec3 w; void main(){ vec4 p = modelMatrix*vec4(position,1.); w = p.xyz; gl_Position = projectionMatrix*viewMatrix*p; }",
        fragmentShader: WATER });
    const p = mesh(new THREE.PlaneGeometry(400, 400), m); p.rotation.x = -Math.PI / 2; p.renderOrder = 1; return p;
}

// ------------------------------------------------------------ the causeway: an uneven bank of mud
const TOP = .15, MARGIN = .18, RAGGED = .3;      // the edge moves inward by at most RAGGED/2, which is less than MARGIN
function ground(scene, segments) {
    const n = lattice(64, 5), mound = [7.4, -29, 1.9];
    const field = (x, z) => {                                        // below zero is mud
        let f = Math.hypot(x - mound[0], z - mound[1]) - mound[2];
        for (const [a, b, w] of segments) {
            const dx = b[0] - a[0], dz = b[1] - a[1], k = Math.max(0, Math.min(1, ((x - a[0]) * dx + (z - a[1]) * dz) / (dx * dx + dz * dz || 1)));
            f = Math.min(f, Math.hypot(x - a[0] - dx * k, z - a[1] - dz * k) - w - MARGIN);
        }
        return f + (n(x * .043, z * .043) - .5) * RAGGED;
    };
    const step = .18, x0 = -4, z0 = -54.5, nx = Math.ceil(17.5 / step), nz = Math.ceil(58 / step);
    const value = new Float32Array((nx + 1) * (nz + 1));
    for (let j = 0; j <= nz; j++) for (let i = 0; i <= nx; i++) value[j * (nx + 1) + i] = field(x0 + i * step, z0 + j * step);
    const pos = [], edge = [], side = [], sideNormal = [], shore = [];
    for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) {
        const corners = [[i, j], [i, j + 1], [i + 1, j + 1], [i + 1, j]].map(([a, b]) => [x0 + a * step, z0 + b * step, value[b * (nx + 1) + a]]);
        if (corners.every(c => c[2] > 0)) continue;
        const poly = [];
        for (let k = 0; k < 4; k++) {
            const p = corners[k], q = corners[(k + 1) % 4];
            if (p[2] <= 0) poly.push([p[0], p[1], -p[2], false]);
            if ((p[2] <= 0) !== (q[2] <= 0)) { const t = p[2] / (p[2] - q[2]); poly.push([p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t, 0, true]); }
        }
        for (let k = 1; k + 1 < poly.length; k++) for (const v of [poly[0], poly[k], poly[k + 1]]) { pos.push(v[0], TOP, v[1]); edge.push(v[2]); }
        poly.forEach((p, k) => {
            const q = poly[(k + 1) % poly.length];
            if (!p[3] || !q[3]) return;
            const nxz = new THREE.Vector2(q[1] - p[1], p[0] - q[0]).normalize();
            for (const [v, y] of [[p, TOP], [q, TOP], [q, -.05], [p, TOP], [q, -.05], [p, -.05]]) { side.push(v[0], y, v[1]); sideNormal.push(-nxz.x, 0, -nxz.y); }
            shore.push([(p[0] + q[0]) / 2, (p[1] + q[1]) / 2]);
        });
    }
    const top = new THREE.BufferGeometry();
    top.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
    top.setAttribute("edge", new THREE.Float32BufferAttribute(edge, 1));
    top.setAttribute("normal", new THREE.Float32BufferAttribute(pos.map((_, i) => i % 3 === 1 ? 1 : 0), 3));
    top.setAttribute("uv", new THREE.Float32BufferAttribute(new Float32Array(pos.length / 3 * 2), 2));
    mesh(top, paint(C.mud, { tint: 0x3a2934, tintAmt: .65, scale: 1.3, define: "GROUND", side: THREE.DoubleSide }), 0, 0, 0, scene).userData.ground = true;
    const wall = new THREE.BufferGeometry();
    wall.setAttribute("position", new THREE.Float32BufferAttribute(side, 3));
    wall.setAttribute("normal", new THREE.Float32BufferAttribute(sideNormal, 3));
    wall.setAttribute("uv", new THREE.Float32BufferAttribute(new Float32Array(side.length / 3 * 2), 2));
    mesh(wall, paint(0x2a1d2a, { side: THREE.DoubleSide }), 0, 0, 0, scene);
    const r = random(31), stones = [];
    shore.forEach(([x, z]) => {
        if (r() > .085) return;
        const size = .05 + r() * .09;
        stones.push([at(x, .09 + r() * .04, z, 0, r() * 6.3, 0, size * 1.5, size * .7, size), [0x7a5a52, 0x5d4348, 0x6a4b4c][Math.floor(r() * 3)]]);
    });
    const stone = wobble(new THREE.IcosahedronGeometry(1, 2), .09, 3), v = new THREE.Vector3();
    for (let i = 0; i < stone.attributes.position.count; i++) stone.attributes.normal.setXYZ(i, ...v.fromBufferAttribute(stone.attributes.position, i).normalize().toArray());
    instances(scene, stone, paint(0xffffff, { scale: 2 }), stones);
}

// ------------------------------------------------------------ the village rest house: a floor, posts, a roof, a lamp, no walls
function roofGeometry() {
    const ex = 3.75, ez = 3.3, ridge = 1.75, low = 2.98, high = 4.62, n = lattice(32, 61);
    const faces = [                                                        // eave corner to eave corner, and the ridge above them
        [[-ex, ez], [ex, ez], [-ridge, 0], [ridge, 0]], [[ex, -ez], [-ex, -ez], [ridge, 0], [-ridge, 0]],
        [[ex, ez], [ex, -ez], [ridge, 0], [ridge, 0]], [[-ex, -ez], [-ex, ez], [-ridge, 0], [-ridge, 0]]];
    const pos = [], uv = [], cols = 18, rows = 5;
    for (const [a, b, c, d] of faces) {
        const point = (i, j) => {
            const u = i / cols, v = j / rows;
            const x = (a[0] + (b[0] - a[0]) * u) * (1 - v) + (c[0] + (d[0] - c[0]) * u) * v;
            const z = (a[1] + (b[1] - a[1]) * u) * (1 - v) + (c[1] + (d[1] - c[1]) * u) * v;
            const eave = j === 0 ? (n(x * .41 + .3, z * .37) - .5) * .2 : 0;
            return [[x, low + (high - low) * v - .14 * Math.sin(v * Math.PI) + eave, z], [u * Math.hypot(b[0] - a[0], b[1] - a[1]), v]];
        };
        for (let i = 0; i < cols; i++) for (let j = 0; j < rows; j++) {
            const q = [point(i, j), point(i + 1, j), point(i + 1, j + 1), point(i, j + 1)];
            for (const k of [0, 1, 2, 0, 2, 3]) { pos.push(...q[k][0]); uv.push(...q[k][1]); }
        }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
    g.computeVertexNormals();
    return { geo: g, ex, ez, ridge, low, high };
}
function sala(scene, glow) {
    const g = new THREE.Group(); g.position.set(0, 0, -38); scene.add(g);
    const wood = paint(C.wood, { tint: 0x6f4936, tintAmt: .6, scale: 1.6 }), dark = paint(C.woodDark);
    mesh(box(6.2, .16, 5.4), wood, 0, .37, 0, g).userData.ground = true;
    const darkParts = [], woodParts = [];
    for (const x of [-2.9, 0, 2.9]) for (const z of [-2.5, 2.5]) darkParts.push([cyl(.13, .15, .72), at(x, .02, z)]);
    for (const [x, z] of [[-2.9, -2.5], [2.9, -2.5], [-2.9, 2.5], [2.9, 2.5], [-2.9, 0], [2.9, 0]])
        woodParts.push([wobble(cyl(.085, .11, 2.62, 8, 6), .025, x + z + 8), at(x, 1.75, z)]);
    for (const z of [-2.5, 2.5]) woodParts.push([box(6.3, .14, .14), at(0, 2.98, z)]);
    for (const x of [-2.9, 2.9]) woodParts.push([box(.14, .14, 5.2), at(x, 2.98, 0)]);
    for (const z of [-2.66, 2.66]) darkParts.push([box(6.24, .09, .05), at(0, .33, z)]);
    mesh(merge(woodParts), wood, 0, 0, 0, g);
    mesh(merge(darkParts), dark, 0, 0, 0, g);
    const roof = roofGeometry();
    mesh(roof.geo, paint(C.roof, { tint: 0x66392f, tintAmt: .7, scale: 1.4, define: "THATCH", side: THREE.DoubleSide }), 0, 0, 0, g);
    mesh(wobble(cyl(.1, .1, roof.ridge * 2 + .5, 8, 8).rotateZ(Math.PI / 2), .02, 4), paint(C.ridge), 0, roof.high + .02, 0, g);
    const r = random(12), fringe = [];
    for (let i = 0; i < 260; i++) {                                                     // straw hanging from the eaves
        const long = i % 2 === 0, u = r() * 2 - 1, sign = r() < .5 ? -1 : 1;
        const x = long ? u * roof.ex : sign * roof.ex, z = long ? sign * roof.ez : u * roof.ez;
        fringe.push([at(x, roof.low - .06 - r() * .03, z, Math.PI + (r() - .5) * .35, r() * 3, (r() - .5) * .35, 1, .6 + r() * .8, 1), r() < .5 ? 0x7c4a3a : 0x66392f]);
    }
    instances(g, new THREE.ConeGeometry(.035, .24, 4), paint(0xffffff, { scale: 2 }), fringe);
    mesh(cyl(.014, .014, .62, 4), dark, 0, 2.94, 0, g);
    mesh(new THREE.SphereGeometry(.13, 14, 12), paint(0xffe3ab, { emit: 1 }), 0, 2.55, 0, g).scale.y = 1.25;
    const halo = glow(C.lamp, 1.3, 0, 2.55, 0, .62);
    g.add(halo);
    const jar = new THREE.LatheGeometry([[0, 0], [.16, 0], [.27, .14], [.29, .28], [.2, .42], [.13, .48], [.17, .54], [0, .54]].map(([x, y]) => new THREE.Vector2(x, y)), 16);
    jar.computeVertexNormals();
    mesh(jar, paint(C.jar, { tint: 0xc97755, tintAmt: .5, scale: 3 }), 2.2, .45, -1.6, g);       // water for whoever comes
    return halo;
}

/** Leaf-shaped marks, one draw for all of them; each instance brings its own color. */
function foliage(parent, list) {
    const material = paint(0xffffff, { scale: 2.5, define: "LEAF", side: THREE.DoubleSide });
    material.uniforms.leaf ||= { value: leafTexture() };
    instances(parent, new THREE.PlaneGeometry(2, 2), material, list);
}
/** Scatter leaves over an ellipsoid; `top` lightens the upper side where the moon falls. */
function crown(list, r, count, [x, y, z], [rx, ry, rz], size, [shade, color, top]) {
    for (let i = 0; i < count; i++) {
        const a = r() * Math.PI * 2, h = r() * 1.9 - .9, k = Math.sqrt(1 - h * h), out = .86 + r() * .24;
        const lit = h > .45 && r() < .55;
        list.push([at(x + Math.cos(a) * k * rx * out, y + h * ry * out, z + Math.sin(a) * k * rz * out, (r() - .5) * 1.4, r() * 6.3, (r() - .5) * .9,
            size * (.75 + r() * .45), size * (.37 + r() * .2), 1), lit ? top : h < -.3 ? shade : color]);
    }
}

// ------------------------------------------------------------ the far bank: halls, palms, flooded trees
function halls(scene, glow) {
    const parts = { base: [], warm: [], low: [], top: [], gold: [] };
    for (const [x, z, k] of HALLS) {
        const m = at(x, 0, z, 0, 0, 0, k, k, k), put = (name, geo, local) => parts[name].push([geo, m.clone().multiply(local)]);
        put("base", box(7, .5, 6), at(0, .22, 0));
        put("warm", box(5.2, 2.3, 4.2), at(0, 1.62, 0));
        for (const px of [-2.6, -1.3, 0, 1.3, 2.6]) for (const pz of [-2.12, 2.12]) put("base", box(.2, 2.4, .12), at(px, 1.62, pz));
        for (const pz of [-1.05, 1.05]) for (const px of [-2.62, 2.62]) put("base", box(.12, 2.4, .2), at(px, 1.62, pz));
        put("low", cyl(2.7, 5.1, 1.15, 4), at(0, 3.3, 0, 0, Math.PI / 4, 0, 1, 1, .86));
        put("warm", box(2.5, .8, 2.1), at(0, 4.2, 0));
        put("top", new THREE.ConeGeometry(2.8, 1.6, 4), at(0, 5.35, 0, 0, Math.PI / 4, 0, 1, 1, .86));
        put("gold", new THREE.ConeGeometry(.12, 1.7, 6), at(0, 6.9, 0));
        scene.add(glow(C.lamp, 13 * k, x, 2.2 * k, z, .3));
    }
    mesh(merge(parts.base), paint(C.hallBase), 0, 0, 0, scene);
    mesh(merge(parts.warm), paint(C.lamp, { tint: 0xf0b95f, tintAmt: .6, scale: .5, emit: .95 }), 0, 0, 0, scene);
    mesh(merge(parts.low), paint(C.hallRoof, { scale: .6 }), 0, 0, 0, scene);
    mesh(merge(parts.top), paint(C.hallRoofTop, { scale: .6 }), 0, 0, 0, scene);
    mesh(merge(parts.gold), paint(C.gold, { emit: .6 }), 0, 0, 0, scene);
}
function frond(angle, length, lift) {
    const pos = [], steps = 16, ax = Math.cos(angle), az = Math.sin(angle);
    const row = i => {
        const s = i / steps, w = .42 * Math.sin(Math.PI * Math.min(1, s * .9 + .06)) * (i % 2 ? .42 : 1), d = length * s;
        const y = length * (lift * Math.sin(s * 2.2) - .62 * s * s);
        return [[ax * d - az * w, y - w * .55, az * d + ax * w], [ax * d, y, az * d], [ax * d + az * w, y - w * .55, az * d - ax * w]];
    };
    for (let i = 0; i < steps; i++) {
        const a = row(i), b = row(i + 1);
        for (const [p, q, r, t] of [[a[0], a[1], b[1], b[0]], [a[1], a[2], b[2], b[1]]]) pos.push(...p, ...q, ...r, ...p, ...r, ...t);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
    g.computeVertexNormals();
    return g;
}
function palms(scene) {
    const parts = [], r = random(17);
    for (const [x, z] of [[-22, -46], [-27, -56], [19, -20], [25, -40], [31, -63], [-16, -78], [12, -88], [-35, -12]]) {
        const h = 7.5 + r() * 2.2, lean = (r() - .5) * 2.4;
        const curve = new THREE.CatmullRomCurve3([new THREE.Vector3(0, -.3, 0), new THREE.Vector3(lean * .25, h * .5, 0), new THREE.Vector3(lean, h, 0)]);
        parts.push([new THREE.TubeGeometry(curve, 10, .17, 6), at(x, 0, z)]);
        parts.push([new THREE.IcosahedronGeometry(.34, 1), at(x + lean, h, z)]);
        for (let k = 0; k < 10; k++) parts.push([frond(k * .628 + r() * .3, 2.8 + r() * 1.1, .34 + (k % 3) * .2), at(x + lean, h, z)]);
    }
    mesh(merge(parts), paint(C.silhouette, { side: THREE.DoubleSide, scale: .5 }), 0, 0, 0, scene);
}
function flooded(scene) {
    const parts = [], leaves = [], r = random(41), blob = wobble(new THREE.IcosahedronGeometry(1, 2), .14, 9);
    for (const [x, z, k] of [[17, -47, 1.3], [19.5, -51, 1.7], [18, -55, 1.2], [15, -58, 1.5], [10, -60, 1.1], [6, -57, 1.4], [3, -61, 1], [22, -56, 1.9], [13, -66, 1.6], [24, -45, 1.4]])
    {
        parts.push([blob, at(x, k * .2, z, 0, k * 4, 0, k * .82, k * .58, k * .82)]);
        crown(leaves, r, 170, [x, k * .28, z], [k, k * .7, k], .2, [0x123a3c, 0x1b4f46, 0x2a6b55]);
    }
    mesh(merge(parts), paint(0x123a3c, { tint: 0x1d5048, tintAmt: .8, scale: 1.2 }), 0, 0, 0, scene);
    foliage(scene, leaves);
}

// ------------------------------------------------------------ lotuses
function petalGeometry() {
    const pos = [], steps = 6;
    const row = i => {
        const s = i / steps, w = .3 * Math.sin(Math.PI * Math.pow(s, .75) * .97 + .03), y = s, z = -.22 * s * s;
        return [[-w, y, z + w * .45], [0, y, z], [w, y, z + w * .45]];
    };
    for (let i = 0; i < steps; i++) {
        const a = row(i), b = row(i + 1);
        for (const [p, q, r, t] of [[a[0], a[1], b[1], b[0]], [a[1], a[2], b[2], b[1]]]) pos.push(...p, ...q, ...r, ...p, ...r, ...t);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute("uv", new THREE.Float32BufferAttribute(new Float32Array(pos.length / 3 * 2), 2));
    g.computeVertexNormals();
    return g;
}
function lotuses(scene, clamp) {
    const r = random(7), spots = [[[-2.35, -3.4], .36, 1.1, true], [[2.5, -9.2], .34, 2.4, true], [[-2.6, -14.6], .42, 4, true], [[2.3, -2.6], .27, 5.2, true], [[-3.3, -8.4], .3, .3, false]];
    while (spots.length < 76) {
        const p = [r() * 34 - 15, 3 - r() * 62], c = clamp(p);
        if (Math.hypot(p[0] - c[0], p[1] - c[1]) > 1.1) spots.push([p, .2 + r() * .24, r() * 6.3, r() < .6]);
    }
    const pads = [], petals = [], hearts = [];
    for (const [[x, z], size, turn, blooms] of spots) {
        pads.push([at(x, .025 + r() * .008, z, -Math.PI / 2, 0, turn, size * 1.25, size * 1.25, 1), r() < .5 ? 0x1f6f66 : 0x24795a]);
        if (!blooms) continue;
        const bx = x + size * .42, bz = z + size * .2, k = size * .78;
        for (const [count, tilt, long, color, off] of [[9, 1.12, 1, C.pinkDeep, 0], [7, .68, .95, C.pink, .35], [5, .28, .82, C.pinkPale, .1]])
            for (let i = 0; i < count; i++) {
                const a = i / count * Math.PI * 2 + off + turn, q = new THREE.Quaternion().setFromEuler(new THREE.Euler(tilt, a, 0, "YXZ"));
                petals.push([new THREE.Matrix4().compose(new THREE.Vector3(bx, .05, bz), q, new THREE.Vector3(k * long, k * long, k * long)), color]);
            }
        hearts.push([at(bx, .05 + k * .2, bz, 0, 0, 0, k * .2, k * .14, k * .2), C.heart]);
    }
    const pad = new THREE.CircleGeometry(1, 28, .22, Math.PI * 2 - .44);
    instances(scene, pad, paint(0xffffff, { tint: 0x14504c, tintAmt: .35, scale: 2.4, define: "PAD" }), pads);
    instances(scene, petalGeometry(), paint(0xffffff, { emit: .45, scale: 3, side: THREE.DoubleSide }), petals);
    instances(scene, new THREE.SphereGeometry(1, 10, 8), paint(0xffffff, { emit: .8 }), hearts);
}

// ------------------------------------------------------------ the shade tree, in the group of the thing it is
export function shadeTree(g) {
    const bark = paint(C.trunk, { tint: 0x4f3226, tintAmt: .7, scale: 2.2 }), r = random(23);
    const trunk = [[wobble(cyl(.17, .34, 2.5, 10, 8), .05, 2), at(0, 1.2, 0)],
        [cyl(.07, .14, 1.4, 8), at(-.45, 2.6, .1, 0, 0, .7)], [cyl(.07, .13, 1.3, 8), at(.45, 2.65, -.05, 0, 0, -.72)]];
    mesh(merge(trunk), bark, 0, 0, 0, g);
    const clumps = [[0, 3.55, 0, 1.5, 0x2f8a63], [-1.2, 2.95, .3, 1.05, 0x1f6b4c], [1.2, 3.05, -.2, 1.15, 0x24795a], [.15, 2.95, 1.05, .95, 0x3a9a6e], [-.2, 3.0, -1.0, .95, 0x24795a]];
    const core = wobble(new THREE.IcosahedronGeometry(1, 2), .12, 5);
    mesh(merge(clumps.map(([x, y, z, s]) => [core, at(x, y, z, 0, x, 0, s * .8, s * .56, s * .8)])), paint(0x1c5c44, { tint: 0x2f8a63, tintAmt: .8, scale: 2 }), 0, 0, 0, g);
    const leaves = [];
    for (const [x, y, z, k, color] of clumps) crown(leaves, r, 330, [x, y, z], [k, k * .68, k], .2, [0x1f6b4c, color, 0x46a878]);
    foliage(g, leaves);
}

// ------------------------------------------------------------ everything that is not one of the seven things
export function scenery(scene, { segments, clamp, ratio, glow }) {
    U.noise.value = noiseTexture();
    const dome = sky(), starPoints = stars(ratio), moonGroup = moon();
    scene.add(dome, starPoints, moonGroup, water());
    ground(scene, segments);
    const lampHalo = sala(scene, glow);
    halls(scene, glow);
    palms(scene);
    flooded(scene);
    lotuses(scene, clamp);
    return { dome, starPoints, moon: moonGroup, lampHalo };
}
