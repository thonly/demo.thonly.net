// The walkable pond, in plain shapes (the rough version: movement, distance and speed, not art).
// No framework, so it can move into the site's app later: mount(element, options) returns a controller.
import * as THREE from "../vendor/three-0.184.0/three.module.min.js";

const C = { skyTop: 0x070b22, skyMid: 0x152254, horizon: 0x3b4f86, water: 0x10204a, ripple: 0x3d5c9a, mud: 0x4b3540,
    wood: 0x8a5f43, woodDark: 0x3b2a2c, roof: 0x7c4a3a, lamp: 0xffd48a, pink: 0xf4aecb, pad: 0x1f6f66, leaf: 0x2f8a63,
    paper: 0xf5ead0, ink: 0x7a5b30, blue: 0x3f7fbf, white: 0xfffdf6, fish: 0x7fd0c6, hall: 0x3a2a5e };
const EYE = 1.6, WALK = 2.2, TOUR = 1.5, READ_SECONDS = 8;

// ------------------------------------------------------------ where you can stand
// Capsules [from, to, half-width]. The first ones are also the path graph the walker routes along.
const NODES = [[0, 1], [0, -6], [0, -12], [0, -18], [0, -23], [0, -29], [5, -29], [0, -34], [0, -38], [0, -42], [5, -46], [10.2, -50.2]];
const EDGES = [[0, 1, .9], [1, 2, .9], [2, 3, .9], [3, 4, .9], [4, 5, .9], [5, 6, .9], [5, 7, .9], [7, 8, .9], [8, 9, .9], [9, 10, .9], [10, 11, .9]];
const EXTRA = [[[0, -37.5], [0, -38.5], 2.2]];                       // the sala floor
const CAPS = EDGES.map(([a, b, w]) => [NODES[a], NODES[b], w]).concat(EXTRA);

function onSegment(p, a, b) {
    const dx = b[0] - a[0], dz = b[1] - a[1];
    const t = Math.max(0, Math.min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dz) / (dx * dx + dz * dz || 1)));
    return [a[0] + dx * t, a[1] + dz * t];
}
/** The nearest standable point to p (p itself when it is already on the path). */
export function clamp(p) {
    let best = null, bd = Infinity;
    for (const [a, b, w] of CAPS) {
        const c = onSegment(p, a, b), d = Math.hypot(p[0] - c[0], p[1] - c[1]);
        if (d <= w) return [p[0], p[1]];
        const q = [c[0] + (p[0] - c[0]) * w / d, c[1] + (p[1] - c[1]) * w / d], e = d - w;
        if (e < bd) { bd = e; best = q; }
    }
    return best;
}
function nearestEdge(p) {
    let k = 0, pt = null, bd = Infinity;
    EDGES.forEach(([a, b], i) => {
        const c = onSegment(p, NODES[a], NODES[b]), d = Math.hypot(p[0] - c[0], p[1] - c[1]);
        if (d < bd) { bd = d; k = i; pt = c; }
    });
    return { k, pt };
}
/** Waypoints from `from` to `to` along the path, so a tap far away never walks into the water. */
export function route(from, to) {
    const goal = clamp(to), a = nearestEdge(from), b = nearestEdge(goal);
    // On a wide floor (the sala) a straight line to the next corner can cross water: go by way of the center line.
    const wide = (p, e) => Math.hypot(p[0] - e.pt[0], p[1] - e.pt[1]) > EDGES[e.k][2];
    const first = wide(from, a) ? [a.pt] : [], last = wide(goal, b) ? [b.pt, goal] : [goal];
    if (a.k === b.k) return [...first, ...last];
    const starts = EDGES[a.k].slice(0, 2), ends = EDGES[b.k].slice(0, 2);
    const prev = new Map(starts.map(n => [n, null])), queue = [...starts];
    while (queue.length) {
        const n = queue.shift();
        for (const [x, y] of EDGES) {
            const m = x === n ? y : y === n ? x : null;
            if (m !== null && !prev.has(m)) { prev.set(m, n); queue.push(m); }
        }
    }
    const len = p => p.reduce((s, q, i) => s + Math.hypot(q[0] - (i ? p[i - 1][0] : from[0]), q[1] - (i ? p[i - 1][1] : from[1])), 0);
    const ways = ends.map(end => {
        const w = [];
        for (let n = end; n !== null; n = prev.get(n)) w.unshift(NODES[n]);
        return [...first, ...w, ...last];
    });
    return ways.sort((u, v) => len(u) - len(v))[0];
}
const floorAt = (x, z) => (Math.abs(x) <= 3 ? Math.max(0, Math.min(1, Math.min(z + 40.9, -35.1 - z) / .6)) * .3 : 0) + .15;

