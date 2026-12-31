import { circle, type Drawing, lens, noise, type Pen, piece, polyline, roundBox, sheet, steps } from "./pen";

/*
 * Every drawing is put together from pieces. The highlights in data/projects.ts
 * show some of them by themselves, whole: data/shots.ts says which.
 */

const clause = (pen: Pen, y: number, number: string, title: string, rows: number[]) => {
	pen.word(`${number} ${title}`, 78, y, 15, 0.8);
	pen.text(rows.map((length, i) => [78, y + 17 + i * 16, length]), 0.38, 5);
};
const contract = (pen: Pen) => {
	const page = "M60 14h196l76 76v352a24 24 0 0 1-24 24H60a24 24 0 0 1-24-24V38a24 24 0 0 1 24-24z";
	pen.clear(page);
	pen.shade(page, [60, 14, 0.1], [300, 466, 0.02]);
	pen.line(page, 0.7);
	pen.shade("M256 14v52a24 24 0 0 0 24 24h52z", [256, 66, 0.4], [300, 40, 0.1]);
	pen.line("M256 14v52a24 24 0 0 0 24 24h52", 0.7, 5);
	pen.word("Contract", 78, 54, 21, 0.85);
	pen.line("M78 70h150", 0.4, 3);

	clause(pen, 104, "12.1", "Variations", [212, 186]);
	pen.text([[78, 166, 206], [78, 182, 150], [78, 206, 190]], 0.32, 5);
	clause(pen, 372, "14.3", "Retention", [210, 128]);
	clause(pen, 428, "15.1", "Termination", [170]);
	[100, 170, 368].forEach((y) => pen.line(`M50 ${y - 3}l6 7 10-13`, 0.95, 4.5));
	pen.line("M58 414l10 17H48z", 0.95, 4);
};
const cited = (pen: Pen) => {
	const frame = roundBox(62, 228, 244, 110, 14);
	pen.clear(frame);
	pen.fill(frame, 0.1);
	pen.line(frame, 1, 8);
	pen.word("13.2 Notice of claims", 80, 256, 16, 1);
	pen.text([[82, 280, 204], [82, 300, 62], [234, 300, 48], [82, 320, 150]], 0.65, 6);
	pen.word("28 days", 153, 306, 17, 1);
};
const answer = (pen: Pen) => {
	pen.line("M306 283C350 283 340 196 384 196", 1, 7);
	pen.fill(circle(306, 283, 9));
	pen.fill(circle(384, 196, 9));

	const bubble = "M410 96h162a26 26 0 0 1 26 26v124a26 26 0 0 1-26 26H468l-44 42v-42h-14a26 26 0 0 1-26-26V122a26 26 0 0 1 26-26z";
	pen.shade(bubble, [384, 96, 0.16], [598, 272, 0.03]);
	pen.line(bubble, 0.85, 7);
	pen.word("28 days", 408, 146, 34, 1);
	pen.text([[410, 172, 158], [410, 192, 118]], 0.55, 6);
	pen.box(408, 212, 122, 34, 10, 0.95, 4.5);
	pen.word("Clause 13.2", 418, 234, 15.5, 1);
};
const issue = (pen: Pen) => {
	const frame = roundBox(392, 344, 206, 122, 16);
	pen.shade(frame, [392, 344, 0.02], [598, 466, 0.12]);
	pen.line(frame, 0.65, 5);
	pen.line("M424 362l17 29h-34z", 1, 5);
	pen.line("M424 373v8M424 386v.1", 1, 4);
	pen.word("Termination", 452, 384, 17, 0.95);
	pen.text([[412, 408, 164]], 0.45, 5);
	pen.line("M418 440h152", 0.45, 4);
	[418, 494, 570].forEach((x, i) => {
		pen.clear(circle(x, 440, 12));
		pen.line(circle(x, 440, 9), 0.95, 4);
		if (i < 2) pen.fill(circle(x, 440, i ? 3 : 9), 0.95);
	});
};

/** A contract with one clause picked out, and the answer that was written from it. */
export const legisdex = sheet(620, 480, (pen) => {
	pen.line("M24 56v396a24 24 0 0 0 24 24h244M12 74v366", 0.3, 4);
	contract(pen);
	cited(pen);
	answer(pen);
	pen.line(roundBox(424, 14, 174, 58, 22), 0.5, 5);
	pen.text([[446, 35, 128], [446, 52, 84]], 0.45, 5);
	pen.line("M72 424C190 466 330 470 386 408", 0.5, 4, [2, 11]);
	issue(pen);
});
export const legisdexAnswer = piece(52, 86, 556, 262, cited, answer);
export const legisdexChecks = piece(26, 4, 316, 472, contract, (pen) => {
	clause(pen, 250, "13.2", "Notice of claims", [196, 212, 140]);
	pen.line("M50 247l6 7 10-13", 0.95, 4.5);
});
export const legisdexIssue = piece(382, 334, 226, 142, issue);

