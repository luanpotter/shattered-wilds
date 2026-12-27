import {
	Action,
	ACTIONS,
	AttackChoices,
	AttackOutcomes,
	AttackPlan,
	Bonus,
	CharacterSheet,
	Check,
	CircumstanceModifier,
	ContestedRoll,
	Defense,
	Defenses,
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
import { findPushDestination } from '../../types/grid-actions';
import { Character } from '../../types/ui';
import { rollCheck } from '../../utils/dice-roller';
import { Bar } from '../shared/Bar';
import { Button } from '../shared/Button';
import LabeledDropdown from '../shared/LabeledDropdown';
import ModifierRow from '../shared/ModifierRow';
import NumberStepper from '../shared/NumberStepper';
import { Warning } from '../shared/Warning';

import { AttackFields } from './AttackFields';
import { AttackOutcomeFields } from './AttackOutcomeFields';

interface AttackActionModalProps {
	encounterId: string;
	attackerId: string;
	defenderId: string;
	initialChoices: AttackChoices;
	onClose: () => void;
}

/** An attack against someone on the map, along with their defense. */
export const AttackActionModal: React.FC<AttackActionModalProps> = ({
	encounterId,
	attackerId,
	defenderId,
	initialChoices,
	onClose,
}) => {
	const characters = useStore(state => state.characters);
	const updateCharacterProp = useStore(state => state.updateCharacterProp);
	const encounter = useStore(state => state.encounters.find(e => e.id === encounterId));
	const updatePosition = useStore(state => state.updateCharacterPositionInEncounter);
	const { openDiceRollModal } = useModals();

	const attacker = characters.find(c => c.id === attackerId);
	const defender = characters.find(c => c.id === defenderId);

	// Actual rolls, which take precedence over the results of automatic mode
	const [rolledDefense, setRolledDefense] = useState<ContestedRoll | null>(null);
	const [rolledAttack, setRolledAttack] = useState<ContestedRoll | null>(null);
	const [selectedDefenseName, setSelectedDefenseName] = useState<string>(ACTIONS[Action.BasicDefense].name);

	const [choices, setChoices] = useState(initialChoices);
	const [isPaying, setIsPaying] = useState(true);
	const [isUsingShift, setIsUsingShift] = useState(false);
	const [disarmedItemIndex, setDisarmedItemIndex] = useState(0);

	// Manual circumstance modifiers
	const [manualAttackCM, setManualAttackCM] = useState<number>(0);
	const [manualDefenseCM, setManualDefenseCM] = useState<number>(0);

	// Auto-calculate values for automatic mode characters
	const getAutomaticResult = (check: Check): ContestedRoll => {
		// TODO: use centralized dice rolling
		return { total: 13.5 + check.modifierValue.value, critModifiers: 0, autoFail: false };
	};

	if (!attacker || !defender || !encounter) {
		return <div>Error: Characters or encounter not found</div>;
	}

	const attackerSheet = CharacterSheet.from(attacker.props);
	const defenderSheet = CharacterSheet.from(defender.props);
	const plan = new AttackPlan(attackerSheet, choices);

	const defenses = Defenses.getOptions(defenderSheet, plan);
	const findSelected = (options: Defense[]) => options.find(d => d.name === selectedDefenseName) ?? options[0];
	const selectedDefense = findSelected(defenses);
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
		otherResult: ContestedRoll | null;
		setResult: (result: ContestedRoll) => void;
	}) => {
		openDiceRollModal({
			characterId: character.id,
			check,
			...(otherResult && { initialTargetDC: otherResult.total }),
			onDiceRollComplete: setResult,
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
		setRolledDefense(await rollCheck(defenseCheck, defender.props.name));
		setRolledAttack(await rollCheck(attackCheck, attacker.props.name));
	};

	const canResolve = !plan.error && defenseResult && attackResult;
	const outcome = canResolve ? AttackOutcomes.resolve(plan.effect, attackResult, defenseResult) : null;

	const heldItems = defenderSheet.equipment.heldItems();
	const disarmedItem = heldItems[disarmedItemIndex] ?? heldItems[0];
	const pushDestination = findPushDestination(encounter, { attackerId, defenderId, hexes: outcome?.push ?? 0 });

	const handleExecute = () => {
		if (!outcome) return;

		if (isPaying) {
			const attackerUpdater = new PropUpdater({ character: attacker, sheet: attackerSheet, updateCharacterProp });
			attackerUpdater.payCosts(plan.costs);
		}

		const defenderUpdater = new PropUpdater({ character: defender, sheet: defenderSheet, updateCharacterProp });
		defenderUpdater.payCosts(selectedDefense.costs);
		if (outcome.damage) {
			defenderUpdater.updateResourceByDelta(outcome.damage.resource, -outcome.damage.amount);
		}
		const conditions = [outcome.condition, isUsingShift ? outcome.shiftCondition : undefined]
			.filter(condition => condition !== undefined)
			.map(name => ({ name, rank: 0 }));
		if (conditions.length > 0) {
			defenderUpdater.addConditions(conditions);
		}
		if (outcome.disarms && disarmedItem) {
			updateCharacterProp(defender, 'equipment', defenderSheet.equipment.unequip(disarmedItem).toProp());
		}
		if (pushDestination) {
			updatePosition(encounterId, defenderId, pushDestination);
		}

		onClose();
	};

	/** Clears the rolls that were made for something else. */
	const handleChangeChoices = (newChoices: AttackChoices) => {
		setChoices(newChoices);
		setRolledAttack(null);
		const newDefenses = Defenses.getOptions(defenderSheet, new AttackPlan(attackerSheet, newChoices));
		if (findSelected(newDefenses)?.name !== selectedDefense.name) {
			setRolledDefense(null);
		}
	};

	const handleChangeDefense = (defense: Defense) => {
		setSelectedDefenseName(defense.name);
		setRolledDefense(null);
	};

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
							onChange={handleChangeDefense}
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
								{attackResult.autoFail && <div>Auto Fail: rolled a pair of 1s</div>}
							</div>
						)}
					</div>
				</div>
			</div>

			{/* Outcome Display */}
			{outcome && (
				<AttackOutcomeFields
					outcome={outcome}
					isUsingShift={isUsingShift}
					onChangeIsUsingShift={setIsUsingShift}
					heldItems={heldItems}
					disarmedItem={disarmedItem}
					onChangeDisarmedItem={item => setDisarmedItemIndex(heldItems.indexOf(item))}
					canPush={pushDestination !== undefined}
				/>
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
