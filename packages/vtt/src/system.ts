import { SWActorSheetV2 } from './modals/actor-sheet-modal.js';
import { registerChatCommands } from './chat-commands.js';
import {
	ActorLike,
	Foundry,
	getActorById,
	getDocumentSheetConfig,
	getTokenObjectFactory,
	TokenDocumentLike,
} from './foundry-shim.js';
import { registerInitiativeHooks } from './helpers/initiative.js';
import { configureDefaultTokenBars } from './token-bars.js';
import { registerConditionStatusEffects } from './helpers/conditions.js';
import { processRichText } from './helpers/rich-text.js';

Foundry.Hooks.once('init', async () => {
	getDocumentSheetConfig().registerSheet(Foundry.Actor, 'shattered-wilds', SWActorSheetV2, {
		label: 'Shattered Wilds Actor Sheet',
		types: ['character'],
		makeDefault: true,
	});

	// Register chat commands for dice rolling
	registerChatCommands();

	// Register initiative system hooks
	registerInitiativeHooks();

	// Register status effects for conditions
	registerConditionStatusEffects();

	await configureHandlebars();
});

const configureHandlebars = async (): Promise<void> => {
	await registerHelpers();
	await registerPartials();
};

const registerHelpers = async (): Promise<void> => {
	const Handlebars = Foundry.Handlebars;

	await Handlebars.registerHelper('processRichText', (input: unknown) => processRichText(`${input}`));
	await Handlebars.registerHelper('eq', (a: unknown, b: unknown) => a === b);

	// These are for toggling text within a tag, since using blocks like `{{#if}}` there breaks most linters.
	// Helpers are global, so the names must not clash with Foundry's own helpers or with the data of other templates.
	await Handlebars.registerHelper('checkedIf', (condition: unknown) => (condition ? 'checked' : ''));
	await Handlebars.registerHelper('selectedIf', (condition: unknown) => (condition ? 'selected' : ''));
	await Handlebars.registerHelper('disabledIf', (condition: unknown) => (condition ? 'disabled' : ''));
	await Handlebars.registerHelper('activeIf', (condition: unknown) => (condition ? 'active' : ''));
	await Handlebars.registerHelper('textIf', (condition: unknown, text: unknown) => (condition ? text : ''));
	await Handlebars.registerHelper('isNot', (condition: unknown) => !condition);

	await Handlebars.registerHelper('unless', (...args: unknown[]) => {
		const condition = args[0];
		const options = args[1] as { fn: () => string; inverse: () => string };
		if (!condition) {
			return options.fn();
		}
		return options.inverse();
	});
};

const registerPartials = async () => {
	const Handlebars = Foundry.Handlebars;

	const partials = [
		'action-row',
		'sections/stats-section',
		'sections/circumstances-section',
		'sections/feats-section',
		'sections/equipment-section',
		'sections/actions-section',
		'sections/arcane-section',
		'sections/divine-section',
		'sections/personality-section',
		'sections/misc-section',
		'sections/debug-section',
	];

	for (const partial of partials) {
		try {
			const response = await fetch(`systems/shattered-wilds/templates/partials/${partial}.html`);
			if (response.ok) {
				const template = await response.text();
				await Handlebars.registerPartial(partial, template);
				console.log(`Registered ${partial} partial`);
			} else {
				console.error(`Failed to fetch ${partial} partial:`, response.status);
			}
		} catch (err) {
			console.error(`Failed to register ${partial} partial:`, err);
		}
	}
};

// Hook for when actors are created to set up default token bars
Foundry.Hooks.on('createActor', async (actor: unknown) => {
	try {
		const actorData = actor as ActorLike;
		if (actorData.type === 'character') {
			// Small delay to ensure actor is fully created
			setTimeout(async () => {
				await configureDefaultTokenBars(actor);
			}, 100);
		}
	} catch (err) {
		console.debug('Failed to configure default token bars for new actor:', err);
	}
});

// Hook for when tokens are created to configure token bars
Foundry.Hooks.on('createToken', async (tokenDoc: unknown) => {
	try {
		const token = tokenDoc as TokenDocumentLike;
		if (token.actor && token.actor.type === 'character') {
			// Ensure the actor has proper token bar configuration
			setTimeout(async () => {
				await configureDefaultTokenBars(token.actor);
			}, 100);
		}
	} catch (err) {
		console.debug('Failed to configure token bars for new token:', err);
	}
});

// Hook for when actors are updated to sync token resources
Foundry.Hooks.on('updateActor', async (actor: unknown, changes: unknown) => {
	try {
		const actorData = actor as ActorLike;
		const updateData = changes as { system?: { resources?: unknown } };

		if (actorData.type === 'character' && updateData.system?.resources) {
			// Sync resources to all active tokens for this actor
			const tokens = actorData.getActiveTokens?.() || [];
			for (const token of tokens) {
				try {
					if (token.document?.update) {
						await token.document.update({
							'actorData.system.resources': updateData.system.resources,
						});
					}
				} catch (err) {
					console.debug('Failed to sync token resources:', err);
				}
			}
		}
	} catch (err) {
		console.debug('Failed to sync actor update to tokens:', err);
	}
});

// Hook to prevent character tokens from becoming unlinked
Foundry.Hooks.on('updateToken', async (tokenDoc: unknown, changes: unknown) => {
	try {
		const tokenData = tokenDoc as TokenDocumentLike;
		const updateData = changes as { actorLink?: boolean };

		// If a character token is being updated to unlink, force it back to linked
		if (tokenData.actor?.type === 'character' && updateData.actorLink === false) {
			console.log('Preventing character token from becoming unlinked');
			setTimeout(async () => {
				try {
					if (tokenData.update) {
						await tokenData.update({ actorLink: true });
					}
				} catch (err) {
					console.warn('Failed to re-link character token:', err);
				}
			}, 100); // Small delay to avoid infinite loops
		}
	} catch (err) {
		console.debug('Failed to monitor token update:', err);
	}
});

Foundry.Hooks.once('ready', () => {
	const TokenFactory = getTokenObjectFactory();
	const original = TokenFactory.prototype._onClickLeft2.bind(TokenFactory.prototype);
	TokenFactory.prototype._onClickLeft2 = function patched(event: unknown) {
		try {
			const actorId: string | undefined = this.document?.actorId ?? this.actor?.id;
			if (actorId) {
				const actor = getActorById(actorId);
				if (actor?.sheet?.render) {
					actor.sheet?.render(true);
					return; // do not call legacy sheet
				}
			}
		} catch (err) {
			console.warn('Failed to open V2 sheet, falling back:', err);
		}
		return original(event);
	};

	console.log('Shattered Wilds system ready [V5]');
});
