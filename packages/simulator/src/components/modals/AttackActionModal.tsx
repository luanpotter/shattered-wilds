import {
	Action,
	ACTIONS,
	AttackChoices,
	AttackPlan,
	Bonus,
	calculateShifts,
	CharacterSheet,
	Check,
	CircumstanceModifier,
	ModifierSource,
	ResourceCost,
	RESOURCES,
} from '@shattered-wilds/d12';
import React, { useState } from 'react';
import { FaDice, FaFistRaised } from 'react-icons/fa';
import { FaShield } from 'react-icons/fa6';

import { useModals } from '../../hooks/useModals';
import { PropUpdater } from '../../hooks/usePropUpdates';
import { useStore } from '../../store';
import { getDefensesAgainst } from '../../types/grid-actions';
import { Character } from '../../types/ui';
import { rollCheck } from '../../utils/dice-roller';
import { Bar } from '../shared/Bar';
import { Button } from '../shared/Button';
import LabeledDropdown from '../shared/LabeledDropdown';
import ModifierRow from '../shared/ModifierRow';
import NumberStepper from '../shared/NumberStepper';

import { AttackFields, Warning } from './AttackFields';

interface AttackActionModalProps {
	attackerId: string;
	defenderId: string;
	initialChoices: AttackChoices;
	onClose: () => void;
}

interface RollResult {
	total: number;
	shifts: number;
	success?: boolean;
}

