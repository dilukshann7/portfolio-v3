/**
 * The sound of the picture, generated here; there are no audio files. A quiet
 * drone, the wind that carries the grains, and a low bloom when they settle.
 * It only ever starts from a click, and forgets its state with the page.
 */
const LEVEL = 0.15;
/* A minor pentatonic, low enough to stay in the background. */
const DRONE = [55, 82.41, 110, 164.81];
const PINGS = [440, 523.25, 587.33, 659.25];
const BLOOM = [55, 110, 164.81, 220];

/** How open the drone's filter is at rest, and how much scrolling opens it. */
const TONE = 420;
/** Further down the page everything sinks by up to this many cents. */
const SINK = -300;
const BREATH = 0.05;

let context: AudioContext | undefined;
let master: GainNode;
let room: ConvolverNode;
/** Tunes the whole drone at once. */
let depth: ConstantSourceNode;
let low: BiquadFilterNode;
let band: BiquadFilterNode;
let breath: GainNode;
let pan: StereoPannerNode;
let rush: GainNode;
let on = false;
let resting = 0;

function noise(ctx: AudioContext, seconds: number, channels: number, shape: (at: number) => number) {
	const length = Math.round(ctx.sampleRate * seconds);
	const buffer = ctx.createBuffer(channels, length, ctx.sampleRate);
	for (let channel = 0; channel < channels; channel++) {
		const data = buffer.getChannelData(channel);
		for (let i = 0; i < length; i++) data[i] = (Math.random() * 2 - 1) * shape(i / length);
	}
	return buffer;
}

function wobble(ctx: AudioContext, target: AudioParam, rate: number, amount: number) {
	const lfo = new OscillatorNode(ctx, { frequency: rate });
	lfo.connect(new GainNode(ctx, { gain: amount })).connect(target);
	lfo.start();
}

function build() {
	const ctx = new AudioContext();
	master = new GainNode(ctx, { gain: 0 });
	// Noise that dies away: the echo of a large empty place.
	room = new ConvolverNode(ctx, { buffer: noise(ctx, 4.5, 2, (at) => (1 - at) ** 3) });
	room.connect(new GainNode(ctx, { gain: 0.5 })).connect(master);
	master.connect(new DynamicsCompressorNode(ctx)).connect(ctx.destination);

	low = new BiquadFilterNode(ctx, { type: "lowpass", frequency: TONE, Q: 0.4 });
	low.connect(master);
	low.connect(room);
	wobble(ctx, low.frequency, 0.05, 160);

	depth = new ConstantSourceNode(ctx, { offset: 0 });
	depth.start();
	DRONE.forEach((frequency, index) => {
		const gain = new GainNode(ctx, { gain: 0.3 / (index + 1) });
		wobble(ctx, gain.gain, 0.07 + index * 0.031, 0.12 / (index + 1));
		gain.connect(low);
		for (const detune of [-5, 4]) {
			const voice = new OscillatorNode(ctx, { type: index ? "sine" : "triangle", frequency, detune });
			depth.connect(voice.detune);
			voice.connect(gain);
			voice.start();
		}
	});

	/* The wind: one stream for the gusts, a higher one for the visitor's own speed. */
	const air = new AudioBufferSourceNode(ctx, { buffer: noise(ctx, 6, 1, () => 1), loop: true });
	band = new BiquadFilterNode(ctx, { type: "bandpass", frequency: TONE, Q: 0.7 });
	breath = new GainNode(ctx, { gain: BREATH });
	pan = new StereoPannerNode(ctx);
	wobble(ctx, band.frequency, 0.041, 180);
	air.connect(band).connect(breath).connect(pan);
	pan.connect(master);
	pan.connect(room);

	rush = new GainNode(ctx, { gain: 0 });
	air.connect(new BiquadFilterNode(ctx, { type: "bandpass", frequency: 1150, Q: 0.5 })).connect(rush).connect(master);
	air.start();
	return ctx;
}

/** Eases a value to `to`; later calls take over from wherever it is. */
function ease(param: AudioParam, to: number, time: number, delay = 0) {
	const at = context!.currentTime + delay;
	if (!delay) param.cancelScheduledValues(at);
	param.setTargetAtTime(to, at, time);
}

