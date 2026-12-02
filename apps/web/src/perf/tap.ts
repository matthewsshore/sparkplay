/**
 * What a tap was, for speed reports: only the form's fixed fields (which step, which card), never
 * what the kid typed or said.
 */
const FIELDS = ['action', 'op', 'kind', 'step', 'card', 'count'] as const;

interface Field {
  name: string;
  value: string;
  type?: string;
}

export function tapName(
  fields: Iterable<Field>,
  submitter?: { name: string; value: string } | null,
  testId?: string | null,
): string {
  const values = new Map<string, string>();
  for (const f of fields)
    if (
      (FIELDS as readonly string[]).includes(f.name) &&
      f.type === 'hidden' &&
      !values.has(f.name)
    )
      values.set(f.name, f.value);
  if (submitter && (FIELDS as readonly string[]).includes(submitter.name))
    values.set(submitter.name, submitter.value);
  const parts = FIELDS.flatMap((name) => {
    const v = values
      .get(name)
      ?.replace(/[^\w-]/g, '')
      .slice(0, 30);
    return v ? [v] : [];
  });
  if (testId) parts.unshift(testId.replace(/[^\w-]/g, '').slice(0, 30));
  return parts.join(':').slice(0, 100) || 'form';
}
