import {
	Action,
	ACTIONS,
	AttackSetups,
	Bonus,
	calculateShifts,
	CharacterSheet,
	Check,
	CircumstanceModifier,
	COVER_TYPES,
	Distance,
	HEIGHT_INCREMENTS_TOOLTIP,
	ModifierSource,
	PassiveCoverType,
	Ranged,
	ResourceCost,
	RESOURCES,
	SelectedSetup,
	WeaponModeOption,
} from '@shattered-wilds/d12';
import React, { useState } from 'react';
import { FaDice, FaFistRaised } from 'react-icons/fa';
import { FaGear, FaShield } from 'react-icons/fa6';

import { useModals } from '../../hooks/useModals';
import { PropUpdater } from '../../hooks/usePropUpdates';
import { useTempModals } from '../../hooks/useTempModals';
import { useStore } from '../../store';
import {
	getAttackCheck,
	getAttackCosts,
	getAttackEffect,
	getBasicAttacksFor,
	getDefensesAgainst,
} from '../../types/grid-actions';
import { AttackActionInitialConfig, Character } from '../../types/ui';
import { semanticClick } from '../../utils';
import { rollCheck } from '../../utils/dice-roller';
import { ATTACK_ACTIONS } from '../hex/GridActions';
import { Bar } from '../shared/Bar';
import { Button } from '../shared/Button';
import LabeledDropdown from '../shared/LabeledDropdown';
import LabeledInput from '../shared/LabeledInput';
import ModifierRow from '../shared/ModifierRow';
import NumberStepper from '../shared/NumberStepper';

interface WeaponModeSelectionContentProps {
	weaponModes: WeaponModeOption[];
	current: WeaponModeOption;
	onConfirm: (index: number) => void;
}

const WeaponModeSelectionContent: React.FC<WeaponModeSelectionContentProps> = ({ weaponModes, current, onConfirm }) => {
	const [selected, setSelected] = useState<WeaponModeOption>(current);
	const { removeTempModal, tempModals } = useTempModals();

	const handleConfirm = () => {
		onConfirm(weaponModes.indexOf(selected));
		const currentModal = tempModals[tempModals.length - 1];
		if (currentModal) {
			removeTempModal(currentModal.id);
		}
	};

	const handleCancel = () => {
		const currentModal = tempModals[tempModals.length - 1];
		if (currentModal) {
			removeTempModal(currentModal.id);
		}
	};

	return (
		<div style={{ display: 'flex', flexDirection: 'column', gap: '12px', padding: '8px' }}>
			<LabeledDropdown
				label='Weapon'
				value={selected}
				options={weaponModes}
				describe={wm => wm.description}
				onChange={setSelected}
			/>
			<div style={{ display: 'flex', justifyContent: 'flex-end', gap: '8px' }}>
				<Button variant='inline' onClick={handleCancel} title='Cancel' />
				<Button variant='inline' onClick={handleConfirm} title='Confirm' />
			</div>
		</div>
	);
};

interface RangedParametersSelectionContentProps {
	currentRange: number;
	currentCover: PassiveCoverType;
	currentHeightIncrements: number;
	onConfirm: (range: number, cover: PassiveCoverType, heightIncrements: number) => void;
}

