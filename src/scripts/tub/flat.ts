import { AROUND, AWAY, BOTTOM, facing, FLOOR, inside, JET_BEHIND, jets, LIGHT, outside, PAINTS, REST, rests, ring, RINGS, scaleOf, SHELL, TILT, WATER, WATER_SIZE, type Band, type Look, type Painter, type Point } from "./shape";

type Flat = [number, number];

/** Paints the tub on a 2D canvas, piece by piece. It looks the same as solid.ts, and takes far longer. Undefined if the canvas is taken. */
export function flat(canvas: HTMLCanvasElement): Painter | undefined {
	const context = canvas.getContext("2d");
	if (!context) return;

	const draw = ({ yaw, time, paints }: Look) => {
		const { width, height } = canvas;
		if (!width || !height) return;
		context.clearRect(0, 0, width, height);
		const scale = scaleOf(width, height);
		const cos = Math.cos(yaw);
		const sin = Math.sin(yaw);
		const tiltC = Math.cos(TILT);
		const tiltS = Math.sin(TILT);
		const colors = Array.from({ length: PAINTS }, (_, i) => [...paints.subarray(i * 3, i * 3 + 3)]);

		const project = ([x, y, z]: Point): Flat => {
			const x1 = x * cos - z * sin;
			const z1 = x * sin + z * cos;
			const depth = AWAY - (z1 * tiltC + y * tiltS);
			const k = (AWAY / depth) * scale;
			return [width / 2 + x1 * k, height * 0.5 - (y * tiltC - z1 * tiltS) * k];
		};

		/** The colour of a flat piece in this light. */
		const shade = ([a, b, , d]: Point[], paint: number, shine: number) => {
			const [x, y, z] = facing(a, b, d);
			const lit = Math.max(0, (x * cos - z * sin) * LIGHT[0] + y * LIGHT[1] + (x * sin + z * cos) * LIGHT[2]);
			const tone = (Math.round((0.34 + 0.72 * lit) * 64) / 64) * shine;
			return `rgb(${colors[paint].map((c) => Math.min(255, Math.round(c * tone))).join(" ")})`;
		};
		const fill = (piece: Flat[], color: string) => {
			context.fillStyle = context.strokeStyle = color;
			context.beginPath();
			piece.forEach(([x, y], i) => (i ? context.lineTo(x, y) : context.moveTo(x, y)));
			context.closePath();
			context.fill();
			context.stroke();
		};
		const seen = (piece: Flat[]) =>
			piece.reduce((area, [x, y], i) => {
				const [nx, ny] = piece[(i + 1) % piece.length];
				return area + x * ny - nx * y;
			}, 0) < 0;

		/** Neighbours of the same shade are painted in one go: most of the time goes into the number of shapes. */
		const strip = ({ from: [s0, y0], to: [s1, y1], paint, shine }: Band) => {
			let run: { shade: string; near: Flat[]; far: Flat[] } | undefined;
			const flush = () => {
				if (run) fill([...run.near, ...run.far.reverse()], run.shade);
				run = undefined;
			};
			let [a, b] = [ring(0, s0, y0), ring(0, s1, y1)];
			let [flatA, flatB] = [project(a), project(b)];
			for (let i = 0; i < AROUND; i++) {
				const [d, c] = [ring(i + 1, s0, y0), ring(i + 1, s1, y1)];
				const [flatD, flatC] = [project(d), project(c)];
				if (!seen([flatA, flatB, flatC, flatD])) flush();
				else {
					const now = shade([a, b, c, d], paint(i), shine);
					if (run?.shade !== now) {
						flush();
						run = { shade: now, near: [flatA], far: [flatB] };
					}
					run!.near.push(flatD);
					run!.far.push(flatC);
				}
				[a, b, flatA, flatB] = [d, c, flatD, flatC];
			}
			flush();
		};
		const loop = (size: number, y: number, ripple = 0) => Array.from({ length: AROUND }, (_, i) => ring(i, size, y + (ripple ? Math.sin((i / AROUND) * Math.PI * 6 + time * 1.8) * ripple : 0)));
		const trace = (points: Point[]) => {
			context.beginPath();
			points.map(project).forEach(([x, y], i) => (i ? context.lineTo(x, y) : context.moveTo(x, y)));
			context.closePath();
		};

		context.lineWidth = Math.max(0.6, width / 1400);
		context.lineJoin = "round";

		// Shadow on the floor.
		const [fx, fy] = project([0, FLOOR, 0]);
		const shadow = context.createRadialGradient(fx, fy, scale * 0.4, fx, fy, scale * 1.22);
		shadow.addColorStop(0, "rgb(0 0 0 / 0.8)");
		shadow.addColorStop(1, "rgb(0 0 0 / 0)");
		context.save();
		context.translate(0, fy * 0.45);
		context.scale(1, 0.55);
		context.fillStyle = shadow;
		context.fillRect(0, 0, width, height * 2);
		context.restore();

		trace(loop(BOTTOM.size, BOTTOM.height));
		context.fillStyle = `rgb(${colors[SHELL].map((c) => Math.round(c * BOTTOM.tone)).join(" ")})`;
		context.fill();
		inside.forEach(strip);

		for (const jet of jets) {
			if (jet[0] * sin + jet[2] * cos > JET_BEHIND) continue;
			const [x, y] = project(jet);
			context.beginPath();
			context.ellipse(x, y, scale * 0.022, scale * 0.02, 0, 0, Math.PI * 2);
			context.fillStyle = "rgb(24 24 26 / 0.75)";
			context.fill();
		}

		// Water, lit from below.
		const surface = loop(WATER_SIZE, WATER, 0.004);
		const [wx, wy] = project([0, WATER + FLOOR, 0]);
		const glow = context.createRadialGradient(wx, wy, 0, wx, wy, scale * 1.05);
		glow.addColorStop(0, "rgb(255 255 255 / 0.9)");
		glow.addColorStop(0.55, "rgb(150 150 158 / 0.7)");
		glow.addColorStop(1, "rgb(60 60 66 / 0.72)");
		context.save();
		trace(surface);
		context.clip();
		context.fillStyle = glow;
		context.fillRect(0, 0, width, height);
		context.lineWidth = Math.max(1, scale * 0.007);
		for (let r = 0; r < RINGS; r++) {
			const grow = ((r / RINGS + time * 0.07) % 1) * 0.8 + 0.06;
			context.strokeStyle = `rgb(255 255 255 / ${(0.5 * (1 - grow)).toFixed(3)})`;
			trace(loop(grow, WATER, 0.012));
			context.stroke();
		}
		context.restore();
		context.lineWidth = Math.max(0.6, width / 1400);

		outside.forEach(strip);
		for (const rest of rests) fill(rest.map(project), shade(rest, REST, 1));
	};

	return { draw, free() {} };
}
