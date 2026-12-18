import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import TimerRing from './TimerRing.jsx';

const RADIUS = (104 - 9) / 2;
const CIRCUMFERENCE = 2 * Math.PI * RADIUS;

const getProgressCircle = (container) => container.querySelectorAll('circle')[1];

describe('TimerRing', () => {
  it('shows the remaining seconds and clamps the progress arc', () => {
    const { container, rerender } = render(<TimerRing progress={1} seconds={20} />);
    expect(screen.getByText('20')).toBeInTheDocument();
    expect(Number(getProgressCircle(container).getAttribute('stroke-dashoffset'))).toBeCloseTo(
      0,
      3,
    );

    rerender(<TimerRing progress={0.25} seconds={5} />);
    expect(Number(getProgressCircle(container).getAttribute('stroke-dashoffset'))).toBeCloseTo(
      CIRCUMFERENCE * 0.75,
      2,
    );

    rerender(<TimerRing progress={1.5} seconds={4} />);
    expect(Number(getProgressCircle(container).getAttribute('stroke-dashoffset'))).toBeCloseTo(
      0,
      3,
    );

    rerender(<TimerRing progress={-1} seconds={0} />);
    expect(Number(getProgressCircle(container).getAttribute('stroke-dashoffset'))).toBeCloseTo(
      CIRCUMFERENCE,
      2,
    );
  });

  it('changes color at the warning and danger thresholds', () => {
    const { container, rerender } = render(<TimerRing progress={0.5} seconds={11} />);
    expect(getProgressCircle(container).getAttribute('stroke')).toBe('#26890C');

    rerender(<TimerRing progress={0.5} seconds={10} />);
    expect(getProgressCircle(container).getAttribute('stroke')).toBe('#D89E00');

    rerender(<TimerRing progress={0.5} seconds={6} />);
    expect(getProgressCircle(container).getAttribute('stroke')).toBe('#D89E00');

    rerender(<TimerRing progress={0.5} seconds={5} />);
    expect(getProgressCircle(container).getAttribute('stroke')).toBe('#E21B3C');
  });

  it('respects a custom size and hides decorative content from assistive tech', () => {
    const { container } = render(<TimerRing progress={0.5} seconds={12} size={80} />);
    const wrapper = container.firstChild;
    expect(wrapper).toHaveAttribute('aria-hidden', 'true');
    const svg = container.querySelector('svg');
    expect(svg).toHaveAttribute('width', '80');
    expect(svg).toHaveAttribute('height', '80');
  });
});
