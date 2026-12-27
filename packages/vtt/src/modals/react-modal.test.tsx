// @vitest-environment happy-dom
import { act, useEffect, useState } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { Foundry } from '../foundry-shim.js';

const instances = new Map<string, FakeApplicationV2>();

/** Does the same as Foundry's own window, in the same order, but only for what we use. */
class FakeApplicationV2 {
	readonly #id: string;
	element: HTMLElement | undefined;

	constructor({ id }: { id: string }) {
		this.#id = id;
	}

	async render(): Promise<void> {
		this.element ??= document.body.appendChild(document.createElement('section'));
		instances.set(this.#id, this);
		this._replaceHTML(await this._renderHTML(), this.element);
	}

	async renderChild(child: FakeApplicationV2): Promise<void> {
		await child.render();
	}

	async close(): Promise<void> {
		this.element?.remove();
		this.element = undefined;
		instances.delete(this.#id);
		this._onClose({});
	}

	async _renderHTML(): Promise<unknown> {
		return undefined;
	}
	_replaceHTML(_result: unknown, _content: HTMLElement): void {}
	setPosition(_position: Record<string, number>): void {}
	_onDetach(_from: Document, _to: Document): void {}
	_onClose(_options: Record<string, unknown>): void {}
}

vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
vi.stubGlobal('foundry', { applications: { api: { ApplicationV2: FakeApplicationV2 }, instances } });
const { ReactModal } = await import('./react-modal.js');

const onUnmount = vi.fn();

const Counter = ({ close }: { close: () => void }) => {
	const [count, setCount] = useState(0);
	useEffect(() => onUnmount, []);
	return (
		<div>
			<button type='button' className='count' onClick={() => setCount(count + 1)}>
				{count}
			</button>
			<button type='button' className='close' onClick={close}>
				Close
			</button>
		</div>
	);
};

const openCounter = async (id = 'counter') => {
	const parent = new Foundry.foundry.applications.api.ApplicationV2({ id: 'parent' });
	const render = (close: () => void) => <Counter close={close} />;
	await act(() => ReactModal.open({ id, parent, title: 'Counter', width: 100, render }));
	const modal = instances.get(id)!;
	const element = modal.element!;
	const find = (name: string) => element.querySelector<HTMLButtonElement>(`.${name}`)!;
	return { modal, element, find, click: (name: string) => act(async () => find(name).click()) };
};

/** Opens a modal with a button that answers "yes", without waiting for the answer. */
const askQuestion = async () => {
	const id = 'question';
	const parent = new Foundry.foundry.applications.api.ApplicationV2({ id: 'parent' });
	const onAnswer = vi.fn();
	await act(async () => {
		const question = ReactModal.ask<string>({
			id,
			parent,
			title: 'Question',
			width: 100,
			render: answer => (
				<button type='button' data-autofocus onClick={() => answer('yes')}>
					Yes
				</button>
			),
		});
		void question.then(onAnswer);
	});
	const modal = instances.get(id)!;
	return { modal, button: modal.element!.querySelector('button')!, onAnswer };
};

describe('ReactModal', () => {
	afterEach(async () => {
		await act(async () => {
			await Promise.all([...instances.values()].map(modal => modal.close()));
		});
		onUnmount.mockClear();
	});

	it('keeps the state when Foundry renders it again', async () => {
		const { modal, find, click } = await openCounter();
		await click('count');
		await act(() => modal.render());
		expect(find('count').textContent).toBe('1');
	});

	it('keeps working after being moved to another browser window', async () => {
		const { element, find, click } = await openCounter();
		await click('count');

		const otherDocument = document.implementation.createHTMLDocument();
		otherDocument.body.append(otherDocument.adoptNode(element));
		await click('count');

		expect(element.ownerDocument).toBe(otherDocument);
		expect(find('count').textContent).toBe('2');
	});

	it('fills the browser window that it is popped out to', async () => {
		const { modal } = await openCounter();
		const setPosition = vi.spyOn(modal, 'setPosition');
		const poppedOut = { defaultView: { innerWidth: 800, innerHeight: 900 } } as Document;
		modal._onDetach(document, poppedOut);
		expect(setPosition).toHaveBeenCalledExactlyOnceWith({ left: 0, top: 0, width: 800, height: 900 });
	});

	it('unmounts when closed', async () => {
		const { click } = await openCounter();
		await click('close');
		expect(onUnmount).toHaveBeenCalledOnce();
		expect(instances.size).toBe(0);
	});

	it('waits for the answer to a question, and closes', async () => {
		const { button, onAnswer } = await askQuestion();
		expect(document.activeElement).toBe(button);
		expect(onAnswer).not.toHaveBeenCalled();

		await act(async () => button.click());
		expect(onAnswer).toHaveBeenCalledExactlyOnceWith('yes');
		expect(instances.size).toBe(0);
	});

	it('has no answer if the question is closed', async () => {
		const { modal, onAnswer } = await askQuestion();
		await act(() => modal.close());
		expect(onAnswer).toHaveBeenCalledExactlyOnceWith(undefined);
	});

	it('replaces the open modal with the same id', async () => {
		await openCounter();
		await openCounter();
		expect(onUnmount).toHaveBeenCalledOnce();
		expect(document.querySelectorAll('.count')).toHaveLength(1);
	});
});