// ------------------------------------------------------------ the scene
const mat = (color, extra) => new THREE.MeshLambertMaterial({ color, ...extra });
function mesh(geo, material, x = 0, y = 0, z = 0, parent) {
    const m = new THREE.Mesh(geo, material); m.position.set(x, y, z); parent?.add(m); return m;
}
const box = (w, h, d) => new THREE.BoxGeometry(w, h, d);
const cyl = (a, b, h, n = 8) => new THREE.CylinderGeometry(a, b, h, n);

// White, with the alpha worked out here. A 2D canvas is not used: on a real iPhone its pixels came back speckled with color.
function softTexture(alpha, size = 64) {
    const data = new Uint8Array(size * size * 4).fill(255);
    for (let y = 0; y < size; y++) for (let x = 0; x < size; x++)
        data[(y * size + x) * 4 + 3] = Math.round(255 * alpha(Math.hypot(x + .5 - size / 2, y + .5 - size / 2) / (size / 2)));
    const t = new THREE.DataTexture(data, size, size);
    t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.needsUpdate = true;
    return t;
}
const glowAlpha = r => r < .35 ? 1 - r / .35 * .65 : Math.max(0, .35 * (1 - (r - .35) / .65));
const discAlpha = r => Math.max(0, Math.min(1, (.94 - r) * 32 + .5));
const GLSL_COLOR = h => { const c = new THREE.Color(h).convertLinearToSRGB(); return `vec3(${c.r.toFixed(4)},${c.g.toFixed(4)},${c.b.toFixed(4)})`; };
const MOON = new THREE.Vector3(.2, .34, -.92).normalize();

function sky() {
    const m = new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, fog: false,
        vertexShader: "varying vec3 d; void main(){ d = normalize(position); gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.); }",
        fragmentShader: `varying vec3 d; void main(){ float h = max(d.y,0.);
            vec3 c = mix(${GLSL_COLOR(C.horizon)}, ${GLSL_COLOR(C.skyMid)}, smoothstep(0.,.18,h));
            c = mix(c, ${GLSL_COLOR(C.skyTop)}, smoothstep(.18,.7,h)); gl_FragColor = vec4(c,1.); }` });
    return new THREE.Mesh(new THREE.SphereGeometry(180, 24, 16), m);
}
function water() {
    const m = new THREE.ShaderMaterial({ fog: false, uniforms: { t: { value: 0 }, moon: { value: MOON } },
        vertexShader: "varying vec3 w; void main(){ vec4 p = modelMatrix*vec4(position,1.); w = p.xyz; gl_Position = projectionMatrix*viewMatrix*p; }",
        fragmentShader: `uniform float t; uniform vec3 moon; varying vec3 w;
            void main(){
              vec2 p = w.xz; float a = sin(p.x*1.9 + sin(p.y*.7)*2. + t*.9), b = sin(p.y*2.6 + sin(p.x*.9)*1.7 - t*.6);
              vec3 n = normalize(vec3(.055*cos(p.x*1.9+t*.9)+.04*sin(p.y*3.1+p.x-t), 1., .055*cos(p.y*2.6-t*.6)));
              vec3 v = normalize(w - cameraPosition), r = reflect(v, n);
              float far = smoothstep(10., 90., length(w - cameraPosition));
              vec3 c = mix(${GLSL_COLOR(C.water)}, ${GLSL_COLOR(C.ripple)}, smoothstep(1.5,1.95,a+b)*(1.-far)*.8);
              c = mix(c, ${GLSL_COLOR(C.horizon)}, far*.85);
              c += vec3(1.,.95,.8) * pow(max(dot(r, moon),0.), 420.) * .5;
              gl_FragColor = vec4(c,1.);
            }` });
    const p = mesh(new THREE.PlaneGeometry(400, 400), m); p.rotation.x = -Math.PI / 2; return p;
}

