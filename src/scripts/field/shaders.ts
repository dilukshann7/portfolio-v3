import { CALL, CALL_AT, CALL_SPREAD, FOCUS_AT, folds, FORMED, glsl, grainOut, hash, lens, RELEASE, RELEASE_SPREAD, way } from "./lens";

export const moveVertex = glsl`
layout(location = 0) in vec3 a_pos;
layout(location = 1) in vec3 a_vel;
layout(location = 2) in float a_light;
layout(location = 3) in vec4 a_from;
layout(location = 4) in vec4 a_here; /* a light below 0 means loose, above 2 it is in a letter */
layout(location = 5) in vec4 a_next;
layout(location = 6) in vec4 a_seed;

uniform float u_dt;
uniform float u_time;
uniform float u_since;
uniform float u_free;
uniform float u_slow;
uniform float u_rush;
uniform float u_bend;
uniform vec3 u_origin;
uniform vec3 u_shift;
uniform vec3 u_fromAt;
uniform vec3 u_hereAt;
uniform vec3 u_nextAt;
uniform vec3 u_wind;
uniform float u_swirl; /* how fast the sheet opens and folds */
uniform vec3 u_kick;
uniform float u_salt;
uniform vec4 u_pointer;
uniform vec2 u_pointerSpeed;

out vec3 o_pos;
out vec3 o_vel;
out float o_light;
${lens}${folds}${way}
float lit(float light) {
	light = abs(light);
	return light - 2. * step(1.5, light);
}

void main() {
	vec3 pos = a_pos + u_shift;
	vec3 vel = a_vel;
	float span = min(u_view.x, u_view.y * 1.8) * .5;
	float ply = fract(a_seed.x * 7.31 + a_seed.y * 3.17) - .5;

	// Where the scroll wants this grain: in one picture, in the next, or on its
	// way across. It leaves its place, joins a sheet that folds, and comes in again.
	float go = way(a_seed);
	float aloft = 4. * go * (1. - go);
	aloft = max(aloft * aloft * (3. - 2. * aloft) * .55 + aloft * .45, u_rush);
	vec3 goal = mix(a_here.xyz + u_hereAt, a_next.xyz + u_nextAt, go);
	vec3 q = (goal + u_origin) / span;
	vec3 fold = folds(q * vec3(1.5, 2.3, 1.) + vec3(.5, 1.3, .9) * ply + u_bend + (u_mix + go) * .9 + u_time * .07);
	goal += aloft * span * (fold * vec3(.3, .27, .62) + (a_seed.xzw - .5) * vec3(.13, .13, .5) * (.3 + a_seed.w));
	float loose = mix(step(a_here.w, -.001), step(a_next.w, -.001), go);
	float light = mix(lit(a_here.w), lit(a_next.w), go);

	// The wind meets the grains from its own side.
	float turn = ranked();
	if (u_wind.x < 0.) turn = 1. - turn;
	turn = clamp(turn + (a_seed.y - .5) * .3, 0., 1.);

	float released = max(u_free, smoothstep(0., ${RELEASE}, u_since - turn * ${RELEASE_SPREAD}));
	float called = smoothstep(0., ${CALL}, u_since - ${CALL_AT} - turn * ${CALL_SPREAD});
	float asked = step(.001, called);
	goal = mix(a_from.xyz + u_fromAt, goal, asked);
	loose = mix(step(a_from.w, -.001), loose, asked);
	light = mix(lit(a_from.w), light, asked);
	float hold = max(1. - released, called * called);

	// It gathers far off and out of focus, and comes up to the plane that is sharp.
	float focus = smoothstep(${FOCUS_AT}, ${FORMED - 0.12}, u_since);
	goal.z += (1. - focus) * asked * (1. - loose) * u_depth * .34;

	// Even at rest nothing is quite still.
	float beat = u_time * (.5 + a_seed.z) + a_seed.w * 40.;
	goal += vec3(sin(beat), cos(beat * .83), sin(beat * .61) * loose) * mix(.3, 24., loose);

	// The springs tighten as the shape closes up, then ease off again. On the way
	// from picture to picture they are slack, so the swarm trails after the scroll.
	float tight = smoothstep(${CALL_AT + 0.3}, ${FORMED - 0.25}, u_since);
	float pull = mix(mix(26., 230., tight), mix(90., 24., aloft * asked), smoothstep(${FORMED}, ${FORMED + 0.8}, u_since)) * mix(.75, 1.25, a_seed.x);
	pull = mix(pull, 1.6, loose * (1. - aloft * asked));
	float ring = mix(1.25, 1.6, a_seed.y) * sqrt(pull);
	vel += (goal - pos) * pull * hold * u_dt;
	vel *= exp(-ring * hold * u_dt);

	// Each grain rides the wind a little higher or lower than its neighbour. A word
	// is a thin line, and this is what lets it open out into a sheet that folds.
	float blown = released * (1. - called);
	vec3 place = (pos + u_origin - vec3(0., 0., u_cam)) / span;
	vec3 middle = place - vec3(u_view * .5 / span, 0.);
	vec3 air = folds(place * vec3(1.5, 2.2, 1.6) + vec3(.4, 2.3, 1.5) * ply + (a_seed.zwx - .5) * .16 + u_salt + u_since * .7);
	vec3 gust = u_wind * (.75 + .5 * air.z) + u_swirl * (air * vec3(.8, 1.05, 1.1) + vec3(middle.x * .5, ply * 1.1, ply * .8) + (a_seed.xyz - .5) * .42);
	// What strays out of the frame is blown back into it.
	vec2 frame = (pos.xy + u_origin.xy) / u_view * 2. - 1.;
	gust.xy -= sign(frame) * smoothstep(.62, 1.15, abs(frame)) * u_swirl * vec2(1.1, 1.);
	vel += (gust - vel) * (1. - exp(-u_dt * blown * mix(4.5, 11., a_seed.z)));

	vel += u_kick * (.35 + a_seed.z) * (1. + air.yzx * vec3(.5, 2.4, 2.4)) * u_dt;

	// The pointer shoves what is under it, whatever its depth.
	vec3 seen = project(pos + u_origin);
	vec2 apart = seen.xy - u_pointer.xy;
	float near = u_pointer.z * exp(-dot(apart, apart) / (u_pointer.w * u_pointer.w)) / u_slow;
	vec2 off = apart + (a_seed.xy - .5) * 2.;
	vec2 push = off / max(length(off), .01) * 4600. + u_pointerSpeed * 7.;
	vel.xy += push * near * u_dt / max(seen.z, .5);
	vel.z += (a_seed.z - .5) * 3600. * near * u_dt;

	// Everything in the air is seen; most of the loose ones go dark again at rest.
	// Packed together and out of focus they would add up to plain white.
	light *= mix(1., .45 + .55 * focus, asked);
	light = mix(light, .1 + .55 * a_seed.w * a_seed.w, aloft * asked * .85);
	light = max(light, blown * (.28 + .62 * a_seed.w * a_seed.w));

	o_pos = pos + vel * u_dt;
	o_vel = vel;
	o_light = a_light + (light - a_light) * (1. - exp(-u_dt * mix(3.4, 5., called)));
}
`;

