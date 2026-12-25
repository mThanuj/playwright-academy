import type { RouteObject } from 'react-router';
import { assessmentRoutes } from './assessment/routes.tsx';
import { lessonRoutes } from './lesson/routes.tsx';

export const extraRoutes: RouteObject[] = [...lessonRoutes, ...assessmentRoutes];