const saved = (pen: Pen) => {
	const video = roundBox(20, 20, 392, 236, 26);
	pen.box(438, 12, 158, 150, 16, 0.55, 5);
	pen.word("Article", 456, 40, 15, 0.8);
	pen.shade(roundBox(456, 54, 122, 42, 7), [456, 54, 0.5], [578, 96, 0.12]);
	pen.text([[458, 116, 118], [458, 134, 90]], 0.45, 5);

	pen.shade(video, [20, 20, 0.02], [20, 256, 0.14]);
	pen.glow(330, 108, 78, 0.5);
	pen.fill(circle(330, 108, 27), 0.85);
	const ridge = "M20 196l58-46 44 34 62-58 70 62 52-38 106 68";
	pen.clear(`${ridge}v36H20z`);
	pen.shade(`${ridge}v22a26 26 0 0 1-26 26H46a26 26 0 0 1-26-26z`, [20, 140, 0.3], [20, 256, 0.04]);
	pen.line(ridge, 0.6, 4);
	pen.line(video, 0.75);
	pen.box(40, 38, 62, 28, 9, 0.7, 4);
	pen.word("Reel", 52, 57, 15, 0.9);
	const play = "M176 84v108a9 9 0 0 0 14 8l84-54a9 9 0 0 0 0-15l-84-55a9 9 0 0 0-14 8z";
	pen.clear(circle(214, 138, 84));
	pen.line(circle(214, 138, 80), 0.35, 4);
	pen.shade(play, [176, 76, 1], [250, 200, 0.55]);
	pen.line("M44 232h166", 0.35, 5);
	pen.line("M44 232h92", 1, 5);
	pen.fill(circle(136, 232, 8));
};
const found = (pen: Pen) => {
	const note = roundBox(246, 160, 294, 296, 22);
	pen.shade(note, [246, 160, 0.09], [540, 456, 0.02]);
	pen.line(note, 0.9);
	pen.word("Last light", 276, 214, 29, 1);
	pen.line("M276 230h60", 0.5, 3);
	pen.word("Keep shooting for", 276, 262, 19, 0.7);
	pen.word("twenty minutes", 276, 290, 19, 0.7);
	pen.word("after", 276, 318, 19, 0.7);
	pen.word("the", 276, 346, 19, 0.7);
	pen.text([[278, 378, 72], [278, 400, 96], [278, 422, 60]], 0.36, 5);
	pen.clear(circle(452, 344, 88));
	pen.glow(452, 344, 74, 0.2);
	pen.line(circle(452, 344, 74), 1, 11);
	pen.line("M401 322a56 56 0 0 1 26-28", 0.8, 5);
	pen.word("sun", 401, 362, 57, 1);
	pen.line("M507 400l70 64", 1, 19);
	pen.clear("M518 407l52 48-3 3-52-48z");
};
const laptop = (pen: Pen) => {
	const screen = roundBox(44, 292, 158, 112, 11);
	pen.shade(screen, [44, 292, 0.12], [202, 404, 0.02]);
	pen.line(screen, 0.75, 5);
	pen.shade("M30 414h186l14 20a7 7 0 0 1-6 10H22a7 7 0 0 1-6-10z", [16, 414, 0.5], [16, 444, 0.12]);
	pen.line("M30 414h186l14 20a7 7 0 0 1-6 10H22a7 7 0 0 1-6-10zM102 414l4 9h34l4-9", 0.75, 4);
	pen.line("M88 292v112", 0.45, 3);
	pen.text([[56, 312, 18], [56, 326, 22], [56, 340, 14]], 0.5, 4);
	pen.text([[102, 316, 62], [102, 332, 80], [102, 348, 44]], 0.65, 4.5);
	pen.line("M154 341v15", 1, 3.5);
	pen.line("M112 388a10 10 0 0 1-1-20 16 16 0 0 1 30-5 11 11 0 0 1 14 11 9 9 0 0 1-3 14zM106 396l46-36", 0.9, 3.5);
};

/** A saved video and an article behind the note written from them, with one word found again. */
export const notesploy = sheet(620, 480, (pen) => {
	saved(pen);
	pen.clear(roundBox(234, 148, 318, 320, 30));
	found(pen);
	laptop(pen);
});
export const notesploySaved = piece(8, 2, 600, 266, saved);
export const notesployFound = piece(234, 150, 358, 328, found);
export const notesployLaptop = piece(4, 282, 238, 172, laptop);

