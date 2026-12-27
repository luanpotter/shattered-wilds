import { describe, expect, it } from 'vitest';

import { CharacterSheet } from '../../character/character-sheet.js';
import { WeaponModeOption } from '../../character/equipment.js';
import { Action, ACTIONS } from '../../core/actions.js';
import { ActionRowCheckBox } from '../common/action-row.js';
import { ActionsSection, ActionTabInputValues } from './actions-section.js';

/** The rolls of an action, as shown in the sheet of someone unarmed. */
const getRolls = (action: Action): ActionRowCheckBox[] => {
	const { tabs } = ActionsSection.create({
		characterId: 'test',
		characterSheet: CharacterSheet.from({ name: 'Test' }),
		showAll: true,
		inputValues: new ActionTabInputValues({ selectedWeaponMode: WeaponModeOption.unarmed }),
		update: () => {},
	});
	const { type, name } = ACTIONS[action];
	const { boxes } = tabs[type].actions.find(row => row.title === name)!;
	return boxes.map(box => box.data).filter(data => data instanceof ActionRowCheckBox);
};

describe('ActionsSection', () => {
	it('opens the attack popup from attack rolls, but not from the defense against them', () => {
		const [attack, defense] = getRolls(Action.Shove);
		expect(attack!.attack).toEqual({ action: Action.Shove, setup: 'None' });
		expect(defense!.attack).toBeUndefined();
	});

	it('shows the Strike that follows each setup', () => {
		const [charge] = getRolls(Action.Charge);
		expect(charge!.attack).toEqual({ action: Action.Strike, setup: Action.Charge });
		expect(charge!.check.descriptor).toBe('Charge + Strike');
		expect(charge!.check.name).toBe('Muscles');
		expect(charge!.errors).toEqual([]);
	});

	it('warns about setups that need another weapon', () => {
		const [aim] = getRolls(Action.Aim);
		expect(aim!.errors.map(error => error.text)).toEqual(['Ranged Required']);
	});
});
