// @vitest-environment happy-dom
import { CharacterSheet, CheckFactory, CheckMode, CheckNature, DiceRoll, StatType } from '@shattered-wilds/d12';
import { PREDEFINED_CHARACTERS } from '@shattered-wilds/d12/predefined';
import type { ReactNode } from 'react';
import { describe, expect, it, vi } from 'vitest';

import { FormTesting } from './form-testing.js';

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

	const { render } = open.mock.lastCall![0] as { render: (close: () => void) => ReactNode };
	const element = await FormTesting.render(render(close));

	const findByLabel = (text: string) => {
		const label = [...element.querySelectorAll('label')].find(({ textContent }) => textContent?.includes(text));
		if (!label) return element.querySelector(`[aria-label="${text}"]`) ?? undefined;
		return label.querySelector('input') ?? element.querySelector(`[id="${label.htmlFor}"]`);
	};
	const toggle = (label: string) => FormTesting.click(findByLabel(label)!);
	const fill = (label: string, value: string) => FormTesting.fill(findByLabel(label)!, value);
	const submit = async () => {
		await FormTesting.click(element.querySelector('[type="submit"]')!);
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

	it('can change the Circumstance Modifier with buttons', async () => {
		const { check, toggle, fill, submit } = await openFor(StatType.Finesse);
		await toggle('Decrease Circumstance Modifier');
		expect((await submit()).check.modifierValue.value).toBe(check.modifierValue.value - 1);

		await fill('Circumstance Modifier', '+2');
		await toggle('Increase Circumstance Modifier');
		expect((await submit()).check.modifierValue.value).toBe(check.modifierValue.value + 3);
	});

	it('can change the type of the check, which can make luck and the DC unavailable', async () => {
		const { findByLabel, toggle, fill, submit } = await openFor(StatType.Finesse);
		await toggle('Use Luck Die');
		await fill('Check Type', 'Contested-Resisted');
		expect(findByLabel('Use Luck Die')).toBeUndefined();
		expect(findByLabel('Target DC')).toBeUndefined();

		const roll = await submit();
		expect(roll.check.type).toBe('Contested-Resisted');
		expect(roll.luck).toBeUndefined();
		expect(roll.targetDC).toBeUndefined();
	});

	it('only offers the Extra Die for skills, with the other attributes', async () => {
		const skill = await openFor(StatType.Finesse);
		const names = [...skill.findByLabel('Attribute')!.querySelectorAll('option')].map(({ value }) => value);
		const others = StatType.attributes.filter(stat => stat !== StatType.DEX && stat !== StatType.LCK);
		expect(names).toEqual(others.map(({ name }) => name));

		const attribute = await openFor(StatType.DEX);
		expect(attribute.findByLabel('Use Extra Die')).toBeUndefined();
	});

	it('does not offer the Luck Die for luck itself', async () => {
		expect((await openFor(StatType.DEX)).findByLabel('Use Luck Die')).toBeDefined();
		expect((await openFor(StatType.LCK)).findByLabel('Use Luck Die')).toBeUndefined();
		expect((await openFor(StatType.Fortune)).findByLabel('Use Luck Die')).toBeUndefined();
	});
});
