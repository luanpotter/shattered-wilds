import { CharacterSheet, Condition, CONDITIONS } from '@shattered-wilds/d12';
import { ActorLike, Foundry } from '../foundry-shim';

export async function syncConditionsToTokens(actor: ActorLike, characterSheet: CharacterSheet): Promise<void> {
	// Get all tokens for this actor
	const tokens = actor.getActiveTokens?.() || (actor.token?.document ? [actor.token] : []);

	// If no tokens, try to update actor directly
	const targets = tokens.length > 0 ? tokens.map(t => t.document?.actor || t.actor) : [actor];

	// Get desired conditions from character sheet
	const desiredConditions = new Set(characterSheet.circumstances.conditions.map(c => c.name));

	for (const target of targets) {
		if (!target?.toggleStatusEffect) continue;

		// Get current SW status effects on the token
		const currentStatuses = target.statuses || new Set<string>();
		const currentSWStatuses = new Set(Array.from(currentStatuses).filter(statusId => statusId.startsWith('sw-')));

		// Get desired SW status effects from current conditions
		const desiredSWStatuses = new Set(Array.from(desiredConditions).map(getStatusId));

		// Find differences
		const statusesToRemove = Array.from(currentSWStatuses).filter(statusId => !desiredSWStatuses.has(statusId));
		const statusesToAdd = Array.from(desiredSWStatuses).filter(statusId => !currentSWStatuses.has(statusId));

		// Apply only the changes needed
		for (const statusId of statusesToRemove) {
			await target.toggleStatusEffect(statusId, { active: false });
		}

		for (const statusId of statusesToAdd) {
			await target.toggleStatusEffect(statusId, { active: true });
		}
	}
}

export function registerConditionStatusEffects(): void {
	const getConditionIcon = (condition: Condition): string => {
		const iconMap: Record<Condition, string> = {
			[Condition.Blessed]: 'icons/svg/angel.svg',
			[Condition.Blinded]: 'icons/svg/blind.svg',
			[Condition.Distracted]: 'icons/svg/daze.svg',
			[Condition.Distraught]: 'icons/svg/aura.svg',
			[Condition.Frightened]: 'icons/svg/terror.svg',
			[Condition.Immobilized]: 'icons/svg/net.svg',
			[Condition.Incapacitated]: 'icons/svg/skull.svg',
			[Condition.OffGuard]: 'icons/svg/downgrade.svg',
			[Condition.Prone]: 'icons/svg/falling.svg',
			[Condition.Silenced]: 'icons/svg/silenced.svg',
			[Condition.Unconscious]: 'icons/svg/unconscious.svg',
		};
		return iconMap[condition] || 'icons/svg/aura.svg';
	};

	for (const condition of Object.values(Condition)) {
		const id = getStatusId(condition);
		Foundry.CONFIG.statusEffects[id] = {
			id,
			name: condition,
			img: getConditionIcon(condition),
			description: `${CONDITIONS[condition].description}`,
		};
	}
}

const getStatusId = (condition: Condition): string => `sw-${condition.toLowerCase().replace(/\s+/g, '-')}`;