function ground(scene) {
    const mud = mat(C.mud);
    for (const [a, b, w] of EDGES.map(([i, j, hw]) => [NODES[i], NODES[j], hw])) {
        const len = Math.hypot(b[0] - a[0], b[1] - a[1]), half = w + .18;
        const bar = mesh(box(half * 2, .3, len), mud, (a[0] + b[0]) / 2, 0, (a[1] + b[1]) / 2, scene);
        bar.rotation.y = Math.atan2(b[0] - a[0], b[1] - a[1]); bar.userData.ground = true;
        for (const [x, z] of [a, b]) mesh(cyl(half, half, .3, 16), mud, x, 0, z, scene).userData.ground = true;
    }
    mesh(cyl(1.9, 2.3, .34, 20), mud, 7.4, 0, -29, scene).userData.ground = true;             // the tree's mound
}
function sala(scene, glow) {
    const g = new THREE.Group(); g.position.set(0, 0, -38); scene.add(g);
    const wood = mat(C.wood), dark = mat(C.woodDark);
    mesh(box(6.2, .16, 5.4), wood, 0, .37, 0, g).userData.ground = true;
    for (const x of [-2.9, 0, 2.9]) for (const z of [-2.5, 2.5]) {
        mesh(cyl(.12, .14, .6), dark, x, .06, z, g);
        if (x) mesh(cyl(.08, .1, 2.6), wood, x, 1.75, z, g);
    }
    for (const x of [-2.9, 2.9]) mesh(cyl(.07, .09, 2.6), wood, x, 1.75, 0, g);
    const roof = mesh(new THREE.ConeGeometry(4.9, 1.7, 4), mat(C.roof, { side: THREE.DoubleSide, flatShading: true }), 0, 3.85, 0, g);
    roof.rotation.y = Math.PI / 4; roof.scale.z = .88;
    mesh(cyl(.015, .015, .55, 4), dark, 0, 2.95, 0, g);
    mesh(new THREE.SphereGeometry(.14, 12, 10), new THREE.MeshBasicMaterial({ color: C.lamp }), 0, 2.6, 0, g);
    g.add(glow(C.lamp, 1.1, 0, 2.6, 0, .6));
    const light = new THREE.PointLight(C.lamp, 5, 9, 1.6); light.position.set(0, 2.4, 0); g.add(light);
    mesh(new THREE.SphereGeometry(.26, 12, 10), mat(0xa4553a), 2.2, .72, -1.6, g).scale.y = 1.15;   // a water jar for whoever comes
}
function things(scene, THINGS) {
    const objs = {};
    for (const t of THINGS) {
        const g = new THREE.Group(); g.position.set(t.at[0], 0, t.at[1]); scene.add(g); objs[t.id] = g;
        g.rotation.y = Math.atan2(t.stand[0] - t.at[0], t.stand[1] - t.at[1]);
        if (t.id === "letter") {
            mesh(cyl(.05, .07, .9), mat(C.wood), 0, .45, 0, g); mesh(box(.42, .04, .32), mat(C.wood), 0, .9, 0, g);
            const e = mesh(box(.3, .2, .02), mat(C.paper, { emissive: 0x332a14 }), 0, 1.03, 0, g); e.rotation.x = -.35;
            mesh(box(.2, .015, .005), mat(C.ink), 0, .02, .015, e); mesh(box(.14, .015, .005), mat(C.ink), 0, -.03, .015, e);
        } else if (t.id === "page") {
            mesh(box(.7, .06, .5), mat(C.wood), 0, .55, 0, g);
            for (const x of [-.3, .3]) for (const z of [-.2, .2]) mesh(cyl(.025, .025, .5, 6), mat(C.wood), x, .3, z, g);
            const p = mesh(box(.3, .42, .012), mat(C.paper, { emissive: 0x2a2210 }), 0, .78, 0, g); p.rotation.x = -.6;
            for (let i = 0; i < 6; i++) mesh(box(i === 5 ? .11 : .22, .012, .004), mat(C.ink), i === 5 ? -.055 : 0, .14 - i * .055, .01, p);
        } else if (t.id === "rice") {
            mesh(cyl(.45, .45, .03, 20), mat(0x8a6a3f), 0, .17, 0, g);
            mesh(cyl(.11, .06, .09, 16), mat(C.blue), 0, .23, 0, g);
            mesh(new THREE.SphereGeometry(.1, 14, 8, 0, Math.PI * 2, 0, Math.PI / 2), mat(C.white, { emissive: 0x333333 }), 0, .275, 0, g).scale.y = .6;
        } else if (t.id === "fish") {
            const f = new THREE.Group(); f.name = "swim"; g.add(f);
            mesh(new THREE.SphereGeometry(.2, 12, 8), mat(C.fish, { emissive: 0x17443f }), 0, .02, 0, f).scale.set(1, .55, .45);
            const tail = mesh(new THREE.ConeGeometry(.11, .16, 3), mat(C.fish, { emissive: 0x17443f }), -.25, .02, 0, f);
            tail.rotation.z = -Math.PI / 2; tail.scale.z = .25;
            mesh(new THREE.SphereGeometry(.018, 6, 6), mat(0x0b1030), .14, .06, .085, f);
        } else if (t.id === "tree") {
            mesh(cyl(.18, .32, 2.4), mat(0x6d4633), 0, 1.2, 0, g);
            for (const [x, y, z, r] of [[0, 3.3, 0, 1.6], [-1.1, 2.8, .3, 1], [1.1, 2.9, -.2, 1.1], [.2, 2.9, 1, .9]])
                mesh(new THREE.IcosahedronGeometry(r, 1), mat(C.leaf, { flatShading: true }), x, y, z, g).scale.y = .7;
        } else if (t.id === "tonle") {
            const hull = mesh(new THREE.SphereGeometry(1, 16, 8, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2), mat(0xb9804c, { side: THREE.DoubleSide }), 0, .34, 0, g);
            hull.scale.set(2.2, .38, .55);
            mesh(new THREE.SphereGeometry(.1, 10, 8), new THREE.MeshBasicMaterial({ color: C.lamp }), 1.3, .52, 0, g);
        }
    }
    return objs;
}
function lotuses(scene) {
    const spots = [];
    let s = 7; const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647;
    while (spots.length < 70) {
        const p = [rnd() * 34 - 15, 3 - rnd() * 62], c = clamp(p);
        if (Math.hypot(p[0] - c[0], p[1] - c[1]) > 1.1) spots.push([p, .18 + rnd() * .26, rnd() * 6.3, rnd() < .6]);
    }
    const pad = new THREE.InstancedMesh(new THREE.CircleGeometry(1, 16, 0, Math.PI * 1.82), mat(C.pad), spots.length);
    const bloom = spots.filter(x => x[3]);
    const petals = new THREE.InstancedMesh(new THREE.ConeGeometry(.16, .62, 5), mat(C.pink, { emissive: 0x3a1f2c }), bloom.length * 6);
    const o = new THREE.Object3D();
    spots.forEach(([p, r, a], i) => { o.position.set(p[0], .02, p[1]); o.rotation.set(-Math.PI / 2, 0, a); o.scale.setScalar(r); o.updateMatrix(); pad.setMatrixAt(i, o.matrix); });
    let n = 0;
    for (const [p, r] of bloom) for (let k = 0; k < 6; k++) {
        const a = k * Math.PI / 3;
        o.position.set(p[0] + r * .3 + Math.cos(a) * r * .2, .03 + r * .25, p[1] + Math.sin(a) * r * .2);
        o.rotation.set(Math.sin(a) * .6, 0, -Math.cos(a) * .6); o.scale.setScalar(r); o.updateMatrix(); petals.setMatrixAt(n++, o.matrix);
    }
    scene.add(pad, petals);
}
function faraway(scene, glow) {
    // the glass halls of the essay: far off, lit, and not reachable
    for (const [x, z, k] of [[-30, -68, 1.3], [27, -84, 1.1], [-9, -98, .9], [-46, -30, 1]]) {
        const g = new THREE.Group(); g.position.set(x, 0, z); g.scale.setScalar(k); scene.add(g);
        mesh(box(7, .4, 6), mat(C.hall), 0, .2, 0, g);
        mesh(box(5.4, 2.6, 4.4), new THREE.MeshBasicMaterial({ color: C.lamp }), 0, 1.7, 0, g);
        for (const px of [-2.7, -.9, .9, 2.7]) mesh(box(.18, 2.6, 4.5), mat(C.hall), px, 1.7, 0, g);
        const r = mesh(new THREE.ConeGeometry(5, 2, 4), mat(C.hall), 0, 4, 0, g); r.rotation.y = Math.PI / 4;
        g.add(glow(C.lamp, 14, 0, 2, 0, .35));
    }
    const flooded = mat(0x123a3c, { flatShading: true }), blob = new THREE.IcosahedronGeometry(1, 0);
    for (const [x, z, r] of [[17, -47, 1.3], [19.5, -51, 1.7], [18, -55, 1.2], [15, -58, 1.5], [10, -60, 1.1], [6, -57, 1.4], [3, -61, 1], [22, -56, 1.9], [13, -66, 1.6], [24, -45, 1.4]])
        mesh(blob, flooded, x, r * .2, z, scene).scale.set(r, r * .7, r);
    const trunk = mat(0x0a1030), crown = new THREE.ConeGeometry(.34, 3.2, 4);
    for (const [x, z] of [[-22, -46], [-27, -56], [19, -20], [25, -40], [31, -63], [-16, -78], [12, -88], [-35, -12]]) {
        mesh(cyl(.22, .4, 8, 6), trunk, x, 4, z, scene);
        for (let k = 0; k < 7; k++) {
            const a = k * .9, leaf = mesh(crown, trunk, x + Math.cos(a) * 1.3, 8.1, z + Math.sin(a) * 1.3, scene);
            leaf.rotation.set(Math.sin(a) * 1.9, 0, -Math.cos(a) * 1.9); leaf.scale.z = .2;
        }
    }
}

