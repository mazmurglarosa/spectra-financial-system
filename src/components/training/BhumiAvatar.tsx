import React from 'react';
import { BhumiAnimationState, BhumiMotionPreference, BhumiPose } from '../../types/training';
import { BhumiAnimatedMascot } from './BhumiAnimatedMascot';

interface BhumiAvatarProps {
  pose?: BhumiPose;
  animationState?: BhumiAnimationState;
  size?: 'xs' | 'sm' | 'md' | 'lg' | 'xl';
  motionPreference?: BhumiMotionPreference;
  targetDirectionDeg?: number | null;
  className?: string;
}

export const BhumiAvatar: React.FC<BhumiAvatarProps> = ({
  pose,
  animationState,
  size = 'md',
  motionPreference = 'active',
  targetDirectionDeg = null,
  className = ''
}) => {
  const inferredState: BhumiAnimationState =
    animationState ||
    (pose === 'celebration'
      ? 'CELEBRATION'
      : pose === 'thinking'
      ? 'THINKING'
      : pose === 'guiding'
      ? 'GUIDING'
      : 'IDLE');

  return (
    <BhumiAnimatedMascot
      animationState={inferredState}
      pose={pose}
      size={size}
      motionPreference={motionPreference}
      targetDirectionDeg={targetDirectionDeg}
      className={className}
    />
  );
};
