/**
 * Ready-made characters and maps, shared by the apps.
 * This is not part of the main entry of the package, so that it is only loaded by those that use it.
 */

import { CharacterSheet } from '../types/character/character-sheet.js';
import { NamedMap } from '../types/map/game-map.js';
import { Aelric } from './characters/aelric.js';
import { Bikk } from './characters/bikk.js';
import { Cedric } from './characters/cedric.js';
import { Freya } from './characters/freya.js';
import { Hank } from './characters/hank.js';
import { Miriel } from './characters/miriel.js';
import { Revia } from './characters/revia.js';
import { Yornna } from './characters/yornna.js';
import { Zigog } from './characters/zigog.js';
import { IntoTheWoods } from './maps/into-the-woods.js';

export const PREDEFINED_CHARACTERS: CharacterSheet[] = [
	Revia,
	Zigog,
	Hank,
	Miriel,
	Yornna,
	Bikk,
	Aelric,
	Freya,
	Cedric,
];

export const PREDEFINED_MAPS: NamedMap[] = [IntoTheWoods];
