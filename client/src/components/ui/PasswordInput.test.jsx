import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import PasswordInput from './PasswordInput.jsx';

describe('PasswordInput', () => {
  it('renders a password field with its label and toggles visibility', async () => {
    const user = userEvent.setup();
    render(<PasswordInput label="Password" name="password" required />);

    const input = screen.getByLabelText(/Password/);
    expect(input).toHaveAttribute('type', 'password');
    expect(input).toHaveAttribute('id', 'password');
    expect(screen.getByText('*')).toBeInTheDocument();

    const showButton = screen.getByRole('button', { name: 'Show password' });
    await user.click(showButton);
    expect(input).toHaveAttribute('type', 'text');
    expect(screen.getByRole('button', { name: 'Hide password' })).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Hide password' }));
    expect(input).toHaveAttribute('type', 'password');
  });

  it('shows an error with accessible attributes and hides the hint', () => {
    render(
      <PasswordInput
        label="Password"
        name="password"
        error="Password is too short"
        hint="Use at least 8 characters"
        id="pw"
      />,
    );
    const input = screen.getByLabelText('Password');
    expect(input).toHaveAttribute('id', 'pw');
    expect(input).toHaveAttribute('aria-invalid', 'true');
    expect(input).toHaveAttribute('aria-describedby', 'pw-error');
    expect(screen.getByRole('alert')).toHaveTextContent('Password is too short');
    expect(screen.queryByText('Use at least 8 characters')).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Show password' })).toHaveAttribute(
      'tabindex',
      '-1',
    );
  });

  it('shows the hint when there is no error', () => {
    render(
      <PasswordInput label="Password" name="password" hint="Use at least 8 characters" />,
    );
    expect(screen.getByText('Use at least 8 characters')).toBeInTheDocument();
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
    expect(screen.getByLabelText('Password')).toHaveAttribute('aria-invalid', 'false');
  });

  it('forwards extra props and refs to the input', () => {
    const ref = { current: null };
    render(
      <PasswordInput
        label="Password"
        name="password"
        placeholder="Enter password"
        autoComplete="new-password"
        ref={ref}
      />,
    );
    const input = screen.getByPlaceholderText('Enter password');
    expect(input).toHaveAttribute('autocomplete', 'new-password');
    expect(ref.current).toBe(input);
  });
});
