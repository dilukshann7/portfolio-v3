import { circle, lens, noise, polyline, roundBox, sheet, steps } from "./pen";

/**
 * What a model finds before it answers: a sphere of things it knows, three of
 * them close to the question, each one a numbered source under the answer.
 */
export const ai = sheet(760, 520, (pen) => {
	const look = lens({ turn: 0.5, tilt: 0.32, far: 5.2, zoom: 900, x: 238, y: 262 });
	// Spread evenly over a ball, on a spiral from pole to pole.
	const count = 150;
	const nodes = Array.from({ length: count }, (_, i) => {
		const y = 1 - ((i + 0.5) / count) * 2;
		const [turn, wide] = [i * 2.39996, Math.sqrt(1 - y * y)];
		const at = [Math.cos(turn) * wide, y, Math.sin(turn) * wide];
		return { at, seen: look(at[0], at[1], at[2]) };
	});
	pen.glow(238, 262, 205, 0.16);
	nodes.forEach((a, i) =>
		nodes.slice(i + 1).forEach((b) => {
			const apart = Math.hypot(a.at[0] - b.at[0], a.at[1] - b.at[1], a.at[2] - b.at[2]);
			if (apart > 0.36) return;
			const front = 0.5 - (a.seen[2] + b.seen[2]) / 4;
			pen.line(polyline([a.seen, b.seen]), 0.07 + front * 0.42, 1.6 + front * 1.6);
		}),
	);
	nodes.forEach(({ seen: [x, y, away] }, i) => {
		const front = 0.5 - away / 2;
		pen.fill(circle(x, y, 1.6 + front * (3.4 + noise(i) * 3.2)), 0.25 + front * 0.75);
	});
	// The rails around it, and what they kept out.
	const orbit = (tilt: number, size: number) => polyline(steps(91).map((at) => look(Math.cos(at * 6.2832) * size, Math.sin(at * 6.2832) * size * tilt, Math.sin(at * 6.2832) * size)), true);
	pen.line(orbit(0.34, 1.26), 0.75, 4);
	pen.line(orbit(0.34, 1.33), 0.3, 2.5, [2, 8]);
	pen.line(orbit(-0.7, 1.2), 0.3, 3, [1, 9]);
	pen.clear(circle(66, 96, 18));
	pen.line("M57 87l18 18M75 87l-18 18", 1, 6);
	pen.line("M80 112l34 34", 0.4, 3, [1, 8]);

	// The question, and the three that answer it.
	const [ax, ay] = [226, 268];
	pen.clear(circle(ax, ay, 34));
	pen.glow(ax, ay, 66, 0.85);
	pen.fill(circle(ax, ay, 14));
	pen.line(circle(ax, ay, 27), 0.9, 4);
	const finds: Array<[number, number, number]> = [[314, 164, 116], [358, 262, 262], [300, 364, 408]];
	const page = roundBox(484, 24, 256, 472, 22);
	finds.forEach(([x, y, to]) => {
		pen.line(`M${ax} ${ay}L${x} ${y}`, 0.95, 5);
		pen.line(`M${x} ${y}C${x + 80} ${y} ${420} ${to} 492 ${to}`, 0.95, 5);
		pen.clear(circle(x, y, 19));
		pen.glow(x, y, 32, 0.6);
		pen.line(circle(x, y, 15), 1, 4.5);
		pen.fill(circle(x, y, 7));
	});

	pen.line("M508 12h212a32 32 0 0 1 32 32v428", 0.3, 4);
	pen.clear(page);
	pen.shade(page, [484, 24, 0.13], [740, 496, 0.02]);
	pen.line(page, 0.85, 6);
	finds.forEach(([, , y], i) => {
		const card = roundBox(504, y - 62, 216, 122, 14);
		pen.fill(card, 0.05);
		pen.line(card, i === 1 ? 1 : 0.6, i === 1 ? 6 : 4);
		pen.fill(circle(484, y, 9));
		pen.fill(roundBox(520, y - 46, 34, 30, 8), 0.95);
		// 1, 2, 3, cut out of the badge.
		pen.clear(["M534-41h5v21h-5v-15l-4 2v-5z", "M530-37q7-8 13 0 1 6-9 13h10v5h-15v-5q10-9 9-13-4-3-6 2z", "M530-38q7-6 13 0 2 5-3 7 6 3 3 9-7 7-14 1l3-4q5 3 7-1-1-3-6-3v-4q5 0 5-3-2-2-5 1z"][i].replace(/^M(\d+)(-\d+)/, (_, x, dy) => `M${x} ${y + Number(dy)}`));
		pen.text([[570, y - 38, 92], [570, y - 23, 64]], 0.7, 6);
		pen.line("M694 " + (y - 34) + "l6 7 11-14", 1, 5);
		const lit = roundBox(516, y - 6, 192, 26, 7);
		pen.fill(lit, 0.2);
		pen.text([[526, y + 7, [168, 148, 124][i]]], 1, 7);
		pen.text([[524, y + 34, 176], [524, y + 48, [96, 140, 70][i]]], 0.36, 5);
	});
});