/** Three to compare: snow, graphite, brushed. */
const finishes = (pen: Pen) => {
	[[32, 0.95, 0.35], [84, 0.5, 0.08], [136, 0.75, 0.15]].forEach(([x, lit, dim], i) => {
		pen.shade(circle(x, 34, 20), [x - 14, 18, lit], [x + 14, 52, dim]);
		pen.line(circle(x, 34, 20), 0.6, 3);
		if (i === 2) [-10, 0, 10].forEach((y) => pen.clear(`M${x - 20} ${33 + y}h40v2h-40z`));
		if (!i) pen.line(circle(x, 34, 28), 0.9, 3);
	});
};
/** Ten in a row, the open one picked. */
const models = (pen: Pen) => {
	steps(10).forEach((at, i) => {
		const x = 366 + at * 250;
		const [w, h] = [9.5, [15, 9, 12, 18, 7, 13, 10, 16, 8, 12][i]];
		const model = i % 5 === 4 ? `M${x - w} 398v-${h}h${2 * w}v${h}z` : `M${x - w} 398v-${h * 0.4}a${w} ${h * 0.8} 0 0 1 ${2 * w} 0v${h * 0.4}z`;
		pen.fill(model, i === 3 ? 0.7 : 0.16);
		pen.line(model, i === 3 ? 1 : 0.6, 3);
	});
	pen.line("M438 408h23", 1, 4);
};

/** A pool enclosure of three sliding vaults, one pushed back off the water. */
export const noxhd = sheet(640, 420, (pen) => {
	const look = lens({ turn: 0.56, tilt: 0.4, far: 11, zoom: 1060, x: 322, y: 232 });
	const arch = (z: number, size: number) => steps(33).map((at) => look(-Math.cos(at * Math.PI) * 2.05 * size, Math.sin(at * Math.PI) ** 0.75 * 1.75 * size, z));
	const ground = (half: number, from: number, to: number) => polyline([look(-half, 0, from), look(half, 0, from), look(half, 0, to), look(-half, 0, to)], true);
	const along = (x: number, from: number, to: number) => polyline([look(x, 0, from), look(x, 0, to)]);

	// The deck, the coping and the water with its floor below.
	[-1.9, -1.55, 1.55, 1.9].forEach((x) => pen.line(along(x, -3.4, 4.4), 0.2, 2.5));
	steps(14).forEach((at) => {
		const z = -3.4 + at * 7.8;
		pen.line(polyline([look(-2.1, 0, z), look(-1.32, 0, z)]), 0.22, 2.5);
		pen.line(polyline([look(1.32, 0, z), look(2.1, 0, z)]), 0.22, 2.5);
	});
	pen.line(ground(1.34, -3.24, 3.74), 0.4, 3);
	const pool = ground(1.2, -3.1, 3.6);
	const [left, right] = [look(-1.2, 0, -3.1), look(1.2, 0, 3.6)];
	pen.shade(pool, [left[0], left[1], 0.3], [right[0], right[1], 0.07]);
	pen.line(pool, 0.85, 6);
	steps(11).forEach((row, i) => {
		const z = -2.75 + row * 2.6;
		const reach = 0.35 + 0.6 * Math.abs(Math.sin(i * 2.3));
		const wave = steps(41).map((at) => look((at - 0.5) * 2 * reach + Math.sin(i * 1.7) * 0.18, 0, z + Math.sin(at * 14 + i * 2) * 0.05));
		pen.line(polyline(wave), 0.75 - row * 0.4, 4);
	});
	pen.line(polyline([look(-1.2, 0.42, -1.55), look(-1.0, 0.42, -1.55), look(-0.95, -0.1, -1.55)]), 0.8, 4);
	pen.line(polyline([look(-1.2, 0.42, -1.25), look(-1.0, 0.42, -1.25), look(-0.95, -0.1, -1.25)]), 0.8, 4);

	// Each vault slides over the next, so it is a little wider and taller.
	const vaults = [[2.7, 4.5, 0.8], [0.9, 2.7, 0.9], [-0.9, 0.9, 1]];
	vaults.forEach(([from, to, size]) => {
		const [near, middle, far] = [from, (from + to) / 2, to].map((z) => arch(z, size));
		// Glass: a sheet of light on the side that faces the sky.
		steps(5).slice(0, 4).forEach((_, pane) => {
			const [a, b] = [pane * 8, pane * 8 + 8];
			pen.fill(polyline([...near.slice(a, b + 1), ...far.slice(a, b + 1).reverse()], true), [0.05, 0.16, 0.1, 0.03][pane]);
		});
		pen.line(polyline(near), 1, 9);
		pen.line(polyline(middle), 0.35, 3);
		pen.line(polyline(far), 0.6, 5);
		[0, 8, 16, 24, 32].forEach((i) => pen.line(polyline([near[i], far[i]]), 0.7, 4.5));
		[4, 12, 20, 28].forEach((i) => pen.line(polyline([near[i], far[i]]), 0.3, 2.5));
	});

	finishes(pen);
	pen.box(562, 4, 74, 28, 14, 0.7, 3.5);
	pen.fill(roundBox(565, 7, 35, 22, 11), 0.85);
	pen.plane([1, 0, 0, 1, 0, 0], () => pen.word("FR", 607, 23, 15, 0.85));
	pen.clear("M574 11h11v3h-8v2.5h7v3h-7v2.5h8v3h-11zM588 11h3l4 8v-8h3v14h-3l-4-8v8h-3z");
	models(pen);
});
export const noxhdModels = piece(352, 374, 278, 40, models);
export const noxhdFinishes = piece(0, 2, 162, 64, finishes);

