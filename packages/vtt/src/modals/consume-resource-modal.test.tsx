// @vitest-environment happy-dom
import { Resource, ResourceCost } from '@shattered-wilds/d12';
import { PREDEFINED_CHARACTERS } from '@shattered-wilds/d12/predefined';
import type { ReactNode } from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import type { ActorLike } from '../foundry-shim.js';
import { createActorData } from '../helpers/resources.js';
import { FormTesting } from './form-testing.js';

const createMessage = vi.fn();
const notifyError = vi.fn();
vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
vi.stubGlobal('_replace', (value: object) => value);
vi.stubGlobal('ui', { notifications: { error: notifyError } });
vi.stubGlobal('ChatMessage', { create: createMessage });
vi.stubGlobal('game', { settings: { get: () => 'gm' } });

const open = vi.fn();
vi.doMock('./react-modal.js', () => ({ ReactModal: { open } }));
const { openConsumeResourceModal } = await import('./consume-resource-modal.js');

const characterSheet = PREDEFINED_CHARACTERS[0]!;
const { current, max } = characterSheet.getResource(Resource.ActionPoint);

const consume = async (amount: number) => {
	const data = createActorData(characterSheet);
	const update = async (changes: Record<string, unknown>) => {
		data.flags['shattered-wilds'].props = changes['flags.shattered-wilds.props'] as Record<string, string>;
	};
	const close = vi.fn();
	await openConsumeResourceModal({
		parent: undefined!,
		actor: { ...data, update } as unknown as ActorLike,
		characterSheet,
		costs: [new ResourceCost({ resource: Resource.ActionPoint, amount })],
		actionName: 'Strike',
	});

	const { render } = open.mock.lastCall![0] as { render: (close: () => void) => ReactNode };
	const element = await FormTesting.render(render(close));
	await FormTesting.click(element.querySelector('[type="submit"]')!);
	return { close };
};

describe('openConsumeResourceModal', () => {
	beforeEach(() => {
		createMessage.mockReset();
		notifyError.mockReset();
	});

	it('posts what was consumed and what is left, to those who can see rolls', async () => {
		const { close } = await consume(1);
		const content = `<strong>Strike</strong><br>• Action Points: -1 (${current - 1}/${max} left)`;
		const speaker = { alias: characterSheet.name };
		expect(createMessage).toHaveBeenCalledExactlyOnceWith({ speaker, content }, { messageMode: 'gm' });
		expect(close).toHaveBeenCalledOnce();
	});

	it('still closes if only the message failed, as the points were already consumed', async () => {
		createMessage.mockRejectedValueOnce(new Error('offline'));
		const { close } = await consume(1);
		expect(close).toHaveBeenCalledOnce();
		expect(notifyError).toHaveBeenCalledExactlyOnceWith('Failed to post to the chat');
	});

	it('cannot consume more than what is available', async () => {
		const { close } = await consume(current + 1);
		expect(createMessage).not.toHaveBeenCalled();
		expect(close).not.toHaveBeenCalled();
	});
});
