// @vitest-environment happy-dom
import { act, type ComponentProps, useState } from 'react';
import { describe, expect, it, vi } from 'vitest';

import { FormTesting } from '../modals/form-testing.js';
import { OptionalNumberInput } from './number-input.js';

vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);

type InputProps = Partial<ComponentProps<typeof OptionalNumberInput>>;

const renderInput = async (props: InputProps = {}) => {
	const onChange = vi.fn();
	const Parent = () => {
		const [value, setValue] = useState(props.value);
		onChange.mockImplementation(setValue);
		return <OptionalNumberInput {...props} value={value} onChange={onChange} />;
	};
	const element = await FormTesting.render(<Parent />);
	const input = element.querySelector('input')!;

	const press = (key: string) => {
		return act(async () => input.dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true })));
	};
	const leave = () => act(async () => input.dispatchEvent(new FocusEvent('focusout', { bubbles: true })));
	return { input, onChange, press, leave, type: (text: string) => FormTesting.fill(input, text) };
};

describe('OptionalNumberInput', () => {
	it.each([
		['+2', 2],
		['-3', -3],
		['15', 15],
		['', undefined],
	])('accepts "%s"', async (text, expected) => {
		const { input, onChange, type } = await renderInput({ value: 1 });
		await type(text);
		expect(onChange).toHaveBeenLastCalledWith(expected);
		expect(input.value).toBe(text);
	});

	it.each(['abc', '1.5', '1e3', '2+', '--1', '11', '-1'])('does not let "%s" be typed', async text => {
		const { input, onChange, type } = await renderInput({ value: 5, min: 0, max: 10 });
		await type(text);
		expect(onChange).not.toHaveBeenCalled();
		expect(input.value).toBe('5');
	});

	it('is not valid with only a sign, and goes back to the last value when left', async () => {
		const { input, onChange, type, leave } = await renderInput({ value: 5 });
		await type('+');
		expect(input.value).toBe('+');
		expect(input.checkValidity()).toBe(false);

		await leave();
		expect(input.value).toBe('5');
		expect(input.checkValidity()).toBe(true);
		expect(onChange).not.toHaveBeenCalled();
	});

	it('can be erased to type another number, even if it is required', async () => {
		const { input, onChange, type, leave } = await renderInput({ value: 5, required: true });
		await type('');
		expect(input.value).toBe('');
		expect(onChange).not.toHaveBeenCalled();

		await leave();
		expect(input.value).toBe('5');
	});

	it('changes with the arrow keys, within the limits', async () => {
		const { input, press } = await renderInput({ value: 9, max: 10 });
		await press('ArrowUp');
		await press('ArrowUp');
		expect(input.value).toBe('10');
		await press('ArrowDown');
		expect(input.value).toBe('9');
	});
});