const token = (pen: Pen) => {
	pen.box(36, 352, 134, 74, 12, 0.6, 4);
	pen.line("M58 392v-7a10 10 0 0 1 20 0v7", 0.95, 4);
	pen.fill(roundBox(52, 391, 32, 24, 5), 0.95);
	pen.clear(circle(68, 401, 3.5));
	pen.clear("M66 402h4v7h-4z");
	steps(6).forEach((at) => pen.fill(circle(98 + at * 56, 404, 4), 0.85));
	pen.line("M98 372h34", 0.5, 4);
	pen.box(140, 364, 20, 14, 7, 0.8, 3);
	pen.fill(circle(147, 371, 3.5), 1);
};
const mock = (pen: Pen) => {
	pen.box(508, 92, 100, 32, 16, 0.8, 4);
	pen.word("mock", 520, 113, 15, 0.95);
	pen.fill(roundBox(566, 100, 32, 16, 8), 0.7);
	pen.clear(circle(589, 108, 5));
};
const jump = (pen: Pen) => {
	const frame = roundBox(376, 340, 272, 128, 16);
	pen.fill(frame, 0.05);
	pen.line(frame, 1, 6);
	pen.line(`${circle(402, 368, 8)}M408 374l7 7`, 0.95, 4);
	pen.word("work", 426, 375, 19, 0.95);
	pen.line("M474 358v20", 1, 3.5);
	pen.box(540, 354, 50, 28, 7, 1, 4);
	pen.word("Ctrl", 547, 373, 15, 1);
	pen.box(598, 354, 32, 28, 7, 1, 4);
	pen.word("K", 609, 373, 15, 1);
	pen.line("M376 394h272", 0.5, 3);
	pen.fill(roundBox(386, 402, 252, 26, 7), 0.22);
	pen.word("Workers", 400, 420, 15, 1);
	pen.word("Workers logs", 400, 450, 15, 0.55);
	pen.line("M612 410v6a4 4 0 0 1-4 4h-9m5-5-5 5 5 5", 0.9, 3);
};

/** A desktop window with a cloud in it, the traffic going through, and the jump box in front. */
export const slopflare = sheet(660, 480, (pen) => {
	const frame = roundBox(16, 16, 608, 428, 24);
	pen.shade(frame, [16, 16, 0.09], [624, 444, 0.02]);
	pen.line(frame, 0.75);
	pen.line("M16 74h608M190 74v370", 0.5, 5);
	pen.line("M524 45h14M556 39h12v12h-12zM586 39l12 12M598 39l-12 12", 0.8, 4);
	pen.word("Slopflare", 44, 52, 19, 0.95);

	const chosen = roundBox(36, 92, 134, 34, 10);
	pen.fill(chosen, 0.14);
	pen.line(chosen, 0.95, 4.5);
	["Domains", "DNS", "Workers", "Storage", "Zero Trust", "Logs"].forEach((name, i) => {
		pen.line(circle(54, 109 + i * 41, 5), i ? 0.45 : 1, 3);
		pen.word(name, 70, 114 + i * 41, 16, i ? 0.55 : 1);
	});
	token(pen);

	const cloud = "M306 284a52 52 0 0 1-6-104 84 84 0 0 1 160-26 62 62 0 0 1 92 54 39 39 0 0 1-8 76z";
	pen.shade(cloud, [300, 100, 0.34], [430, 290, 0.05]);
	pen.line(cloud, 1, 9);
	pen.line("M326 172a58 58 0 0 1 92-34M470 176a38 38 0 0 1 50 14", 0.5, 4);
	mock(pen);

	const hours = [22, 34, 30, 46, 58, 50, 66, 74, 62, 52, 40, 44, 33, 26, 30, 21, 17, 22, 14, 11, 15, 9, 12, 7];
	hours.forEach((tall, i) => {
		const x = 216 + i * 16.5;
		pen.fill(roundBox(x, 424 - tall * 1.35, 10, tall * 1.35, 3), 0.35 + tall / 120);
		if (i % 3 === 1) pen.line(`M${x + 5} 296V${412 - tall * 1.35}`, 0.5, 3, [1, 8]);
	});
	pen.line("M210 428h400", 0.4, 3);

	pen.clear(roundBox(364, 328, 296, 152, 26));
	jump(pen);
});
export const slopflareToken = piece(26, 342, 154, 94, token);
export const slopflareJump = piece(366, 330, 292, 148, jump);
export const slopflareMock = piece(500, 84, 116, 48, mock);

