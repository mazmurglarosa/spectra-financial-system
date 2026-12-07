import React, { useEffect, useState } from 'react';
import { useTraining } from '../../context/TrainingContext';

interface HighlightBox {
  top: number;
  left: number;
  width: number;
  height: number;
}

export const BhumiSpotlightOverlay: React.FC = () => {
  const { isTrainingAvailable, isPracticeActive, activeStep, isGuideMinimized } = useTraining();
  const [box, setBox] = useState<HighlightBox | null>(null);

  useEffect(() => {
    if (!isTrainingAvailable || !isPracticeActive || !activeStep?.targetSelector) {
      setBox(null);
      return;
    }

    const selector = activeStep.targetSelector;
    let cancelled = false;
    let hasScrolled = false;

    const measure = () => {
      if (cancelled) return;
      let el: HTMLElement | null = null;
      try {
        el = document.querySelector(selector) as HTMLElement | null;
      } catch {
        el = null;
      }

      if (!el) {
        setBox(null);
        return;
      }

      const rect = el.getBoundingClientRect();
      if (rect.width <= 0 || rect.height <= 0) {
        setBox(null);
        return;
      }

      if (!hasScrolled) {
        hasScrolled = true;
        try {
          el.scrollIntoView({ behavior: 'smooth', block: 'center', inline: 'nearest' });
        } catch {
          // Ignore scroll error
        }
      }

      setBox({
        top: rect.top,
        left: rect.left,
        width: rect.width,
        height: rect.height
      });
    };

    measure();
    const t1 = setTimeout(measure, 180);
    const t2 = setTimeout(measure, 650);
    const interval = setInterval(measure, 500);
    window.addEventListener('resize', measure);
    window.addEventListener('scroll', measure, true);

    return () => {
      cancelled = true;
      clearTimeout(t1);
      clearTimeout(t2);
      clearInterval(interval);
      window.removeEventListener('resize', measure);
      window.removeEventListener('scroll', measure, true);
    };
  }, [isTrainingAvailable, isPracticeActive, activeStep?.id, activeStep?.targetSelector]);

  if (!box || isGuideMinimized) return null;

  return (
    <div
      aria-hidden="true"
      className="fixed z-[55] pointer-events-none transition-all duration-200 rounded-xl"
      style={{
        top: Math.max(4, box.top - 5),
        left: Math.max(4, box.left - 5),
        width: box.width + 10,
        height: box.height + 10,
        border: '2.5px solid #0369A1',
        boxShadow: '0 0 0 4px rgba(3, 105, 161, 0.22)'
      }}
    >
      <div className="absolute -top-6 left-0 px-2 py-0.5 rounded bg-[#0369A1] text-white text-[10px] font-bold tracking-wide whitespace-nowrap shadow-xs">
        Target BHUMI
      </div>
    </div>
  );
};
