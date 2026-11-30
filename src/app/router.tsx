import { createBrowserRouter, type RouteObject } from 'react-router';
import { LookupPage } from '../features/lookup/LookupPage';
import { TrackingPage } from '../features/tracking/TrackingPage';
import { NotFoundPage } from './NotFoundPage';

export const routes: RouteObject[] = [
  { path: '/', element: <LookupPage /> },
  { path: '/track/:code', element: <TrackingPage /> },
  { path: '*', element: <NotFoundPage /> },
];

export function createAppRouter() {
  return createBrowserRouter(routes);
}