const RangedParametersSelectionContent: React.FC<RangedParametersSelectionContentProps> = ({
	currentRange,
	currentCover,
	currentHeightIncrements,
	onConfirm,
}) => {
	const [range, setRange] = useState<number>(currentRange);
	const [cover, setCover] = useState<PassiveCoverType>(currentCover);
	const [heightIncrements, setHeightIncrements] = useState<number>(currentHeightIncrements);
	const { removeTempModal, tempModals } = useTempModals();

	const handleConfirm = () => {
		onConfirm(range, cover, heightIncrements);
		const currentModal = tempModals[tempModals.length - 1];
		if (currentModal) {
			removeTempModal(currentModal.id);
		}
	};

	const handleCancel = () => {
		const currentModal = tempModals[tempModals.length - 1];
		if (currentModal) {
			removeTempModal(currentModal.id);
		}
	};

	const coverOptions = Object.values(PassiveCoverType);

	return (
		<div style={{ display: 'flex', flexDirection: 'column', gap: '12px', padding: '8px' }}>
			<LabeledInput
				label='Range (hexes)'
				value={String(range)}
				onChange={value => setRange(Math.max(1, parseInt(value) || 1))}
			/>
			<LabeledDropdown
				label='Cover'
				value={cover}
				options={coverOptions}
				describe={coverType => `${coverType} (CM: ${COVER_TYPES[coverType].bonus.value})`}
				onChange={setCover}
			/>
			<LabeledInput
				label='Height Increments'
				tooltip={HEIGHT_INCREMENTS_TOOLTIP}
				value={String(heightIncrements)}
				onBlur={value => setHeightIncrements(parseInt(value) || 0)}
			/>
			<div style={{ display: 'flex', justifyContent: 'flex-end', gap: '8px' }}>
				<Button variant='inline' onClick={handleCancel} title='Cancel' />
				<Button variant='inline' onClick={handleConfirm} title='Confirm' />
			</div>
		</div>
	);
};

// ============================================
// Main Component
// ============================================

interface AttackActionModalProps {
	modalId: string;
	attackerId: string;
	defenderId: string;
	initialConfig: AttackActionInitialConfig;
	onClose: () => void;
}

interface RollResult {
	total: number;
	shifts: number;
	success?: boolean;
}

