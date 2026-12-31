interface Window {
	/** Set by the boot script in Base.astro. This page shows everything as plain text, because its scripts didn't arrive in time, */
	__plain?: boolean;
	/** and this is what decides so. */
	__plainTimer?: number;
	/** Finds out which takes are too high for the window. */
	__fit?: () => void;
}
