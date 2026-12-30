import { buffer, layout, type GL, type Program } from "./gl";
import type { Points, Shape } from "./shape";
import { AIRBORNE, CALL_AT, FORMED, SWEEP, SWEEP_AT } from "./lens";

/** Position, speed and light of every grain. */
const STATE = 7;

export interface Place {
	x: number;
	y: number;
	z: number;
}

/** What a step or a drawing needs to know about the moment. */
export interface Moment {
	time: number;
	width: number;
	height: number;
	cam: number;
	depth: number;
	/** How far the camera has swayed, seen one depth behind the plane in focus. */
	sway: [x: number, y: number];
	pointer: [x: number, y: number, strength: number, radius: number];
	pointerSpeed: [x: number, y: number];
	kick: [x: number, y: number, z: number];
}

/** A shape on the graphics card, with a place in it for every grain. */
export interface Form extends Pick<Shape, "box" | "grain" | "fine" | "many"> {
	buffer: WebGLBuffer;
	/** Whether the shot may slowly close in on it. */
	close: boolean;
}

/** Between two forms: the scroll decides how far along every grain is. */
export interface Between {
	here: Form;
	next: Form;
	t: number;
	/** Where the origin of each form is, on the screen. */
	hereAt: [x: number, y: number];
	nextAt: [x: number, y: number];
	/** How far down the page has the pictures from where they come to stand. */
	off: number;
	/** Gives every stretch of the page folds of its own, the same ones each time. */
	salt: number;
}

export function view(gl: GL, program: Program, { width, height, cam, depth, time, sway }: Moment) {
	gl.uniform2f(program.at("u_view"), width, height);
	gl.uniform1f(program.at("u_cam"), cam);
	gl.uniform1f(program.at("u_depth"), depth);
	gl.uniform1f(program.at("u_time"), time);
	gl.uniform2f(program.at("u_sway"), sway[0], sway[1]);
}

/** Four random numbers per grain, shared by every cloud. */
export function seeds(gl: GL, count: number) {
	return buffer(gl, Float32Array.from({ length: count * 4 }, Math.random), gl.STATIC_DRAW);
}

export function formOf(gl: GL, points: Points, { box, grain, fine, many }: Shape, close = false): Form {
	return { buffer: buffer(gl, points, gl.STATIC_DRAW), box, grain, fine, many, close };
}

const still = (form: Form): Between => ({ here: form, next: form, t: 0, hereAt: [0, 0], nextAt: [0, 0], off: 0, salt: 0 });

/** How long a held shape rests between two passes of the light. */
const SWEEP_REST = 13;

/**
 * Thousands of grains with a memory of where they are. Where they belong is on
 * the way from one form to the next; `blow` first takes them there through the air.
 */
export class Cloud {
	/** Where the grains count from, on the screen. */
	readonly place: Place = { x: 0, y: 0, z: 0 };
	/** Width of a grain; it changes slowly to that of the form. */
	grain = 1.4;
	/** 0..1: too fast for any picture to form. */
	rush = 0;

	#gl: GL;
	#seed: WebGLBuffer;
	#states: WebGLBuffer[];
	#from: Form;
	#way: Between;
	/** What the vertex arrays were last built for. */
	#built: Form[] = [];
	#moves: WebGLVertexArrayObject[] = [];
	#draws: WebGLVertexArrayObject[] = [];
	#feedback: WebGLTransformFeedback;
	#now = 0;
	#since = 99;
	#pace = 1;
	#pacing = 1;
	#free = 1;
	/** Seconds since the light began to pass; it is dark before and after. */
	#light = -1e3;
	#push = 0;
	#shift: Place = { x: 0, y: 0, z: 0 };
	#fromShift: Place = { x: 0, y: 0, z: 0 };
	#wind: [number, number, number] = [0, 0, 0];
	#swirl = 0;
	#salt = Math.random() * 9;
	#settled?: () => void;

	constructor(
		gl: GL,
		seed: WebGLBuffer,
		readonly count: number,
		form: Form,
	) {
		this.#gl = gl;
		this.#seed = seed;
		this.#states = [0, 1].map(() => buffer(gl, count * STATE * 4, gl.DYNAMIC_COPY));
		this.#feedback = gl.createTransformFeedback();
		this.#from = form;
		this.#way = still(form);
	}

