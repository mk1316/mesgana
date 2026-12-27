interface StackRoute {
  key: string;
  name: string;
  params?: object;
}

/** The first value of a link parameter: "?hymn=1&hymn=2" arrives as a list. */
export function firstParam(value: string | string[] | undefined): string {
  return (Array.isArray(value) ? value[0] : value) ?? '';
}

/** The hymn number a link asks for, or nothing when it isn't a number. */
export function hymnNumberParam(value: string | string[] | undefined): string {
  const number = firstParam(value).trim();
  return /^\d{1,3}$/.test(number) ? number : '';
}

/**
 * The routes to go home with: the hymn list and nothing else, so Back can't return to a
 * hidden hymn. An open list keeps its key, and with it its search and subject.
 */
export function homeRoutes(routes: StackRoute[], params?: object) {
  const home = routes.findLast((route) => route.name === 'index');
  if (!home) return [{ name: 'index', params }];
  return [params ? { key: home.key, name: home.name, params } : home];
}

/** True while a hymn page is in front, or only its own full-screen singing page covers it. */
export function isHymnInUse(routes: StackRoute[], routeKey: string, hymnId: string): boolean {
  const position = routes.findIndex((route) => route.key === routeKey);
  if (position === -1) return false;
  const [cover, ...others] = routes.slice(position + 1);
  if (!cover) return true;
  const { id } = (cover.params ?? {}) as { id?: string | string[] };
  return others.length === 0 && cover.name === 'sing/[id]' && firstParam(id) === hymnId;
}
