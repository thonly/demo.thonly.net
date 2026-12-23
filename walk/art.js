// The five small things, painted: the letter, the typed page, the bowl of rice, the fish and the boat.
// Shapes and colors follow the drawings. Each is built facing +z, the side the visitor stands on.
import * as THREE from "../vendor/three-0.184.0/three.module.min.js";
import { C, at, box, cyl, dataTexture, instances, lattice, merge, mesh, paint, random, softTexture, glowAlpha, wobble } from "./paint.js?v=5a27546a";

const rgb = hex => [hex >> 16 & 255, hex >> 8 & 255, hex & 255];

// ------------------------------------------------------------ pictures made from numbers
/** A canvas of numbers: a base color with a little grain, and a round brush. */
function sheet(w, h, base, grain, seed) {
    const data = new Uint8Array(w * h * 4), n = lattice(32, seed), c = rgb(base);
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
        const i = (y * w + x) * 4, k = 1 + (n(x / w, y / h) - .5) * grain;
        data[i] = Math.min(255, c[0] * k); data[i + 1] = Math.min(255, c[1] * k); data[i + 2] = Math.min(255, c[2] * k); data[i + 3] = 255;
    }
    const dab = (cx, cy, r, color, alpha = 1) => {
        const col = rgb(color);
        for (let y = Math.max(0, Math.floor(cy - r - 1)); y < Math.min(h, cy + r + 1); y++)
            for (let x = Math.max(0, Math.floor(cx - r - 1)); x < Math.min(w, cx + r + 1); x++) {
                const a = Math.max(0, Math.min(1, r + .5 - Math.hypot(x - cx, y - cy))) * alpha, i = (y * w + x) * 4;
                for (let j = 0; j < 3; j++) data[i + j] = data[i + j] * (1 - a) + col[j] * a;
            }
    };
    return { dab, texture: () => dataTexture(data, w, h) };
}
/** Marks, not letters in any script: looping pen strokes, or (typed) small separate strikes. `from` is from the top. */
function written(w, h, rows, { seed, typed = false, mark = false }) {
    const s = sheet(w, h, 0xf5e8c6, .1, seed), r = random(seed);
    rows.forEach(([from, start, end], row) => {
        const y = h - from * h;
        let x = start * w;
        while (x < end * w - 6) {
            const stop = Math.min(end * w, x + 10 + r() * 18);
            if (typed) for (; x < stop; x += 6) {
                const tall = 1.5 + r() * 3, lean = (r() - .5) * 3;
                for (let k = 0; k <= 1; k += .25) s.dab(x + lean * k, y - 1.5 + tall * k, 1.5, 0x6d5130, 1);
                s.dab(x + 1.5 + r(), y - 1.5 + r() * 3, 1.45, 0x6d5130, .9);
            }
            else for (const from0 = x, beat = .55 + r() * .25; x < stop; x += .5) {                    // loops, as a quick hand makes them
                const a = (x - from0) * beat, tall = Math.sin(a * .31 + row) > .8 ? 2 : 1;
                s.dab(x + Math.sin(a) * 2.6, y + (1 - Math.cos(a)) * 2.6 * tall - 2 + (x - from0) * .06, 1.15, 0x6d5130, .92);
            }
            x += 8 + r() * 4;
        }
        if (mark && row === rows.length - 1) for (let k = -7; k <= 7; k++) s.dab(end * w + 9, y + k, 2.2, 0xc2571f);
    });
    return s.texture();
}
function weave(size = 128) {
    const s = sheet(size, size, 0xa9814e, .25, 51), c = size / 2;
    for (let ring = 5; ring < c; ring += 5.5) for (let k = 0; k < ring * 1.7; k++) {
        const a = k / (ring * 1.7) * Math.PI * 2 + ring;
        if (k % 2 === 0) for (let j = 0; j < 4; j++) s.dab(c + Math.cos(a + j * .045) * ring, c + Math.sin(a + j * .045) * ring, 1.5, ring % 11 < 5.5 ? 0x7d5a33 : 0xc9a36a, .8);
    }
    return s.texture();
}