	/** The form that most grains are in, and where it is. */
	get #main(): [Form, [x: number, y: number]] {
		const { here, next, t, hereAt, nextAt } = this.#way;
		return t < 0.5 ? [here, hereAt] : [next, nextAt];
	}

	/** Where the middle of the shape is on the screen, from left to right. */
	get middle() {
		const [{ box }, [x]] = this.#main;
		return x + (box[0] + box[2]) / 2;
	}

	/** Still on its way through the air, or being passed over by the light. */
	get changing() {
		return this.#since < FORMED + 0.6 || (this.#light > 0 && this.#light < SWEEP);
	}

	uses(form: Form) {
		return form === this.#from || form === this.#way.here || form === this.#way.next;
	}

	/** Puts every grain at its place at once, in the dark unless `lit`. */
	fill(points: Points, lit = true) {
		const gl = this.#gl;
		const state = new Float32Array(this.count * STATE);
		for (let i = 0; i < this.count; i++) {
			state.set(points.subarray(i * 4, i * 4 + 3), i * STATE);
			const light = Math.abs(points[i * 4 + 3]);
			state[i * STATE + 6] = lit ? light - (light > 1.5 ? 2 : 0) : 0;
		}
		for (const handle of this.#states) {
			gl.bindBuffer(gl.ARRAY_BUFFER, handle);
			gl.bufferSubData(gl.ARRAY_BUFFER, 0, state);
		}
	}

	/**
	 * Where the grains belong from now on. They go along with the page, but that
	 * the next picture is measured from somewhere else is no reason to move.
	 */
	lead(way: Between, z: number) {
		const { x, y } = this.place;
		const carried = way.off - this.#way.off;
		this.#aim(way, z);
		this.#shift.x += x - this.place.x;
		this.#shift.y += y + carried - this.place.y;
	}

	#aim(way: Between, z: number) {
		const { place } = this;
		const ease = way.t * way.t * (3 - 2 * way.t);
		const lerp = (axis: 0 | 1) => way.hereAt[axis] + (way.nextAt[axis] - way.hereAt[axis]) * ease;
		this.#way = way;
		[place.x, place.y, place.z] = [lerp(0), lerp(1), z];
	}

	/** Lets the wind take the grains off to where they are to belong. Resolves when they have settled. */
	blow(way: Between, z: number, { wind, swirl, pace }: { wind: [number, number, number]; swirl: number; pace: number }): Promise<void> {
		this.#settled?.();
		const [old, at] = this.#main;
		// Interrupted in the air, or with no shape to begin with: there is nothing to take apart.
		const airborne = this.#since < FORMED || !old.many || (this.#way.t > 0.08 && this.#way.t < 0.92);
		const before = { ...this.place };
		this.#aim(way, z);
		// The old shape stays where it was seen, whatever the new one is measured from.
		for (const axis of ["x", "y", "z"] as const) this.#shift[axis] += before[axis] - this.place[axis];
		this.#from = old;
		this.#fromShift = { x: at[0] - this.place.x, y: at[1] - this.place.y, z: before.z - z };

		this.#free = airborne ? 1 : 0;
		this.#since = airborne ? Math.min(this.#since, AIRBORNE) : 0;
		this.#light = -1e3;
		this.#wind = wind;
		this.#swirl = swirl;
		this.#pacing = pace;
		// In the middle of a move the speed changes gently.
		if (!airborne) this.#pace = pace;
		this.#salt = Math.random() * 9;
		return new Promise((resolve) => (this.#settled = resolve));
	}

	/** Sends the light over the shape, unless it is already on its way. */
	sweep() {
		if (this.#light < 0 || this.#light > SWEEP) this.#light = 0;
	}

	/** The arrays name the buffers, so another pair of forms needs others. */
	#arrays() {
		const { here, next } = this.#way;
		const forms = [this.#from, here, next];
		if (forms.every((form, index) => form === this.#built[index])) return;
		const gl = this.#gl;
		[...this.#moves, ...this.#draws].forEach((handle) => gl.deleteVertexArray(handle));
		const state = (index: number) => ({ buffer: this.#states[index], slices: [[0, 3], [1, 3], [2, 1]] as Array<[number, number]> });
		const goals = forms.map((form, index) => ({ buffer: form.buffer, slices: [[3 + index, 4]] as Array<[number, number]> }));
		const fixed = { buffer: this.#seed, slices: [[6, 4]] as Array<[number, number]> };
		[this.#moves, this.#draws] = [0, 1].map(() => [0, 1].map((index) => layout(gl, [state(index), ...goals, fixed])));
		this.#built = forms;
	}

	/** Where every grain belongs; both programs ask. */
	#goals({ at }: Program) {
		const gl = this.#gl;
		const { x, y, z } = this.place;
		const { here, next, t, hereAt, nextAt, salt } = this.#way;
		const { x: fx, y: fy, z: fz } = this.#fromShift;
		gl.uniform3f(at("u_origin"), x, y, z);
		gl.uniform3f(at("u_fromAt"), fx, fy, fz);
		gl.uniform3f(at("u_hereAt"), hereAt[0] - x, hereAt[1] - y, 0);
		gl.uniform3f(at("u_nextAt"), nextAt[0] - x, nextAt[1] - y, 0);
		gl.uniform1f(at("u_mix"), here === next ? 0 : t);
		const way = nextAt[0] + next.box[0] + next.box[2] - hereAt[0] - here.box[0] - here.box[2];
		gl.uniform1f(at("u_lead"), way < 0 ? 0 : 1);
		gl.uniform1f(at("u_bend"), salt);
		gl.uniform1f(at("u_count"), this.count);
	}

	/** Moves the first `share` of the grains; the others are not seen. */
	step(program: Program, dt: number, moment: Moment, share: number) {
		const gl = this.#gl;
		const [form] = this.#main;
		const formed = form.many > 0;
		if (this.#since > FORMED + 0.4) this.#pacing = 1;
		this.#pace += (this.#pacing - this.#pace) * (1 - Math.exp(-dt * 3));
		const slow = 1 / this.#pace;
		const before = this.#since;
		this.#since += dt * slow;
		this.#light += dt * slow;
		this.grain += (form.grain - this.grain) * (1 - Math.exp(-dt * 4));
		if (formed && before < SWEEP_AT && this.#since >= SWEEP_AT) this.#light = 0;
		else if (this.#light > SWEEP + SWEEP_REST) this.#light = 0;
		if (this.#since > FORMED) {
			this.#settled?.();
			this.#settled = undefined;
		}
		const { t } = this.#way;
		const closer = form.close && formed && this.#since > FORMED - 0.5 && (t < 0.02 || t > 0.98);
		this.#push += ((closer ? 0.036 : 0) - this.#push) * (1 - Math.exp(-dt * (closer ? 0.11 : 2.4)));

		program.use();
		view(gl, program, moment);
		this.#goals(program);
		// Slower means that less time passes for the grains, whatever moves them.
		gl.uniform1f(program.at("u_dt"), dt * slow);
		gl.uniform1f(program.at("u_slow"), slow);
		gl.uniform1f(program.at("u_since"), this.#since);
		gl.uniform1f(program.at("u_free"), this.#free);
		gl.uniform1f(program.at("u_rush"), this.rush);
		gl.uniform1f(program.at("u_salt"), this.#salt);
		gl.uniform3f(program.at("u_shift"), this.#shift.x, this.#shift.y, this.#shift.z);
		gl.uniform3f(program.at("u_wind"), ...this.#wind);
		gl.uniform1f(program.at("u_swirl"), this.#swirl);
		gl.uniform3f(program.at("u_kick"), ...moment.kick);
		gl.uniform4f(program.at("u_pointer"), ...moment.pointer);
		gl.uniform2f(program.at("u_pointerSpeed"), ...moment.pointerSpeed);
		this.#shift = { x: 0, y: 0, z: 0 };

		this.#arrays();
		const next = 1 - this.#now;
		gl.bindBuffer(gl.ARRAY_BUFFER, null);
		gl.bindVertexArray(this.#moves[this.#now]);
		gl.bindTransformFeedback(gl.TRANSFORM_FEEDBACK, this.#feedback);
		gl.bindBufferBase(gl.TRANSFORM_FEEDBACK_BUFFER, 0, this.#states[next]);
		gl.enable(gl.RASTERIZER_DISCARD);
		gl.beginTransformFeedback(gl.POINTS);
		gl.drawArrays(gl.POINTS, 0, Math.ceil(this.count * share));
		gl.endTransformFeedback();
		gl.disable(gl.RASTERIZER_DISCARD);
		gl.bindBufferBase(gl.TRANSFORM_FEEDBACK_BUFFER, 0, null);
		gl.bindTransformFeedback(gl.TRANSFORM_FEEDBACK, null);
		this.#now = next;
	}

	free() {
		const gl = this.#gl;
		this.#settled?.();
		this.#states.forEach((handle) => gl.deleteBuffer(handle));
		[...this.#moves, ...this.#draws].forEach((handle) => gl.deleteVertexArray(handle));
		gl.deleteTransformFeedback(this.#feedback);
	}

	/** `program` is already in use, with its shared uniforms set. */
	draw(program: Program, swell: number, height: number, share: number) {
		const gl = this.#gl;
		const [{ box: [left, top, right, bottom] }, [x, y]] = this.#main;
		const { here, next } = this.#way;
		// The light comes in slanted, so it starts at the lower left corner and leaves at the upper right.
		const passed = this.#light / SWEEP;
		const [from, to] = [left + x - (bottom + y) * 0.45 - height * 0.25, right + x - (top + y) * 0.45 + height * 0.25];
		this.#goals(program);
		gl.uniform2f(program.at("u_sweep"), from + (to - from) * passed, passed > 0 && passed < 1 ? 1.5 * Math.sin(passed * Math.PI) ** 0.6 : 0);
		gl.uniform3f(program.at("u_push"), (left + right) / 2 + x, (top + bottom) / 2 + y, this.#push);
		gl.uniform1f(program.at("u_size"), this.grain * swell);
		gl.uniform3f(program.at("u_fine"), this.#from.fine, here.fine, next.fine);
		gl.uniform1f(program.at("u_old"), this.#since < CALL_AT ? 1 : 0);
		gl.uniform1f(program.at("u_slow"), 1 / this.#pace);
		this.#arrays();
		gl.bindVertexArray(this.#draws[this.#now]);
		gl.drawArrays(gl.POINTS, 0, Math.ceil(this.count * share));
	}
}
