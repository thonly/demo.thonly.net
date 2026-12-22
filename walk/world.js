// The walkable pond: where you can stand, how you move, the seven things. The look of everything else is in paint.js.
// No framework, so it can move into the site's app later: mount(element, options) returns a controller.
import * as THREE from "../vendor/three-0.184.0/three.module.min.js";
import { C, MOON, U, glowAlpha, mesh, paint, scenery, shadeTree, softTexture } from "./paint.js?v=ec796984";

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

// ------------------------------------------------------------ the seven things (letter, page, rice, fish and boat are still plain shapes)
const box = (w, h, d) => new THREE.BoxGeometry(w, h, d);
const cyl = (a, b, h, n = 8) => new THREE.CylinderGeometry(a, b, h, n);
function things(scene, THINGS) {
    const objs = {};
    const wood = paint(C.wood, { scale: 3 }), paper = paint(C.paper, { emit: .55, scale: 4 }), ink = paint(C.ink, { emit: .5 });
    for (const t of THINGS) {
        const g = new THREE.Group(); g.position.set(t.at[0], 0, t.at[1]); scene.add(g); objs[t.id] = g;
        g.rotation.y = Math.atan2(t.stand[0] - t.at[0], t.stand[1] - t.at[1]);
        if (t.id === "letter") {
            mesh(cyl(.05, .07, .9), wood, 0, .45, 0, g); mesh(box(.42, .04, .32), wood, 0, .9, 0, g);
            const e = mesh(box(.3, .2, .02), paper, 0, 1.03, 0, g); e.rotation.x = -.35;
            mesh(box(.2, .015, .005), ink, 0, .02, .015, e); mesh(box(.14, .015, .005), ink, 0, -.03, .015, e);
        } else if (t.id === "page") {
            mesh(box(.7, .06, .5), wood, 0, .55, 0, g);
            for (const x of [-.3, .3]) for (const z of [-.2, .2]) mesh(cyl(.025, .025, .5, 6), wood, x, .3, z, g);
            const p = mesh(box(.3, .42, .012), paper, 0, .78, 0, g); p.rotation.x = -.6;
            for (let i = 0; i < 6; i++) mesh(box(i === 5 ? .11 : .22, .012, .004), ink, i === 5 ? -.055 : 0, .14 - i * .055, .01, p);
        } else if (t.id === "rice") {
            mesh(cyl(.45, .45, .03, 20), paint(0x8a6a3f, { scale: 3 }), 0, .17, 0, g);
            mesh(cyl(.11, .06, .09, 16), paint(C.blue, { emit: .2 }), 0, .23, 0, g);
            mesh(new THREE.SphereGeometry(.1, 14, 8, 0, Math.PI * 2, 0, Math.PI / 2), paint(C.white, { emit: .6 }), 0, .275, 0, g).scale.y = .6;
        } else if (t.id === "fish") {
            const f = new THREE.Group(), skin = paint(C.fish, { emit: .35, scale: 4 }); f.name = "swim"; g.add(f);
            mesh(new THREE.SphereGeometry(.2, 12, 8), skin, 0, .02, 0, f).scale.set(1, .55, .45);
            const tail = mesh(new THREE.ConeGeometry(.11, .16, 3), skin, -.25, .02, 0, f);
            tail.rotation.z = -Math.PI / 2; tail.scale.z = .25;
            mesh(new THREE.SphereGeometry(.018, 6, 6), paint(0x0b1030), .14, .06, .085, f);
        } else if (t.id === "tree") {
            shadeTree(g);
        } else if (t.id === "tonle") {
            const hull = mesh(new THREE.SphereGeometry(1, 16, 8, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2), paint(0xb9804c, { side: THREE.DoubleSide, scale: 2 }), 0, .34, 0, g);
            hull.scale.set(2.2, .38, .55);
            mesh(new THREE.SphereGeometry(.1, 10, 8), paint(C.lamp, { emit: 1 }), 1.3, .52, 0, g);
        }
    }
    return objs;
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
    const camera = new THREE.PerspectiveCamera(60, 1, .05, 400);
    camera.rotation.order = "YXZ";
    const tex = softTexture(glowAlpha);
    const glow = (color, size, x, y, z, opacity) => {
        const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, color, transparent: true, opacity, depthWrite: false, blending: THREE.AdditiveBlending }));
        s.position.set(x, y, z); s.scale.setScalar(size); return s;
    };
    const { dome, starPoints, moon, lampHalo } = scenery(scene, { segments: CAPS, clamp, ratio, glow });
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
        U.lantern.value.set(s.x - Math.sin(s.yaw) * 1.4, s.y - 1.45, s.z - Math.cos(s.yaw) * 1.4);       // the visitor's own light: local, never sums
        const t = reduced ? 0 : s.clock, p = s.pulse;
        U.t.value = t;
        const answer = !reduced && p.t > .5 && p.t < 1.3 ? Math.sin((p.t - .5) / .8 * Math.PI) * 3 : 0;   // a thank is answered
        U.lanternGlow.value = 1 + (reduced ? 0 : .22 * Math.sin(t * Math.PI * 2 * .9)) + answer * .6;
        for (const id in marks) {
            const k = !reduced && id === p.id && p.t < 1.2 ? Math.sin(p.t / 1.2 * Math.PI) : 0;
            const thing = THINGS.find(x => x.id === id), size = (thing.size > 2 ? 2.2 : 1.1) * (1 + k * .9);
            marks[id].scale.setScalar(size); marks[id].material.opacity = .28 + k * .35;
            const dx = thing.at[0] - s.x, dz = thing.at[1] - s.z, back = .35 / Math.max(.001, Math.hypot(dx, dz));
            marks[id].position.set(thing.at[0] + dx * back, Math.max(thing.y, size * .5), thing.at[1] + dz * back);   // never under the water
        }
        const nearness = (x, z) => Math.max(0, Math.min(1, (Math.hypot(x - s.x, z - s.z) - .6) / 2));      // a glow you walk into must not fill the screen
        lampHalo.material.opacity = .62 * nearness(0, -38);
        for (const thing of THINGS) marks[thing.id].material.opacity *= .15 + .85 * nearness(thing.at[0], thing.at[1]);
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
