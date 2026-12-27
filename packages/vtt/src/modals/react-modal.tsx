import type { ReactNode } from 'react';
import { flushSync } from 'react-dom';
import { createRoot, type Root } from 'react-dom/client';

import { type ApplicationV2Instance, Foundry } from '../foundry-shim.js';

const { api, instances } = Foundry.foundry.applications;

interface ReactModalOptions {
	/** Only one modal with each id is open at a time. */
	id: string;
	/** The window that opens it. The modal shows up in the same browser window, and moves along with it. */
	parent: ApplicationV2Instance;
	title: string;
	width: number;
	render: (close: () => void) => ReactNode;
}

/**
 * A Foundry window with its content rendered by React. Foundry owns the window, and React owns everything inside it.
 *
 * Foundry can move a window to a separate browser window, so its components must not use the global `document` or
 * `window`, nor render outside of it with a portal. The linter checks for that.
 */
export class ReactModal extends api.ApplicationV2 {
	readonly #render: ReactModalOptions['render'];
	#root: Root | undefined;

	private constructor({ id, title, width, render }: ReactModalOptions) {
		super({ id, window: { title }, position: { width } });
		this.#render = render;
	}

	static async open(options: ReactModalOptions): Promise<void> {
		await instances.get(options.id)?.close({ animate: false });
		await options.parent.renderChild(new ReactModal(options), { force: true });
	}

	override async _renderHTML(): Promise<ReactNode> {
		return this.#render(() => void this.close());
	}

	override _replaceHTML(node: ReactNode, content: HTMLElement): void {
		const root = (this.#root ??= createRoot(content));
		flushSync(() => root.render(node)); // Foundry measures the window right after this
	}

	override _onClose(options: Record<string, unknown>): void {
		super._onClose(options);
		this.#root?.unmount();
		this.#root = undefined;
	}
}
