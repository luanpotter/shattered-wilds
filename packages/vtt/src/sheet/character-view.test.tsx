// @vitest-environment happy-dom
import {
	Action,
	ActionType,
	AttackChoices,
	Bonus,
	CharacterSheet,
	Circumstances,
	Condition,
	Equipment,
	Item,
	Resource,
	ShieldMode,
	ShieldType,
	SlotType,
} from '@shattered-wilds/d12';
import { PREDEFINED_CHARACTERS } from '@shattered-wilds/d12/predefined';
import { afterEach, describe, expect, it, vi } from 'vitest';

import type { ActorLike, ApplicationV2Instance } from '../foundry-shim.js';
import { parseCharacterProps } from '../helpers/character.js';
import { createActorData } from '../helpers/resources.js';
import { FormTesting } from '../modals/form-testing.js';
import { INITIAL_SHEET_STATE, type SheetState, type SheetTab } from './sheet-state.js';

vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
const replace = vi.fn((value: object) => value);
vi.stubGlobal('_replace', replace);
vi.stubGlobal('ui', { notifications: {} });
const createMessage = vi.fn().mockResolvedValue(undefined);
vi.stubGlobal('ChatMessage', { create: createMessage });
vi.stubGlobal('game', { settings: { get: () => 'public' } });

const rollDice = vi.fn().mockResolvedValue(undefined);
const openAttackModal = vi.fn().mockResolvedValue(undefined);
vi.doMock('../helpers/dice.js', () => ({ rollDice }));
vi.doMock('../modals/attack-modal.js', () => ({ openAttackModal }));
vi.doMock('../modals/react-modal.js', () => ({ ReactModal: {} }));
const { CharacterView } = await import('./character-view.js');

const TABS: SheetTab[] = [
	'stats',
	'circumstances',
	'feats',
	'equipment',
	'actions',
	'arcane',
	'divine',
	'personality',
	'misc',
	'debug',
];

const createShield = (name: string) => {
	const mode = new ShieldMode({ type: ShieldType.SmallShield, bonus: Bonus.of(2), costs: [] });
	return new Item({ name, slot: SlotType.OneHand, isEquipped: true, modes: [mode] });
};

const PRONE = { name: Condition.Prone, rank: 0 };

const parent = {} as ApplicationV2Instance;

const renderSheet = async (character: CharacterSheet, changes: Partial<SheetState> = {}) => {
	const update = vi.fn().mockResolvedValue(undefined);
	const onStateChange = vi.fn<(state: SheetState) => void>();
	const actor = { id: 'actor', ...createActorData(character), update } as unknown as ActorLike;
	const props = parseCharacterProps(actor);

	const element = await FormTesting.render(
		<CharacterView
			parent={parent}
			actor={actor}
			characterSheet={CharacterSheet.from(props)}
			props={props}
			initialState={{ ...INITIAL_SHEET_STATE, ...changes }}
			onStateChange={onStateChange}
		/>,
	);

	const findByLabel = <T extends Element>(text: string): T => {
		const label = [...element.querySelectorAll('label')].find(({ textContent }) => textContent === text);
		return element.querySelector<T>(`[id="${label?.htmlFor}"]`)!;
	};
	const click = (selector: string) => FormTesting.click(element.querySelector(selector)!);
	const getState = () => onStateChange.mock.lastCall![0];
	const getSavedProps = () => {
		const saved = update.mock.lastCall![0] as Record<string, Record<string, string>>;
		return saved['flags.shattered-wilds.props']!;
	};
	return { element, findByLabel, click, getState, getSavedProps };
};

/** The DOM used by tests has no layout, so elements have no size, and observers are never called. */
const mockTextSize = ({ isCut }: { isCut: boolean }) => {
	vi.spyOn(Element.prototype, 'scrollHeight', 'get').mockReturnValue(isCut ? 1 : 0);
	const ResizeObserver = function (onResize: () => void) {
		return { observe: onResize, disconnect: () => {} };
	};
	Object.assign(document.defaultView!, { ResizeObserver });
};

const withItems = (items: Item[]): CharacterSheet => {
	const props = PREDEFINED_CHARACTERS[0]!.toProps();
	return CharacterSheet.from({ ...props, ...new Equipment(items).toProps() });
};

