import type { ReactNode } from 'react';
import { flushSync } from 'react-dom';
import { createRoot, type Root } from 'react-dom/client';

/**
 * The content of a Foundry window. Foundry owns the window, and React owns everything inside it.
 *
 * Foundry can move a window to a separate browser window, so its components must not use the global `document` or
 * `window`, nor render outside of it with a portal. The linter checks for that.
 */
export class ReactContent {
	#root: Root | undefined;

	render(node: ReactNode, container: HTMLElement): void {
		const root = (this.#root ??= createRoot(container));
		flushSync(() => root.render(node)); // Foundry measures the window right after this
	}

	unmount(): void {
		this.#root?.unmount();
		this.#root = undefined;
	}
}