/** A teapot on a turntable, half of it still a wireframe, with finishes to choose from. */
export const threeD = sheet(720, 560, (pen) => {
	const look = lens({ turn: -0.3, tilt: 0.36, far: 9.5, zoom: 1230, x: 322, y: 388 });
	const split = 322;

	// The turntable.
	const ring = (r: number, y: number) => polyline(steps(121).map((at) => look(Math.cos(at * 6.2832) * r, y, Math.sin(at * 6.2832) * r)), true);
	pen.fill(ring(2.1, -0.02), 0.09);
	pen.line(ring(2.1, -0.02), 0.85, 6);
	pen.line(ring(2.1, -0.14), 0.35, 3.5);
	pen.line(ring(1.55, -0.02), 0.25, 3);
	steps(73).slice(1).forEach((at, i) => {
		const [c, s, inner] = [Math.cos(at * 6.2832), Math.sin(at * 6.2832), i % 6 === 5 ? 1.84 : 1.98];
		pen.line(polyline([look(c * inner, 0, s * inner), look(c * 2.06, 0, s * 2.06)]), i % 6 === 5 ? 0.9 : 0.5, 3);
	});

	/** A grid of points in space, solid on the left of the light and a wireframe on its right. */
	const surface = (rows: number[][][], every: number) => {
		const seen = rows.map((row) => row.map(([x, y, z]) => look(x, y, z)));
		for (let i = 0; i + 1 < rows.length; i++) {
			for (let j = 0; j + 1 < rows[i].length; j++) {
				const corners = [seen[i][j], seen[i][j + 1], seen[i + 1][j + 1], seen[i + 1][j]];
				const turned = (corners[2][0] - corners[0][0]) * (corners[3][1] - corners[1][1]) - (corners[2][1] - corners[0][1]) * (corners[3][0] - corners[1][0]);
				if (turned <= 0) continue;
				const [a, b, c] = [rows[i][j], rows[i][j + 1], rows[i + 1][j]];
				const [u, v] = [b.map((n, k) => n - a[k]), c.map((n, k) => n - a[k])];
				const normal = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]];
				const long = Math.hypot(...normal) || 1;
				const facing = (normal[0] * -0.62 + normal[1] * 0.62 + normal[2] * -0.48) / long;
				const quad = polyline(corners, true);
				pen.clear(quad);
				if ((corners[0][0] + corners[2][0]) / 2 < split) {
					const lit = Math.max(0, facing);
					pen.fill(quad, 0.09 + lit * 0.5 + lit ** 14 * 0.6);
				} else {
					pen.fill(quad, 0.03);
					if (i % every === 0) pen.line(polyline([corners[0], corners[1]]), 0.85, 2.6);
					if (j % every === 0) pen.line(polyline([corners[0], corners[3]]), 0.85, 2.6);
				}
			}
		}
	};
	const turned = (profile: number[][], parts = 72) => profile.map(([r, y]) => steps(parts + 1).map((at) => [Math.cos(at * 6.2832) * r, y, -Math.sin(at * 6.2832) * r]));
	/** A pipe that follows a line and may change its width. */
	const pipe = (points: number[][], wide: (at: number) => number) =>
		points.map(([x, y], i) => {
			const [before, after] = [points[Math.max(0, i - 1)], points[Math.min(points.length - 1, i + 1)]];
			const [dx, dy] = [after[0] - before[0], after[1] - before[1]].map((d) => d / Math.hypot(after[0] - before[0], after[1] - before[1]));
			const r = wide(i / (points.length - 1));
			return steps(25).map((at) => [x - dy * Math.cos(at * 6.2832) * r, y + dx * Math.cos(at * 6.2832) * r, Math.sin(at * 6.2832) * r]);
		});
	const curve = (p: number[][]) => steps(25).map((t) => [0, 1].map((k) => (1 - t) ** 3 * p[0][k] + 3 * (1 - t) ** 2 * t * p[1][k] + 3 * (1 - t) * t * t * p[2][k] + t ** 3 * p[3][k]));
	const smooth = (points: number[][]) =>
		points.slice(0, -1).flatMap((point, i) => {
			const [a, d] = [points[Math.max(0, i - 1)], points[Math.min(points.length - 1, i + 2)]];
			const c = points[i + 1];
			return steps(5).slice(0, 4).map((t) => [0, 1].map((k) => 0.5 * (2 * point[k] + (c[k] - a[k]) * t + (2 * a[k] - 5 * point[k] + 4 * c[k] - d[k]) * t * t + (3 * point[k] - a[k] - 3 * c[k] + d[k]) * t ** 3)));
		}).concat([points[points.length - 1]]);

	surface(pipe(curve([[-1.05, 1.32], [-2.15, 1.45], [-2.05, 0.55], [-1.12, 0.42]]), () => 0.1), 3);
	surface(turned(smooth([[0.76, 0], [0.86, 0.04], [1.12, 0.3], [1.28, 0.66], [1.2, 1.08], [1.0, 1.42], [0.88, 1.58], [0.94, 1.63], [0.86, 1.66]])), 3);
	surface(turned(smooth([[0.86, 1.62], [0.6, 1.76], [0.3, 1.85], [0.12, 1.92], [0.1, 1.98], [0.2, 2.08], [0.17, 2.2], [0.02, 2.25]])), 3);
	surface(pipe(curve([[1.02, 0.52], [1.75, 0.6], [1.5, 1.32], [2.05, 1.62]]), (at) => 0.3 - at * 0.17), 3);

	// The light that turns lines into a finish.
	pen.shade(`M${split - 34} 60h34v396h-34z`, [split - 34, 0, 0], [split, 0, 0.22]);
	pen.line(`M${split} 48v412`, 1, 4);
	pen.fill(`M${split} 26l9 12-9 12-9-12z`);

	// Which way it turns.
	const round = (from: number, to: number) => steps(31).map((at) => look(Math.cos(from + (to - from) * at) * 2.5, -0.1, Math.sin(from + (to - from) * at) * 2.5));
	const sweep = round(-2.75, -1.1);
	pen.line(polyline(sweep), 0.85, 5);
	const [tip, last] = [sweep[30], sweep[27]];
	const heading = Math.atan2(tip[1] - last[1], tip[0] - last[0]);
	pen.line(polyline([[tip[0] - Math.cos(heading - 0.6) * 20, tip[1] - Math.sin(heading - 0.6) * 20], tip, [tip[0] - Math.cos(heading + 0.6) * 20, tip[1] - Math.sin(heading + 0.6) * 20]]), 0.85, 5);

	// Finishes, the first one chosen.
	[[1, 0.4], [0.62, 0.1], [0.34, 0.03], [0.8, 0.02]].forEach(([lit, dim], i) => {
		const y = 96 + i * 62;
		pen.shade(circle(674, y, 19), [660, y - 15, lit], [690, y + 16, dim]);
		pen.line(circle(674, y, 19), 0.6, 3);
		if (!i) pen.line(circle(674, y, 28), 1, 4);
	});
	// Up, along and away.
	pen.line("M52 118V58M52 118l54 20M52 118l-28 32", 0.9, 5);
	pen.line("M43 70l9-14 9 14M91 142l16-4-10-13M24 134v17l16-4", 0.9, 4);
	pen.fill(circle(52, 118, 7));
});

