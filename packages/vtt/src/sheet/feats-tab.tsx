import { FeatOrSlot, FeatsSection } from '@shattered-wilds/d12';

import { RichText } from '../helpers/rich-text-view.js';
import { useSheet } from './sheet-state.js';

export const FeatsTab = () => {
	const { isEmpty, warnings, featsOrSlotsByLevel } = FeatsSection.create(useSheet().characterSheet);
	if (isEmpty) {
		return <p className='tab-empty'>No feats assigned yet.</p>;
	}

	return (
		<>
			{warnings.length > 0 && (
				<div className='feats-warnings'>
					<i className='fas fa-exclamation-triangle'></i>
					<span>{warnings.length} warnings</span>
				</div>
			)}
			<div className='feats-content'>
				{featsOrSlotsByLevel.map(({ level, featsOrSlots }) => (
					<div key={level} className='feat-level'>
						<h3 className='feat-level-title'>Level {level}</h3>
						<div className='feats-grid'>
							{featsOrSlots.map((featOrSlot, index) => (
								<FeatBox key={index} featOrSlot={featOrSlot} />
							))}
						</div>
					</div>
				))}
			</div>
		</>
	);
};

const FeatBox = ({ featOrSlot }: { featOrSlot: FeatOrSlot }) => {
	const { info, warning, isEmpty } = featOrSlot;
	return (
		<div className={`feat-box ${warning ? 'warning' : ''} ${isEmpty ? 'empty' : ''}`}>
			<div className='feat-header'>
				<span className='feat-name'>{getName(featOrSlot)}</span>
				{warning && <i className='fas fa-exclamation-triangle feat-warning-icon' title={warning}></i>}
			</div>
			{info && <RichText className='feat-description' text={info.description} />}
		</div>
	);
};

const getName = ({ info, slot }: FeatOrSlot): string => {
	if (info) return info.name;
	return slot ? `Empty ${slot.name}` : 'Unknown Feat';
};