describe('CharacterView', () => {
	afterEach(() => rollDice.mockClear());

	const cases = PREDEFINED_CHARACTERS.flatMap(character => TABS.map(tab => ({ name: character.name, tab, character })));
	it.each(cases)('renders $tab for $name', async ({ character, tab }) => {
		const { element } = await renderSheet(character, { tab });
		expect(element.querySelector('.character-title')!.textContent).toContain(character.name);
		expect(element.textContent).not.toContain('Failed to show this tab');
	});

	it.each(Object.values(ActionType))('renders the %s actions', async tab => {
		const { element } = await renderSheet(PREDEFINED_CHARACTERS[0]!, {
			tab: 'actions',
			actions: { ...INITIAL_SHEET_STATE.actions, tab },
		});
		expect(element.querySelectorAll('.action-item').length).toBeGreaterThan(0);
	});

	it.each([true, false])('lets a short action be expanded only if its text is cut: %s', async isCut => {
		mockTextSize({ isCut });
		const { element } = await renderSheet(PREDEFINED_CHARACTERS[0]!, { tab: 'actions' });
		const names = [...element.querySelectorAll('.action-name')];
		const stride = names.find(({ textContent }) => textContent === 'Stride')!;
		expect(stride.closest('.action-details')!.matches('[role="button"]')).toBe(isCut);
	});

	it('expands the description of an action, unless a link in it is clicked', async () => {
		mockTextSize({ isCut: true });
		const { element, click } = await renderSheet(PREDEFINED_CHARACTERS[0]!, { tab: 'actions' });
		const details = element.querySelector('.action-details:has(a)')!;
		const isExpanded = () => details.getAttribute('aria-expanded');

		await click('.action-details:has(a) a');
		expect(isExpanded()).toBe('false');
		await FormTesting.click(details);
		expect(isExpanded()).toBe('true');
		expect(details.querySelector('.collapsed')).toBeNull();
	});

	it('changes tabs, and keeps the state outside of React', async () => {
		const { element, click, getState } = await renderSheet(PREDEFINED_CHARACTERS[0]!);
		await click('[title="Misc"]');
		expect(element.querySelector('.misc-textarea')).not.toBeNull();
		expect(getState().tab).toBe('misc');
	});

	it('saves the changes to a resource', async () => {
		const character = PREDEFINED_CHARACTERS[0]!;
		const { click, getSavedProps } = await renderSheet(character);
		await click('[aria-label="Decrease Action Points"]');

		const { current } = character.getResource(Resource.ActionPoint);
		expect(getSavedProps()[Resource.ActionPoint]).toBe(`${current - 1}`);
	});

	it('shows the conditions in the header, no matter the tab', async () => {
		const props = { ...PREDEFINED_CHARACTERS[0]!.toProps(), conditions: Circumstances.serialize([PRONE])! };
		const { click, getState, getSavedProps } = await renderSheet(CharacterSheet.from(props), { tab: 'misc' });

		await click('.circumstance-chip [title="See details"]');
		expect(getState().tab).toBe('circumstances');
		await click('[aria-label="Remove Prone"]');
		expect(getSavedProps()).not.toHaveProperty('conditions');
		expect(replace).toHaveBeenLastCalledWith(getSavedProps()); // or else Foundry would keep the condition
	});

	it('posts the changes to circumstances to the chat', async () => {
		const changes = { conditions: Circumstances.serialize([PRONE])!, consequences: 'Exhaustion#1' };
		const props = { ...PREDEFINED_CHARACTERS[0]!.toProps(), ...changes };
		const { element, click } = await renderSheet(CharacterSheet.from(props), { tab: 'circumstances' });
		const getMessage = () => {
			const { content } = createMessage.mock.lastCall![0] as { content: string };
			return content.replace(/<[^>]+>/g, '');
		};

		await click('[aria-label="Increase Exhaustion rank"]');
		expect(getMessage()).toBe('Exhaustion: rank 1 → 2');
		await click('.circumstance-card [title="Remove"]');
		expect(getMessage()).toBe('Removed: Prone');

		await FormTesting.fill(element.querySelector('[aria-label="New circumstance"]')!, '<b>On fire</b>');
		await click('[title="Add circumstance"]');
		expect(createMessage.mock.lastCall![0]).toHaveProperty(
			'content',
			'<strong>Gained:</strong> &#60;b&#62;On fire&#60;/b&#62;',
		);
	});

	it('rolls right away if Shift is held', async () => {
		const { element } = await renderSheet(PREDEFINED_CHARACTERS[0]!);
		const initiative = element.querySelector('.derived-stat-value.clickable')!;

		await FormTesting.click(initiative);
		expect(rollDice).toHaveBeenLastCalledWith(expect.objectContaining({ parent, useModal: true }));

		initiative.dispatchEvent(new MouseEvent('click', { bubbles: true, shiftKey: true }));
		expect(rollDice).toHaveBeenLastCalledWith(expect.objectContaining({ parent, useModal: false }));
	});

	it('attacks with a shield from the equipment, or right away if Shift is held', async () => {
		const { element } = await renderSheet(withItems([createShield('Shield')]), {
			tab: 'equipment',
			expandedItems: new Set([0]),
		});
		const bash = [...element.querySelectorAll('button')].find(({ textContent }) => textContent?.includes('Bash'))!;

		await FormTesting.click(bash);
		const { initialChoices } = openAttackModal.mock.lastCall![0] as { initialChoices: AttackChoices };
		expect(initialChoices).toMatchObject({ weaponIndex: 1, action: Action.Strike, setup: 'None' });

		bash.dispatchEvent(new MouseEvent('click', { bubbles: true, shiftKey: true }));
		expect(openAttackModal).toHaveBeenCalledOnce();
		expect(rollDice).toHaveBeenLastCalledWith(expect.objectContaining({ isAttack: true, useModal: false }));
	});

	it('keeps the selected shield, even if two are the same', async () => {
		const { findByLabel, getState } = await renderSheet(withItems([createShield('Shield'), createShield('Shield')]), {
			tab: 'actions',
			actions: { ...INITIAL_SHEET_STATE.actions, tab: ActionType.Defense },
		});
		await FormTesting.fill(findByLabel('Shield'), '2');
		expect(getState().actions.shieldIndex).toBe(2);
		expect(findByLabel<HTMLSelectElement>('Shield').value).toBe('2');
	});

	it('equips an item without expanding it', async () => {
		const { click, getState, getSavedProps } = await renderSheet(withItems([createShield('Shield')]), {
			tab: 'equipment',
			actions: { ...INITIAL_SHEET_STATE.actions, shieldIndex: 1 },
		});
		await click('.equipment-equip-btn');
		expect(Equipment.from(getSavedProps().equipment).items[0]!.isEquipped).toBe(false);
		expect(getState().actions.shieldIndex).toBe(0);
		expect(getState().expandedItems.size).toBe(0);

		await click('.equipment-header');
		expect([...getState().expandedItems]).toEqual([0]);
	});
});
