// Tells the Foundry types about what this module adds, and about hooks that they are missing
import 'fvtt-types/configuration';

declare module 'fvtt-types/configuration' {
	interface FlagConfig {
		Drawing: { hexagons?: { isHexagonsDrawing?: boolean } };
	}

	interface SettingConfig {
		'hexagons.lineColor': string;
		'hexagons.fillColor': string;
		'hexagons.lineWidth': number;
	}

	namespace Hooks {
		interface HookConfig {
			getSceneControlButtons: (controls: Record<string, foundry.applications.ui.SceneControls.Control>) => void;
		}
	}
}
