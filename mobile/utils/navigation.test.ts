import { expect, test } from 'bun:test';
import { CommonActions, StackRouter, type ParamListBase, type StackNavigationState } from '@react-navigation/routers';
import { firstParam, homeRoutes, hymnNumberParam, isHymnInUse } from './navigation';

const routeNames = ['index', 'hymn/[id]', 'sing/[id]', 'settings', 'feedback', '+not-found'];
const router = StackRouter({});
const options = { routeNames, routeParamList: {}, routeGetIdList: {} };

const stack = (...routes: [name: string, id?: string][]): StackNavigationState<ParamListBase> => ({
  stale: false,
  type: 'stack',
  key: 'stack',
  index: routes.length - 1,
  routeNames,
  preloadedRoutes: [],
  routes: routes.map(([name, id], i) => ({ key: `${name}-${i}`, name, params: id ? { id } : undefined })),
});

// What useGoHome sends, handled by the router the app really uses
const goHome = (state: ReturnType<typeof stack>, params?: object) =>
  router.getStateForAction(
    state,
    CommonActions.reset({ ...state, index: 0, routes: homeRoutes(state.routes, params) }),
    options
  )!;

test('home is always the only screen left', () => {
  for (const state of [
    stack(['hymn/[id]', '1']),
    stack(['hymn/[id]', '1'], ['hymn/[id]', '2']),
    stack(['index'], ['hymn/[id]', '1'], ['hymn/[id]', '2']),
    stack(['hymn/[id]', '1'], ['index'], ['hymn/[id]', '2']),
    stack(['hymn/[id]', '1'], ['+not-found']),
  ]) {
    const { routes, index } = goHome(state);
    expect(routes.map((route) => route.name)).toEqual(['index']);
    expect(routes[0].key).toBeTruthy();
    expect(index).toBe(0);
  }
});

test('an open home stays the same screen, also when a subject is asked for', () => {
  const state = stack(['index'], ['hymn/[id]', '1']);
  expect(goHome(state).routes[0]).toBe(state.routes[0]);
  const { key, params } = goHome(state, { subject: 'Praise' }).routes[0];
  expect(key).toBe(state.routes[0].key);
  expect(params).toEqual({ subject: 'Praise' });
  expect(goHome(stack(['hymn/[id]', '1']), { subject: 'Praise' }).routes[0].params).toEqual({ subject: 'Praise' });
});

test('a hymn is in use in front or under its own singing page only', () => {
  const inUse = (...routes: [string, string?][]) =>
    isHymnInUse(stack(['index'], ['hymn/[id]', '1'], ...routes).routes, 'hymn/[id]-1', '1');
  expect(inUse()).toBe(true);
  expect(inUse(['sing/[id]', '1'])).toBe(true);
  expect(inUse(['sing/[id]', '2'])).toBe(false);
  expect(inUse(['hymn/[id]', '2'])).toBe(false);
  expect(inUse(['sing/[id]', '1'], ['hymn/[id]', '2'])).toBe(false);
  expect(inUse(['feedback'])).toBe(false);
  expect(isHymnInUse(stack(['index']).routes, 'hymn/[id]-1', '1')).toBe(false);
});

test('repeated and invalid link parameters', () => {
  expect(firstParam(['lyrics', 'problem'])).toBe('lyrics');
  expect(firstParam([])).toBe('');
  expect(firstParam(undefined)).toBe('');
  expect(hymnNumberParam(['1', '2'])).toBe('1');
  expect(hymnNumberParam(' 65 ')).toBe('65');
  for (const value of [undefined, '', 'abc', '1234', '-1', '1.5']) expect(hymnNumberParam(value)).toBe('');
});
