// @vitest-environment happy-dom
import { CharacterSheet, Equipment, EQUIPMENT_TRAITS, Item, SlotType, WeaponMode } from '@shattered-wilds/d12';
import { PREDEFINED_CHARACTERS } from '@shattered-wilds/d12/predefined';
import type { ReactNode } from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import type { ActorLike } from '../foundry-shim.js';
import { createActorData } from '../helpers/resources.js';
import { FormTesting } from './form-testing.js';

vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
vi.stubGlobal('_replace', (value: object) => value);
vi.stubGlobal('ui', { notifications: {} });

const open = vi.fn();
const confirmAction = vi.fn();
vi.doMock('./react-modal.js', () => ({ ReactModal: { open } }));
vi.doMock('./modals.js', () => ({ confirmAction }));
const { openEquipmentModal } = await import('./equipment-modal.js');

const TRAIT = EQUIPMENT_TRAITS[0]!;
const SWORD = new Item({ name: 'Sword', slot: SlotType.None });
const TORCH = new Item({ name: 'Torch', slot: SlotType.None });

const createActor = () => {
	const props = { ...PREDEFINED_CHARACTERS[0]!.toProps(), ...new Equipment([SWORD, TORCH]).toProps() };
	const update = vi.fn().mockResolvedValue(undefined);
	const getSavedItems = () => {
		const saved = update.mock.lastCall![0] as Record<string, Record<string, string>>;
		return Equipment.from(saved['flags.shattered-wilds.props']!.equipment).items;
	};
	return {
		actor: { ...createActorData(CharacterSheet.from(props)), update } as unknown as ActorLike,
		update,
		getSavedItems,
	};
};

const openFor = async (itemIndex?: number) => {
	const actor = createActor();
	const close = vi.fn();
	await openEquipmentModal({ parent: undefined!, actor: actor.actor, itemIndex });

	const { render } = open.mock.lastCall![0] as { render: (close: () => void) => ReactNode };
	const element = await FormTesting.render(render(close));

	const click = (label: string) => {
		const matches = (target: Element) => {
			return target.textContent?.trim() === label || target.getAttribute('aria-label') === label;
		};
		return FormTesting.click([...element.querySelectorAll('button, label')].find(matches)!);
	};
	const getInputs = (label: string) => {
		const labels = [...element.querySelectorAll('label')].filter(({ textContent }) => textContent === label);
		return labels.map(({ htmlFor }) => element.querySelector<HTMLInputElement>(`[id="${htmlFor}"]`)!);
	};
	const fill = (label: string, value: string) => FormTesting.fill(getInputs(label)[0]!, value);
	return { ...actor, close, click, fill, getInputs };
};

describe('openEquipmentModal', () => {
	beforeEach(() => {
		open.mockClear();
		confirmAction.mockReset();
	});

	it('adds a new item at the end', async () => {
		const { click, fill, close, getSavedItems } = await openFor();
		await fill('Name', ' Axe ');
		await click(TRAIT);
		await fill('Bonus', '-1');
		await click('Add Item');

		const items = getSavedItems();
		expect(items.map(({ name }) => name)).toEqual(['Sword', 'Torch', 'Axe']);
		expect(items[2]!.traits).toEqual([TRAIT]);
		expect((items[2]!.modes[0] as WeaponMode).bonus.value).toBe(-1);
		expect(close).toHaveBeenCalledOnce();
	});

	it('replaces the edited item', async () => {
		const { click, fill, getSavedItems } = await openFor(0);
		await fill('Name', 'Better Sword');
		await click('Save Item');
		expect(getSavedItems().map(({ name }) => name)).toEqual(['Better Sword', 'Torch']);
	});

	it('does not save numbers that are not valid', async () => {
		const { click, fill, update, close } = await openFor();
		await fill('Name', 'Axe');
		await fill('Bonus', '');
		await click('Add Item');
		expect(update).not.toHaveBeenCalled();
		expect(close).not.toHaveBeenCalled();
	});

	it('keeps the values of the other modes when removing one', async () => {
		const { click, fill, getInputs } = await openFor();
		await click('Add Mode');
		await fill('Bonus', '');
		await click('Remove Weapon mode');
		expect(getInputs('Bonus').map(({ value }) => value)).toEqual(['0']);
	});

	it('only deletes the item once confirmed', async () => {
		const { click, update, close, getSavedItems } = await openFor(0);
		confirmAction.mockResolvedValueOnce(false);
		await click('Delete');
		expect(update).not.toHaveBeenCalled();
		expect(close).not.toHaveBeenCalled();

		confirmAction.mockResolvedValueOnce(true);
		await click('Delete');
		expect(getSavedItems().map(({ name }) => name)).toEqual(['Torch']);
		expect(close).toHaveBeenCalledOnce();
	});

	it('does not open for an item that no longer exists', async () => {
		await openEquipmentModal({ parent: undefined!, actor: createActor().actor, itemIndex: 5 });
		expect(open).not.toHaveBeenCalled();
	});
});