/** The pocket with a star on it, too coarse to read: what the app shows. */
const pocket = (pen: Pen) => {
	pen.line(roundBox(100, 236, 248, 222, 26), 0.7, 5);
	pen.line(roundBox(110, 246, 228, 202, 18), 0.45, 3, [6, 8]);

	const inStar = (x: number, y: number) => {
		const fifth = ((Math.atan2(y - 354, x - 224) / 6.2832 + 0.25 + 1) * 5) % 1;
		return Math.hypot(x - 224, y - 354) < 38 + 60 * (Math.abs(fifth - 0.5) * 2) ** 2;
	};
	for (let row = 0; row < 9; row++) {
		for (let column = 0; column < 11; column++) {
			const [x, y] = [119 + column * 19.1, 256 + row * 20.4];
			const lit = steps(16).filter((_, i) => inStar(x + (i % 4) * 5.5, y + Math.floor(i / 4) * 5.5)).length / 16;
			pen.fill(`M${x} ${y}h17v18.2h-17z`, 0.08 + lit * 0.68 + noise(row * 11 + column) * 0.14);
		}
	}
};
const question = (pen: Pen) => {
	const ask = "M464 24h56a34 34 0 0 1 34 34v72a34 34 0 0 1-34 34h-66l-42 38v-38a34 34 0 0 1-28-34V58a34 34 0 0 1 34-34z";
	pen.clear(ask);
	pen.shade(ask, [384, 24, 0.18], [554, 164, 0.02]);
	pen.line(ask, 0.95, 7);
	pen.line("M446 72a23 23 0 1 1 34 20c-9 5-11 9-11 17", 1, 10);
	pen.fill(circle(469, 130, 6.5));
};
const alphabets = (pen: Pen) => {
	[["A", 212], ["අ", 268], ["அ", 324]].forEach(([letter, y], i) => {
		const top = Number(y);
		const tile = roundBox(452, top, 46, 46, 12);
		pen.shade(tile, [452, top, 0.2], [498, top + 46, 0.03]);
		pen.line(tile, 0.8, 4.5);
		pen.word(String(letter), [464, 459, 458][i], top + [33, 32, 32][i], [30, 28, 27][i], 1, '"Noto Sans Sinhala", "Noto Sans Tamil", "Nirmala UI", "Sinhala Sangam MN", "Tamil Sangam MN", sans-serif');
		pen.text([[512, top + 15, 66 - i * 9], [512, top + 31, 44 + i * 8]], 0.45, 5);
	});
};

/** A lost bag. The part that would prove whose it is stays hidden. */
export const equista = sheet(600, 500, (pen) => {
	pen.line("M162 122v-22a62 62 0 0 1 124 0v22", 0.9, 9);
	pen.line("M182 122v-20a42 42 0 0 1 84 0v20", 0.4, 4);
	const body = "M116 482a40 40 0 0 1-40-40V222a100 100 0 0 1 100-100h96a100 100 0 0 1 100 100v220a40 40 0 0 1-40 40z";
	pen.shade(body, [90, 140, 0.24], [372, 482, 0.03]);
	pen.line(body, 0.85);
	const straps = "M76 296H56a30 30 0 0 0-30 30v84a30 30 0 0 0 30 30h20M372 296h20a30 30 0 0 1 30 30v84a30 30 0 0 1-30 30h-20";
	pen.shade(straps, [26, 296, 0.3], [26, 440, 0.1]);
	pen.line(straps, 0.75, 6);
	pen.line("M38 352h26M384 352h26M38 366h26M384 366h26", 0.5, 4);
	pen.line("M124 200c40-16 160-16 200 0", 0.9, 5);
	pen.line("M124 208c40-16 160-16 200 0", 0.4, 3, [2, 6]);
	pen.line("M322 200l12 22", 1, 5);
	pen.fill(roundBox(329, 220, 11, 20, 5), 1);
	pen.line("M224 144v26M208 157h32", 0.4, 4);
	pocket(pen);
	question(pen);
	alphabets(pen);

	pen.line("M424 430h22", 0.7, 4, [1, 8]);
	const photo = roundBox(452, 384, 130, 104, 12);
	pen.shade(photo, [452, 384, 0.03], [582, 488, 0.16]);
	pen.line(photo, 0.85, 5);
	pen.plane([0.17, 0, 0, 0.17, 460, 396], () => {
		pen.line("M162 122v-22a62 62 0 0 1 124 0v22", 1, 26);
		pen.shade(body, [90, 140, 1], [372, 482, 0.4]);
		pen.clear("M100 262h248v26H100z");
	});
	pen.text([[536, 414, 32], [536, 430, 24]], 0.6, 5);
	pen.line("M538 456l9 10 18-22", 1, 6);
});
export const equistaMatch = piece(90, 226, 268, 242, pocket);
export const equistaQuestion = piece(374, 14, 190, 200, question);
export const equistaAlphabets = piece(442, 202, 146, 178, alphabets);

