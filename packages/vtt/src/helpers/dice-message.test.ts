import {
	Bonus,
	calculateResults,
	Check,
	CheckMode,
	CheckNature,
	CircumstanceModifier,
	DiceRoll,
	DieResult,
	ModifierSource,
	StatTree,
	StatType,
} from '@shattered-wilds/d12';
import { describe, expect, it } from 'vitest';

import { renderDiceMessage } from './dice-message.js';

const buildRoll = ({ weapon = 'Dagger', ...others }: Partial<DiceRoll> & { weapon?: string } = {}): DiceRoll => {
	const weaponModifier = new CircumstanceModifier({
		source: ModifierSource.Equipment,
		name: weapon,
		value: Bonus.of(3),
	});
	const check = new Check({
		mode: CheckMode.Static,
		nature: CheckNature.Active,
		descriptor: weapon,
		statModifier: StatTree.build({}, []).getModifier(StatType.DEX, [weaponModifier]),
	});
	return { characterName: 'Test', check, extra: undefined, luck: undefined, targetDC: undefined, ...others };
};

const render = (roll: DiceRoll, dice: DieResult[]): string => {
	return renderDiceMessage(roll, { dice, ...calculateResults(dice, roll) });
};

const base = (value: number): DieResult => ({ type: 'base', value });

describe('renderDiceMessage', () => {
	it('shows the modifiers, dice and total', () => {
		const html = render(buildRoll(), [base(4), base(7)]);
		expect(html).toContain('<div class="dice-message-title">Dagger</div>');
		expect(html).toContain('• DEX: +0<br>• Dagger: +3<br><strong>Total Modifier: +3</strong>');
		expect(html).toContain('<strong>Base Dice:</strong> 4, 7</div>');
		expect(html).toContain('🎯 Final Total: 14');
		expect(html).not.toContain('DC');
	});

	it('shows whether the bonus dice are valid', () => {
		const roll = buildRoll({ extra: { name: 'WIS', value: 5 }, luck: { value: 2 } });
		const html = render(roll, [
			base(4),
			base(7),
			{ type: 'extra', value: 5, valid: true },
			{ type: 'luck', value: 9, valid: false },
		]);
		expect(html).toContain('<strong>Extra Die:</strong> WIS (5): 5 ✓');
		expect(html).toContain('<strong>Luck Die:</strong> Fortune (2): 9 ✗');
		expect(html).toContain('<strong>Selected Dice:</strong> 7, 5 = 12');
	});

	it('shows the outcome', () => {
		expect(render(buildRoll({ targetDC: 10 }), [base(4), base(7)])).toContain('DC 10: SUCCESS');
		expect(render(buildRoll({ targetDC: 20 }), [base(4), base(7)])).toContain('DC 20: FAILURE');
		expect(render(buildRoll({ targetDC: 3 }), [base(4), base(7)])).toContain('⚡ Shifts: 1');

		const autoFail = render(buildRoll({ targetDC: 3 }), [base(1), base(1)]);
		expect(autoFail).toContain('AUTO FAIL');
		expect(autoFail).not.toContain('Final Total');
	});

	it('shows names from players exactly as they were typed', () => {
		const html = render(buildRoll({ weapon: '<img src=x onerror=alert(1)> **[[Strike]]**' }), [base(4), base(7)]);
		expect(html).not.toContain('<img');
		expect(html).not.toContain('<a ');
		expect(html).not.toContain('**');
	});
});
