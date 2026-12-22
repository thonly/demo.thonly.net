// walk.html?selftest — drives the walker without waiting for frames and writes what it found to the page.
import { clamp } from "./world.js?v=dcf22954";

export function run(walk, THINGS) {
    const out = [], s = walk.state;
    const ok = (name, pass, more = "") => out.push(`${pass ? "PASS" : "FAIL"} ${name}${more ? " · " + more : ""}`);
    const dry = () => { const c = clamp([s.x, s.z]); return Math.hypot(c[0] - s.x, c[1] - s.z) < 1e-6; };
    const steps = (seconds, each) => { for (let i = 0; i < seconds * 30; i++) { walk.step(1 / 30); each?.(); } };

    // every note opens on approach, walking there from wherever the last one left us
    let wet = 0;
    for (const t of THINGS) {
        walk.walkTo(t.stand[0], t.stand[1]);
        steps(30, () => { if (!dry()) wet++; });
        ok(`walk to ${t.id} opens its note`, s.note === t.id, `at ${s.x.toFixed(1)},${s.z.toFixed(1)} note ${s.note}`);
    }
    ok("never in the water while walking", wet === 0, `${wet} frames wet`);

    // a tap far out on the water walks to the nearest ground, not into it
    for (const [x, z] of [[20, -10], [-20, -40], [30, -80], [0, 30]]) { walk.walkTo(x, z); steps(40, () => { if (!dry()) wet++; }); }
    ok("a target in the water stays dry", wet === 0 && dry());

    // holding a key against the edge slides, never leaves the path
    for (const key of ["KeyW", "KeyA", "KeyS", "KeyD"]) { s.keys.add(key); steps(12, () => { if (!dry()) wet++; }); s.keys.delete(key); }
    ok("keys never leave the path", wet === 0);

    // closing a note keeps it closed until you walk away
    walk.place("letter"); steps(1); walk.close(); steps(2);
    ok("a closed note stays closed", s.note === null);
    walk.walkTo(0, -20); steps(20); walk.walkTo(THINGS[0].stand[0], THINGS[0].stand[1]); steps(20);
    ok("and opens again on return", s.note === "letter", `note ${s.note}`);

    // the guided walk reaches all seven, in order, and ends
    s.x = 0; s.z = 0; s.note = null; s.closed = null; s.path = [];
    walk.tourStart();
    const seen = []; let t = 0;
    while (s.tour && t < 400) { steps(1, () => { if (s.tour?.arrived && s.note && seen.at(-1) !== s.note) seen.push(s.note); if (!dry()) wet++; }); t++; }
    ok("the tour reads all seven in order", seen.join() === THINGS.map(x => x.id).join(), seen.join(" "));
    ok("the tour ends", !s.tour, `${t} s`);
    ok("never in the water on the tour", wet === 0);

    // reduced motion: cuts between still views, Next moves on, closing a note ends the tour
    walk.setReduced(true); s.x = 0; s.z = 0; s.note = null; s.closed = null; s.path = []; s.keys.clear();
    walk.tourStart();
    const stills = [];
    for (let i = 0; i < THINGS.length && s.tour; i++) { walk.step(1 / 30); stills.push(s.note); walk.step(20); walk.tourNext(); }
    ok("still views: Next reads all seven, then ends", stills.join() === THINGS.map(x => x.id).join() && !s.tour, stills.join(" "));
    walk.tourStart(); walk.step(1 / 30); walk.close();
    ok("still views: closing a note ends the tour", !s.tour && s.note === null);
    walk.setReduced(false);

    const pre = document.createElement("pre");
    pre.id = "selftest"; pre.textContent = out.join("\n");
    pre.style.cssText = "position:fixed;inset:80px 8px auto 8px;z-index:9;background:#000;color:#fff;padding:8px;font-size:12px;white-space:pre-wrap";
    document.body.append(pre);
}
