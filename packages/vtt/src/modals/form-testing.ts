import { act, type ReactNode } from 'react';
import { createRoot } from 'react-dom/client';

/** What tests need to use forms as a user would. */
export const FormTesting = {
	/** Forms are only submitted if they are in the document. */
	async render(node: ReactNode): Promise<HTMLElement> {
		const element = document.createElement('div');
		document.body.replaceChildren(element);
		await act(async () => createRoot(element).render(node));
		return element;
	},

	async click(element: Element): Promise<void> {
		await act(async () => (element as HTMLElement).click());
	},

	async fill(input: Element, value: string): Promise<void> {
		await act(async () => {
			// React overrides the setter of each input, to know when it is changed by code instead of by the user
			Object.getOwnPropertyDescriptor(Object.getPrototypeOf(input), 'value')!.set!.call(input, value);
			input.dispatchEvent(new Event(input.tagName === 'SELECT' ? 'change' : 'input', { bubbles: true }));
		});
	},
};