/** Sixteen pieces, some further along than others. */
const pieces = (pen: Pen) => {
	const done = [1, 1, 0.7, 1, 0.45, 1, 1, 0.85, 0.3, 1, 0.6, 1, 1, 0.5, 1, 0.8];
	const at = (angle: number, r: number) => `${(240 + Math.cos(angle) * r).toFixed(1)} ${(240 + Math.sin(angle) * r).toFixed(1)}`;
	const arc = (from: number, to: number, r: number) => `M${at(from, r)}A${r} ${r} 0 0 1 ${at(to, r)}`;
	done.forEach((share, index) => {
		const from = (index / 16) * Math.PI * 2 - Math.PI / 2 + 0.042;
		const whole = from + Math.PI / 8 - 0.084;
		const to = from + (Math.PI / 8 - 0.084) * share;
		const slice = (end: number) => `M${at(from, 176)}L${at(from, 230)}A230 230 0 0 1 ${at(end, 230)}L${at(end, 176)}A176 176 0 0 0 ${at(from, 176)}z`;
		pen.fill(slice(whole), 0.09);
		pen.line(slice(whole), 0.3, 2.5);
		pen.fill(slice(to), 0.24);
		// Tracks of data, laid down side by side.
		[182, 192.5, 203, 213.5, 224].forEach((r, track) => pen.line(arc(from + 0.02, Math.max(from + 0.03, to - 0.02 - (share < 1 ? track * 0.012 : 0)), r), 0.85 - track * 0.06, 5));
		if (share < 1) pen.line(`M${at(to, 172)}L${at(to, 234)}`, 1, 4);
		const middle = (from + whole) / 2;
		pen.line(`M${at(middle, 166)}L${at(middle, 122)}`, 0.5, 3, [1, 8]);
		pen.fill(circle(240 + Math.cos(middle) * 168, 240 + Math.sin(middle) * 168, 3), 0.9);
	});
	pen.line("M240 130v124M184 202l56 56 56-56", 1, 18);
	pen.line("M162 278v24a24 24 0 0 0 24 24h108a24 24 0 0 0 24-24v-24", 0.9, 11);
};
/** Where it stopped, and where it went on from. */
const resumed = (pen: Pen) => {
	pen.box(176, 354, 128, 16, 8, 0.7, 3.5);
	pen.fill(roundBox(179, 357, 58, 10, 4), 0.95);
	pen.fill(roundBox(243, 357, 26, 10, 4), 0.6);
	pen.line("M240 346v32", 1, 3);
	pen.line("M229 388a12 12 0 1 0 11-7", 1, 3.5);
	pen.fill("M242 372v18l-12-9z");
};
const browser = (pen: Pen, x: number, y: number) => {
	const frame = roundBox(x, y, 76, 56, 9);
	pen.clear(frame);
	pen.shade(frame, [x, y, 0.16], [x + 76, y + 56, 0.03]);
	pen.line(frame, 0.8, 4);
	pen.line(`M${x} ${y + 16}h76`, 0.6, 3);
	[8, 17, 26].forEach((dot) => pen.fill(circle(x + dot, y + 8.5, 2.5), 0.9));
	pen.line(`M${x + 38} ${y + 24}v17M${x + 30} ${y + 34}l8 8 8-8M${x + 26} ${y + 48}h24`, 1, 4);
};

