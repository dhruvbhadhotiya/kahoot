import { describe, expect, it, vi } from 'vitest';
import { applyServerFieldErrors } from './formErrors.js';

describe('applyServerFieldErrors', () => {
  it('returns false when the error has no field details', () => {
    const setError = vi.fn();
    expect(applyServerFieldErrors(null, setError)).toBe(false);
    expect(applyServerFieldErrors({}, setError)).toBe(false);
    expect(applyServerFieldErrors({ details: [] }, setError)).toBe(false);
    expect(setError).not.toHaveBeenCalled();
  });

  it('maps each field detail onto setError', () => {
    const setError = vi.fn();
    const applied = applyServerFieldErrors(
      {
        details: [
          { field: 'email', message: 'Email is taken' },
          { field: 'password', message: 'Too short' },
        ],
      },
      setError,
    );
    expect(applied).toBe(true);
    expect(setError).toHaveBeenCalledTimes(2);
    expect(setError).toHaveBeenNthCalledWith(1, 'email', {
      type: 'server',
      message: 'Email is taken',
    });
    expect(setError).toHaveBeenNthCalledWith(2, 'password', {
      type: 'server',
      message: 'Too short',
    });
  });

  it('ignores details without a field and reports whether anything applied', () => {
    const setError = vi.fn();
    expect(
      applyServerFieldErrors({ details: [{ message: 'General failure' }] }, setError),
    ).toBe(false);
    expect(setError).not.toHaveBeenCalled();

    expect(
      applyServerFieldErrors(
        { details: [{ message: 'No field' }, { field: 'title', message: 'Bad title' }] },
        setError,
      ),
    ).toBe(true);
    expect(setError).toHaveBeenCalledTimes(1);
  });
});
