import { getEnumKeys, prose } from '@shattered-wilds/commons';
import {
	AppliedCircumstance,
	AttackPlan,
	AttackStart,
	CharacterSheet,
	Check,
	CheckFactory,
	CheckMode,
	CheckNature,
	Circumstances,
	DerivedStatType,
	DiceRoll,
	Equipment,
	Resource,
	StatType,
} from '@shattered-wilds/d12';

import { Foundry, showNotification } from '../foundry-shim.js';
import { exportActorPropsToShareString, parseCharacterProps } from '../helpers/character.js';
import { postToChat } from '../helpers/chat.js';
import {
	applyRestToProps,
	CircumstanceKind,
	getCircumstances,
	updateCircumstances,
	updateOtherCircumstances,
} from '../helpers/circumstances.js';
import { executeEnhancedRoll, rollDice } from '../helpers/dice.js';
import { payCosts, type Payment } from '../helpers/payment.js';
import {
	changeActorResource,
	importActorPropsFromShareString,
	performLongRest,
	updateActorProps,
} from '../helpers/resources.js';
import { openAttackModal } from '../modals/attack-modal.js';
import { askForCircumstance } from '../modals/circumstance-modal.js';
import { openConsumeResourceModal } from '../modals/consume-resource-modal.js';
import { openEquipmentModal } from '../modals/equipment-modal.js';
import { confirmAction, promptText } from '../modals/modals.js';
import type { Sheet, SheetTarget } from './sheet-state.js';

/** The part of mouse and keyboard events that rolls care about. */
export interface ClickModifiers {
	shiftKey: boolean;
}

/**
 * Everything that a player can do in the sheet that changes the character or opens a popup. Failures are reported to the
 * player. Foundry renders the sheet again whenever the actor changes, so there is no need to do so here.
 */
