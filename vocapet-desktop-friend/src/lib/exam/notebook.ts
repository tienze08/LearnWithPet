/** Query string of a notebook request: only the filters that are set. */
export const notebookQuery = (filter: Record<string, string | undefined>) =>
  new URLSearchParams(
    Object.entries(filter).filter((e): e is [string, string] => !!e[1]),
  ).toString();