/** One file on its way, handed over by four browsers. */
export const rusty = sheet(480, 480, (pen) => {
	pieces(pen);
	resumed(pen);
	const windows: Array<[number, number, number, number]> = [[4, 4, 60, 62], [400, 4, 420, 62], [4, 420, 60, 418], [400, 420, 420, 418]];
	windows.forEach(([x, y, tx, ty]) => {
		browser(pen, x, y);
		const [dx, dy] = [240 - tx, 240 - ty].map((d) => d / Math.hypot(240 - tx, 240 - ty));
		pen.line(`M${tx + (x < 200 ? 8 : -8) + dx * 4} ${ty + dy * 4}l${dx * 16} ${dy * 16}`, 0.9, 4, [1, 7]);
	});
});
export const rustyPieces = piece(2, 2, 476, 476, pieces);
export const rustyResumed = piece(166, 338, 148, 72, resumed);
export const rustyBrowser = piece(-6, -6, 96, 76, (pen) => browser(pen, 4, 4));

const prompt = (pen: Pen) => {
	pen.word("#photos", 76, 142, 24, 0.8);
	pen.line("M76 178l68 56-68 56", 1, 17);
	pen.shade("M174 274h84v22h-84z", [174, 274, 1], [258, 296, 0.7]);
};
const kinds = (pen: Pen) => {
	[".png", ".mp4", ".txt"].forEach((kind, i) => {
		const x = 76 + i * 82;
		const chip = roundBox(x, 316, 70, 32, 9);
		pen.fill(chip, i < 2 ? 0.2 : 0);
		pen.line(chip, i < 2 ? 0.9 : 0.6, 4);
		pen.word(kind, x + 14, 338, 17, i < 2 ? 1 : 0.85);
		if (i === 2) pen.line(`M${x + 4} 332h62`, 1, 3.5);
	});
};
const SHORTCUTS: Array<[key: string, act: string, x: number]> = [["Enter", "start", 52], ["Tab", "next field", 214], ["Ctrl+C", "quit", 408]];
const cap = (pen: Pen, key: string, x: number, y: number) => {
	const wide = key.length * 10 + 18;
	pen.box(x, y, wide, 32, 8, 0.95, 4);
	pen.word(key, x + 9, y + 21, 16.5, 1);
	return wide;
};
const keys = (pen: Pen) =>
	SHORTCUTS.forEach(([key, act, x]) => {
		const wide = cap(pen, key, x, 416);
		pen.word(act, x + wide + 10, 437, 16.5, 0.55);
	});
const keysInRow = piece(42, 406, 506, 52, keys);
/** One under the other, where letters this small could not be read. */
const keysInColumn = sheet(214, 140, (pen) =>
	SHORTCUTS.forEach(([key, act], i) => {
		cap(pen, key, 8, 8 + i * 46);
		pen.word(act, 100, 29 + i * 46, 16.5, 0.7);
	}),
);

/** A terminal waiting for a command, and the attachment it will fetch. */
export const termicord = sheet(640, 480, (pen) => {
	const frame = roundBox(16, 16, 608, 448, 22);
	pen.shade(frame, [16, 16, 0.08], [624, 464, 0.02]);
	pen.line(frame, 0.75);
	["Channel", "Save to", "Skip"].forEach((name, i) => pen.word(name, [52, 158, 264][i], 64, 18, i ? 0.55 : 1));
	pen.line("M52 80h75", 1, 5);
	pen.line("M16 100h608", 0.5, 5);
	pen.line("M544 58h.1M568 58h.1M592 58h.1", 0.8, 11);
	prompt(pen);

	pen.glow(460, 214, 130, 0.12);
	const clip = "M470 182l-72 72a28 28 0 0 0 40 40l86-86a46 46 0 0 0-65-65l-93 93a64 64 0 0 0 91 90l74-74";
	pen.line(clip, 1, 13);
	pen.plane([1, 0, 0, 1, -1.5, -2], () => pen.line(clip, 0, 1));
	kinds(pen);

	pen.box(52, 366, 536, 20, 10, 0.6, 4);
	pen.shade(roundBox(57, 371, 304, 10, 5), [57, 371, 0.5], [361, 371, 1]);
	steps(17).slice(1, -1).forEach((at) => pen.clear(`M${56 + at * 304} 369h2.5v14h-2.5z`));

	pen.line("M16 402h608", 0.4, 4);
	keys(pen);
});
export const termicordPrompt = piece(62, 114, 208, 198, prompt);
export const termicordKinds = piece(66, 306, 254, 52, kinds);
/** The second drawing takes the place of the first on an upright phone. */
const orNarrow = (wide: Drawing, narrow: Drawing): Drawing =>
	Object.assign((ctx: CanvasRenderingContext2D, w: number, h: number) => (window.innerWidth < 560 ? narrow : wide)(ctx, w, h), { aspect: wide.aspect });
export const termicordKeys = orNarrow(keysInRow, keysInColumn);

