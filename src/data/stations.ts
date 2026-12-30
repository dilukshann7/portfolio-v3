/** The pages you can tune between with the arrow keys, in order. */
export type Station = { id: string; label: string; href: string };

export const stations: Station[] = [
	{ id: "home", label: "Home", href: "/" },
	{ id: "work", label: "Work", href: "/projects/" },
	{ id: "certificates", label: "Certificates", href: "/certifications/" },
	{ id: "contact", label: "Contact", href: "/contact/" },
];

/** The station a path belongs to; a project page belongs to Work. */
export const stationIndex = (path: string) => {
	const index = stations.findIndex(({ href }) => href !== "/" && path.startsWith(href));
	return index < 0 ? 0 : index;
};
