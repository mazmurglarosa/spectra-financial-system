import React from 'react';
import { BhumiPose } from '../../types/training';
import { BHUMI_POSE_ASSETS, BHUMI_POSE_LABELS } from '../../services/trainingService';

interface BhumiAvatarProps {
  pose: BhumiPose;
  size?: 'xs' | 'sm' | 'md' | 'lg';
  className?: string;
}

const SIZE_CLASSES: Record<NonNullable<BhumiAvatarProps['size']>, string> = {
  xs: 'w-11 h-11 rounded-lg',
  sm: 'w-14 h-14 rounded-xl',
  md: 'w-20 h-20 rounded-xl',
  lg: 'w-28 h-24 sm:w-36 sm:h-28 rounded-xl'
};

export const BhumiAvatar: React.FC<BhumiAvatarProps> = ({
  pose,
  size = 'md',
  className = ''
}) => {
  return (
    <div
      className={`overflow-hidden bg-[#eef2f6] border border-slate-200/90 shrink-0 flex items-center justify-center ${SIZE_CLASSES[size]} ${className}`}
    >
      <img
        src={BHUMI_POSE_ASSETS[pose]}
        alt={BHUMI_POSE_LABELS[pose]}
        className="w-full h-full object-contain select-none"
        draggable={false}
      />
    </div>
  );
};
