interface Window {
	/** Set by the boot script in Base.astro, for when a script never loads: opens the page without the gate, */
	__gateTimer?: number;
	/** and shows everything that was waiting to be revealed. */
	__motionTimer?: number;
}