export const AttackActionModal: React.FC<AttackActionModalProps> = ({
	modalId,
	attackerId,
	defenderId,
	initialConfig,
	onClose,
}) => {
	const characters = useStore(state => state.characters);
	const updateCharacterProp = useStore(state => state.updateCharacterProp);
	const { openDiceRollModal, displayModal } = useModals();

	const attacker = characters.find(c => c.id === attackerId);
	const defender = characters.find(c => c.id === defenderId);

	// Actual rolls, which take precedence over the results of automatic mode
	const [rolledDefense, setRolledDefense] = useState<RollResult | null>(null);
	const [rolledAttack, setRolledAttack] = useState<RollResult | null>(null);
	const [selectedDefenseName, setSelectedDefenseName] = useState<string>(ACTIONS[Action.BasicDefense].name);

	// Configurable attack parameters (can be changed via gear icons)
	const [selectedAction, setSelectedAction] = useState<Action>(initialConfig.attackAction);
	const [selectedSetup, setSelectedSetup] = useState<SelectedSetup>(initialConfig.setup);
	const [selectedWeaponModeIndex, setSelectedWeaponModeIndex] = useState<number>(initialConfig.weaponModeIndex);
	const [selectedRange, setSelectedRange] = useState<Distance>(initialConfig.range);
	const [selectedCover, setSelectedCover] = useState<PassiveCoverType>(PassiveCoverType.None);
	const [selectedHeightIncrements, setSelectedHeightIncrements] = useState<number>(0);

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
	const attacks = getBasicAttacksFor(attackerSheet);
	const attack = attacks[selectedWeaponModeIndex];

	const defenses = getDefensesAgainst(defenderSheet, selectedAction);
	const selectedDefense = defenses.find(d => d.name === selectedDefenseName) ?? defenses[0];
	const attackEffect = getAttackEffect(selectedAction);
	const damageCode = RESOURCES[attackEffect.resource].shortCode;

	if (!attack) {
		return <div>Error: Attack not found</div>;
	}
	if (!selectedDefense) {
		return <div>Error: No defenses against {selectedAction}</div>;
	}

	const setup = AttackSetups.forWeapon(selectedSetup, attack.weaponModeOption);
	const attackCosts = getAttackCosts(selectedAction, setup, attack.weaponModeOption);

	// Helper to create a manual CM
	const createManualCM = (value: number): CircumstanceModifier | null => {
		if (value === 0) {
			return null;
		}
		return new CircumstanceModifier({
			source: ModifierSource.Circumstance,
			name: 'Final Adjustment',
			value: Bonus.of(value),
		});
	};

	// Build the attack check with all modifiers
	const { check: baseAttackCheck, rangeAdjustments } = getAttackCheck(
		attackerSheet,
		selectedAction,
		setup,
		attack.weaponModeOption,
	);
	const rangeIncrementModifier = Ranged.computeRangeIncrementModifier({
		weaponModeOption: attack.weaponModeOption,
		range: selectedRange,
		adjustments: rangeAdjustments,
	});
	const coverModifier = Ranged.computeCoverModifier(selectedCover);
	const heightIncrementsModifier = Ranged.computeHeightIncrementsModifier(selectedHeightIncrements);

	const attackCheck = [rangeIncrementModifier, coverModifier, heightIncrementsModifier, createManualCM(manualAttackCM)]
		.filter((cm): cm is NonNullable<typeof cm> => cm !== null)
		.reduce((check, cm) => check.withAdditionalCM(cm), baseAttackCheck);

	// Build the defense check with manual CM
	const defenseCheck = [createManualCM(manualDefenseCM)]
		.filter((cm): cm is NonNullable<typeof cm> => cm !== null)
		.reduce((check, cm) => check.withAdditionalCM(cm), selectedDefense.check);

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
		if (!defenseResult || !attackResult) return null;

		const hit =
			attackResult.total > defenseResult.total ||
			(attackResult.total === defenseResult.total && attackResult.shifts > 0);

		// Calculate shifts based on how much attack exceeded defense
		const excess = hit ? attackResult.total - defenseResult.total : 0;
		const shifts = hit ? calculateShifts(excess) : 0;
		const damage = hit ? attackEffect.baseDamage + shifts : 0;

		return { hit, damage, shifts };
	};

	const handleExecute = () => {
		const outcome = calculateOutcome();
		if (!outcome) return;

		const attackerUpdater = new PropUpdater({ character: attacker, sheet: attackerSheet, updateCharacterProp });
		attackerUpdater.payCosts(attackCosts);

		const defenderUpdater = new PropUpdater({ character: defender, sheet: defenderSheet, updateCharacterProp });
		defenderUpdater.payCosts(selectedDefense.costs);
		if (outcome.damage > 0) {
			defenderUpdater.updateResourceByDelta(attackEffect.resource, -outcome.damage);
		}
		if (outcome.hit && attackEffect.condition) {
			defenderUpdater.addCondition({ name: attackEffect.condition, rank: 0 });
		}

		onClose();
	};

	/** Clears the rolls, as they were made for the previous attack and its defenses. */
	const handleChangeAction = (action: Action) => {
		setSelectedAction(action);
		setRolledAttack(null);
		setRolledDefense(null);
	};

	/** Clears the attack roll, as the setup changes its modifiers. */
	const handleChangeSetup = (setup: SelectedSetup) => {
		setSelectedSetup(setup);
		setRolledAttack(null);
	};

	// ============================================
	// Handlers for changing attack configuration
	// ============================================

	const handleChangeWeaponMode = async () => {
		const result = await displayModal<number>({
			ownerModalId: modalId,
			title: 'Select Weapon Mode',
			widthPixels: 400,
			content: (
				<WeaponModeSelectionContent
					weaponModes={attacks.map(({ weaponModeOption }) => weaponModeOption)}
					current={attack.weaponModeOption}
					onConfirm={index => {
						setSelectedWeaponModeIndex(index);
					}}
				/>
			),
		});
		if (result !== undefined) {
			setSelectedWeaponModeIndex(result);
		}
	};

	const handleChangeRange = async () => {
		await displayModal<void>({
			ownerModalId: modalId,
			title: 'Ranged Parameters',
			widthPixels: 350,
			content: (
				<RangedParametersSelectionContent
					currentRange={selectedRange.value}
					currentCover={selectedCover}
					currentHeightIncrements={selectedHeightIncrements}
					onConfirm={(range, cover, heightIncrements) => {
						setSelectedRange(Distance.of(range));
						setSelectedCover(cover);
						setSelectedHeightIncrements(heightIncrements);
					}}
				/>
			),
		});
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
	const attackButtonText = `${attacker.automaticMode ? 'Override Attack' : `Roll ${selectedAction}`}${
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

						<LabeledDropdown
							label='Action'
							variant='inline'
							value={selectedAction}
							options={ATTACK_ACTIONS}
							describe={action => {
								return withCosts(ACTIONS[action].name, getAttackCosts(action, 'None', attack.weaponModeOption));
							}}
							onChange={handleChangeAction}
						/>
						<LabeledDropdown
							label='Setup'
							variant='inline'
							value={setup}
							options={AttackSetups.getOptions(attack.weaponModeOption)}
							describe={AttackSetups.describe}
							onChange={handleChangeSetup}
						/>
						<MissingCostsWarning sheet={attackerSheet} costs={attackCosts} />
						<EditableItems
							items={[
								{ title: 'Weapon', value: attack.weaponModeOption.item.name },
								{ title: 'Mode', value: attack.weaponModeOption.mode.description },
							]}
							onClick={handleChangeWeaponMode}
						/>
						<EditableItems
							items={[
								{
									title: 'Range',
									value: `${selectedRange.description}${rangeIncrementModifier ? ` [CM: ${rangeIncrementModifier.value.description}]` : ''}`,
								},
								{
									title: 'Cover',
									value: `${selectedCover}${coverModifier ? ` [CM: ${coverModifier.value.description}]` : ''}`,
								},
								{
									title: 'Height Δ',
									value: `${selectedHeightIncrements}${heightIncrementsModifier ? ` [CM: ${heightIncrementsModifier.value.description}]` : ''}`,
								},
							]}
							onClick={handleChangeRange}
						/>
						<NumberStepper label='CM' value={manualAttackCM} onChange={setManualAttackCM} />
					</div>

					<div style={subHalfStyle}>
						<Bar />
						<ModifierRow check={attackCheck} />
						<Bar />
						<Button icon={FaDice} title={attackButtonText} onClick={handleAttackRoll} />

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
					{outcome.hit && (
						<p style={{ margin: '0' }}>
							Damage: {outcome.damage} {damageCode} ({attackEffect.baseDamage} base + {outcome.shifts} shifts)
						</p>
					)}
				</div>
			)}

			{/* Action Buttons */}
			<div style={{ display: 'flex', justifyContent: 'flex-end', gap: '8px', marginTop: '20px' }}>
				{!defenseResult && !attackResult && <Button onClick={handleRollBoth} title='Roll Both' />}
				{outcome && <Button onClick={handleExecute} title='Execute' />}
				<Button onClick={onClose} title='Close' />
			</div>
		</div>
	);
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
	return <div style={{ color: 'var(--error-color)', fontSize: '0.9em' }}>⚠️ Only has {available.join(', ')}</div>;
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

const EditableItems: React.FC<{ items: { title: string; value: string }[]; onClick: () => void }> = ({
	items,
	onClick,
}) => {
	return (
		<div style={{ display: 'flex', gap: '8px', alignItems: 'center' }}>
			<div
				style={{
					border: '1px solid var(--text)',
					display: 'flex',
					alignItems: 'center',
					justifyContent: 'center',
					padding: '2px',
					cursor: 'pointer',
				}}
				{...semanticClick('button', onClick)}
			>
				<FaGear style={{ fontSize: '0.75em' }} />
			</div>
			<div style={{ display: 'flex', flexDirection: 'column', justifyContent: 'center' }}>
				{items.map(({ title, value }) => (
					<div key={title}>
						<strong>{title}:</strong> {value}
					</div>
				))}
			</div>
		</div>
	);
};
