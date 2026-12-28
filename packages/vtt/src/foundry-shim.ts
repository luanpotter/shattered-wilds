// Foundry VTT type definitions and safe access layer

export interface Renderable {
	render(force?: boolean): Promise<void>;
}

export interface ActorLike {
	id: string;
	name: string;
	type: string;
	getActiveTokens?: () => TokenLike[];
	token?: TokenLike;
	sheet?: Renderable;
	system?: { resources?: Record<string, { value: number; max: number }> };

	update?: (data: Record<string, unknown>) => Promise<void>;

	flags?: Record<string, unknown>;

	statuses: Set<string>;
	toggleStatusEffect: (statusId: string, options?: { active?: boolean }) => Promise<boolean>;
}

export interface TokenLike {
	id: string;
	name: string;
	actor?: ActorLike;
	document?: {
		update?: (data: Record<string, unknown>) => Promise<void>;
		actor?: ActorLike;
		actorId?: string;
		actorLink?: boolean;
	};
	_onClickLeft2: (event: unknown) => void;
}

export interface TokenDocumentLike {
	actor?: ActorLike;
	actorId?: string;
	actorLink?: boolean;
	update?: (data: Record<string, unknown>) => Promise<unknown>;
}

export interface SceneLike {
	id: string;
	name: string;
	active?: boolean;
	createEmbeddedDocuments?: (type: string, data: unknown[]) => Promise<unknown[]>;
}

export interface GameLike {
	actors: {
		get: (id: string) => ActorLike | undefined;
		contents: ActorLike[];
	};
	scenes: {
		get: (id: string) => SceneLike | undefined;
		active?: SceneLike;
		contents: SceneLike[];
	};
	user?: {
		id: string;
		name: string;
	};
	settings: {
		/** The message mode is who can see new chat messages, as picked by the user below the chat. */
		get: (scope: 'core', key: 'messageMode') => string;
	};
	/** Unlike the browser's own, it also works from a popped out window, and without HTTPS. */
	clipboard: {
		copyPlainText: (text: string) => Promise<void>;
	};
}

export interface HooksLike {
	on: (event: string, callback: (...args: unknown[]) => unknown) => void;
	once: (event: string, callback: (...args: unknown[]) => unknown) => void;
	call: (event: string, ...args: unknown[]) => unknown;
}

export interface UILike {
	notifications: {
		info?: (message: string) => void;
		warn?: (message: string) => void;
		error?: (message: string) => void;
	};
}

export interface DocumentSheetConfigLike {
	registerSheet: (documentClass: unknown, scope: string, sheetClass: unknown, options: Record<string, unknown>) => void;
	unregisterSheet: (documentClass: unknown, scope: string, sheetClass?: unknown) => void;
}

export interface ApplicationV2Instance {
	close(options?: { animate?: boolean }): Promise<unknown>;
	element?: HTMLElement;
	render(force?: boolean): Promise<void>;
	/** Opens the child in the same browser window as this one. It then moves along with it. */
	renderChild(child: ApplicationV2Instance, options: { force: boolean }): Promise<unknown>;
	setPosition(position: { left: number; top: number; width: number; height: number }): void;

	/** The result is passed to `_replaceHTML`, which puts it in the window. */
	_renderHTML(): Promise<unknown>;
	_replaceHTML(result: unknown, content: HTMLElement): void;
	/** Runs after each render. */
	_onRender(): Promise<void>;
	/** Runs after it is popped out to a browser window of its own. */
	_onDetach(from: Document, to: Document): void;
	_onClose(options: Record<string, unknown>): void;
}

export interface ApplicationV2Factory {
	new (options?: Record<string, unknown>): ApplicationV2Instance;
}

export interface ActorSheetV2Instance extends ApplicationV2Instance {
	actor: ActorLike;
}

export interface ActorSheetV2Factory {
	new (options?: Record<string, unknown>): ActorSheetV2Instance;
}

export interface CombatLike {
	combatants: Array<{
		id: string;
		actor?: ActorLike;
		update?: (data: Record<string, unknown>) => Promise<unknown>;
	}>;
	rollInitiative: (ids: string[], options?: Record<string, unknown>) => Promise<unknown>;
}

