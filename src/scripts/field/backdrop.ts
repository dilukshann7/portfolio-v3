import { program, target, type GL, type Target } from "./gl";
import { view, type Moment } from "./cloud";
import { backdropFragment, blurFragment, filmFragment, screenVertex } from "./shaders";

/** The ground everything is seen against: haze, the light the grains spill, and its streak across the lens. */
export function backdrop(gl: GL, ground: [number, number, number]) {
	const deep = Boolean(gl.getExtension("EXT_color_buffer_float") ?? gl.getExtension("EXT_color_buffer_half_float"));
	const blur = program(gl, screenVertex, blurFragment);
	const paint = program(gl, screenVertex, backdropFragment);
	const film = program(gl, screenVertex, filmFragment);
	const empty = gl.createVertexArray();
	let glow: Target[] = [];
	let streak: Target[] = [];
	/** Everything far off. None of it is in focus, so half the pixels will do. */
	let far: Target | undefined;

	const cover = () => {
		gl.bindVertexArray(empty);
		gl.drawArrays(gl.TRIANGLES, 0, 3);
	};

	const smear = (from: Target, to: Target, x: number, y: number, floor = 0) => {
		gl.bindFramebuffer(gl.FRAMEBUFFER, to.frame);
		gl.viewport(0, 0, to.width, to.height);
		gl.bindTexture(gl.TEXTURE_2D, from.texture);
		gl.uniform2f(blur.at("u_step"), x / from.width, y / from.height);
		gl.uniform1f(blur.at("u_floor"), floor);
		cover();
	};

	return {
		/** The size of the window, and how many pixels the canvas has. */
		resize(width: number, height: number, across: number, down: number) {
			for (const { texture, frame } of [...glow, ...streak, ...(far ? [far] : [])]) {
				gl.deleteTexture(texture);
				gl.deleteFramebuffer(frame);
			}
			const pair = (across: number, down: number) => [0, 1].map(() => target(gl, Math.ceil(width / across), Math.ceil(height / down), deep));
			glow = pair(5, 5);
			streak = pair(12, 6);
			far = target(gl, Math.ceil(across / 2), Math.ceil(down / 2), deep);
		},

		/** Draws the grains small, then smears them: a glow for next to nothing. */
		collect(draw: () => void, flare: boolean) {
			const [first, second] = glow;
			gl.bindFramebuffer(gl.FRAMEBUFFER, first.frame);
			gl.viewport(0, 0, first.width, first.height);
			gl.clear(gl.COLOR_BUFFER_BIT);
			gl.enable(gl.BLEND);
			draw();
			gl.disable(gl.BLEND);
			blur.use();
			for (const spread of [1, 2.2]) {
				smear(first, second, spread, 0);
				smear(second, first, 0, spread);
			}
			// Only the brightest passages reach across, and only sideways.
			if (flare) {
				smear(first, streak[0], 2, 0, 0.03);
				smear(streak[0], streak[1], 4, 0);
				smear(streak[1], streak[0], 9, 0);
			}
			gl.bindFramebuffer(gl.FRAMEBUFFER, null);
		},

		/** Haze, glow and streak, and then whatever `draw` adds to them out there. */
		distance(moment: Moment, drift: number[], strength: number, flare: number, draw: () => void) {
			if (!far) return;
			gl.bindFramebuffer(gl.FRAMEBUFFER, far.frame);
			gl.viewport(0, 0, far.width, far.height);
			paint.use();
			view(gl, paint, moment);
			gl.activeTexture(gl.TEXTURE1);
			gl.bindTexture(gl.TEXTURE_2D, streak[0].texture);
			gl.activeTexture(gl.TEXTURE0);
			gl.bindTexture(gl.TEXTURE_2D, glow[0].texture);
			gl.uniform1i(paint.at("u_streak"), 1);
			gl.uniform3f(paint.at("u_ground"), ...ground);
			gl.uniform3f(paint.at("u_drift"), drift[0], drift[1], drift[2]);
			gl.uniform1f(paint.at("u_glow"), strength);
			gl.uniform1f(paint.at("u_flare"), flare);
			cover();
			gl.enable(gl.BLEND);
			draw();
			gl.disable(gl.BLEND);
			gl.bindFramebuffer(gl.FRAMEBUFFER, null);
		},

		/** Puts the distance on the canvas, with the grain of a film over it. */
		film({ time }: Moment) {
			if (!far) return;
			film.use();
			gl.bindTexture(gl.TEXTURE_2D, far.texture);
			gl.uniform1f(film.at("u_time"), time);
			cover();
		},
	};
}