export const nothing = /* glsl */ `
out vec4 color;
void main() { color = vec4(0.); }
`;

export const grainVertex = /* glsl */ `
layout(location = 0) in vec3 a_pos;
layout(location = 1) in vec3 a_vel;
layout(location = 2) in float a_light;
layout(location = 3) in vec4 a_from;
layout(location = 4) in vec4 a_here;
layout(location = 5) in vec4 a_next;
layout(location = 6) in vec4 a_seed;
uniform vec3 u_origin;
uniform vec3 u_fromAt;
uniform vec3 u_hereAt;
uniform vec3 u_nextAt;
uniform float u_old; /* 1 while the grains are still leaving the old shape */
uniform float u_size;
uniform vec3 u_fine;
uniform float u_time;
uniform vec2 u_sweep; /* where the light is, and how strong */
uniform vec3 u_push; /* what the shot closes in on, and by how much */
${lens}${grainOut}${way}
void main() {
	vec3 at = a_pos + u_origin;
	at.xy += (at.xy - u_push.xy) * u_push.z;

	bool onward = way(a_seed) > .5;
	vec4 home = onward ? a_next + vec4(u_nextAt, 0.) : a_here + vec4(u_hereAt, 0.);
	float fine = onward ? u_fine.z : u_fine.y;
	if (u_old > .5) {
		home = a_from + vec4(u_fromAt, 0.);
		fine = u_fine.x;
	}

	// A picture has some depth, for the camera to sway about, but keeps its outline:
	// a grain that is home is moved out by as much as its depth draws it in.
	float astray = max(step(home.w, -.001), smoothstep(12., 70., distance(a_pos, home.xyz)));
	float beyond = u_depth + at.z - u_cam;
	vec2 middle = u_view * .5;
	at.xy = middle + (at.xy - middle) * beyond / max(beyond - home.z * (1. - astray), 1.);
	vec3 seen = project(at);
	float size = u_size * mix(1., fine, step(1.5, home.w) * (1. - astray)) * (.6 + .9 * a_seed.x * a_seed.x + .9 * step(.975, a_seed.y));
	float twinkle = .84 + .16 * sin(u_time * (1. + 3. * a_seed.y) + a_seed.z * 60.);
	float light = a_light * twinkle * (.2 + .8 * a_seed.w * a_seed.w);

	float swept = (seen.x - seen.y * .45 - u_sweep.x) / (u_view.y * .13);
	light *= 1. + u_sweep.y * exp(-swept * swept);

	grain(seen, size, light, mix(1.9, 1.16, astray), a_vel.xy * seen.z * u_slow, a_seed.z);
}
`;