/** A keyboard in front of a terminal, with an extension and a cog beside it. */
export const desktop = sheet(760, 540, (pen) => {
	const frame = roundBox(110, 18, 474, 300, 20);
	const behind = roundBox(196, 8, 430, 270, 20);
	pen.line(behind, 0.3, 4);
	pen.clear(frame);
	pen.shade(frame, [110, 18, 0.13], [584, 318, 0.03]);
	pen.line(frame, 0.95, 7);
	pen.line("M110 62h474", 0.6, 4.5);
	[136, 158, 180].forEach((x) => pen.line(circle(x, 40, 6), 0.8, 3.5));
	pen.fill(roundBox(216, 28, 118, 24, 7), 0.22);
	pen.word("terminal", 234, 45, 16, 0.95);
	pen.line("M362 40h16M370 32v16", 0.7, 3.5);
	pen.line("M136 92l18 13-18 13", 1, 6);
	pen.word("cargo build", 168, 113, 25, 1);
	const code: Array<[number, number, number, number]> = [
		[168, 142, 60, 0.7], [240, 142, 124, 0.4], [168, 162, 92, 0.7], [272, 162, 70, 0.4], [168, 182, 48, 0.7], [228, 182, 170, 0.4], [168, 202, 76, 0.7], [256, 202, 100, 0.4],
	];
	code.forEach(([x, y, long, lit]) => pen.text([[x, y, long]], lit, 6));
	[142, 162, 182, 202].forEach((y) => pen.line(`M138 ${y}l5 5 8-10`, 0.75, 3.5));
	pen.box(136, 226, 300, 16, 8, 0.6, 3.5);
	pen.shade(roundBox(140, 230, 212, 8, 4), [140, 230, 0.4], [352, 230, 1]);
	pen.line("M136 268l18 13-18 13", 1, 6);
	pen.fill("M168 268h16v28h-16z", 1);

	// A cog, because the machine under it is somebody's job too.
	const cog = (x: number, y: number, r: number, teeth: number, turn: number) =>
		polyline(steps(teeth * 4 + 1).slice(1).map((_, i) => {
			const angle = ((i + (i % 4 < 2 ? 0.12 : -0.12)) / (teeth * 4)) * 6.2832 + turn;
			const reach = i % 4 === 1 || i % 4 === 2 ? r : r * 0.78;
			return [x + Math.cos(angle) * reach, y + Math.sin(angle) * reach];
		}), true);
	const large = cog(500, 178, 66, 12, 0);
	pen.shade(large, [450, 120, 0.55], [550, 240, 0.08]);
	pen.line(large, 1, 5);
	pen.clear(circle(500, 178, 27));
	pen.line(circle(500, 178, 27), 1, 5);
	pen.line(circle(500, 178, 40), 0.5, 3, [2, 8]);
	const little = cog(552, 266, 32, 9, 0.2);
	pen.clear(little);
	pen.shade(little, [530, 244, 0.35], [576, 290, 0.05]);
	pen.line(little, 0.85, 4);
	pen.line(circle(552, 266, 11), 0.85, 4);

	// The extension, on its way to its place.
	pen.plane([0.97, 0.22, -0.22, 0.97, 640, 88], () => {
		const piece = "M0 0h30a15 15 0 1 1 28 0h30v30a15 15 0 1 1 0 28v30H58a15 15 0 1 0-28 0H0V58a15 15 0 1 0 0-28z";
		pen.clear(piece);
		pen.shade(piece, [0, 0, 0.6], [88, 88, 0.08]);
		pen.line(piece, 1, 6);
	});
	pen.line("M618 232c-6 18-16 28-30 34", 0.6, 4, [1, 9]);

	// The keyboard: five rows in perspective, back to front.
	const look = lens({ turn: 0, tilt: 0.62, far: 13, zoom: 860, x: 380, y: 406 });
	const face = (x0: number, x1: number, y0: number, y1: number, z0: number, z1: number) => polyline([look(x0, y0, z0), look(x1, y0, z0), look(x1, y1, z1), look(x0, y1, z1)], true);
	const tray = polyline([look(-4.75, 0, -1.72), look(4.75, 0, -1.72), look(4.75, 0, 1.92), look(-4.75, 0, 1.92)], true);
	pen.clear(tray);
	pen.shade(tray, [380, 330, 0.18], [380, 500, 0.04]);
	pen.line(tray, 0.9, 6);
	const lip = face(-4.75, 4.75, -0.34, 0, -1.72, -1.72);
	pen.fill(lip, 0.22);
	pen.line(lip, 0.7, 4);
	const rows = [
		[1, ...Array(12).fill(1), 2],
		[1.5, ...Array(12).fill(1), 1.5],
		[1.8, ...Array(11).fill(1), 2.2],
		[2.3, ...Array(10).fill(1), 2.7],
		[1.4, 1.2, 1.2, 6.2, 1.2, 1.2, 1.2, 1.4],
	];
	rows.forEach((keys, row) => {
		const z = 1.62 - row * 0.66;
		const unit = 9.2 / keys.reduce((sum, wide) => sum + wide, 0);
		let x = -4.6;
		keys.forEach((wide, i) => {
			const [from, to] = [x + 0.04, (x += wide * unit) - 0.04];
			const [front, back] = [z - 0.56, z];
			const middle = (from + to) / 2;
			// Lit by the screen behind, and by whoever is typing.
			const pressed = (row === 2 && i === keys.length - 1) || (row === 4 && i === 0) || (row === 3 && i === 3);
			const lit = 0.16 + 0.34 * Math.exp(-((middle / 2.6) ** 2)) * (1 - row * 0.14) + noise(row * 17 + i) * 0.1;
			const high = pressed ? 0.1 : 0.26;
			const side = face(from, to, 0, high, front - 0.03, front + 0.02);
			const top = face(from + 0.03, to - 0.03, high, high, front + 0.04, back - 0.03);
			pen.clear(polyline([look(from, 0, front - 0.03), look(to, 0, front - 0.03), look(to, high, back), look(from, high, back)], true));
			pen.fill(side, 0.12);
			pen.fill(top, pressed ? 0.95 : lit);
			pen.line(top, pressed ? 1 : 0.62, 2.6);
			pen.line(polyline([look(from, high, front + 0.02), look(from, 0, front - 0.03), look(to, 0, front - 0.03), look(to, high, front + 0.02)]), 0.4, 2);
			if (wide === 1 && !pressed) {
				const [mx, my] = look(middle - 0.1, high, back - 0.2);
				pen.fill(circle(mx, my, 2.4), 0.95);
			}
		});
	});
});