function wake() {
	clearTimeout(resting);
	context ??= build();
	void context.resume();
	ease(master.gain, LEVEL, 1.1);
	listen();
}

function rest() {
	ease(master.gain, 0, 0.14);
	resting = window.setTimeout(() => void context?.suspend(), 900);
}

function set(next: boolean) {
	if (next === on) return;
	on = next;
	if (on) wake();
	else rest();
	document.dispatchEvent(new CustomEvent("sound:change"));
}

document.addEventListener("visibilitychange", () => {
	if (!on) return;
	if (document.hidden) rest();
	else wake();
});

/* What is on screen. */

type Gust = { pace?: number; strength?: number } | null;

/** The grains let go: the wind rises for as long as they are in the air, and crosses the room with them. */
document.addEventListener("field:blow", (event) => {
	if (!on || !context) return;
	const { pace = 1, strength = 1 } = ((event as CustomEvent<Gust>).detail ?? {}) as NonNullable<Gust>;
	const side = Math.random() < 0.5 ? -1 : 1;
	ease(breath.gain, BREATH + 0.44 * Math.min(strength, 1.5), 0.3 * pace);
	ease(breath.gain, BREATH, 0.5 * pace, 0.95 * pace);
	ease(band.frequency, 980, 0.4 * pace);
	ease(band.frequency, TONE, 0.6 * pace, 0.95 * pace);
	ease(pan.pan, side * -0.55, 0.08);
	ease(pan.pan, side * 0.55, 0.6 * pace, 0.25);
	ease(pan.pan, 0, 0.9, 1.9 * pace);
});

/** They have settled: something large and far away, more felt than heard. */
document.addEventListener("field:form", () => {
	if (!on || !context) return;
	const now = context.currentTime;
	const soft = new BiquadFilterNode(context, { type: "lowpass", frequency: 320 });
	soft.connect(master);
	soft.connect(room);
	BLOOM.forEach((frequency, index) => {
		const voice = new OscillatorNode(context!, { frequency });
		const gain = new GainNode(context!, { gain: 0 });
		depth.connect(voice.detune);
		gain.gain.setTargetAtTime([0.62, 0.55, 0.22, 0.15][index], now, 0.22);
		gain.gain.setTargetAtTime(0, now + 0.8, 0.85);
		voice.connect(gain).connect(soft);
		voice.start(now);
		voice.stop(now + 6);
	});
});

let waiting = 0;
let seenAt = 0;
let seenTime = 0;

/** How deep into the page we are sets the pitch; how fast we go opens the tone. */
function listen() {
	waiting = 0;
	if (!on || !context) return;
	const now = performance.now();
	const { scrollHeight } = document.documentElement;
	const down = Math.min(1, scrollY / Math.max(1, scrollHeight - innerHeight));
	const speed = Math.min(1, Math.abs(scrollY - seenAt) / Math.max(8, now - seenTime) / 4);
	[seenAt, seenTime] = [scrollY, now];
	ease(depth.offset, SINK * down, 0.7);
	ease(low.frequency, TONE + 520 * speed, 0.25);
	ease(low.frequency, TONE, 0.8, 0.2);
	ease(rush.gain, 0.11 * speed, 0.18);
	ease(rush.gain, 0, 0.5, 0.2);
}
addEventListener("scroll", () => on && (waiting ||= requestAnimationFrame(listen)), { passive: true });

export const sound = {
	get on() {
		return on;
	},
	/** Call from a click; browsers refuse it otherwise. */
	start: () => set(true),
	toggle: () => set(!on),
	/** A soft ping, one pitch for each station. */
	ping(step = 0) {
		if (!on || !context) return;
		const now = context.currentTime;
		const voice = new OscillatorNode(context, { frequency: PINGS[step % PINGS.length] });
		const gain = new GainNode(context, { gain: 0 });
		gain.gain.linearRampToValueAtTime(0.13, now + 0.03);
		gain.gain.setTargetAtTime(0, now + 0.03, 0.3);
		voice.connect(gain).connect(room);
		gain.connect(master);
		voice.start(now);
		voice.stop(now + 2.5);
	},
};
