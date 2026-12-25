/** Prepares a wiki entry for the templates, where missing values are `null`, and `undefined` is a mistake. */
export const toTemplateEntry = entry => nullMissing({ ...entry, metadata: entry.metadata.map(toTag) });

const toTag = ({ metadataClass, key, value }) => {
	return nullMissing({ metadataClass, key: toComponent(key), value: value && toComponent(value) });
};

const toComponent = ({ text, slug }) => nullMissing({ text, slug });

const nullMissing = fields => {
	return Object.fromEntries(Object.entries(fields).map(([name, value]) => [name, value ?? null]));
};
