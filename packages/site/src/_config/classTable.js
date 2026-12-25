import { wikiPath } from '@shattered-wilds/d12';

const wikiLink = ({ text, slug }) => `<a href="${wikiPath(slug)}">${text}</a>`;

/**
 * Renders the Role x Flavor matrix of classes for a given realm (Warrior, Caster, or Mystic).
 */
export const renderClassTable = ({ flavors, rows }) => {
	const renderCell = classes => `<td>${classes.map(wikiLink).join(', ')}</td>`;
	const renderRow = ({ role, primaryAttribute, cells }) => {
		return `<tr><td>${wikiLink(role)} (${wikiLink(primaryAttribute)})</td>${cells.map(renderCell).join('')}</tr>`;
	};

	const headers = flavors.map(flavor => `<th>${wikiLink(flavor)}</th>`).join('');
	const head = `<thead><tr><th>Role / Flavor</th>${headers}</tr></thead>`;
	return `<table>${head}<tbody>${rows.map(renderRow).join('')}</tbody></table>`;
};