const plane = (w, h) => new THREE.PlaneGeometry(w, h);
/** A flat shape from points, in the x-y plane. */
const flat = points => new THREE.ShapeGeometry(new THREE.Shape(points.map(([x, y]) => new THREE.Vector2(x, y))));
function stripGeometry(rows) {                                    // rows of points, joined into one surface
    const pos = [], uv = [];
    for (let i = 0; i + 1 < rows.length; i++) for (let j = 0; j + 1 < rows[i].length; j++) {
        const q = [[i, j], [i + 1, j], [i + 1, j + 1], [i, j + 1]];
        for (const k of [0, 1, 2, 0, 2, 3]) { const [a, b] = q[k]; pos.push(...rows[a][b]); uv.push(a / (rows.length - 1), b / (rows[a].length - 1)); }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
    g.computeVertexNormals();
    return g;
}
const soft = (color, opacity) => new THREE.MeshBasicMaterial({ color, opacity, transparent: true, depthWrite: false, side: THREE.DoubleSide });

// ------------------------------------------------------------ the letter a teacher read aloud
export function letter(g) {
    const wood = paint(C.wood, { tint: 0x6f4936, tintAmt: .6, scale: 3 });
    mesh(merge([[wobble(cyl(.05, .072, 1.22, 10, 6), .012, 6), at(0, .29, 0)], [box(.48, .045, .34), at(0, .9, 0, .12)], [box(.48, .03, .03), at(0, .925, .16, .12)]]), wood, 0, 0, 0, g);
    const a = new THREE.Group(); a.position.set(0, .93, .02); a.rotation.x = -.42; g.add(a);
    mesh(merge([[plane(.38, .23), at(0, .115, -.006)]]), paint(0xdcc894, { emit: .5, scale: 4 }), 0, 0, 0, a);                          // the back of the envelope
    mesh(flat([[-.19, .23], [.19, .23], [0, .37]]), paint(0xcdb580, { emit: .45, scale: 4, side: THREE.DoubleSide }), 0, 0, -.008, a);      // its flap, open
    const map = written(160, 176, [[.14, .1, .62], [.24, .1, .9], [.33, .1, .86], [.42, .1, .9], [.51, .1, .55], [.62, .52, .86]], { seed: 8 });
    mesh(plane(.3, .33), paint(0xffffff, { emit: .62, scale: 4, map, side: THREE.DoubleSide }), .004, .245, 0, a);                                  // the sheet, rising out
    mesh(flat([[-.19, 0], [.19, 0], [.19, .23], [0, .095], [-.19, .23]]), paint(0xf1e2bc, { emit: .55, scale: 4 }), 0, 0, .012, a);        // the front pocket
    const fold = paint(0xb59a68, { emit: .4 });
    mesh(merge([[box(.215, .006, .004), at(-.095, .05, .015, 0, 0, .49)], [box(.215, .006, .004), at(.095, .05, .015, 0, 0, -.49)]]), fold, 0, 0, 0, a);
    mesh(cyl(.012, .012, .1, 8), paint(0xe9e6da, { emit: .5 }), .17, .933, .11, g).rotation.set(0, .5, Math.PI / 2);                        // a stick of chalk
}

// ------------------------------------------------------------ the page a father types
export function page(g) {
    const wood = paint(C.wood, { tint: 0x6f4936, tintAmt: .6, scale: 3 }), dark = paint(0x5b4038, { scale: 3 });
    mesh(box(.76, .045, .54), wood, 0, .55, 0, g);
    mesh(merge([[box(.66, .07, .44), at(0, .5, 0)]]), dark, 0, 0, 0, g);
    const legs = [];
    for (const x of [-1, 1]) for (const z of [-1, 1]) legs.push([cyl(.028, .022, .66, 8), at(x * .31, .2, z * .2, z * .07, 0, -x * .07)]);     // down into the water
    mesh(merge(legs), wood, 0, 0, 0, g);
    const a = new THREE.Group(); a.position.set(0, .575, .02); a.rotation.x = -.62; g.add(a);
    const map = written(192, 264, [[.13, .12, .88], [.22, .12, .83], [.31, .12, .88], [.4, .12, .72], [.49, .12, .88], [.58, .12, .8], [.67, .12, .86], [.76, .12, .52]],
        { typed: true, seed: 19, mark: true });
    mesh(plane(.34, .47), paint(0xffffff, { emit: .6, scale: 4, map }), 0, .235, 0, a);
    mesh(plane(.34, .47), paint(0xd9c597, { emit: .3, scale: 4, side: THREE.BackSide }), 0, .235, -.003, a);
}

// ------------------------------------------------------------ a bowl of rice on a woven tray that floats
export function rice(g) {
    mesh(merge([[cyl(.44, .41, .05, 32), at(0, .02, 0)], [new THREE.TorusGeometry(.43, .022, 8, 40), at(0, .046, 0, Math.PI / 2)]]), paint(0x8a6a3f, { tint: 0x6f5030, tintAmt: .7, scale: 4 }), 0, 0, 0, g);
    mesh(new THREE.CircleGeometry(.42, 40), paint(0xffffff, { scale: 4, map: weave() }), 0, .047, 0, g).rotation.x = -Math.PI / 2;
    const lathe = points => { const l = new THREE.LatheGeometry(points.map(([x, y]) => new THREE.Vector2(x, y)), 28); l.computeVertexNormals(); return l; };
    mesh(lathe([[0, 0], [.085, 0], [.09, .022], [.155, .06], [.19, .14], [.183, .15], [.168, .142], [0, .12]]), paint(0x3f7fbf, { tint: 0x2f6fae, tintAmt: .5, emit: .2, scale: 4 }), 0, .047, 0, g);
    mesh(new THREE.TorusGeometry(.172, .007, 6, 40), paint(0xe9f2ff, { emit: .5 }), 0, .148, 0, g).rotation.x = Math.PI / 2;
    const white = paint(0xfffdf6, { emit: .55, scale: 6 }), r = random(33);
    mesh(wobble(new THREE.SphereGeometry(.166, 24, 12, 0, Math.PI * 2, 0, Math.PI / 2), .006, 7), white, 0, .183, 0, g).scale.y = .55;
    const grains = [];
    for (let i = 0; i < 150; i++) {
        const a = r() * Math.PI * 2, up = r(), k = Math.sqrt(1 - up * up);
        grains.push([at(Math.cos(a) * k * .163, .183 + up * .093, Math.sin(a) * k * .163, r() - .5, r() * 6.3, r() - .5, .015, .009, .009), r() < .7 ? 0xfffdf6 : 0xe9e4d2]);
    }
    instances(g, new THREE.IcosahedronGeometry(1, 0), paint(0xffffff, { emit: .6, scale: 6 }), grains);
    mesh(merge([[new THREE.SphereGeometry(.05, 12, 8), at(.27, .062, .1, 0, -.5, 0, 1.25, .3, .85)], [box(.17, .014, .022), at(.27, .066, -.01, 0, 1.15, 0)]]), paint(0xc9a86a, { emit: .2, scale: 4 }), 0, 0, 0, g);
    const curls = [-.055, .06].map((x, i) => {
        const rows = [];
        for (let k = 0; k <= 20; k++) {
            const u = k / 20, mid = Math.sin(u * 7 + i * 2) * .034 * (.3 + u), w = .003 + .013 * Math.sin(Math.PI * u);
            rows.push([[mid - w, u * .34, 0], [mid + w, u * .34, 0]]);
        }
        const m = mesh(stripGeometry(rows), soft(0xcfd9f5, .3), x, .3, 0, g);
        m.userData.x = x;
        return m;
    });
    return t => curls.forEach((m, i) => {
        m.position.x = m.userData.x + Math.sin(t * .9 + i * 2) * .012;
        m.scale.y = 1 + .09 * Math.sin(t * .7 + i);
        m.material.opacity = .26 + .09 * Math.sin(t * 1.1 + i * 2.4);
    });
}

// ------------------------------------------------------------ a fish, alive (seen mostly from above)
export function fish(g) {
    const f = new THREE.Group(); f.name = "swim"; g.add(f);
    const teal = paint(C.fish, { tint: 0x54b0ae, tintAmt: .8, emit: .42, scale: 7, side: THREE.DoubleSide }), deep = paint(0x3f8f95, { emit: .4, scale: 6, side: THREE.DoubleSide });
    const half = u => .006 + .092 * Math.pow(Math.sin(Math.PI * Math.pow(u, .85)), .8);
    const rows = [];
    for (let i = 0; i <= 20; i++) {
        const u = i / 20, w = half(u), h = w * .72, x = -.23 + .5 * u;
        rows.push(Array.from({ length: 13 }, (_, j) => { const a = j / 12 * Math.PI * 2; return [x, Math.sin(a) * h, Math.cos(a) * w]; }));
    }
    mesh(stripGeometry(rows), teal, 0, 0, 0, f);
    const spine = [];
    for (let i = 3; i <= 17; i++) { const u = i / 20, w = .018 * Math.sin(Math.PI * u); spine.push([[-.23 + .5 * u, half(u) * .72 + .002, -w], [-.23 + .5 * u, half(u) * .72 + .002, w]]); }
    mesh(stripGeometry(spine), deep, 0, 0, 0, f);
    const fins = [];
    for (const side of [-1, 1]) fins.push([flat([[.1, 0], [-.02, .085], [-.01, 0]]), at(0, .012, side * .07, side * Math.PI / 2)]);
    mesh(merge(fins), deep, 0, 0, 0, f);
    mesh(merge([-1, 1].map(side => [new THREE.SphereGeometry(.017, 8, 8), at(.19, .044, side * .047)])), paint(0x0b1030, { emit: 1 }), 0, 0, 0, f);
    const tail = new THREE.Group(); tail.position.set(-.22, .008, 0); f.add(tail);
    mesh(flat([[0, 0], [-.19, .12], [-.11, 0], [-.19, -.12]]), teal, 0, 0, 0, tail).rotation.x = -Math.PI / 2 + .5;
    const rings = [0, 1].map(() => mesh(new THREE.RingGeometry(.93, 1, 48), soft(0xa8e0ff, .4), 0, .006, 0, g));
    rings.forEach(m => m.rotation.x = -Math.PI / 2);
    return (t, still) => {
        f.position.set(Math.cos(t * .5) * .5, .035, Math.sin(t * .5) * .35); f.rotation.y = -t * .5 - Math.PI / 2 + Math.sin(t * 5 + 1) * .05;
        tail.rotation.y = Math.sin(t * 5) * .45;
        rings.forEach((m, i) => {                                  // rings spread and fade: the water moves, and nothing streams
            const p = (t / 3.2 + i * .5) % 1;
            m.visible = !still; m.position.set(f.position.x, .006, f.position.z); m.scale.setScalar(.22 + p * .6); m.material.opacity = .42 * (1 - p);
        });
    };
}

// ------------------------------------------------------------ an empty boat
export const LANTERN = [1.02, .66, 0];
export function boat(g) {
    const rock = new THREE.Group(); g.add(rock);
    const half = u => .34 * Math.pow(Math.max(0, 1 - u * u), .65) + .006;
    const rim = u => .2 + .33 * Math.pow(Math.abs(u), 3.2), keel = u => -.1 + .6 * Math.pow(Math.abs(u), 5);
    const point = (u, v) => [u * 1.5, keel(u) + (rim(u) - keel(u)) * Math.pow(Math.abs(v), 2.4), half(u) * v];
    const rows = Array.from({ length: 33 }, (_, i) => Array.from({ length: 13 }, (_, j) => point(i / 16 - 1, j / 6 - 1)));
    mesh(stripGeometry(rows), paint(0xb9804c, { tint: 0x8a5a3c, tintAmt: .75, scale: 2.2, side: THREE.DoubleSide }), 0, 0, 0, rock);
    const line = (v, lift) => new THREE.CatmullRomCurve3(Array.from({ length: 33 }, (_, i) => { const p = point(i / 16 - 1, v); return new THREE.Vector3(p[0], p[1] + lift, p[2]); }));
    mesh(merge([-1, 1].map(v => [new THREE.TubeGeometry(line(v, .004), 40, .022, 6)])), paint(0xf0c68a, { emit: .25, scale: 4 }), 0, 0, 0, rock);
    mesh(merge([-.76, .76].map(v => [new THREE.TubeGeometry(line(v, .002), 40, .007, 4)])), paint(0x6f4936), 0, 0, 0, rock);
    const wood = paint(0x8a5f43, { scale: 4 });
    const seats = [-.34, .3].map(u => [box(.11, .028, half(u) * 1.86), at(u * 1.5, rim(u) - .045, 0)]);
    mesh(merge([...seats, [cyl(.015, .015, .95, 6), at(-.3, .215, .02, 0, .28, Math.PI / 2 - .03)], [box(.27, .014, .11), at(.24, .23, -.13, 0, .28, 0)]]), wood, 0, 0, 0, rock);
    const [lx, ly] = LANTERN;
    mesh(merge([[cyl(.015, .022, .52, 6), at(lx, .34, 0)], [cyl(.075, .075, .018, 12), at(lx, ly - .075, 0)], [new THREE.ConeGeometry(.085, .07, 12), at(lx, ly + .095, 0)]]), paint(0x5b4038), 0, 0, 0, rock);
    mesh(new THREE.SphereGeometry(.058, 14, 12), paint(0xffe3ab, { emit: 1 }), lx, ly, 0, rock).scale.y = 1.25;
    const under = mesh(plane(3.2, .75), new THREE.MeshBasicMaterial({ map: softTexture(glowAlpha), color: 0xc99a6a, opacity: .3, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }), 0, .008, .06, g);
    under.rotation.x = -Math.PI / 2;
    return t => { rock.position.y = Math.sin(t * 1.1) * .012; rock.rotation.x = Math.sin(t * .8) * .03; };
}
