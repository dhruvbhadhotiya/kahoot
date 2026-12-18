import { createRef } from 'react';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import Button from './Button.jsx';

describe('Button', () => {
  it('renders a native button, forwards refs and handles clicks', async () => {
    const user = userEvent.setup();
    const onClick = vi.fn();
    const ref = createRef();
    render(
      <Button ref={ref} onClick={onClick} variant="danger" size="lg">
        Remove
      </Button>,
    );

    const button = screen.getByRole('button', { name: 'Remove' });
    expect(button).toHaveAttribute('type', 'button');
    expect(button).toBeEnabled();
    expect(button.className).toMatch(/bg-answer-red/);
    expect(ref.current).toBe(button);

    await user.click(button);
    expect(onClick).toHaveBeenCalledTimes(1);
  });

  it('disables the button and shows a spinner while loading', () => {
    const { container } = render(
      <Button loading onClick={vi.fn()}>
        Saving
      </Button>,
    );
    const button = screen.getByRole('button', { name: 'Saving' });
    expect(button).toBeDisabled();
    const spinner = container.querySelector('svg');
    expect(spinner).not.toBeNull();
    expect(spinner).toHaveAttribute('aria-hidden', 'true');
  });

  it('renders a non-button element with aria-disabled instead of native disabled', () => {
    render(
      <Button as="a" href="/login" disabled>
        Go to login
      </Button>,
    );
    const link = screen.getByRole('link', { name: 'Go to login' });
    expect(link).toHaveAttribute('href', '/login');
    expect(link).toHaveAttribute('aria-disabled', 'true');
    expect(link).not.toHaveAttribute('disabled');
  });
});