export const SheetActions = {
	importCharacter: ({ parent, actor }: SheetTarget) => {
		return attempt('import character', async () => {
			const shareString = await promptText({ parent, title: 'Import Character', label: 'Share String' });
			if (shareString) await importActorPropsFromShareString(actor, shareString);
		});
	},

	exportCharacter: ({ actor }: SheetTarget) => {
		return attempt('export character', async () => {
			await Foundry.game.clipboard.copyPlainText(exportActorPropsToShareString(actor));
			showNotification('info', 'Share string copied to clipboard');
		});
	},

	changeResource: ({ actor }: SheetTarget, resource: Resource, delta: number) => {
		return attempt('update resource', () => changeActorResource(actor, resource, delta));
	},

	consumeResources: ({ parent, actor, characterSheet }: Sheet, { costs, actionName }: Payment) => {
		return attempt('open resource consumption modal', () => {
			return openConsumeResourceModal({ parent, actor, characterSheet, costs, actionName });
		});
	},

	endTurn: ({ actor }: SheetTarget) => {
		return attempt('end turn', async () => {
			const props = parseCharacterProps(actor);
			const { max } = CharacterSheet.from(props).getResource(Resource.ActionPoint);
			await updateActorProps(actor, { ...props, [Resource.ActionPoint]: max.toString() });

			await postToChat(actor, prose`**Ended their turn:** Action Points restored to ${max}.`);
		});
	},

	shortRest: ({ parent, actor }: SheetTarget) => {
		return attempt('perform short rest', async () => {
			const confirmed = await confirmAction({
				parent,
				title: 'Short Rest',
				message: [
					'Are you sure you want to take a Short Rest?',
					'This will refill all points except Heroism and add 1 rank of Exhaustion.',
				].join(' '),
			});
			if (!confirmed) return;

			const props = parseCharacterProps(actor);
			const characterSheet = CharacterSheet.from(props);
			const refilled = getEnumKeys(Resource)
				.filter(resource => resource !== Resource.HeroismPoint)
				.map(resource => [resource, characterSheet.getResource(resource).max.toString()]);
			await updateActorProps(actor, { ...applyRestToProps(props, 1), ...Object.fromEntries(refilled) });

			await postToChat(
				actor,
				prose`**Took a [[Short Rest]]:** all points refilled except Heroism, conditions cleared, +1 rank of Exhaustion.`,
			);
		});
	},

	longRest: ({ parent, actor }: SheetTarget) => {
		return attempt('perform long rest', async () => {
			const confirmed = await confirmAction({
				parent,
				title: 'Long Rest',
				message: [
					'Are you sure you want to take a Long Rest?',
					'This will refill all points except Heroism, add 1 Heroism Point, and clear 3 ranks of Exhaustion.',
				].join(' '),
			});
			if (!confirmed) return;

			await performLongRest(actor);
			await updateActorProps(actor, applyRestToProps(parseCharacterProps(actor), -3));

			await postToChat(
				actor,
				prose`**Took a [[Long Rest]]:** all points refilled, +1 Heroism Point, conditions cleared, -3 ranks of Exhaustion.`,
			);
		});
	},

	addCircumstance: <T extends string>({ parent, actor }: SheetTarget, kind: CircumstanceKind<T>) => {
		return attempt(`add ${kind.label.toLowerCase()}`, async () => {
			const added = await askForCircumstance({ parent, kind, existing: getCircumstances(actor, kind) });
			if (!added) return;

			await updateCircumstances(actor, kind, current => [...current, added]);

			const { name, rank } = added;
			await postToChat(
				actor,
				rank > 0 ? prose`**Gained:** [[${name}]] (rank ${rank})` : prose`**Gained:** [[${name}]]`,
			);
		});
	},

	removeCircumstance: <T extends string>({ actor }: SheetTarget, kind: CircumstanceKind<T>, name: T) => {
		return attempt(`remove ${kind.label.toLowerCase()}`, async () => {
			await updateCircumstances(actor, kind, current => current.filter(c => c.name !== name));
			await postToChat(actor, prose`**Removed:** [[${name}]]`);
		});
	},

	adjustCircumstanceRank: <T extends string>(
		{ actor }: SheetTarget,
		kind: CircumstanceKind<T>,
		{ name, delta }: { name: T; delta: number },
	) => {
		return attempt(`adjust ${kind.label.toLowerCase()} rank`, async () => {
			const findRank = (circumstances: AppliedCircumstance<T>[]) => circumstances.find(c => c.name === name)?.rank ?? 0;

			const before = findRank(getCircumstances(actor, kind));
			const updated = await updateCircumstances(actor, kind, current => {
				return Circumstances.adjustRank(current, name, delta);
			});
			const after = findRank(updated);

			await postToChat(
				actor,
				after > 0 ? prose`**[[${name}]]:** rank ${before} → ${after}` : prose`**Removed:** [[${name}]]`,
			);
		});
	},

	addOtherCircumstance: ({ actor }: SheetTarget, circumstance: string) => {
		return attempt('add circumstance', async () => {
			await updateOtherCircumstances(actor, current => [...current, circumstance]);
			await postToChat(actor, prose`**Gained:** ${circumstance}`);
		});
	},

	updateOtherCircumstance: ({ actor }: SheetTarget, index: number, { from, to }: { from: string; to: string }) => {
		return attempt('update circumstance', async () => {
			await updateOtherCircumstances(actor, current => current.with(index, to));
			await postToChat(actor, prose`**Changed:** ${from} → ${to}`);
		});
	},

	removeOtherCircumstance: ({ actor }: SheetTarget, index: number, circumstance: string) => {
		return attempt('remove circumstance', async () => {
			await updateOtherCircumstances(actor, current => current.toSpliced(index, 1));
			await postToChat(actor, prose`**Removed:** ${circumstance}`);
		});
	},

	saveMiscNotes: ({ actor }: SheetTarget, misc: string) => {
		return attempt('update misc notes', () => updateActorProps(actor, { ...parseCharacterProps(actor), misc }));
	},

	/** Adds a new item if there is no index. */
	editItem: ({ parent, actor }: SheetTarget, itemIndex?: number) => {
		return attempt('open equipment editor', () => openEquipmentModal({ parent, actor, itemIndex }));
	},

	toggleEquipped: ({ actor }: SheetTarget, itemIndex: number) => {
		return attempt('equip or unequip item', async () => {
			const props = parseCharacterProps(actor);
			const items = Equipment.from(props.equipment).items.map((item, index) => {
				return index === itemIndex ? item.copyWith({ isEquipped: !item.isEquipped }) : item;
			});
			await updateActorProps(actor, { ...props, equipment: new Equipment(items).toProp() });
		});
	},

	/** Opens the dice popup, or rolls right away if Shift is held. */
	roll: ({ parent, characterSheet }: Sheet, check: Check, { shiftKey }: ClickModifiers, targetDC?: number) => {
		return attempt('roll', () => rollDice({ parent, characterSheet, check, targetDC, useModal: !shiftKey }));
	},

	/** Opens the attack popup, or pays and rolls right away if Shift is held, unless there is something to review first. */
	attack: ({ parent, actor, characterSheet }: Sheet, start: AttackStart, { shiftKey }: ClickModifiers) => {
		const execute = ({ check, costs, name }: AttackPlan, isPaying: boolean, useModal: boolean): Promise<void> => {
			const onRoll = async (roll: DiceRoll) => {
				const isPaid = !isPaying || (await payCosts(actor, { costs, actionName: name }));
				if (isPaid) await executeEnhancedRoll(characterSheet.name, roll);
			};
			return rollDice({ parent, characterSheet, check, targetDC: undefined, isAttack: true, useModal, onRoll });
		};

		return attempt('attack', async () => {
			const initialChoices = AttackPlan.start(characterSheet, start);
			const plan = new AttackPlan(characterSheet, initialChoices);
			const hasChangedWeapon = initialChoices.weaponIndex !== start.weaponIndex;
			if (shiftKey && plan.canAfford && !hasChangedWeapon) {
				return execute(plan, true, false);
			}

			await openAttackModal({
				parent,
				characterSheet,
				initialChoices,
				onContinue: (plan, isPaying) => attempt('attack', () => execute(plan, isPaying, true)),
			});
		});
	},

	rollStat: (sheet: Sheet, statType: StatType | DerivedStatType, modifiers: ClickModifiers): Promise<void> => {
		const checkFactory = new CheckFactory({ characterSheet: sheet.characterSheet });
		const check = checkFactory.stat({ statType, mode: CheckMode.Static, nature: CheckNature.Active });
		return SheetActions.roll(sheet, check, modifiers);
	},
};

const attempt = async (action: string, run: () => Promise<unknown>): Promise<void> => {
	try {
		await run();
	} catch (error) {
		console.error(`Failed to ${action}:`, error);
		showNotification('error', `Failed to ${action}`);
	}
};
