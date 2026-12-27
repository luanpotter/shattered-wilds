import React from 'react';
import { FaExclamationTriangle } from 'react-icons/fa';

interface TabItem<T extends string> {
	key: T;
	label: string;
	icon?: React.ComponentType<{ size?: number }>;
	warning?: string | undefined;
}

interface TabsProps<T extends string> {
	tabs: ReadonlyArray<TabItem<T>>;
	activeKey: T;
	onChange: (key: T) => void;
	iconSize?: number;
	/** Shows the labels as tooltips instead, for when there are too many tabs to fit. */
	iconsOnly?: boolean;
}

export function Tabs<T extends string>({ tabs, activeKey, onChange, iconSize = 14, iconsOnly = false }: TabsProps<T>) {
	return (
		<div
			style={{
				display: 'flex',
				justifyContent: iconsOnly ? 'center' : 'flex-start',
				borderBottom: '1px solid var(--text)',
				marginBottom: '8px',
				gap: '2px',
			}}
		>
			{tabs.map(tab => {
				const Icon = tab.icon;
				const isActive = tab.key === activeKey;
				return (
					<button
						key={tab.key}
						title={tab.label}
						aria-label={tab.label}
						onClick={() => onChange(tab.key)}
						style={{
							display: 'flex',
							alignItems: 'center',
							gap: '4px',
							padding: '8px 12px',
							border: 'none',
							borderRadius: 0,
							borderBottom: isActive ? '2px solid var(--text)' : '2px solid transparent',
							backgroundColor: isActive ? 'var(--background-alt)' : 'transparent',
							color: 'var(--text)',
							cursor: 'pointer',
							fontSize: '0.9em',
							fontWeight: isActive ? 'bold' : 'normal',
						}}
					>
						{Icon ? <Icon size={iconSize} /> : null}
						{!iconsOnly && tab.label}
						{tab.warning && <FaExclamationTriangle size={10} color='var(--warning-color)' title={tab.warning} />}
					</button>
				);
			})}
		</div>
	);
}
