// A quiet night at a pond, made in the page: water, crickets, now and then a frog. Nothing to download or license.
// No steady beat and no swell: events fall at irregular times. It is silent until the visitor turns it on.

export const LEVEL = 4.4;       // measured offline: a quiet bed; measured through a 500 Hz high-pass too, since a phone speaker plays little below that

function random(seed) { let s = seed % 2147483647 || 1; return () => (s = (s * 16807) % 2147483647) / 2147483647; }

/** Build the night into any audio context. schedule(to) adds everything that happens before time `to`. */
export function night(ctx, out, seed = 5) {
    const r = random(seed), between = (a, b) => a + (b - a) * r();
    const noise = ctx.createBuffer(1, ctx.sampleRate * 6, ctx.sampleRate), samples = noise.getChannelData(0);
    for (let i = 0; i < samples.length; i++) samples[i] = r() * 2 - 1;
    const source = () => { const s = ctx.createBufferSource(); s.buffer = noise; s.loop = true; return s; };
    const filter = (type, frequency, Q = .7) => { const f = ctx.createBiquadFilter(); f.type = type; f.frequency.value = frequency; f.Q.value = Q; return f; };
    const gain = v => { const g = ctx.createGain(); g.gain.value = v; return g; };
    const pan = v => { const p = ctx.createStereoPanner(); p.pan.value = v; return p; };
    const chain = (...nodes) => { nodes.reduce((a, b) => (a.connect(b), b)); return nodes[0]; };

    // the still water and the air above it
    const air = gain(.065), bed = source();
    chain(bed, filter("lowpass", 520), filter("highpass", 60), air, out);
    const slow = ctx.createOscillator(), depth = gain(.016);
    slow.frequency.value = .083; chain(slow, depth); depth.connect(air.gain);
    const ripple = gain(.017), rippleDepth = gain(.006), rippler = source();          // the water a phone speaker can play
    chain(rippler, filter("bandpass", 950, .6), ripple, out);
    chain(slow, rippleDepth); rippleDepth.connect(ripple.gain);
    bed.start(); slow.start(); rippler.start(0, 4.1);

    // water touching the bank, at no particular time
    const lap = gain(0), lapPan = pan(0), lapper = source();
    chain(lapper, filter("bandpass", 620, 1.4), lap, lapPan, out);
    lapper.start(0, 2.3);

    const crickets = [[4150, -.7, .018], [4700, .55, .013], [5250, .1, .008]].map(([frequency, where, level]) => {
        const o = ctx.createOscillator(), g = gain(0);
        o.frequency.value = frequency; chain(o, g, pan(where), out); o.start();
        return { g: g.gain, level, next: between(.2, 3), left: Math.round(between(4, 12)), every: between(.6, .95) };
    });

    const frogGain = gain(0), frogPan = pan(0), frog = ctx.createOscillator();
    frog.type = "sawtooth"; frog.frequency.value = 135;
    chain(frog, filter("bandpass", 640, 6), filter("lowpass", 1100), frogGain, frogPan, out);
    frog.start();

    let nextLap = 1.2, nextFrog = between(3, 7);
    function schedule(to) {
        const now = ctx.currentTime;
        for (const c of crickets) {
            if (c.next < now) c.next = now + .05;                        // after a pause: carry on, never catch up in a burst
            while (c.next < to) {
                for (let k = 0; k < 3; k++) {
                    const t = c.next + k * .047;
                    c.g.setValueAtTime(0, t); c.g.linearRampToValueAtTime(c.level * (k === 1 ? 1 : .75), t + .008); c.g.linearRampToValueAtTime(0, t + .028);
                }
                c.next += c.every * between(.9, 1.12);
                if (--c.left <= 0) { c.next += between(1.8, 6); c.left = Math.round(between(4, 12)); c.every = between(.6, .95); }
            }
        }
        if (nextLap < now) nextLap = now + .3;
        while (nextLap < to) {
            const t = nextLap, g = lap.gain;
            lapPan.pan.setValueAtTime(between(-.6, .6), t);
            g.setValueAtTime(0, t); g.linearRampToValueAtTime(between(.045, .1), t + between(.25, .5)); g.linearRampToValueAtTime(0, t + between(.9, 1.5));
            nextLap += between(2, 5.5);
        }
        if (nextFrog < now) nextFrog = now + 2;
        while (nextFrog < to) {
            const calls = r() < .45 ? 2 : 1, level = between(.04, .085);
            frogPan.pan.setValueAtTime(between(-.8, .8), nextFrog);
            for (let n = 0; n < calls; n++) {
                const t = nextFrog + n * .48;
                frog.frequency.setValueAtTime(between(122, 150), t);
                for (let k = 0; k < 9; k++) {
                    const p = t + k * .031, shape = Math.sin(Math.PI * (k + 1) / 10);
                    frogGain.gain.setValueAtTime(0, p); frogGain.gain.linearRampToValueAtTime(level * shape, p + .009); frogGain.gain.linearRampToValueAtTime(0, p + .027);
                }
            }
            nextFrog += between(7, 19);
        }
    }
    return { schedule };
}

/** The on/off switch. Call set(true) only from a tap or a key press: phones allow sound to start no other way. */
export function sound() {
    let ctx = null, master = null, scene = null, timer = 0, on = false, quiet = 0;
    const tick = () => { if (ctx.state === "running") scene.schedule(ctx.currentTime + 1.5); };
    const session = type => { try { if (navigator.audioSession) navigator.audioSession.type = type; } catch {} };   // so an iPhone's silent switch does not mute a sound the visitor asked for
    function start() {
        const Ctx = window.AudioContext || window.webkitAudioContext;
        session("playback");
        if (!ctx) {
            ctx = new Ctx();
            master = ctx.createGain(); master.gain.value = 0; master.connect(ctx.destination);
            scene = night(ctx, master);
            ctx.addEventListener("statechange", () => { if (on && ctx.state === "running") tick(); });
        }
        clearTimeout(quiet); ctx.resume().catch(() => {});
        master.gain.cancelScheduledValues(ctx.currentTime);
        master.gain.setValueAtTime(master.gain.value, ctx.currentTime);
        master.gain.linearRampToValueAtTime(LEVEL, ctx.currentTime + 1.2);
        scene.schedule(ctx.currentTime + 1.5);
        clearInterval(timer); timer = setInterval(tick, 400);
    }
    function stop() {
        clearInterval(timer);
        master.gain.cancelScheduledValues(ctx.currentTime);
        master.gain.setValueAtTime(master.gain.value, ctx.currentTime);
        master.gain.linearRampToValueAtTime(0, ctx.currentTime + .3);
        quiet = setTimeout(() => { ctx.suspend().catch(() => {}); session("auto"); }, 400);
    }
    const wake = () => { if (on && ctx && !document.hidden && ctx.state !== "running") ctx.resume().catch(() => {}); };
    document.addEventListener("visibilitychange", () => { if (!ctx) return; if (document.hidden) ctx.suspend().catch(() => {}); else wake(); });
    addEventListener("pointerup", wake, true);                           // a phone call can interrupt it; the next tap brings it back
    addEventListener("keydown", wake, true);
    return {
        set(v) {
            if (v === on) return on;
            on = v;
            try { v ? start() : stop(); } catch (e) { console.warn(e); on = false; }
            return on;
        },
        get on() { return on; },
        get state() { return ctx?.state || "none"; },
    };
}