/** One product, taken apart: the screen, the flow under it, admin and payments, and the database at the bottom. */
export const web = sheet(640, 700, (pen) => {
	const [cx, wide, flat] = [320, 0.9, 0.4];
	/** Lays a 320 x 320 sheet down at a height, one corner to the front. */
	const floor = (top: number, draw: () => void) => pen.plane([wide, flat, -wide, flat, cx, top], draw);
	const corner = (top: number, x: number, y: number) => [cx + (x - y) * wide, top + (x + y) * flat];
	const tile = (top: number, lit: number) => {
		const whole = roundBox(0, 0, 320, 320, 20);
		pen.line(polyline([corner(top + 13, 4, 312), corner(top + 13, 312, 312), corner(top + 13, 312, 4)]), 0.6, 4);
		floor(top, () => {
			pen.clear(whole);
			pen.shade(whole, [0, 0, lit], [320, 320, 0.04]);
			pen.line(whole, 0.95, 7);
		});
	};
	/** Threads from one layer down to the next. */
	const threads = (from: number, to: number) =>
		[[6, 314], [314, 314], [314, 6]].forEach(([x, y]) => pen.line(`M${corner(from + 20, x, y).join(" ")}V${corner(to, x, y)[1] - 6}`, 0.7, 3.5, [1, 9]));

	const [screen, flow, office, data] = [14, 152, 288, 424];

	// The database: three stacks of discs on their floor.
	tile(data, 0.1);
	[[84, 276, 3, 0.6], [276, 84, 2, 0.5], [236, 236, 4, 1]].forEach(([x, y, discs, lit]) => {
		const [sx, sy] = corner(data, x, y);
		const [rx, ry, high] = [56, 25, 17];
		pen.fill(`M${sx - rx - 8} ${sy}a${rx + 8} ${ry + 5} 0 1 0 ${2 * rx + 16} 0a${rx + 8} ${ry + 5} 0 1 0 ${-2 * rx - 16} 0z`, 0.14);
		steps(discs).forEach((_, disc) => {
			const top = sy - disc * (high + 5) - high;
			const side = `M${sx - rx} ${top}v${high}a${rx} ${ry} 0 0 0 ${2 * rx} 0v${-high}`;
			const lid = `M${sx - rx} ${top}a${rx} ${ry} 0 1 0 ${2 * rx} 0a${rx} ${ry} 0 1 0 ${-2 * rx} 0z`;
			const last = disc === discs - 1;
			pen.clear(`${side}z`);
			pen.clear(lid);
			pen.shade(`${side}z`, [sx - rx, top, 0.6 * lit], [sx + rx, top, 0.05]);
			pen.line(side, 0.9, 4);
			pen.fill(lid, last ? 0.34 * lit : 0.08);
			pen.line(lid, last ? 1 : 0.7, 4);
			pen.fill(circle(sx + rx * 0.5, top + ry * 0.86 + 9, 3), 1);
		});
	});
	threads(office, data);

	// The desk behind it on one side, payments on the other.
	tile(office, 0.1);
	floor(office, () => {
		pen.line("M160 0v320", 0.45, 4);
		[176, 208, 240, 272, 300].forEach((y, row) => {
			pen.fill(circle(26, y, 8), row === 2 ? 1 : 0.65);
			pen.text([[46, y, 58 - (row % 3) * 14]], row === 2 ? 1 : 0.55, 8);
			pen.box(114, y - 9, 30, 18, 9, 0.85, 4);
			pen.fill(circle(row % 3 === 1 ? 124 : 134, y, 5.5));
		});
		const card = roundBox(186, 76, 114, 182, 14);
		pen.shade(card, [186, 76, 0.65], [300, 258, 0.12]);
		pen.line(card, 1, 6);
		pen.clear("M212 76h22v182h-22z");
		pen.box(252, 98, 30, 26, 5, 1, 4);
		pen.text([[250, 158, 36], [250, 182, 36], [250, 206, 36], [250, 230, 36]], 0.95, 7);
	});
	threads(flow, office);

	// The way through, with a choice in the middle.
	tile(flow, 0.1);
	floor(flow, () => {
		const stops = [[56, 286], [142, 252], [214, 214], [252, 142], [286, 56], [286, 286]];
		const way = (from: number, to: number) => pen.line(polyline([stops[from], stops[to]]), 0.95, 6);
		way(0, 1);
		way(1, 2);
		way(2, 3);
		way(3, 4);
		way(2, 5);
		stops.forEach(([x, y], i) => {
			const [size, round] = [[26, 26], [26, 9], [36, 5], [26, 9], [26, 26], [20, 20]][i];
			const step = roundBox(x - size, y - size, size * 2, size * 2, round);
			pen.clear(step);
			pen.fill(step, [0.25, 0.25, 0.9, 0.25, 0.9, 0.25][i]);
			pen.line(step, 1, 6);
		});
		pen.clear("M196 212l6-6 9 9 17-19 7 6-23 26z");
	});
	threads(screen, flow);

	// What people see.
	tile(screen, 0.16);
	floor(screen, () => {
		pen.line("M0 44h320", 0.7, 5);
		[24, 44, 64].forEach((x) => pen.fill(circle(x, 23, 6), 0.95));
		pen.box(92, 12, 200, 22, 11, 0.6, 4);
		pen.text([[28, 82, 128], [28, 106, 96]], 1, 14);
		pen.text([[28, 134, 116], [28, 150, 84]], 0.55, 6);
		pen.fill(roundBox(28, 168, 76, 28, 9), 1);
		const picture = roundBox(180, 66, 116, 130, 12);
		pen.shade(picture, [180, 66, 0.12], [296, 196, 0.5]);
		pen.line(picture, 0.85, 5);
		pen.line("M184 172l34-40 26 26 22-20 28 30", 0.95, 5);
		pen.fill(circle(214, 98, 11), 1);
		[28, 122, 216].forEach((x, i) => {
			const card = roundBox(x, 218, 80, 80, 10);
			pen.fill(card, i === 1 ? 0.3 : 0.1);
			pen.line(card, 0.9, 5);
			pen.text([[x + 14, 270, 50], [x + 14, 284, 32]], 0.75, 5);
			pen.fill(roundBox(x + 14, 232, 22, 22, 6), 0.95);
		});
	});
});
