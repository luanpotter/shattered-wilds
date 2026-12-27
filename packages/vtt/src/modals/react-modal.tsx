import type { ReactNode } from 'react';

import { type ApplicationV2Instance, Foundry } from '../foundry-shim.js';
import { fillBrowserWindow } from '../popped-out.js';
import { ReactContent } from '../react-content.js';

const { api, instances } = Foundry.foundry.applications;

interface ReactModalOptions {
	/** Only one modal with each id is open at a time. */
	id: string;
	/** The window that opens it. The modal shows up in the same browser window, and moves along with it. */
	parent: ApplicationV2Instance;
	title: string;
	width: number;
	/** The modal itself is only needed as the parent of others. */
	render: (close: () => void, modal: ApplicationV2Instance) => ReactNode;
	/** Runs whenever it is closed, no matter how. */
	onClose?: () => void;
}

interface QuestionOptions<T> extends Omit<ReactModalOptions, 'render' | 'onClose'> {
	render: (answer: (value: T | undefined) => void) => ReactNode;
}

/** A Foundry window with its content rendered by React. */
export class ReactModal extends api.ApplicationV2 {
	readonly #options: ReactModalOptions;
	readonly #content = new ReactContent();

	private constructor(options: ReactModalOptions) {
		const { id, title, width } = options;
		super({ id, window: { title, resizable: true }, position: { width } });
		this.#options = options;
	}

	/** Once open, it focuses the element with `data-autofocus`, if any. */
	static async open(options: ReactModalOptions): Promise<void> {
		await instances.get(options.id)?.close({ animate: false });
		const modal = new ReactModal(options);
		await options.parent.renderChild(modal, { force: true });
		modal.element?.querySelector<HTMLElement>('[data-autofocus]')?.focus();
	}

	/** Opens a modal that closes once answered, and waits for that. The answer is `undefined` if it is just closed. */
	static async ask<T>({ render, ...options }: QuestionOptions<T>): Promise<T | undefined> {
		const { promise, resolve } = Promise.withResolvers<T | undefined>();
		await ReactModal.open({
			...options,
			render: close => {
				return render(value => {
					resolve(value);
					close();
				});
			},
			onClose: () => resolve(undefined), // does nothing if already answered
		});
		return promise;
	}

	override async _renderHTML(): Promise<ReactNode> {
		return this.#options.render(() => void this.close(), this);
	}

	override _replaceHTML(node: ReactNode, container: HTMLElement): void {
		this.#content.render(node, container);
	}

	override _onDetach(from: Document, to: Document): void {
		super._onDetach(from, to);
		fillBrowserWindow(this, to);
	}

	override _onClose(options: Record<string, unknown>): void {
		super._onClose(options);
		this.#content.unmount();
		this.#options.onClose?.();
	}
}