/** An attack against someone on the map, along with their defense. */
export const AttackActionModal: React.FC<AttackActionModalProps> = ({
	attackerId,
	defenderId,
	initialChoices,
	onClose,
}) => {
	const characters = useStore(state => state.characters);
	const updateCharacterProp = useStore(state => state.updateCharacterProp);
	const { openDiceRollModal } = useModals();

	const attacker = characters.find(c => c.id === attackerId);
	const defender = characters.find(c => c.id === defenderId);

	// Actual rolls, which take precedence over the results of automatic mode
	const [rolledDefense, setRolledDefense] = useState<RollResult | null>(null);
	const [rolledAttack, setRolledAttack] = useState<RollResult | null>(null);
	const [selectedDefenseName, setSelectedDefenseName] = useState<string>(ACTIONS[Action.BasicDefense].name);

	const [choices, setChoices] = useState(initialChoices);
	const [isPaying, setIsPaying] = useState(true);

	// Manual circumstance modifiers
	const [manualAttackCM, setManualAttackCM] = useState<number>(0);
	const [manualDefenseCM, setManualDefenseCM] = useState<number>(0);

	// Auto-calculate values for automatic mode characters
	const getAutomaticResult = (check: Check): RollResult => {
		const totalModifier = check.modifierValue.value;

		// TODO: use centralized dice rolling
		const total = 13.5 + totalModifier;
		return {
			total,
			shifts: 0, // Base automatic roll has no crit shifts
			success: true,
		};
	};

	if (!attacker || !defender) {
		return <div>Error: Characters not found</div>;
	}

	const attackerSheet = CharacterSheet.from(attacker.props);
	const defenderSheet = CharacterSheet.from(defender.props);
	const plan = new AttackPlan(attackerSheet, choices);
	const attackEffect = plan.effect;

	const defenses = getDefensesAgainst(defenderSheet, plan.action);
	const selectedDefense = defenses.find(d => d.name === selectedDefenseName) ?? defenses[0];
	if (!selectedDefense) {
		return <div>Error: No defenses against {plan.action}</div>;
	}

	const attackCheck = withManualCM(plan.check, manualAttackCM);
	const defenseCheck = withManualCM(selectedDefense.check, manualDefenseCM);

	const defenseResult = rolledDefense ?? (defender.automaticMode ? getAutomaticResult(defenseCheck) : null);
	const attackResult = rolledAttack ?? (attacker.automaticMode ? getAutomaticResult(attackCheck) : null);

	const handleRoll = ({
		character,
		check,
		otherResult,
		setResult,
	}: {
		character: Character;
		check: Check;
		otherResult: RollResult | null;
		setResult: React.Dispatch<React.SetStateAction<RollResult | null>>;
	}) => {
		openDiceRollModal({
			characterId: character.id,
			check,
			...(otherResult && { initialTargetDC: otherResult.total }),
			onDiceRollComplete: (result: { total: number; shifts: number }) => {
				setResult(result);
			},
		});
	};

	const handleDefenseRoll = () => {
		handleRoll({
			character: defender,
			check: defenseCheck,
			otherResult: attackResult,
			setResult: setRolledDefense,
		});
	};

	const handleAttackRoll = () => {
		handleRoll({
			character: attacker,
			check: attackCheck,
			otherResult: defenseResult,
			setResult: setRolledAttack,
		});
	};

	const handleRollBoth = async () => {
		const defResult = await rollCheck(defenseCheck, { characterName: defender.props.name });
		setRolledDefense(defResult);

		const atkResult = await rollCheck(attackCheck, { characterName: attacker.props.name });
		setRolledAttack(atkResult);
	};

	const calculateOutcome = () => {
		if (plan.error || !defenseResult || !attackResult) return null;

		const beatsDefense =
			attackResult.total > defenseResult.total ||
			(attackResult.total === defenseResult.total && attackResult.shifts > 0);

		// Calculate shifts based on how much attack exceeded defense
		const excess = beatsDefense ? attackResult.total - defenseResult.total : 0;
		const shifts = beatsDefense ? calculateShifts(excess) : 0;

		const { damage: damageEffect, requiredShifts = 0 } = attackEffect;
		const hit = beatsDefense && shifts >= requiredShifts;
		const damage = hit && damageEffect ? damageEffect.base + shifts : 0;

		return { hit, damage, shifts, isMissingShifts: beatsDefense && !hit };
	};

	const handleExecute = () => {
		const outcome = calculateOutcome();
		if (!outcome) return;

		if (isPaying) {
			const attackerUpdater = new PropUpdater({ character: attacker, sheet: attackerSheet, updateCharacterProp });
			attackerUpdater.payCosts(plan.costs);
		}

		const defenderUpdater = new PropUpdater({ character: defender, sheet: defenderSheet, updateCharacterProp });
		defenderUpdater.payCosts(selectedDefense.costs);
		if (outcome.damage > 0 && attackEffect.damage) {
			defenderUpdater.updateResourceByDelta(attackEffect.damage.resource, -outcome.damage);
		}
		if (outcome.hit && attackEffect.condition) {
			defenderUpdater.addCondition({ name: attackEffect.condition, rank: 0 });
		}

		onClose();
	};

	/** Clears the rolls that were made for something else. */
	const handleChangeChoices = (newChoices: AttackChoices) => {
		setChoices(newChoices);
		setRolledAttack(null);
		if (new AttackPlan(attackerSheet, newChoices).action !== plan.action) {
			setRolledDefense(null);
		}
	};

	const outcome = calculateOutcome();

	const modalStyle: React.CSSProperties = {
		padding: '20px',
		maxWidth: '90vw',
		boxSizing: 'border-box',
	};

	const halfStyle: React.CSSProperties = {
		flex: 1,
		display: 'flex',
		flexDirection: 'column',
		alignItems: 'stretch',
		justifyContent: 'space-between',
		gap: '16px',
	};

	const subHalfStyle: React.CSSProperties = {
		display: 'flex',
		flexDirection: 'column',
		gap: '4px',
		alignItems: 'stretch',
	};

	const defenseButtonText = `${defender.automaticMode ? 'Override' : 'Roll'} ${selectedDefense.name}${
		attackResult ? ` (DC ${attackResult.total})` : ''
	}`;
	const attackButtonText = `${attacker.automaticMode ? 'Override Attack' : `Roll ${plan.name}`}${
		defenseResult ? ` (DC ${defenseResult.total})` : ''
	}`;

	return (
		<div style={modalStyle}>
			<div style={{ display: 'flex', gap: '16px' }}>
				{/* Defender Half */}
				<div style={halfStyle}>
					<div style={subHalfStyle}>
						<Header text={`Defender: ${defender.props.name}`} Icon={FaShield} />

						<LabeledDropdown
							label='Action'
							variant='inline'
							value={selectedDefense}
							options={defenses}
							describe={defense => withCosts(defense.name, defense.costs)}
							onChange={defense => setSelectedDefenseName(defense.name)}
						/>
						<MissingCostsWarning sheet={defenderSheet} costs={selectedDefense.costs} />
						<NumberStepper label='CM' value={manualDefenseCM} onChange={setManualDefenseCM} />
					</div>
					<div style={subHalfStyle}>
						<Bar />
						{defenseCheck && <ModifierRow check={defenseCheck} />}
						<Bar />
						<Button icon={FaDice} title={defenseButtonText} onClick={handleDefenseRoll} />

						{defenseResult && (
							<div
								style={{
									marginTop: '16px',
									padding: '8px',
									backgroundColor: 'var(--background-alt)',
									borderRadius: '4px',
								}}
							>
								<strong>
									{selectedDefense?.name} Result: {rolledDefense ? defenseResult.total : `Auto: ${defenseResult.total}`}
								</strong>
								{defenseResult.shifts > 0 && <div>Shifts: {defenseResult.shifts}</div>}
							</div>
						)}
					</div>
				</div>

				<div style={{ width: '1px', backgroundColor: 'var(--text)' }} />

				{/* Attacker Half */}
				<div style={halfStyle}>
					<div style={subHalfStyle}>
						<Header text={`Attacker: ${attacker.props.name}`} Icon={FaFistRaised} />
						<AttackFields
							sheet={attackerSheet}
							plan={plan}
							choices={choices}
							onChange={handleChangeChoices}
							isPaying={isPaying}
							onChangeIsPaying={setIsPaying}
						/>
						<NumberStepper label='CM' value={manualAttackCM} onChange={setManualAttackCM} />
					</div>

					<div style={subHalfStyle}>
						<Bar />
						<ModifierRow check={attackCheck} />
						<Bar />
						<Button icon={FaDice} title={attackButtonText} onClick={handleAttackRoll} disabled={!!plan.error} />

						{attackResult && (
							<div
								style={{
									marginTop: '16px',
									padding: '8px',
									backgroundColor: 'var(--background-alt)',
									borderRadius: '4px',
								}}
							>
								<strong>Attack Result: {rolledAttack ? attackResult.total : `Auto: ${attackResult.total}`}</strong>
								{attackResult.shifts > 0 && <div>Shifts: {attackResult.shifts}</div>}
							</div>
						)}
					</div>
				</div>
			</div>

			{/* Outcome Display */}
			{outcome && (
				<div
					style={{
						marginTop: '20px',
						padding: '16px',
						backgroundColor: outcome.hit ? 'rgba(0, 255, 0, 0.1)' : 'rgba(255, 0, 0, 0.1)',
						border: `1px solid ${outcome.hit ? 'green' : 'red'}`,
						borderRadius: '4px',
						textAlign: 'center',
					}}
				>
					<h4 style={{ margin: '0 0 8px 0' }}>{outcome.hit ? '🎯 HIT!' : '🛡️ MISS!'}</h4>
					{outcome.hit && attackEffect.condition && <p style={{ margin: '0' }}>Causes {attackEffect.condition}</p>}
					{outcome.hit && attackEffect.damage && (
						<p style={{ margin: '0' }}>
							Damage: {outcome.damage} {RESOURCES[attackEffect.damage.resource].shortCode} ({attackEffect.damage.base}{' '}
							base + {outcome.shifts} shifts)
						</p>
					)}
					{outcome.hit && attackEffect.note && <p style={{ margin: '0' }}>{attackEffect.note}</p>}
					{outcome.isMissingShifts && (
						<p style={{ margin: '0' }}>Beats the defense, but needs at least {attackEffect.requiredShifts} Shift</p>
					)}
				</div>
			)}

			{/* Action Buttons */}
			<div style={{ display: 'flex', justifyContent: 'flex-end', gap: '8px', marginTop: '20px' }}>
				{!defenseResult && !attackResult && (
					<Button onClick={handleRollBoth} title='Roll Both' disabled={!!plan.error} />
				)}
				{outcome && <Button onClick={handleExecute} title='Execute' disabled={isPaying && !plan.canAfford} />}
				<Button onClick={onClose} title='Close' />
			</div>
		</div>
	);
};

