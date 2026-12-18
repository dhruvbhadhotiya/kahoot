import { describe, expect, it } from 'vitest';
import { loginFormSchema, registerFormSchema } from './schemas.js';

const messagesFor = (result) => {
  const byPath = {};
  for (const issue of result.error.issues) {
    const key = issue.path.join('.');
    if (!byPath[key]) byPath[key] = [];
    byPath[key].push(issue.message);
  }
  return byPath;
};

describe('loginFormSchema', () => {
  it('accepts valid credentials and trims email', () => {
    const result = loginFormSchema.safeParse({
      email: '  Host@Example.com ',
      password: 'secret',
    });
    expect(result.success).toBe(true);
    expect(result.data.email).toBe('Host@Example.com');
  });

  it('rejects missing or invalid email and empty password', () => {
    const empty = messagesFor(loginFormSchema.safeParse({ email: '', password: '' }));
    expect(empty.email).toContain('Email is required.');
    expect(empty.password).toContain('Password is required.');

    const invalid = messagesFor(
      loginFormSchema.safeParse({ email: 'not-an-email', password: 'x' }),
    );
    expect(invalid.email).toContain('Enter a valid email address.');
  });
});

describe('registerFormSchema', () => {
  const valid = {
    name: 'Ada Lovelace',
    email: 'ada@example.com',
    password: 'Password1',
    confirmPassword: 'Password1',
  };

  it('accepts a valid registration', () => {
    expect(registerFormSchema.safeParse(valid).success).toBe(true);
  });

  it('validates name and email boundaries', () => {
    const short = messagesFor(registerFormSchema.safeParse({ ...valid, name: ' A ' }));
    expect(short.name).toContain('Name must be at least 2 characters.');

    const long = messagesFor(registerFormSchema.safeParse({ ...valid, name: 'a'.repeat(61) }));
    expect(long.name).toContain('Name must be 60 characters or fewer.');

    const badEmail = messagesFor(registerFormSchema.safeParse({ ...valid, email: 'nope' }));
    expect(badEmail.email).toContain('Enter a valid email address.');
  });

  it('enforces password strength rules', () => {
    const short = messagesFor(registerFormSchema.safeParse({ ...valid, password: 'Ab1', confirmPassword: 'Ab1' }));
    expect(short.password).toContain('Password must be at least 8 characters.');

    const noNumber = messagesFor(
      registerFormSchema.safeParse({ ...valid, password: 'Password', confirmPassword: 'Password' }),
    );
    expect(noNumber.password).toContain('Include at least one number.');

    const noLetter = messagesFor(
      registerFormSchema.safeParse({ ...valid, password: '12345678', confirmPassword: '12345678' }),
    );
    expect(noLetter.password).toContain('Include at least one letter.');

    const tooLong = messagesFor(
      registerFormSchema.safeParse({
        ...valid,
        password: `a1${'x'.repeat(71)}`,
        confirmPassword: `a1${'x'.repeat(71)}`,
      }),
    );
    expect(tooLong.password).toContain('Password must be 72 characters or fewer.');
  });

  it('requires matching confirmation passwords', () => {
    const mismatch = messagesFor(
      registerFormSchema.safeParse({ ...valid, confirmPassword: 'Password2' }),
    );
    expect(mismatch.confirmPassword).toContain('Passwords do not match.');

    const missing = messagesFor(registerFormSchema.safeParse({ ...valid, confirmPassword: '' }));
    expect(missing.confirmPassword).toContain('Confirm your password.');
  });
});
