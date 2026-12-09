/** Map server validation details onto react-hook-form fields. */
export function applyServerFieldErrors(error, setError) {
  if (!error?.details?.length) return false;
  let applied = false;
  error.details.forEach((detail) => {
    if (detail?.field) {
      setError(detail.field, { type: 'server', message: detail.message });
      applied = true;
    }
  });
  return applied;
}
