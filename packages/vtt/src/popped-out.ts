import { ApplicationV2Instance } from './foundry-shim.js';

/**
 * Makes a window take the whole browser window that it was just popped out to. Foundry does this whenever the browser
 * window is resized, but only once it is done popping out. By then a window manager, such as a tiling one, might have
 * already given it another size.
 */
export const fillBrowserWindow = (app: ApplicationV2Instance, { defaultView }: Document): void => {
	if (!defaultView) return; // already closed
	app.setPosition({ left: 0, top: 0, width: defaultView.innerWidth, height: defaultView.innerHeight });
};
