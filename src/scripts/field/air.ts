import { view, type Moment } from "./cloud";
import { program, type GL, type Program } from "./gl";
import { dustVertex, grainFragment, riverVertex } from "./shaders";

/** What is always in the air behind every page: loose dust, and the river. */
export function air(gl: GL, small: boolean) {
	const dust = program(gl, dustVertex, grainFragment);
	const river = program(gl, riverVertex, grainFragment);
	const bare = gl.createVertexArray();
	const [motes, grains, stream] = small ? [16, 2000, 12000] : [46, 6000, 40000];

	const draw = (what: Program, count: number) => {
		gl.bindVertexArray(bare);
		gl.drawArrays(gl.POINTS, 0, count);
		return what;
	};

	return {
		dust(moment: Moment, drift: number[], sharp: number, share: number) {
			dust.use();
			view(gl, dust, moment);
			gl.uniform1f(dust.at("u_px"), sharp);
			gl.uniform1f(dust.at("u_blur"), 24);
			gl.uniform1f(dust.at("u_keep"), 1);
			gl.uniform1f(dust.at("u_gain"), 0.8);
			gl.uniform1f(dust.at("u_motes"), motes);
			gl.uniform3f(dust.at("u_drift"), drift[0], drift[1], drift[2]);
			draw(dust, grains * share);
		},
		/** `flow` is how far it has run, `bend` where on the page it is seen, `gust` what pushes it aside. */
		river(moment: Moment, sharp: number, share: number, light: number, flow: number, bend: number, gust: number[]) {
			river.use();
			view(gl, river, moment);
			gl.uniform1f(river.at("u_px"), sharp);
			gl.uniform1f(river.at("u_blur"), 22);
			gl.uniform1f(river.at("u_keep"), 1);
			gl.uniform1f(river.at("u_gain"), 1);
			gl.uniform1f(river.at("u_light"), light * share ** -0.5);
			gl.uniform1f(river.at("u_flow"), flow);
			gl.uniform1f(river.at("u_bend"), bend);
			gl.uniform3f(river.at("u_gust"), gust[0], gust[1], gust[2]);
			draw(river, Math.round(stream * share));
		},
	};
}
