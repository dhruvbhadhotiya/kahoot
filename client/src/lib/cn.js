/** Tiny class-name joiner — keeps JSX readable without adding a dependency. */
export const cn = (...values) => values.filter(Boolean).join(' ');