/** Loose dust needs no memory: each mote's path follows from its number. */
export const dustVertex = /* glsl */ `
uniform float u_time;
uniform vec3 u_drift;
uniform float u_motes;
${lens}${grainOut}${hash}
void main() {
	float id = float(gl_VertexID);
	vec4 a = hash(id * 1.37 + 3.1);
	vec4 b = hash(id * 2.11 + 9.7);
	float mote = step(id, u_motes);
	vec3 box = vec3(u_view * 1.9, u_depth * 2.3);
	vec3 way = (b.xyz - .5) * vec3(16., 12., 20.) + vec3(4., -7., -6.);
	vec3 at = a.xyz * box + way * u_time + u_drift;
	at.z -= u_cam;
	at = mod(at, box);
	at.xy -= box.xy * .5 - u_view * .5;
	// Depth is measured from the camera, so the dust never runs out on a flight.
	at.z = mix(at.z, (.12 + a.z * .26) * u_depth, mote) - u_depth * .62 + u_cam;
	vec3 seen = project(at);
	float edge = smoothstep(0., .16, a.z) * smoothstep(1., .8, a.z);
	float light = mix(.1 + .6 * pow(a.w, 5.), .13 + .2 * a.w, mote) * mix(edge, 1., mote);
	light *= .7 + .3 * sin(u_time * (.3 + b.w) + a.x * 40.);
	grain(seen, mix(.9 + 1.5 * b.w, 2.5 + 3. * b.w, mote), light, 1.3, vec2(0.), 0.);
}
`;

/**
 * The current: one very long river of grains behind every page. It is laid out
 * on the screen and then pushed back into the depth, so it crosses the frame
 * whatever its proportions. Its grains run along it; the page bends its bed.
 */
export const riverVertex = /* glsl */ `
uniform float u_time;
uniform float u_flow;
uniform float u_bend;
uniform vec3 u_gust;
uniform float u_light;
${lens}${grainOut}${hash}
void main() {
	float id = float(gl_VertexID);
	vec4 a = hash(id * 1.713 + 5.3);
	vec4 b = hash(id * 2.297 + 1.9);
	float along = fract(a.x + u_flow * mix(.65, 1.35, b.x * b.y + .2));
	float s = along * 2. - 1.;
	float across = a.y + a.z - 1.;
	float t = u_time * .035;

	// Creases: rows of grains pile up where the sheet turns over.
	float w = u_bend;
	across += .30 * sin(across * 4.6 + s * 3.4 + w * 1.3 + t * 2.) + .11 * sin(across * 11. - s * 6.5 - w + t * 3.);

	float tall = min(u_view.y, u_view.x * 1.5);
	float wave = .30 * sin(s * 2.1 + w) + .15 * sin(s * 4.7 - w * 1.6 + t) + .05 * sin(s * 10.3 + t * 2.);
	float turn = s * 2.3 + w * .8 + .7 * sin(s * 3.1 + t);
	float wide = .30 + .13 * sin(s * 3.7 - w * .9) + .08 * sin(s * 1.3 + t);
	float deep = .78 + .5 * sin(s * 2.6 - w * .7 + 1.1) + across * wide * sin(turn) * 1.5;

	vec2 on = vec2(s * .68 * u_view.x + across * wide * tall * .32 * sin(turn * .6), (wave - s * .16 + across * wide * (.35 + .65 * cos(turn))) * tall);
	on += (b.zw - .5) * tall * .045 * (1. + 3. * b.x * b.x * b.x);
	on += u_gust.xy * (.4 + b.z) * (.6 + deep * .4);
	deep = max(deep + (b.y - .5) * .12 + u_gust.z / u_depth, -.25);

	vec3 at = vec3(u_view * .5 + on * (1. + deep), deep * u_depth + u_cam);
	vec3 seen = project(at);
	float light = (.12 + .55 * pow(b.w, 3.)) * smoothstep(1., .72, abs(s)) * smoothstep(1.3, .5, abs(across));
	light *= .8 + .2 * sin(u_time * (.4 + b.z) + a.w * 40.);
	grain(seen, 1. + .9 * b.z, light * 1.6 * u_light, 1.3, vec2(0.), a.w);
}
`;

