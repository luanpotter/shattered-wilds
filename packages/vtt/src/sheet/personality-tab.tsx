import type { TabProps } from './character-view.js';

const PERSONALITY_TRAITS = [
	{ key: 'calling', label: 'Calling', description: "Your character's motivation for reaching the Citadel" },
	{
		key: 'vice',
		label: 'Vice',
		description: 'An indulgence, temptation, or flaw your character has difficulty resisting',
	},
	{ key: 'aversion', label: 'Aversion', description: 'Something your character cannot bring themselves to do' },
	{ key: 'tenet', label: 'Tenet', description: 'Rules and edicts your character must always follow' },
	{ key: 'leanings', label: 'Leanings', description: "Personality traits that guide your character's behavior" },
];

export const PersonalityTab = ({ props }: TabProps) => {
	const traits = PERSONALITY_TRAITS.filter(({ key }) => props[key]?.trim());
	if (traits.length === 0) {
		return <p className='tab-empty'>No personality traits defined yet.</p>;
	}

	return (
		<div className='personality-traits'>
			{traits.map(({ key, label, description }) => (
				<div key={key} className='personality-trait'>
					<div className='trait-header'>
						<h4 className='trait-label'>{label}</h4>
						<span className='trait-description' title={description}>
							<i className='fas fa-info-circle'></i>
						</span>
					</div>
					<p className='trait-content'>{props[key]}</p>
				</div>
			))}
		</div>
	);
};
