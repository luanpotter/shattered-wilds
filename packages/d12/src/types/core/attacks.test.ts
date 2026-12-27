import { describe, expect, it } from 'vitest';

import { Revia } from '../../predefined/characters/revia.js';
import { CharacterSheet } from '../character/character-sheet.js';
import { PrimaryWeaponType, WeaponMode, WeaponModeOption } from '../character/equipment.js';
import { Bonus, Distance } from '../stats/value.js';
import { Action, ACTIONS, ActionType } from './actions.js';
import { AttackSetups } from './attack-setups.js';
import { Attacks } from './attacks.js';

const getOptions = (type: PrimaryWeaponType, { feats } = CharacterSheet.from({ name: 'No Feats' })) => {
	const item = WeaponMode.simple({ name: type, type, bonus: Bonus.of(2), range: Distance.of(12) });
	return Attacks.getOptions(feats, new WeaponModeOption({ item, mode: item.modes[0] as WeaponMode }));
};

describe('attacks', () => {
	it('have an effect, unless they are setups', () => {
		const actions = Object.values(ACTIONS);
		const attacks = actions.filter(action => action.type === ActionType.Attack && !AttackSetups.isSetup(action));
		expect(actions.filter(Attacks.isAttack)).toEqual(attacks);
	});

	it('depend on the weapon', () => {
		const attacks = Object.values(ACTIONS).filter(Attacks.isAttack);
		expect(getOptions(PrimaryWeaponType.HeavyMelee)).toEqual(attacks.map(({ key }) => key));
		expect(new Set(getOptions(PrimaryWeaponType.Ranged))).toEqual(
			new Set([Action.Strike, Action.Feint, Action.Demoralize]),
		);
	});

	it('Pinning Shot allows Stun with ranged weapons', () => {
		expect(new Set(getOptions(PrimaryWeaponType.Ranged, Revia))).toEqual(
			new Set([Action.Strike, Action.Stun, Action.Feint, Action.Demoralize]),
		);
	});
});
