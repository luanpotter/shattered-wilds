import { slugify } from '@shattered-wilds/commons';
import { CLASS_DEFINITIONS, CLASS_FLAVORS, CLASS_REALMS, CLASS_ROLES } from '@shattered-wilds/d12';

const wikiLink = (page, display = page) => `<a href="/wiki/${slugify(page)}/">${display}</a>`;

/**
 * Renders the Role x Flavor matrix of classes for a given realm (Warrior, Caster, or Mystic).`
 */
export const renderClassTable = realm => {
	if (!(realm in CLASS_REALMS)) {
		throw new Error(`Unknown class realm: ${realm}`);
	}

	const isInRealm = def => def.realm === realm;
	const roles = Object.values(CLASS_ROLES).filter(isInRealm);
	const flavors = Object.values(CLASS_FLAVORS).filter(isInRealm);
	const classes = Object.values(CLASS_DEFINITIONS).filter(isInRealm);

	const renderCell = (role, flavor) => {
		const matches = classes.filter(def => def.role === role.name && def.flavor === flavor.name);
		return `<td>${matches.map(def => wikiLink(def.name)).join(', ')}</td>`;
	};
	const renderRow = role => {
		const title = `${wikiLink(`${role.name} ${realm}`, role.name)} (${wikiLink(role.primaryAttribute.name)})`;
		return `<tr><td>${title}</td>${flavors.map(flavor => renderCell(role, flavor)).join('')}</tr>`;
	};

	const headers = flavors.map(flavor => `<th>${wikiLink(`${flavor.name} ${realm}`, flavor.name)}</th>`).join('');
	const head = `<thead><tr><th>Role / Flavor</th>${headers}</tr></thead>`;
	return `<table>${head}<tbody>${roles.map(renderRow).join('')}</tbody></table>`;
};
