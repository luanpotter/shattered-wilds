import { CharacterSheet } from '@shattered-wilds/d12';
import type { ReactNode } from 'react';

import { ActorLike, Foundry } from '../foundry-shim.js';
import { parseCharacterProps, parseCharacterSheet } from '../helpers/character.js';
import { syncConditionsToTokens } from '../helpers/conditions.js';
import { syncResourcesToSystemData } from '../helpers/resources.js';
import { fillBrowserWindow } from '../popped-out.js';
import { ReactContent } from '../react-content.js';
import { configureDefaultTokenBars } from '../token-bars.js';
import { CharacterView, NoCharacter } from './character-view.js';
import { INITIAL_SHEET_STATE } from './sheet-state.js';

const { ActorSheet } = Foundry.foundry.applications.sheets;

/** Foundry renders it again whenever the actor changes. */
export class SWActorSheetV2 extends ActorSheet {
	/** Foundry adds these to its own. The height is fixed so that it does not change with each tab. */
	static readonly DEFAULT_OPTIONS = {
		window: { resizable: true },
		position: { width: 600, height: 760 },
	};

	/** Kept here because Foundry uses this same object if the sheet is closed and opened again. */
	#state = INITIAL_SHEET_STATE;
	readonly #content = new ReactContent();

	override async _renderHTML(): Promise<ReactNode> {
		const { actor } = this;
		const characterSheet = parseCharacterSheet(actor);
		if (!characterSheet) {
			return <NoCharacter parent={this} actor={actor} />;
		}
		return (
			<CharacterView
				parent={this}
				actor={actor}
				characterSheet={characterSheet}
				props={parseCharacterProps(actor)}
				initialState={this.#state}
				onStateChange={this.#saveState}
			/>
		);
	}

	override _replaceHTML(node: ReactNode, container: HTMLElement): void {
		this.#content.render(node, container);
	}

	/**
	 * This does not call the original on purpose. It would disable every input for those who cannot edit the character,
	 * even the tabs, and accept Foundry items dropped on the sheet, which we do not use.
	 */
	override async _onRender(): Promise<void> {
		const characterSheet = parseCharacterSheet(this.actor);
		if (characterSheet) {
			void syncActor(this.actor, characterSheet); // the sheet does not need to wait for it
		}
	}

	override _onDetach(from: Document, to: Document): void {
		super._onDetach(from, to);
		fillBrowserWindow(this, to);
	}

	override _onClose(options: Record<string, unknown>): void {
		super._onClose(options);
		this.#content.unmount();
	}

	readonly #saveState = (state: typeof INITIAL_SHEET_STATE): void => {
		this.#state = state;
	};
}

/** Updates what Foundry shows outside of the sheet, such as in tokens. */
const syncActor = async (actor: ActorLike, characterSheet: CharacterSheet): Promise<void> => {
	try {
		await configureDefaultTokenBars(actor);
		await syncResourcesToSystemData(actor, characterSheet);
		await syncConditionsToTokens(actor, characterSheet);
	} catch (error) {
		console.warn('Failed to sync the actor with its character:', error);
	}
};
