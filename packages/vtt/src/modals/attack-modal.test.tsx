// @vitest-environment happy-dom
import {
	Action,
	AttackPlan,
	AttackStart,
	Bonus,
	CharacterSheet,
	Distance,
	Equipment,
	PrimaryWeaponType,
	Resource,
	WeaponMode,
} from '@shattered-wilds/d12';
import type { ReactNode } from 'react';
import { describe, expect, it, vi } from 'vitest';

import { FormTesting } from './form-testing.js';

vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);

const open = vi.fn();
vi.doMock('./react-modal.js', () => ({ ReactModal: { open } }));
const { openAttackModal } = await import('./attack-modal.js');

const bow = WeaponMode.simple({
	name: 'Bow',
	type: PrimaryWeaponType.Ranged,
	bonus: Bonus.of(2),
	range: Distance.of(8),
});
bow.isEquipped = true;
const props = { name: 'Test', equipment: new Equipment([bow]).toProp() };
const UNARMED = 0;
const BOW = 1;

const openFor = async (start: AttackStart, characterSheet = CharacterSheet.from(props)) => {
	const onContinue = vi.fn<(plan: AttackPlan, isPaying: boolean) => Promise<void>>().mockResolvedValue(undefined);
	const initialChoices = AttackPlan.start(characterSheet, start);
	await openAttackModal({ parent: undefined!, characterSheet, initialChoices, onContinue });

	const { render } = open.mock.lastCall![0] as { render: (close: () => void) => ReactNode };
	const element = await FormTesting.render(render(vi.fn()));

	const findByLabel = (text: string) => {
		const label = [...element.querySelectorAll('label')].find(({ textContent }) => textContent?.includes(text));
		return label?.querySelector('input') ?? element.querySelector(`[id="${label?.htmlFor}"]`);
	};
	const fill = (label: string, value: string) => FormTesting.fill(findByLabel(label)!, value);
	const toggle = (label: string) => FormTesting.click(findByLabel(label)!);
	const submit = async () => {
		await FormTesting.click(element.querySelector('[type="submit"]')!);
		return onContinue.mock.lastCall;
	};
	return { element, findByLabel, fill, toggle, submit };
};

describe('openAttackModal', () => {
	it('pays for what was clicked by default', async () => {
		const { submit } = await openFor({ weaponIndex: UNARMED, action: Action.Shove, setup: Action.Charge });
		const [plan, isPaying] = (await submit())!;
		expect(plan.name).toBe('Charge + Shove');
		expect(isPaying).toBe(true);
	});

	it('only asks for the distance, cover and height with ranged weapons', async () => {
		const { findByLabel, fill, submit } = await openFor({ weaponIndex: UNARMED });
		expect(findByLabel('Distance')).toBeNull();

		await fill('Weapon', `${BOW}`);
		await fill('Distance', '10');
		await fill('Cover', 'Lesser');
		await fill('Height', '1');
		const names = (await submit())![0].check.statModifier.appliedModifiers.map(({ name }) => name);
		expect(names).toEqual(expect.arrayContaining(['1st Range Increment Penalty', 'Height Increments (1)']));
	});

	it('cannot pay without enough points, but can still attack for free', async () => {
		const poor = CharacterSheet.from({ ...props, [Resource.ActionPoint]: '1' });
		const { element, toggle, submit } = await openFor({ weaponIndex: UNARMED }, poor);
		expect(element.textContent).toContain('Only has 1 AP');
		expect(await submit()).toBeUndefined();

		await toggle('Pay 2 AP');
		expect((await submit())![1]).toBe(false);
	});
});
