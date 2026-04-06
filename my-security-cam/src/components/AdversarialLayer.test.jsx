/* eslint-env jest */
import { render } from '@testing-library/react';
import AdversarialLayer from './AdversarialLayer';

describe('AdversarialLayer', () => {
  test('renders canvas with correct props', () => {
    const { container } = render(
      <AdversarialLayer intensity={0.5} mode='fgsm' />,
    );
    const canvas = container.querySelector('canvas');
    expect(canvas).toBeInTheDocument();
    expect(canvas.width).toBe(640);
    expect(canvas.height).toBe(480);
  });

  test('applies correct styles based on mode', () => {
    const { container: patchContainer } = render(
      <AdversarialLayer intensity={0.5} mode='patch' />,
    );
    const patchCanvas = patchContainer.querySelector('canvas');
    expect(patchCanvas.style.mixBlendMode).toBe('normal');

    const { container: fgsmContainer } = render(
      <AdversarialLayer intensity={0.5} mode='fgsm' />,
    );
    const fgsmCanvas = fgsmContainer.querySelector('canvas');
    expect(fgsmCanvas.style.mixBlendMode).toBe('overlay');

    const { container: pgdContainer } = render(
      <AdversarialLayer intensity={0.5} mode='pgd' />,
    );
    const pgdCanvas = pgdContainer.querySelector('canvas');
    expect(pgdCanvas.style.mixBlendMode).toBe('overlay');

    const { container: cwContainer } = render(
      <AdversarialLayer intensity={0.5} mode='cw' />,
    );
    const cwCanvas = cwContainer.querySelector('canvas');
    expect(cwCanvas.style.mixBlendMode).toBe('overlay');
  });
});
