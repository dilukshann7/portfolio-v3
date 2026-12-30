/**
 * One change of shape at pace 1, in seconds. The wind takes the old shape apart
 * from the side it comes from and carries it off as a sheet, then every grain
 * is called to its new place in the same order. The new shape gathers far away
 * and out of focus, and is pulled into focus as it closes up. A slower pace
 * stretches all of it, the physics too, so it is the same move seen slower.
 */
export const RELEASE_SPREAD = 0.28;
export const RELEASE = 0.26;
export const CALL_AT = 0.84;
export const CALL_SPREAD = 0.34;
export const CALL = 0.5;
export const FOCUS_AT = 1;
export const FORMED = 2.1;
/** Already in the air, a shape can be called this early. */
export const AIRBORNE = 0.3;
/** After it has formed, one slow light passes over the shape. */
export const SWEEP_AT = 1.85;
export const SWEEP = 1.9;

const f = (value: number) => value.toFixed(3);
export const glsl = (strings: TemplateStringsArray, ...values: Array<string | number>) =>
	strings.reduce((sum, part, i) => sum + part + (i < values.length ? (typeof values[i] === "number" ? f(values[i]) : values[i]) : ""), "");

/** World units are CSS pixels on the plane that is in focus; +z is away from the viewer. */
export const lens = /* glsl */ `
uniform vec2 u_view;
uniform float u_cam;
uniform float u_depth;
uniform vec2 u_sway;

vec3 project(vec3 world) {
	float beyond = world.z - u_cam;
	float scale = u_depth / max(u_depth + beyond, u_depth * .04);
	vec2 middle = u_view * .5;
	// The camera sways about the plane in focus: what lies on it doesn't move.
	return vec3(middle + (world.xy + u_sway * beyond / u_depth - middle) * scale, scale);
}

vec4 toClip(vec2 at) {
	return vec4(at / u_view * vec2(2., -2.) + vec2(-1., 1.), 0., 1.);
}
`;

/** Large, slow folds: a sheet of grains stays a sheet, and creases where it overlaps itself. */
export const folds = /* glsl */ `
vec3 folds(vec3 p) {
	vec3 a = sin(p.yzx * 1.3 + vec3(.0, 1.7, 3.9));
	vec3 b = sin(p.zxy * 2.2 + a * 1.7 + vec3(4.1, .6, 2.2));
	return a * .62 + b * .38;
}
`;

/**
 * How far a grain is on its way from one picture to the next, 0..1. The scroll
 * says how far the swarm is; the grains of one side set off first and the rest
 * follow, so it pours over instead of moving as a block.
 */
export const LATE = 0.75;

/**
 * Grains are ranked from left to right, but stored so that the first few of
 * them are an even sample of all: whoever needs fewer just draws fewer. It is a
 * prime, and its product with the largest count still fits 32 bits.
 */
export const STRIDE = 50021;
export const way = glsl`
uniform float u_mix;
uniform float u_lead;
uniform float u_count;
/* Where a grain stands from left to right, 0..1. */
float ranked() {
	return float(uint(gl_VertexID) * ${String(STRIDE)}u % uint(u_count)) / u_count;
}
float way(vec4 seed) {
	float turn = ranked();
	turn = mix(turn, 1. - turn, u_lead);
	float t = clamp(u_mix * ${1 + LATE} - mix(turn, seed.y, .4) * ${LATE}, 0., 1.);
	return t * t * t * (t * (t * 6. - 15.) + 10.);
}
`;

export const hash = /* glsl */ `
vec4 hash(float n) {
	return fract(sin(vec4(n, n + 17.1, n + 41.7, n + 73.3)) * vec4(43758.5453, 22578.1459, 19642.3490, 35791.7315));
}
`;

/** Turns a point in space into a disc of light on the film. */
export const grainOut = /* glsl */ `
uniform float u_px;
uniform float u_blur;
uniform float u_keep; /* the share of all grains that is drawn; fewer of them shine brighter */
uniform float u_slow;
out vec4 v_shape; /* radius, softness, stretch, fringe */
flat out vec4 v_look; /* direction, light, sharpness */
flat out float v_warmth; /* 0 = cold, 1 = white */

/* spill: how much a grain dims as it blurs: at 2 the light it gives stays the same. */
void grain(vec3 seen, float size, float light, float spill, vec2 speed, float chance) {
	float off = abs(1. - seen.z) - .02;
	float haze = u_blur * max(off, 0.);
	float full = size * seen.z + haze;

	// Big soft discs are costly and only a few are needed to read as fog.
	float keep = clamp(260. / (full * full), .08, 1.);
	float sharp = clamp(size * seen.z / full, 0., 1.);
	float strength = light * pow(sharp, spill) * pow(keep * u_keep, -.55);
	strength *= smoothstep(5., 2.2, seen.z);
	vec2 corner = (seen.xy / u_view - .5) * 2.;
	strength *= 1. - .5 * smoothstep(.75, 1.7, dot(corner, corner));

	float quick = length(speed);
	float stretch = 1. + min(quick * .0011, 2.1) * sharp;
	float fringe = .36 / sqrt(max(u_px, 1.)) + min(quick * .0008, 1.1) + haze * .035;

	gl_Position = chance > keep || strength < .003 ? vec4(2., 2., 2., 1.) : toClip(seen.xy);
	float radius = max(full * mix(.42, .5, sharp) * u_px, .5);
	float soft = mix(max(radius * .4, .6), .55, sharp);
	gl_PointSize = min(2. * ((radius + soft) * stretch + fringe * u_px + .5), 256.);
	v_shape = vec4(radius, soft, stretch, fringe * u_px);
	v_warmth = sharp * (.45 + .55 * step(.3, chance)) / (1. + quick * .0009);
	v_look = vec4(quick > 24. ? speed / quick : vec2(1., 0.), strength * (1. + min(quick * .0006, .5)) / sqrt(stretch), sharp);
}
`;
