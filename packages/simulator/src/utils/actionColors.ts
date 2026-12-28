import { ActionType } from '@shattered-wilds/d12';

export const ACTION_TYPE_COLORS: Record<ActionType, string> = {
	[ActionType.Movement]: '#0daa15ff',
	[ActionType.Attack]: '#c62828ff',
	[ActionType.Defense]: '#2e7d32ff',
	[ActionType.Support]: '#217be2ff',
	[ActionType.Heroic]: '#9436e7ff',
	[ActionType.Meta]: '#c01587ff',
};
