import { buffer, layout, type GL, type Program } from "../field/gl";
import { AROUND, AWAY, BOTTOM, facing, FLOOR, inside, JET_BEHIND, jets, LIGHT, outside, PAINTS, REST, rests, ring, RINGS, scaleOf, SHELL, TILT, WATER, WATER_SIZE, type Band, type Look, type Painter, type Point } from "./shape";

const f = (value: number) => value.toFixed(6);

/** Pixels count from the top left, as they do on a 2D canvas. */
const eye = /* glsl */ `
uniform vec2 u_view;
uniform float u_scale;
uniform vec2 u_turn; /* cosine and sine of the yaw */

vec3 turned(vec3 p) {
	return vec3(p.x * u_turn.x - p.z * u_turn.y, p.y, p.x * u_turn.y + p.z * u_turn.x);
}

vec2 project(vec3 p) {
	p = turned(p);
	float depth = ${f(AWAY)} - (p.z * ${f(Math.cos(TILT))} + p.y * ${f(Math.sin(TILT))});
	return u_view * .5 + vec2(p.x, p.z * ${f(Math.sin(TILT))} - p.y * ${f(Math.cos(TILT))}) * (${f(AWAY)} / depth * u_scale);
}

vec4 toClip(vec2 at) {
	return vec4(at / u_view * vec2(2., -2.) + vec2(-1., 1.), 0., 1.);
}
`;

const faceVertex = /* glsl */ `
layout(location = 0) in vec3 a_at;
layout(location = 1) in vec3 a_normal; /* none where the light makes no difference */
layout(location = 2) in vec2 a_coat; /* which paint, and how much it shines */
uniform vec3 u_paints[${PAINTS}];
out vec3 v_color;
${eye}
void main() {
	gl_Position = toClip(project(a_at));
	float lit = max(0., dot(turned(a_normal), vec3(${LIGHT.map(f).join()})));
	float tone = dot(a_normal, a_normal) > 0. ? floor((.34 + .72 * lit) * 64. + .5) / 64. : 1.;
	v_color = min(floor(u_paints[int(a_coat.x)] * tone * a_coat.y + .5), 255.) / 255.;
}`;

const faceFragment = /* glsl */ `
in vec3 v_color;
out vec4 o_color;
void main() {
	o_color = vec4(v_color, 1.);
}`;

/** A dark ellipse with a soft edge: the shadow on the floor, and the jets. */
const spotVertex = /* glsl */ `
layout(location = 0) in vec3 a_at;
layout(location = 1) in vec2 a_corner;
uniform vec2 u_radius;
uniform vec2 u_edge; /* where it begins to fade and where it is gone, in radii */
uniform float u_behind;
out vec2 v_off;
${eye}
void main() {
	v_off = a_corner * u_edge.y;
	gl_Position = turned(a_at).z > u_behind ? vec4(2., 2., 2., 1.) : toClip(project(a_at) + v_off * u_radius);
}`;

const spotFragment = /* glsl */ `
in vec2 v_off;
uniform vec2 u_edge;
uniform vec4 u_ink;
out vec4 o_color;
void main() {
	float alpha = u_ink.a * clamp((u_edge.y - length(v_off)) / (u_edge.y - u_edge.x), 0., 1.);
	o_color = vec4(u_ink.rgb * alpha, alpha);
}`;

const ripple = /* glsl */ `
uniform float u_swell;
vec2 rippled(vec3 at, float size, float height) {
	return project(vec3(at.x * size, ${f(WATER + FLOOR)} + sin(at.z + u_swell) * height, at.y * size));
}
`;

/** The loop is a strip here, with every other corner in the middle. */
const waterVertex = /* glsl */ `
layout(location = 1) in vec3 a_here;
layout(location = 3) in float a_side;
out vec2 v_off;
${eye}${ripple}
void main() {
	vec2 middle = project(vec3(0., ${f(WATER + FLOOR)}, 0.));
	vec2 at = a_side > 0. ? rippled(a_here, ${f(WATER_SIZE)}, .004) : middle;
	v_off = (at - middle) / (u_scale * 1.05);
	gl_Position = toClip(at);
}`;

/** Lit from below. */
const waterFragment = /* glsl */ `
in vec2 v_off;
out vec4 o_color;
void main() {
	float away = length(v_off);
	vec4 glow = mix(vec4(255., 255., 255., .9), vec4(150., 150., 158., .7), min(away / .55, 1.));
	glow = mix(glow, vec4(60., 60., 66., .72), clamp((away - .55) / .45, 0., 1.));
	o_color = vec4(glow.rgb / 255. * glow.a, glow.a);
}`;