// ------------------------------------------------------------ the walker
export function mount(el, { things: THINGS, reduced = false, onNote = () => {}, onTour = () => {}, onMove = () => {}, onLost = () => {}, onRestored = () => {} }) {
    const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: "high-performance" });   // throws without WebGL
    const ratio = Math.min(devicePixelRatio || 1, 2);
    renderer.setPixelRatio(ratio);
    el.appendChild(renderer.domElement);
    renderer.domElement.addEventListener("webglcontextlost", e => { e.preventDefault(); onLost(); });
    renderer.domElement.addEventListener("webglcontextrestored", () => onRestored());

    const scene = new THREE.Scene();
    scene.fog = new THREE.FogExp2(0x1a2855, .011);
    const camera = new THREE.PerspectiveCamera(60, 1, .05, 400);
    camera.rotation.order = "YXZ";
    const tex = softTexture(glowAlpha);
    const glow = (color, size, x, y, z, opacity) => {
        const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, color, transparent: true, opacity, depthWrite: false, blending: THREE.AdditiveBlending }));
        s.position.set(x, y, z); s.scale.setScalar(size); return s;
    };
    const dome = sky(), sea = water();
    scene.add(dome, sea);
    const stars = new Float32Array(1500);
    for (let i = 0; i < 500; i++) {
        const a = i * 2.399963, h = .04 + .96 * ((i * .7548776662) % 1), r = Math.sqrt(1 - h * h);
        stars.set([Math.cos(a) * r * 170, h * 170, Math.sin(a) * r * 170], i * 3);
    }
    const starPoints = new THREE.Points(new THREE.BufferGeometry().setAttribute("position", new THREE.BufferAttribute(stars, 3)),
        new THREE.PointsMaterial({ color: 0xdfe6ff, map: tex, transparent: true, depthWrite: false, size: 5 * ratio, sizeAttenuation: false, fog: false }));
    const moon = new THREE.Group(), disc = new THREE.Sprite(new THREE.SpriteMaterial({ color: 0xfbf3d2, fog: false, transparent: true }));
    disc.material.map = softTexture(discAlpha); disc.scale.setScalar(8);
    const halo = glow(0xfbf3d2, 34, 0, 0, 0, .35); halo.material.fog = false;
    moon.add(halo, disc); scene.add(starPoints, moon);

    scene.add(new THREE.HemisphereLight(0x8fa6e8, 0x1b1430, 1.5));
    const moonlight = new THREE.DirectionalLight(0xc7d4ff, 1.1); moonlight.position.copy(MOON); scene.add(moonlight);
    const lantern = new THREE.PointLight(0xffc46b, 5, 7, 1.4); scene.add(lantern);       // the visitor's own light: local, never sums

    ground(scene); sala(scene, glow); faraway(scene, glow); lotuses(scene);
    const objs = things(scene, THINGS), marks = {};
    for (const t of THINGS) {                                                            // a soft light so small things can be found
        const size = t.size > 2 ? 2.2 : 1.1;
        marks[t.id] = glow(C.lamp, size, t.at[0], Math.max(t.y, size * .5), t.at[1], .28);
        scene.add(marks[t.id]);
    }

    // ---- state
    const s = { x: 0, z: 0, yaw: 0, pitch: -.05, y: floorAt(0, 0) + EYE, path: [], keys: new Set(), note: null, closed: null,
        tour: null, clock: 0, pulse: { id: null, t: 9 }, face: null };

    const angle = (a, b) => Math.atan2(Math.sin(b - a), Math.cos(b - a));
    const aim = t => {                                       // where to look so the thing sits above the note card
        const dx = t.at[0] - s.x, dz = t.at[1] - s.z, d = Math.hypot(dx, dz);
        return { yaw: Math.atan2(-dx, -dz), pitch: Math.max(-.75, Math.atan2(t.y - s.y, d) - .2) };
    };
    function setNote(id) {
        if (s.note === id) return;
        s.note = id; if (id) s.pulse = { id, t: 0 };
        onNote(id);
    }
    function proximity() {
        let best = null, br = 1;
        for (const t of THINGS) {
            const r = Math.hypot(t.at[0] - s.x, t.at[1] - s.z) / t.radius;
            if (r < br) { br = r; best = t.id; }
        }
        if (s.closed) {                                       // stays closed until you have walked away from it
            const t = THINGS.find(x => x.id === s.closed);
            if (Math.hypot(t.at[0] - s.x, t.at[1] - s.z) > t.radius + .6) s.closed = null;
        }
        setNote(best === s.closed ? null : best);
    }

    // ---- the guided walk
    function goStop(i) {
        const t = THINGS[i];
        s.tour = { i, wait: 0, arrived: false }; s.closed = null;
        if (reduced) { [s.x, s.z] = clamp(t.stand); Object.assign(s, aim(t)); s.y = floorAt(s.x, s.z) + EYE; s.path = []; s.tour.arrived = true; }
        else s.path = route([s.x, s.z], t.stand);
        onTour(true);
    }
    function tourStart() {                                    // from the start, or from whichever thing is nearest
        let i = 0, bd = Infinity;
        if (Math.hypot(s.x, s.z) > 2.5) THINGS.forEach((t, k) => { const d = Math.hypot(t.stand[0] - s.x, t.stand[1] - s.z); if (d < bd) { bd = d; i = k; } });
        if (i === THINGS.length - 1) { i = 0; s.x = 0; s.z = 0; s.yaw = 0; s.pitch = -.05; s.note = null; onNote(null); }   // nothing lies beyond: begin again
        s.face = null; goStop(i);
    }
    function tourNext() { if (s.tour) s.tour.i + 1 < THINGS.length ? goStop(s.tour.i + 1) : tourStop(); }
    function tourStop() { if (s.tour) { s.tour = null; s.path = []; onTour(false); } }
    function takeOver() { tourStop(); s.face = null; }

    function moveTo(x, z) {
        const [cx, cz] = clamp([x, z]), d = Math.hypot(cx - s.x, cz - s.z);
        s.x = cx; s.z = cz; return d;
    }
    function step(dt) {
        s.clock += dt; s.pulse.t += dt;
        const k = s.keys, fwd = (k.has("KeyW") || k.has("ArrowUp") ? 1 : 0) - (k.has("KeyS") || k.has("ArrowDown") ? 1 : 0),
            side = (k.has("KeyD") ? 1 : 0) - (k.has("KeyA") ? 1 : 0), turn = (k.has("ArrowLeft") ? 1 : 0) - (k.has("ArrowRight") ? 1 : 0);
        if (turn) s.yaw += turn * 1.8 * dt;
        if (fwd || side) {
            const n = Math.hypot(fwd, side), v = WALK * dt / n, sin = Math.sin(s.yaw), cos = Math.cos(s.yaw);
            moveTo(s.x + (-sin * fwd + cos * side) * v, s.z + (-cos * fwd - sin * side) * v);
            onMove();
        } else if (s.path.length) {
            let go = (s.tour ? TOUR : WALK) * dt;
            while (go > 0 && s.path.length) {
                const [tx, tz] = s.path[0], dx = tx - s.x, dz = tz - s.z, d = Math.hypot(dx, dz);
                if (d <= go) { s.x = tx; s.z = tz; go -= d; s.path.shift(); continue; }
                s.x += dx / d * go; s.z += dz / d * go; go = 0;
                if (s.tour) {                                                          // the guide turns to face the way it walks
                    const want = Math.atan2(-dx, -dz);
                    s.yaw += angle(s.yaw, want) * Math.min(1, dt * 3); s.pitch += (-.12 - s.pitch) * Math.min(1, dt * 3);
                }
            }
            if (!s.path.length && s.tour) s.tour.arrived = true;
        }
        if (s.tour?.arrived && !reduced) {
            const want = aim(THINGS[s.tour.i]), e = Math.min(1, dt * 2.5);
            s.yaw += angle(s.yaw, want.yaw) * e; s.pitch += (want.pitch - s.pitch) * e;
            s.tour.wait += dt;
            if (s.tour.wait > READ_SECONDS) tourNext();
        }
        if (s.face && !s.path.length) {                                             // arrived at a tapped thing: turn to it
            const want = aim(s.face), e = Math.min(1, dt * 3), off = angle(s.yaw, want.yaw);
            s.yaw += off * e; s.pitch += (want.pitch - s.pitch) * e;
            if (Math.abs(off) < .02) s.face = null;
        }
        const y = floorAt(s.x, s.z) + EYE;
        s.y += (y - s.y) * Math.min(1, dt * 8);
        proximity();
    }
    function draw() {
        camera.position.set(s.x, s.y, s.z);
        camera.rotation.set(s.pitch, s.yaw, 0);
        dome.position.copy(camera.position); starPoints.position.copy(camera.position);
        moon.position.copy(MOON).multiplyScalar(150).add(camera.position);
        lantern.position.set(s.x - Math.sin(s.yaw) * 1.4, s.y - .6, s.z - Math.cos(s.yaw) * 1.4);
        const t = reduced ? 0 : s.clock, p = s.pulse;
        sea.material.uniforms.t.value = t;
        const answer = !reduced && p.t > .5 && p.t < 1.3 ? Math.sin((p.t - .5) / .8 * Math.PI) * 3 : 0;   // a thank is answered
        lantern.intensity = 5 * (1 + (reduced ? 0 : .14 * Math.sin(t * Math.PI * 2 * .9))) + answer;
        for (const id in marks) {
            const k = !reduced && id === p.id && p.t < 1.2 ? Math.sin(p.t / 1.2 * Math.PI) : 0;
            const thing = THINGS.find(x => x.id === id), size = (thing.size > 2 ? 2.2 : 1.1) * (1 + k * .9);
            marks[id].scale.setScalar(size); marks[id].material.opacity = .28 + k * .35;
            const dx = thing.at[0] - s.x, dz = thing.at[1] - s.z, back = .35 / Math.max(.001, Math.hypot(dx, dz));
            marks[id].position.set(thing.at[0] + dx * back, Math.max(thing.y, size * .5), thing.at[1] + dz * back);   // never under the water
        }
        const fish = objs.fish.getObjectByName("swim");
        fish.position.set(Math.cos(t * .5) * .5, 0, Math.sin(t * .5) * .35); fish.rotation.y = -t * .5 - Math.PI / 2;
        renderer.render(scene, camera);
    }

    const solid = [];
    scene.traverse(o => { if (o.userData.ground) solid.push(o); });
    const down3 = new THREE.Raycaster();

    // ---- input
    const ray = new THREE.Raycaster(), floor = new THREE.Plane(new THREE.Vector3(0, 1, 0), -.15);
    function thingAt(cx, cy, r) {                            // the nearby thing under the finger, if any
        let best = null, bd = 1;
        for (const t of THINGS) {
            const far = Math.hypot(t.at[0] - s.x, t.at[1] - s.z), v = new THREE.Vector3(t.at[0], t.y, t.at[1]).project(camera);
            if (far > 12 || v.z > 1) continue;
            const reach = Math.max(44, Math.min(120, t.size / 2 / Math.max(far, 1) * r.height / 2 / Math.tan(camera.fov * Math.PI / 360)));
            const d = Math.hypot(r.left + (v.x + 1) / 2 * r.width - cx, r.top + (1 - v.y) / 2 * r.height - cy) / reach;
            if (d < bd) { bd = d; best = t; }
        }
        return best;
    }
    function tap(cx, cy) {
        const r = renderer.domElement.getBoundingClientRect(), hit = new THREE.Vector3();
        draw();
        const thing = thingAt(cx, cy, r);
        if (thing) {
            takeOver(); s.closed = null;
            if (reduced) { [s.x, s.z] = clamp(thing.stand); s.path = []; Object.assign(s, aim(thing)); }
            else { s.path = route([s.x, s.z], thing.stand); s.face = thing; }
            onMove(); return;
        }
        ray.setFromCamera(new THREE.Vector2((cx - r.left) / r.width * 2 - 1, -(cy - r.top) / r.height * 2 + 1), camera);
        let to = ray.ray.intersectPlane(floor, hit) && hit.distanceTo(camera.position) < 40 ? [hit.x, hit.z]
            : [s.x + ray.ray.direction.x * 5, s.z + ray.ray.direction.z * 5];                            // a tap on the sky walks that way
        takeOver();
        if (reduced) { [s.x, s.z] = clamp(to); s.path = []; } else s.path = route([s.x, s.z], to);
        onMove();
    }
    let down = null;
    const canvas = renderer.domElement;
    canvas.addEventListener("pointerdown", e => {
        if (down) return;
        down = { id: e.pointerId, x: e.clientX, y: e.clientY, lx: e.clientX, ly: e.clientY, at: performance.now(), drag: false };
        canvas.setPointerCapture(e.pointerId);
    });
    canvas.addEventListener("pointermove", e => {
        if (!down || e.pointerId !== down.id) return;
        if (!down.drag && Math.hypot(e.clientX - down.x, e.clientY - down.y) > 9) { down.drag = true; takeOver(); onMove(); }
        if (down.drag) {
            const k = 2.4 / Math.max(320, Math.min(canvas.clientWidth, canvas.clientHeight));
            s.yaw += (e.clientX - down.lx) * k; s.pitch = Math.max(-.9, Math.min(.6, s.pitch + (e.clientY - down.ly) * k));
        }
        down.lx = e.clientX; down.ly = e.clientY;
    });
    canvas.addEventListener("pointerup", e => {
        if (!down || e.pointerId !== down.id) return;
        if (!down.drag && performance.now() - down.at < 600) tap(e.clientX, e.clientY);
        down = null;
    });
    canvas.addEventListener("pointercancel", () => { down = null; });
    const walkKeys = /^(Key[WASD]|Arrow(Up|Down|Left|Right))$/;
    addEventListener("keydown", e => {
        if (!walkKeys.test(e.code) || e.metaKey || e.ctrlKey || e.altKey) return;
        e.preventDefault(); takeOver(); s.path = []; s.keys.add(e.code); onMove();     // e.code: works on a Khmer keyboard layout
    });
    addEventListener("keyup", e => s.keys.delete(e.code));
    addEventListener("blur", () => s.keys.clear());

    // ---- size and loop
    function size() {
        const w = el.clientWidth || innerWidth, h = el.clientHeight || innerHeight, a = w / h;
        renderer.setSize(w, h, false);
        canvas.style.width = "100%"; canvas.style.height = "100%";
        camera.aspect = a;                                                  // fov is vertical: widen it on a tall screen
        camera.fov = Math.max(55, Math.min(82, 2 * Math.atan(Math.tan(36 * Math.PI / 180) / a) * 180 / Math.PI));
        camera.updateProjectionMatrix();
    }
    addEventListener("resize", size);
    new ResizeObserver(size).observe(el);       // iOS Safari can give the page a new size without a window resize
    size();

    let last = 0; const times = [];
    function frame(now) {
        const dt = Math.min(.05, last ? (now - last) / 1000 : .016);
        if (last) { times.push(now - last); if (times.length > 90) times.shift(); }
        last = now; step(dt); draw();
    }
    const run = on => { last = 0; renderer.setAnimationLoop(on ? frame : null); };
    document.addEventListener("visibilitychange", () => { s.keys.clear(); run(!document.hidden); });
    run(true);

    return {
        state: s, step, draw, tourStart, tourStop, tourNext,
        close() { if (s.note) { s.closed = s.note; s.pulse.id = null; setNote(null); if (reduced) tourStop(); } },   // no Next button left, so end the tour
        place(id) { const t = THINGS.find(x => x.id === id); if (!t) return false; [s.x, s.z] = clamp(t.stand); s.y = floorAt(s.x, s.z) + EYE; Object.assign(s, aim(t)); return true; },
        walkTo(x, z) { s.path = route([s.x, s.z], [x, z]); },
        screenOf(id) { draw(); const t = THINGS.find(x => x.id === id), v = new THREE.Vector3(t.at[0], t.y, t.at[1]).project(camera), r = canvas.getBoundingClientRect();
            return v.z < 1 && Math.abs(v.x) < 1 && Math.abs(v.y) < 1 ? [r.left + (v.x + 1) / 2 * r.width, r.top + (1 - v.y) / 2 * r.height] : null; },
        onGround(x, z) { scene.updateMatrixWorld(); down3.set(new THREE.Vector3(x, 6, z), new THREE.Vector3(0, -1, 0)); return down3.intersectObjects(solid, false).length > 0; },
        gl: () => renderer.getContext(),
        stats() {
            const ms = times.reduce((a, b) => a + b, 0) / (times.length || 1);
            return { fps: times.length ? Math.round(1000 / ms) : 0, calls: renderer.info.render.calls, triangles: renderer.info.render.triangles,
                ratio, width: canvas.width, height: canvas.height };
        },
        setReduced(v) { reduced = v; },
    };
}
