// @vitest-environment happy-dom
import { PREDEFINED_CHARACTERS } from '@shattered-wilds/d12/predefined';
import { act } from 'react';
import { describe, expect, it, vi } from 'vitest';

import type { ActorLike } from '../foundry-shim.js';
import { createActorData } from '../helpers/resources.js';
import { FormTesting } from '../modals/form-testing.js';

/** Does the same as Foundry's own sheet, in the same order, but only for what we use. */
class FakeActorSheet {
	readonly actor: ActorLike;
	element: HTMLElement | undefined;

	constructor({ document: actor }: { document: ActorLike }) {
		this.actor = actor;
	}

	async render(): Promise<void> {
		this.element ??= document.body.appendChild(document.createElement('form'));
		this._replaceHTML(await this._renderHTML(), this.element);
		await this._onRender();
	}

	async close(): Promise<void> {
		this.element?.remove();
		this.element = undefined;
		this._onClose({});
	}

	async _renderHTML(): Promise<unknown> {
		return undefined;
	}
	_replaceHTML(_result: unknown, _content: HTMLElement): void {}
	async _onRender(): Promise<void> {
		throw new Error('This would disable the sheet for those who cannot edit it');
	}
	_onClose(_options: Record<string, unknown>): void {}
}

vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
vi.stubGlobal('CONST', { TOKEN_DISPLAY_MODES: {} });
vi.stubGlobal('foundry', {
	applications: { api: { ApplicationV2: class {} }, sheets: { ActorSheet: FakeActorSheet }, instances: new Map() },
});
const { SWActorSheetV2 } = await import('./actor-sheet.js');

const openSheet = async (data: object) => {
	const actor = { id: 'actor', ...data } as ActorLike;
	const sheet = new SWActorSheetV2({ document: actor });
	await act(() => sheet.render());
	return { actor, sheet };
};

describe('SWActorSheetV2', () => {
	it('keeps the selected tab when Foundry renders it again, or closes and opens it', async () => {
		const { sheet } = await openSheet(createActorData(PREDEFINED_CHARACTERS[0]!));
		await FormTesting.click(sheet.element!.querySelector('[title="Misc"]')!);

		await act(() => sheet.render());
		expect(sheet.element!.querySelector('.misc-textarea')).not.toBeNull();

		await act(() => sheet.close());
		await act(() => sheet.render());
		expect(sheet.element!.querySelector('.misc-textarea')).not.toBeNull();
	});

	it('shows the character once it is imported', async () => {
		const { actor, sheet } = await openSheet({});
		expect(sheet.element!.textContent).toContain('No character data imported yet');

		Object.assign(actor, createActorData(PREDEFINED_CHARACTERS[0]!));
		await act(() => sheet.render());
		expect(sheet.element!.textContent).toContain(PREDEFINED_CHARACTERS[0]!.name);
	});
});
