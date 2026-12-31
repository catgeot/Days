import React from 'react';
import { ChevronDown, Compass } from 'lucide-react';
import SpotThumbnailCard from './SpotThumbnailCard';
import HorizontalDragScrollRow from '../../../../components/common/HorizontalDragScrollRow.jsx';

const AccordionGroup = ({ group, onSelectSpot, isExpanded, onToggle }) => {
  const Icon = group.icon || Compass;
  return (
    <div className="bg-white/[0.03] rounded-2xl border border-white/[0.08] overflow-hidden transition-all duration-300">
      <button
        onClick={onToggle}
        className="w-full flex items-center justify-between p-4 hover:bg-white/[0.06] transition-colors"
      >
        <div className="flex items-center gap-3">
          <Icon size={20} className={isExpanded ? 'text-blue-400' : 'text-gray-400'} />
          <h2 className="text-lg font-bold text-white">{group.label}</h2>
          <span className="px-2.5 py-1 bg-black/40 rounded-full text-xs font-bold text-gray-400 border border-white/10">
            {group.spots.length}
          </span>
        </div>
        <ChevronDown className={`text-gray-500 transition-transform duration-300 ${isExpanded ? 'rotate-180 text-blue-400' : ''}`} />
      </button>

      {/* 모바일 가로 스크롤 사진 카드 */}
      <div
        className={`transition-all duration-500 ease-in-out ${isExpanded ? 'max-h-[5000px] opacity-100' : 'max-h-0 opacity-0'}`}
      >
        <div className="pt-3 pb-5 border-t border-white/5">
          <HorizontalDragScrollRow className="flex overflow-x-auto gap-3 snap-x custom-scrollbar px-3 pb-2">
            {group.spots.map(spot => (
              <SpotThumbnailCard key={spot.id} spot={spot} onClick={onSelectSpot} isGrid={false} />
            ))}
          </HorizontalDragScrollRow>
        </div>
      </div>
    </div>
  );
};

export default AccordionGroup;