/** Rings that widen on the water: one loop, drawn as a line as often as there are rings. */
const ringVertex = /* glsl */ `
layout(location = 0) in vec3 a_before; /* x and z of a loop of size 1, and how far along the wave it is */
layout(location = 1) in vec3 a_here;
layout(location = 2) in vec3 a_after;
layout(location = 3) in float a_side;
uniform float u_grown;
uniform float u_half; /* half the width of the line */
out float v_off;
out float v_light;
${eye}${ripple}
void main() {
	float size = fract(float(gl_InstanceID) / ${f(RINGS)} + u_grown) * .8 + .06;
	vec2 at = rippled(a_here, size, .012);
	vec2 come = normalize(at - rippled(a_before, size, .012));
	vec2 go = normalize(rippled(a_after, size, .012) - at);
	vec2 across = normalize(vec2(-come.y - go.y, come.x + go.x));
	// A pixel more on each side, for the edge to fade in.
	v_off = a_side * (u_half + 1.);
	v_light = .5 * (1. - size);
	// A sharp corner stays blunt, as a round pen would leave it.
	gl_Position = toClip(at + across * v_off / max(dot(across, vec2(-come.y, come.x)), .8));
}`;

const ringFragment = /* glsl */ `
in float v_off;
in float v_light;
uniform float u_half;
out vec4 o_color;
void main() {
	o_color = vec4(v_light * clamp(u_half + .5 - abs(v_off), 0., 1.));
}`;

/** Every flat piece of the tub as two triangles: place, normal, paint and shine. */
function pieces() {
	const all: number[] = [];
	const add = (corners: Point[], [nx, ny, nz]: Point, paint: number, shine: number) => corners.forEach(([x, y, z]) => all.push(x, y, z, nx, ny, nz, paint, shine));
	const quad = ([a, b, c, d]: Point[], paint: number, shine: number) => add([a, b, c, a, c, d], facing(a, b, d), paint, shine);
	const strip = ({ from: [s0, y0], to: [s1, y1], paint, shine }: Band) => {
		for (let i = 0; i < AROUND; i++) quad([ring(i, s0, y0), ring(i, s1, y1), ring(i + 1, s1, y1), ring(i + 1, s0, y0)], paint(i), shine);
	};
	const { size, height, tone } = BOTTOM;
	for (let i = 2; i < AROUND; i++) add([ring(0, size, height), ring(i, size, height), ring(i - 1, size, height)], [0, 0, 0], SHELL, tone);
	inside.forEach(strip);
	const under = all.length / 8;
	outside.forEach(strip);
	rests.forEach((rest) => quad(rest, REST, 1));
	return { data: new Float32Array(all), under, over: all.length / 8 - under };
}

/** A square to draw a spot in, for each of these places. */
const squares = (places: Point[]) => new Float32Array(places.flatMap((at) => [[-1, -1], [1, -1], [-1, 1], [-1, 1], [1, -1], [1, 1]].flatMap((corner) => [...at, ...corner])));

/** A closed line around the tub, as a strip. */
const outline = () => {
	const at = (i: number) => {
		const [x, , z] = ring(i, 1, 0);
		return [x, z, (i / AROUND) * Math.PI * 6];
	};
	return new Float32Array(Array.from({ length: AROUND + 1 }, (_, i) => [1, -1].flatMap((side) => [...at(i - 1), ...at(i), ...at(i + 1), side])).flat());
};

/** Hands a program to the driver, which reads it on a thread of its own. */
function send(gl: GL, vertex: string, fragment: string) {
	const handle = gl.createProgram();
	for (const [type, source] of [
		[gl.VERTEX_SHADER, vertex],
		[gl.FRAGMENT_SHADER, fragment],
	] as const) {
		const shader = gl.createShader(type)!;
		gl.shaderSource(shader, `#version 300 es\nprecision highp float;\n${source}`);
		gl.compileShader(shader);
		gl.attachShader(handle, shader);
		gl.deleteShader(shader);
	}
	gl.linkProgram(handle);
	return handle;
}

/** Asking for a program before the driver is through with it would hold up the page. */
async function read(gl: GL, handles: WebGLProgram[]) {
	const side = gl.getExtension("KHR_parallel_shader_compile");
	while (side && !gl.isContextLost() && !handles.every((handle) => gl.getProgramParameter(handle, side.COMPLETION_STATUS_KHR))) await new Promise((resolve) => setTimeout(resolve, 16));
	return handles.map((handle): Program => {
		if (!gl.getProgramParameter(handle, gl.LINK_STATUS) && !gl.isContextLost()) throw new Error(`tub: ${gl.getProgramInfoLog(handle)}`);
		const places = new Map<string, WebGLUniformLocation | null>();
		return {
			use: () => gl.useProgram(handle),
			at(name) {
				if (!places.has(name)) places.set(name, gl.getUniformLocation(handle, name));
				return places.get(name)!;
			},
		};
	});
}