const withManualCM = (check: Check, value: number): Check => {
	if (value === 0) {
		return check;
	}
	const modifier = { source: ModifierSource.Circumstance, name: 'Final Adjustment', value: Bonus.of(value) };
	return check.withAdditionalCM(new CircumstanceModifier(modifier));
};

const withCosts = (name: string, costs: ResourceCost[]): string => {
	if (costs.length === 0) {
		return name;
	}
	return `${name} [${costs.map(cost => cost.shortDescription).join(', ')}]`;
};

/** Only warns, so that the DM can still allow the action. */
const MissingCostsWarning = ({ sheet, costs }: { sheet: CharacterSheet; costs: ResourceCost[] }) => {
	const missing = costs.filter(({ resource, amount }) => sheet.getResource(resource).current < amount);
	if (missing.length === 0) {
		return null;
	}
	const available = missing.map(({ resource }) => {
		return `${sheet.getResource(resource).current} ${RESOURCES[resource].shortCode}`;
	});
	return <Warning text={`Only has ${available.join(', ')}`} />;
};

const Header = ({ text, Icon }: { text: string; Icon: React.ComponentType }) => {
	return (
		<>
			<h4
				style={{
					margin: '0',
					display: 'flex',
					justifyContent: 'center',
					alignItems: 'center',
					gap: '8px',
				}}
			>
				<Icon /> {text}
			</h4>
			<Bar />
		</>
	);
};
