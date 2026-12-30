import { circle, polyline, sheet, steps } from "./pen";

/** Latitude and longitude around the coast, clockwise from Point Pedro. */
const coast = [
	// Point Pedro down the north-east to Trincomalee
	[9.83, 80.25], [9.75, 80.29], [9.69, 80.33], [9.62, 80.41], [9.56, 80.49], [9.48, 80.58], [9.41, 80.67], [9.34, 80.75], [9.27, 80.82], [9.19, 80.85],
	[9.11, 80.89], [9.0, 80.95], [8.93, 81.01], [8.82, 81.09], [8.75, 81.14], [8.69, 81.2], [8.62, 81.22], [8.58, 81.25],
	// Koddiyar Bay
	[8.53, 81.24], [8.55, 81.2], [8.52, 81.16], [8.48, 81.19], [8.46, 81.26], [8.48, 81.31], [8.53, 81.33],
	// down the east past Batticaloa to Kumana
	[8.43, 81.35], [8.33, 81.38], [8.23, 81.41], [8.13, 81.44], [8.02, 81.49], [7.93, 81.57], [7.84, 81.62], [7.73, 81.71], [7.62, 81.77], [7.5, 81.81],
	[7.41, 81.84], [7.28, 81.87], [7.12, 81.88], [7.02, 81.88], [6.87, 81.84], [6.75, 81.82], [6.65, 81.78], [6.51, 81.7], [6.42, 81.6], [6.33, 81.5],
	// the south: Kirinda, Hambantota, Tangalle, Dondra Head, Galle
	[6.27, 81.42], [6.21, 81.33], [6.15, 81.21], [6.12, 81.12], [6.08, 80.98], [6.03, 80.82], [5.97, 80.7], [5.92, 80.59], [5.94, 80.54], [5.95, 80.46], [5.98, 80.37],
	[6.0, 80.27], [6.03, 80.22], [6.08, 80.14], [6.14, 80.1], [6.24, 80.05],
	// up the west: Bentota, Kalutara, Colombo, Negombo, Chilaw
	[6.35, 80.02], [6.47, 79.98], [6.58, 79.96], [6.71, 79.9], [6.84, 79.86], [6.93, 79.84], [6.97, 79.87], [7.09, 79.85], [7.21, 79.83], [7.4, 79.82], [7.58, 79.79], [7.75, 79.79],
	// the Kalpitiya spit and Puttalam lagoon
	[7.9, 79.76], [8.03, 79.72], [8.16, 79.7], [8.3, 79.76], [8.23, 79.78], [8.1, 79.77], [8.0, 79.8], [8.04, 79.84], [8.17, 79.84], [8.3, 79.84],
	// Kudiramalai, then Mannar and its island
	[8.42, 79.86], [8.54, 79.87], [8.6, 79.93], [8.74, 79.94], [8.88, 79.93], [8.95, 79.99], [8.96, 79.92], [9.0, 79.85], [9.05, 79.77], [9.08, 79.7], [9.11, 79.73], [9.09, 79.82], [9.02, 79.91],
	[8.99, 79.98], [9.03, 80.05], [9.12, 80.08], [9.22, 80.12], [9.31, 80.11], [9.37, 80.05], [9.45, 80.05], [9.52, 80.12], [9.6, 80.03],
	// Jaffna lagoon in to Elephant Pass, and round the peninsula
	[9.57, 80.12], [9.52, 80.22], [9.49, 80.33], [9.51, 80.41], [9.57, 80.35], [9.61, 80.25], [9.65, 80.14], [9.64, 80.03], [9.68, 79.97], [9.75, 79.96], [9.81, 80.03], [9.82, 80.13],
];

const islands = [
	[[9.7, 79.87], [9.67, 79.94], [9.64, 79.93], [9.62, 79.86], [9.66, 79.83]], // Kayts
	[[9.76, 79.86], [9.77, 79.9], [9.72, 79.91], [9.72, 79.87]], // Karaitivu
	[[9.61, 79.82], [9.6, 79.86], [9.57, 79.85], [9.58, 79.81]], // Punkudutivu
	[[9.54, 79.66], [9.52, 79.73], [9.49, 79.72], [9.51, 79.65]], // Delft
];

/** Height above the sea, roughly: the central hills, the Knuckles, and the ridge to the south-west. */
const hills = [[7.0, 80.77, 1, 0.34], [7.42, 80.78, 0.62, 0.2], [6.82, 80.5, 0.6, 0.24], [6.45, 80.62, 0.34, 0.2]];
const height = (lat: number, lon: number) =>
	hills.reduce((sum, [y, x, high, wide]) => sum + high * Math.exp(-((lat - y) ** 2 + (lon - x) ** 2) / (2 * wide * wide)), 0) + 0.045 * Math.sin(lat * 21) * Math.cos(lon * 17 + lat * 9);

/** Mahaveli and Kelani, from the hills to the sea. */
const rivers = [
	[[6.82, 80.62], [6.98, 80.55], [7.12, 80.57], [7.27, 80.6], [7.32, 80.72], [7.24, 80.86], [7.27, 81.0], [7.5, 81.03], [7.8, 81.02], [8.05, 81.07], [8.28, 81.2], [8.46, 81.24]],
	[[6.87, 80.52], [6.97, 80.42], [6.97, 80.25], [6.93, 80.12], [6.95, 79.98], [6.97, 79.87]],
];

/** Sri Lanka, its hills and its two longest names on the water, with Colombo marked. Colombo is at .15 .7. */
export const sriLanka = sheet(400, 660, (pen) => {
	const place = ([lat, lon]: number[]) => [22 + (lon - 79.62) * 156 * 0.99, 26 + (9.85 - lat) * 156];
	const land = polyline(coast.map(place), true);
	// The shelf: the sea grows shallow towards the shore.
	[92, 60, 34].forEach((wide, i) => pen.line(land, 0.05 + i * 0.03, wide));
	pen.clear(land);
	pen.fill(land, 0.07);
	hills.forEach(([lat, lon, high, wide]) => {
		const [x, y] = place([lat, lon]);
		pen.glow(x, y, wide * 156 * 2.3, high * 0.5);
	});
	// Lines of equal height, walked round from the highest point.
	steps(8).forEach((share) => {
		const level = 0.14 + share * 0.92;
		const line = steps(145).map((at) => {
			const [dy, dx] = [Math.sin(at * 6.2832), Math.cos(at * 6.2832)];
			let r = 1.3;
			while (r > 0.02 && height(7.0 + dy * r, 80.77 + dx * r) < level) r -= 0.006;
			return place([7.0 + dy * r, 80.77 + dx * r]);
		});
		pen.line(polyline(line, true), 0.3 + share * 0.4, 1.8);
	});
	rivers.forEach((river) => pen.line(polyline(river.map(place)), 0.75, 3));
	pen.line(land, 0.95, 5.5);
	islands.forEach((island) => pen.fill(polyline(island.map(place), true), 0.85));
	const [x, y] = place([6.93, 79.86]);
	pen.clear(circle(x, y, 27));
	pen.glow(x, y, 26, 0.6);
	pen.fill(circle(x, y, 10));
	pen.line(circle(x, y, 22), 0.95, 4);
	[34, 47].forEach((r, i) => pen.line(circle(x, y, r), 0.6 - i * 0.25, 2.5, [2, 7]));
});