export const grainFragment = /* glsl */ `
in vec4 v_shape;
flat in vec4 v_look;
flat in float v_warmth;
uniform float u_gain;
out vec4 color;

float disc(vec2 p) {
	float d = length(vec2(p.x / v_shape.z, p.y));
	float edge = smoothstep(v_shape.x + v_shape.y, v_shape.x - v_shape.y, d);
	// A lens leaves a faint rim on whatever it can't focus.
	return edge * mix(.72 + .4 * d * d / (v_shape.x * v_shape.x), 1., v_look.w);
}

void main() {
	float reach = (v_shape.x + v_shape.y) * v_shape.z + v_shape.w + .5;
	vec2 p = (gl_PointCoord - .5) * 2. * reach;
	p = vec2(dot(p, v_look.xy), dot(p, vec2(-v_look.y, v_look.x)));
	vec2 split = vec2(v_shape.w, 0.);
	float red = disc(p + split);
	float cyan = disc(p - split);
	vec3 tint = mix(vec3(.75, .77, 1.), vec3(.96, .965, 1.), v_warmth);
	color = vec4(vec3(red, cyan, cyan) * tint * v_look.z * u_gain, 1.);
}
`;

export const screenVertex = /* glsl */ `
out vec2 v_uv;
void main() {
	v_uv = vec2(gl_VertexID & 1, gl_VertexID >> 1) * 2.;
	gl_Position = vec4(v_uv * 2. - 1., 0., 1.);
}
`;

export const blurFragment = /* glsl */ `
in vec2 v_uv;
uniform sampler2D u_picture;
uniform vec2 u_step;
uniform float u_floor; /* light below this is left out */
out vec4 color;
vec3 pick(vec2 at) {
	vec3 light = texture(u_picture, at).rgb;
	return u_floor > 0. ? light * smoothstep(u_floor, u_floor * 3., max(light.r, max(light.g, light.b))) : light;
}
void main() {
	vec3 sum = pick(v_uv) * .1964;
	sum += (pick(v_uv + u_step * 1.411) + pick(v_uv - u_step * 1.411)) * .2969;
	sum += (pick(v_uv + u_step * 3.294) + pick(v_uv - u_step * 3.294)) * .0945;
	sum += (pick(v_uv + u_step * 5.176) + pick(v_uv - u_step * 5.176)) * .0104;
	color = vec4(sum, 1.);
}
`;

export const backdropFragment = /* glsl */ `
in vec2 v_uv;
uniform sampler2D u_picture;
uniform sampler2D u_streak;
uniform vec2 u_view;
uniform vec3 u_ground;
uniform vec3 u_drift;
uniform float u_time;
uniform float u_glow;
uniform float u_flare;
out vec4 color;

void main() {
	vec2 p = (v_uv - .5) * u_view / max(u_view.x, u_view.y) * 2.;
	vec2 q = p + u_drift.xy * .0002;
	float t = u_time * .03;
	vec2 a = sin(q.yx * vec2(2.3, 1.9) + vec2(t, 1.7 - t));
	vec2 b = sin(q * vec2(3.1, 3.7) + a * 1.6 + vec2(2.1 + t * .7, .4));
	float cloud = smoothstep(.1, 1.15, a.x * .4 + b.y * .45 + b.x * .3 + .28);
	vec2 corner = (v_uv - .5) * 2.;
	float rim = 1. - smoothstep(.2, 1.7, dot(corner, corner));
	vec3 haze = vec3(.017, .017, .034) * cloud * rim;
	vec3 glow = texture(u_picture, v_uv).rgb * vec3(.62, .64, 1.) * u_glow;
	vec3 flare = texture(u_streak, v_uv).rgb * vec3(.34, .42, 1.) * u_flare;
	color = vec4(u_ground + haze + glow + flare, 1.);
}
`;

export const filmFragment = /* glsl */ `
in vec2 v_uv;
uniform sampler2D u_picture;
uniform float u_time;
out vec4 color;

float hash(vec2 p) {
	vec3 q = fract(vec3(p.xyx) * .1031);
	q += dot(q, q.yzx + 33.33);
	return fract((q.x + q.y) * q.z);
}

void main() {
	vec3 light = texture(u_picture, v_uv).rgb;
	// Film grain: a new speckle for every frame of a film, not of the screen.
	float speck = hash(gl_FragCoord.xy + floor(u_time * 18.) * vec2(37., 17.)) - .5;
	color = vec4(light + speck * (.012 + .05 * min(light.b, 1.)), 1.);
}
`;