/**
 * Paints the tub on the graphics chip. All of it is there from the start and
 * only gets turned, so a frame is a few calls. Undefined where it can't be done.
 */
export async function solid(canvas: HTMLCanvasElement): Promise<Painter | undefined> {
	// Without a chip behind it this is slower than the 2D canvas.
	const gl = canvas.getContext("webgl2", { stencil: true, depth: false, antialias: true, failIfMajorPerformanceCaveat: true });
	if (!gl) return;
	const free = () => gl.getExtension("WEBGL_lose_context")?.loseContext();
	try {
		return { draw: await start(gl), free };
	} catch (error) {
		console.warn(error);
		free();
	}
}

async function start(gl: GL) {
	const sent = [send(gl, faceVertex, faceFragment), send(gl, spotVertex, spotFragment), send(gl, waterVertex, waterFragment), send(gl, ringVertex, ringFragment)];
	const programs = await read(gl, sent);
	const [face, spot, water, rings] = programs;
	const { data, under, over } = pieces();
	const tub = layout(gl, [{ buffer: buffer(gl, data, gl.STATIC_DRAW), slices: [[0, 3], [1, 3], [2, 2]] }]);
	const spots = layout(gl, [{ buffer: buffer(gl, squares([[0, FLOOR, 0], ...jets]), gl.STATIC_DRAW), slices: [[0, 3], [1, 2]] }]);
	const loop = layout(gl, [{ buffer: buffer(gl, outline(), gl.STATIC_DRAW), slices: [[0, 3], [1, 3], [2, 3], [3, 1]] }]);
	const around = (AROUND + 1) * 2;
	gl.enable(gl.BLEND);
	gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
	gl.enable(gl.STENCIL_TEST);
	gl.stencilOp(gl.KEEP, gl.KEEP, gl.REPLACE);

	const faces = (from: number, count: number) => {
		face.use();
		gl.bindVertexArray(tub);
		gl.enable(gl.CULL_FACE);
		gl.drawArrays(gl.TRIANGLES, from, count);
		gl.disable(gl.CULL_FACE);
	};

	return ({ yaw, time, paints }: Look) => {
		const { width, height } = gl.canvas;
		if (!width || !height) return;
		const scale = scaleOf(width, height);
		const swell = (time * 1.8) % (Math.PI * 2);
		gl.viewport(0, 0, width, height);
		gl.clear(gl.COLOR_BUFFER_BIT | gl.STENCIL_BUFFER_BIT);
		gl.stencilFunc(gl.ALWAYS, 0, 1);
		for (const each of programs) {
			each.use();
			gl.uniform2f(each.at("u_view"), width, height);
			gl.uniform1f(each.at("u_scale"), scale);
			gl.uniform2f(each.at("u_turn"), Math.cos(yaw), Math.sin(yaw));
		}

		// Shadow on the floor.
		spot.use();
		gl.bindVertexArray(spots);
		gl.uniform2f(spot.at("u_radius"), scale, scale * 0.55);
		gl.uniform2f(spot.at("u_edge"), 0.4, 1.22);
		gl.uniform1f(spot.at("u_behind"), AWAY);
		gl.uniform4f(spot.at("u_ink"), 0, 0, 0, 0.8);
		gl.drawArrays(gl.TRIANGLES, 0, 6);

		face.use();
		gl.uniform3fv(face.at("u_paints"), paints);
		faces(0, under);

		spot.use();
		gl.bindVertexArray(spots);
		gl.uniform2f(spot.at("u_radius"), scale * 0.022, scale * 0.02);
		// They fade within one pixel, which makes for a smooth edge.
		gl.uniform2f(spot.at("u_edge"), 1 - 0.5 / (scale * 0.021), 1 + 0.5 / (scale * 0.021));
		gl.uniform1f(spot.at("u_behind"), JET_BEHIND);
		gl.uniform4f(spot.at("u_ink"), 24 / 255, 24 / 255, 26 / 255, 0.75);
		gl.drawArrays(gl.TRIANGLES, 6, jets.length * 6);

		// The water leaves a mark wherever it is, and the rings keep to that.
		gl.bindVertexArray(loop);
		water.use();
		gl.uniform1f(water.at("u_swell"), swell);
		gl.stencilFunc(gl.ALWAYS, 1, 1);
		gl.drawArrays(gl.TRIANGLE_STRIP, 0, around);
		rings.use();
		gl.uniform1f(rings.at("u_swell"), swell);
		gl.uniform1f(rings.at("u_grown"), (time * 0.07) % 1);
		gl.uniform1f(rings.at("u_half"), Math.max(1, scale * 0.007) / 2);
		gl.stencilFunc(gl.EQUAL, 1, 1);
		gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, around, RINGS);
		gl.stencilFunc(gl.ALWAYS, 0, 1);

		faces(under, over);
	};
}