export interface FoundryConstants {
	DRAWING_FILL_TYPES: {
		NONE: 0;
		SOLID: 1;
		PATTERN: 2;
	};
	GRID_TYPES: {
		GRIDLESS: 0;
		HEXEVENQ: 5;
		HEXEVENR: 3;
		HEXODDQ: 4;
		HEXODDR: 2;
		SQUARE: 1;
	};
	TOKEN_DISPLAY_MODES: {
		ALWAYS: 50;
		CONTROL: 10;
		HOVER: 30;
		NONE: 0;
		OWNER: 40;
		OWNER_HOVER: 20;
	};
}

export interface CombatFactory {
	new (...args: unknown[]): CombatLike;
	prototype: CombatLike;
}

export interface FoundryRoll {
	evaluate(): Promise<void>;
	toMessage(options: { speaker?: { alias?: string }; flavor?: string }): Promise<void>;
	total: number;
	terms: Array<{ results?: Array<{ result: number }> }>;
	formula: string;
}

export interface FoundryRollFactory {
	create(formula: string): Promise<FoundryRoll>;
}

export interface FoundryChatMessage {
	create(data: { content: string; speaker?: { alias?: string } }, options?: { messageMode?: string }): Promise<unknown>;
}

/** Who sends a message. The alias is the name of the selected token, or else of the user's character or the user. */
export interface ChatSpeaker {
	alias: string;
}

export interface ChatCommand {
	rgx: RegExp;
	/** Matches the text of the message, instead of its HTML. */
	isRoll?: boolean;
	/** Returns false to not post the command itself. Foundry shows any error to the user, and keeps what they typed. */
	fn: (command: string, match: RegExpMatchArray, chatData: { speaker: ChatSpeaker }) => Promise<false | void>;
}

export interface StatusEffectLike {
	id: string;
	name: string;
	img?: string;
	description?: string;
}

export interface ActorFactory {
	create(data: Record<string, unknown>, options?: Record<string, unknown>): Promise<ActorLike>;
}

export interface SceneFactory {
	create(data: Record<string, unknown>, options?: Record<string, unknown>): Promise<SceneLike>;
}

/** Describes the `system` data of a document. */
export interface TypeDataModelFactory {
	new (...args: unknown[]): object;
}

export interface DataFieldFactory<T> {
	new (options: T): object;
}

export interface NumberFieldOptions {
	required: boolean;
	nullable: boolean;
	integer: boolean;
	initial: number;
}

export interface FoundryConfig {
	Actor: { dataModels: Record<string, TypeDataModelFactory> };
	statusEffects: Record<string, StatusEffectLike>;
}

export interface TokenFactory {
	prototype: TokenLike;
}

// Core Foundry global types for type-safe access
interface FoundryGlobals {
	game: GameLike;
	ui: UILike;
	Hooks: HooksLike;
	Actor: ActorFactory;
	Scene: SceneFactory;
	CONST: FoundryConstants;
	Combat: CombatFactory;
	Roll: FoundryRollFactory;
	ChatMessage: FoundryChatMessage;
	/** Makes an update replace an object, instead of merging it with the current one. */
	_replace: <T extends object>(value: T) => T;
	foundry: {
		abstract: {
			TypeDataModel: TypeDataModelFactory;
		};
		data: {
			fields: {
				NumberField: DataFieldFactory<NumberFieldOptions>;
				SchemaField: DataFieldFactory<Record<string, object>>;
			};
		};
		documents: {
			collections: {
				Actors: { contents: ActorLike[] };
			};
		};
		applications: {
			api: {
				ApplicationV2: ApplicationV2Factory;
			};
			apps: {
				DocumentSheetConfig: DocumentSheetConfigLike;
			};
			sheets: {
				ActorSheet: ActorSheetV2Factory;
			};
			sidebar: {
				tabs: {
					ChatLog: { CHAT_COMMANDS: Record<string, ChatCommand> };
				};
			};
			/** The windows that are open, by id. */
			instances: Map<string, ApplicationV2Instance>;
		};
		canvas: {
			placeables: {
				Token: TokenFactory;
			};
		};
	};
	CONFIG: FoundryConfig;
}

export const Foundry = globalThis as unknown as FoundryGlobals;

export function getActorById(id: string): ActorLike | undefined {
	return Foundry.game.actors.get(id);
}

export function getDocumentSheetConfig(): DocumentSheetConfigLike {
	return Foundry.foundry.applications.apps.DocumentSheetConfig;
}

export function getTokenObjectFactory(): TokenFactory {
	return Foundry.foundry.canvas.placeables.Token;
}

export function showNotification(type: 'info' | 'warn' | 'error', message: string): void {
	Foundry.ui.notifications[type]?.(message);
}
