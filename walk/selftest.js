// walk.html?selftest — drives the walker without waiting for frames and writes what it found to the page.
import { clamp } from "./world.js?v=c895ccd8";

export async function run(walk, THINGS) {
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

    // everywhere you can stand has something drawn under it (asked of the scene, not of the walking rule)
    const floating = [];
    for (let x = -4; x <= 13; x += .2) for (let z = 2; z >= -53; z -= .2) {
        const c = clamp([x, z]);
        if (Math.hypot(c[0] - x, c[1] - z) < 1e-6 && !walk.onGround(x, z)) floating.push(`${x.toFixed(1)},${z.toFixed(1)}`);
    }
    ok("nowhere to stand is over open water", floating.length === 0, floating.length ? `${floating.length} spots, e.g. ${floating[0]}` : "");

    // a finger on the thing itself, from a few meters off, ends at that thing with its note
    const canvas = document.querySelector("#world canvas");
    const finger = ([x, y]) => ["pointerdown", "pointerup"].forEach(type =>
        canvas.dispatchEvent(new PointerEvent(type, { pointerId: 9, pointerType: "touch", isPrimary: true, bubbles: true, clientX: x, clientY: y })));
    const from = { letter: [0, -1], page: [0, -6], rice: [0, -12], fish: [0, -18], tree: [.5, -24], sala: [0, -27], tonle: [4.5, -45.5] };
    for (const thing of THINGS) {
        walk.tourStop(); s.path = []; s.note = null; s.closed = null; [s.x, s.z] = from[thing.id];
        s.yaw = Math.atan2(-(thing.at[0] - s.x), -(thing.at[1] - s.z)); s.pitch = -.2;
        const at = walk.screenOf(thing.id);
        if (at) finger(at);
        steps(20);
        ok(`tapping the ${thing.id} itself reaches it`, s.note === thing.id, at ? `at ${s.x.toFixed(1)},${s.z.toFixed(1)} note ${s.note}` : "off screen");
    }

    // pressing the guided walk again at its last stop starts over, at the first thing
    walk.tourStop(); walk.place("tonle"); steps(1); walk.tourStart();
    ok("the guided walk starts over from the far end", s.tour?.i === 0, `stop ${s.tour?.i}`);
    walk.tourStop();

    // a lost graphics context shows the words page, and a restored one brings the world back
    const lose = walk.gl().getExtension("WEBGL_lose_context"), pause = () => new Promise(r => setTimeout(r, 300));
    if (lose) {
        lose.loseContext(); await pause();
        ok("losing the context shows the words", !document.getElementById("words").hidden);
        lose.restoreContext(); await pause();
        ok("restoring it brings the world back", document.getElementById("words").hidden && !document.getElementById("world").hidden);
    } else ok("can lose the context to test it", false);

    const pre = document.createElement("pre");
    pre.id = "selftest"; pre.textContent = out.join("\n");
    pre.style.cssText = "position:fixed;inset:80px 8px auto 8px;z-index:9;background:#000;color:#fff;padding:8px;font-size:12px;white-space:pre-wrap";
    document.body.append(pre);
}
