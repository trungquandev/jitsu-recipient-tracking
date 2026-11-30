import { createBrowserRouter } from 'react-router';
import { LookupPage } from '../features/lookup/LookupPage';
import { TrackingPage } from '../features/tracking/TrackingPage';
import { NotFoundPage } from './NotFoundPage';

export function createAppRouter() {
  return createBrowserRouter([
    { path: '/', element: <LookupPage /> },
    { path: '/track/:code', element: <TrackingPage /> },
    { path: '*', element: <NotFoundPage /> },
  ]);
}
