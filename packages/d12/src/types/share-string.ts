/** Encodes any text as base64, so that it can be safely copied and pasted. */
export const ShareString = {
	encode(value: string): string {
		const bytes = new TextEncoder().encode(value);
		const bin = Array.from(bytes, byte => String.fromCodePoint(byte)).join('');
		return btoa(bin);
	},

	decode(shareString: string): string {
		const bin = atob(shareString);
		const bytes = Uint8Array.from(bin, char => char.codePointAt(0)!);
		return new TextDecoder().decode(bytes);
	},
};
