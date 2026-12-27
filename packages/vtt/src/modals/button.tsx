import type { ComponentProps } from 'react';

interface ButtonProps extends Omit<ComponentProps<'button'>, 'className'> {
	/** At most one primary button per modal: what it is there to do. */
	variant?: 'primary' | 'danger';
	/** From Font Awesome. If there is no text next to it, `aria-label` is needed. */
	icon?: string;
}

export const Button = ({ variant, icon, children, ...buttonProps }: ButtonProps) => (
	<button type='button' {...buttonProps} className={variant ? `sw-button sw-button--${variant}` : 'sw-button'}>
		{icon && <i className={`fas ${icon}`}></i>}
		{children}
	</button>
);