const track = (pen: Pen, letters: number, bright: number) => {
	pen.line("M112 92h256", 0.5, 4);
	["Submitted", "Checked", "Approved"].forEach((step, i) => {
		const x = 112 + i * 128;
		pen.clear(circle(x, 92, 13));
		if (i < 2) pen.fill(circle(x, 92, 10), 0.95);
		pen.line(circle(x, 92, 10), 0.95, 4);
		pen.word(step, x - step.length * letters * 0.296, 104.5 + letters, letters, bright);
	});
};
const progress = (pen: Pen) => track(pen, 13.5, 0.75);
const homes = (pen: Pen) => {
	[140, 258, 376].forEach((y, row) => {
		const wall = `M90 ${y + 26}v46h68v-46`;
		pen.shade(`M124 ${y - 4}l44 38h-10v38h-68v-38h-10z`, [90, y, 0.3], [158, y + 72, 0.05]);
		pen.line(`M78 ${y + 34}l46-40 46 40`, 1, 7);
		pen.line(wall, 0.9, 6);
		pen.line(`M118 ${y + 72}v-20h14v20`, 0.9, 4);
		pen.line(`M98 ${y + 40}h11v11H98zM140 ${y + 40}h11v11h-11z`, 0.7, 3);
		pen.line(`M145 ${y + 8}v-16h11v26`, 0.8, 4.5);
		// Who lives there.
		steps([3, 4, 2][row]).forEach((_, i) => {
			const [x, small] = [206 + i * 24, i > 1 ? 0.75 : 1];
			pen.fill(circle(x, y + 12 + (1 - small) * 16, 6 * small), 0.9);
			pen.fill(`M${x - 8 * small} ${y + 33}a${8 * small} ${12 * small} 0 0 1 ${16 * small} 0z`, 0.75);
		});
		pen.text([[200, y + 50, 112], [200, y + 66, 76]], 0.45, 5);
		const check = roundBox(346, y + 6, 56, 56, 14);
		if (row < 2) pen.fill(check, 0.12);
		pen.line(check, row < 2 ? 0.9 : 0.75, 5);
		if (row < 2) pen.line(`M360 ${y + 33}l12 13 20-26`, 1, 9);
	});
};
/** The pen, and the first stroke of a tick. */
const approval = (pen: Pen) => {
	pen.line("M360 408l9 10", 1, 8);
	pen.plane([0.72, -0.69, 0.69, 0.72, 376, 412], () => {
		pen.clear("M0 0l26-16h190a16 16 0 0 1 0 32H26z");
		pen.shade("M26-13h188a13 13 0 0 1 0 26H26z", [0, -13, 0.6], [0, 13, 0.06]);
		pen.line("M2 0l24-13h188a13 13 0 0 1 0 26H26zM26-13V13M64-13V13M164-13V13", 0.95, 5);
		pen.line("M164-19h40", 1, 5);
		pen.fill("M0 0l12-7v14z");
	});
};
const office = (pen: Pen) => {
	const walls = "M470 452v-54h92v54z";
	pen.clear("M456 380h120v90H456z");
	pen.shade(walls, [470, 398, 0.24], [562, 452, 0.04]);
	pen.line(walls, 0.85, 4.5);
	pen.line("M462 398l54-26 54 26zM458 462h116M464 452h104", 0.9, 4.5);
	[484, 500, 532, 548].forEach((x) => pen.line(`M${x} 404v44`, 0.75, 4));
	pen.line("M510 452v-26h12v26", 0.9, 3.5);
	pen.line("M516 372v-30", 0.9, 4);
	pen.fill("M518 342h26l-7 8 7 8h-26z", 0.85);
};

/** A household form: two homes approved, the pen on its way to the third. */
export const census = sheet(580, 500, (pen) => {
	pen.line("M28 82v376a40 40 0 0 0 40 38h330M14 98v350", 0.3, 4);
	const board = "M170 40H72a28 28 0 0 0-28 28v390a28 28 0 0 0 28 28h336a28 28 0 0 0 28-28V68a28 28 0 0 0-28-28h-98";
	pen.clear(`${board}z`);
	pen.shade(`${board}z`, [44, 40, 0.1], [436, 486, 0.02]);
	pen.line(board, 0.8);
	const clasp = roundBox(170, 14, 140, 48, 16);
	pen.shade(clasp, [170, 14, 0.55], [170, 62, 0.12]);
	pen.line(clasp, 1, 6);
	pen.fill(circle(240, 34, 6));

	progress(pen);
	pen.line("M62 236h356M62 354h356", 0.22, 3);
	homes(pen);
	approval(pen);
	office(pen);
});
export const censusProgress = orNarrow(
	piece(64, 74, 352, 54, progress),
	piece(54, 74, 372, 56, (pen) => track(pen, 19, 0.9)),
);
export const censusReview = piece(66, 124, 494, 336, homes, approval);
export const censusOffice = piece(448, 332, 136, 140, office);
