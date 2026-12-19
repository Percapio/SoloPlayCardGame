// Finds an element that index.html must hold.
// raises: Error when it is missing or of another kind, which only a mistake in the page can cause
export function elementOf<E extends HTMLElement>(id: string, kind: new () => E): E {
  const element = document.getElementById(id);
  if (!(element instanceof kind)) throw new Error(`The page has no ${kind.name} called ${id}`);
  return element;
}
