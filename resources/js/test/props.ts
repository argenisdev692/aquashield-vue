/**
 * A generic SFC (`DataTableKit`) erases its prop types for `findComponent`, so
 * `props('page')` does not type-check. Read the value as `unknown` instead.
 */
export const propOf = (wrapper: { props: () => unknown }, name: string): unknown =>
    (wrapper.props() as Record<string, unknown>)[name];
