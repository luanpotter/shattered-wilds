// @vitest-environment happy-dom
import { CharacterSheet, CheckFactory, CheckMode, CheckNature, DiceRoll, StatType } from '@shattered-wilds/d12';
import { PREDEFINED_CHARACTERS } from '@shattered-wilds/d12/predefined';
import { act, type ReactNode } from 'react';
import { createRoot } from 'react-dom/client';
import { describe, expect, it, vi } from 'vitest';

vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);

const open = vi.fn();
vi.doMock('./react-modal.js', () => ({ ReactModal: { open } }));
const { openDiceModal } = await import('./dice-modal.js');

const characterSheet: CharacterSheet = PREDEFINED_CHARACTERS[0]!;
const valueOf = (stat: StatType) => characterSheet.getStatTree().valueOf(stat).value;

/** Opens the popup for a check of the given stat, and fills it in as a user would. */
const openFor = async (statType: StatType) => {
	const check = new CheckFactory({ characterSheet }).stat({
		statType,
		mode: CheckMode.Static,
		nature: CheckNature.Active,
	});
	const onRoll = vi.fn<(roll: DiceRoll) => Promise<void>>().mockResolvedValue(undefined);
	const close = vi.fn();
	await openDiceModal({ parent: undefined!, characterSheet, check, targetDC: 15, onRoll });

	const element = document.createElement('div');
	document.body.replaceChildren(element); // forms are only submitted if they are in the document
	const { render } = open.mock.lastCall![0] as { render: (close: () => void) => ReactNode };
	await act(async () => createRoot(element).render(render(close)));

	const findByLabel = (text: string) => {
		const label = [...element.querySelectorAll('label')].find(({ textContent }) => textContent?.includes(text));
		return label && (label.querySelector('input') ?? element.querySelector(`[id="${label.htmlFor}"]`));
	};
	const toggle = (label: string) => act(async () => (findByLabel(label) as HTMLInputElement).click());
	const fill = (label: string, value: string) => {
		return act(async () => {
			const input = findByLabel(label) as HTMLInputElement;
			// React overrides the setter of each input, to know when it is changed by code instead of by the user
			Object.getOwnPropertyDescriptor(Object.getPrototypeOf(input), 'value')!.set!.call(input, value);
			input.dispatchEvent(new Event(input.tagName === 'SELECT' ? 'change' : 'input', { bubbles: true }));
		});
	};
	const submit = async () => {
		await act(async () => element.querySelector<HTMLButtonElement>('[type="submit"]')!.click());
		return onRoll.mock.lastCall![0];
	};
	return { check, close, findByLabel, toggle, fill, submit };
};

describe('openDiceModal', () => {
	it('rolls the check as is by default, and closes', async () => {
		const { check, close, submit } = await openFor(StatType.Finesse);
		expect(await submit()).toEqual({
			characterName: characterSheet.name,
			check,
			extra: undefined,
			luck: undefined,
			targetDC: 15,
		});
		expect(close).toHaveBeenCalledOnce();
	});

	it('rolls with all the options', async () => {
		const { check, toggle, fill, submit } = await openFor(StatType.Finesse);
		await toggle('Use Extra Die');
		await fill('Attribute', StatType.CON.name);
		await toggle('Use Luck Die');
		await fill('Circumstance Modifier', '-2');
		await fill('Target DC', '');

		const roll = await submit();
		expect(roll.extra).toEqual({ name: StatType.CON.name, value: valueOf(StatType.CON) });
		expect(roll.luck).toEqual({ value: valueOf(StatType.Fortune) });
		expect(roll.check.modifierValue.value).toBe(check.modifierValue.value - 2);
		expect(roll.targetDC).toBeUndefined();
	});

	it('only offers the Extra Die for skills, with the other attributes', async () => {
		const skill = await openFor(StatType.Finesse);
		const names = [...skill.findByLabel('Attribute')!.querySelectorAll('option')].map(({ value }) => value);
		expect(names).toEqual(StatType.attributes.filter(stat => stat !== StatType.DEX).map(({ name }) => name));

		const attribute = await openFor(StatType.DEX);
		expect(attribute.findByLabel('Use Extra Die')).toBeUndefined();
	});

	it('does not offer the Luck Die for luck itself', async () => {
		expect((await openFor(StatType.DEX)).findByLabel('Use Luck Die')).toBeDefined();
		expect((await openFor(StatType.LCK)).findByLabel('Use Luck Die')).toBeUndefined();
		expect((await openFor(StatType.Fortune)).findByLabel('Use Luck Die')).toBeUndefined();
	});
});
