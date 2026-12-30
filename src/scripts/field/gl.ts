export type GL = WebGL2RenderingContext;

/** A linked program with its uniforms looked up once. */
export interface Program {
	use(): void;
	at(name: string): WebGLUniformLocation | null;
}

let unchecked: Array<() => void> = [];

/** Fails if a program did. Asked once for all of them, so they can be compiled side by side. */
export function check() {
	const all = unchecked;
	unchecked = [];
	all.forEach((ask) => ask());
}

export function program(gl: GL, vertex: string, fragment: string, captured?: string[]): Program {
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
	if (captured) gl.transformFeedbackVaryings(handle, captured, gl.INTERLEAVED_ATTRIBS);
	gl.linkProgram(handle);
	unchecked.push(() => {
		if (gl.getProgramParameter(handle, gl.LINK_STATUS) || gl.isContextLost()) return;
		const logs = gl.getAttachedShaders(handle)!.map((shader) => gl.getShaderInfoLog(shader));
		throw new Error(`field: ${gl.getProgramInfoLog(handle)} ${logs.join(" ")}`);
	});
	const places = new Map<string, WebGLUniformLocation | null>();
	return {
		use: () => gl.useProgram(handle),
		at(name) {
			if (!places.has(name)) places.set(name, gl.getUniformLocation(handle, name));
			return places.get(name)!;
		},
	};
}

export function buffer(gl: GL, data: Float32Array<ArrayBuffer> | number, usage: number) {
	const handle = gl.createBuffer();
	gl.bindBuffer(gl.ARRAY_BUFFER, handle);
	// The overloads differ, so the two cases can't share a call.
	if (typeof data === "number") gl.bufferData(gl.ARRAY_BUFFER, data, usage);
	else gl.bufferData(gl.ARRAY_BUFFER, data, usage);
	return handle;
}

/** Points attributes at slices of interleaved float buffers. */
export function layout(gl: GL, parts: Array<{ buffer: WebGLBuffer; slices: Array<[location: number, size: number]> }>) {
	const handle = gl.createVertexArray();
	gl.bindVertexArray(handle);
	for (const part of parts) {
		const stride = part.slices.reduce((sum, [, size]) => sum + size, 0) * 4;
		let offset = 0;
		gl.bindBuffer(gl.ARRAY_BUFFER, part.buffer);
		for (const [location, size] of part.slices) {
			gl.enableVertexAttribArray(location);
			gl.vertexAttribPointer(location, size, gl.FLOAT, false, stride, offset);
			offset += size * 4;
		}
	}
	gl.bindVertexArray(null);
	return handle;
}

/** An offscreen picture to draw into. */
export interface Target {
	texture: WebGLTexture;
	frame: WebGLFramebuffer;
	width: number;
	height: number;
}

export function target(gl: GL, width: number, height: number, deep: boolean): Target {
	const texture = gl.createTexture();
	gl.bindTexture(gl.TEXTURE_2D, texture);
	if (deep) gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA16F, width, height, 0, gl.RGBA, gl.HALF_FLOAT, null);
	else gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, width, height, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
	for (const [name, value] of [
		[gl.TEXTURE_MIN_FILTER, gl.LINEAR],
		[gl.TEXTURE_MAG_FILTER, gl.LINEAR],
		[gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE],
		[gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE],
	]) gl.texParameteri(gl.TEXTURE_2D, name, value);
	const frame = gl.createFramebuffer();
	gl.bindFramebuffer(gl.FRAMEBUFFER, frame);
	gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, texture, 0);
	gl.bindFramebuffer(gl.FRAMEBUFFER, null);
	return { texture, frame, width, height };
}
