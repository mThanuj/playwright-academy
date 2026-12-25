import type { RouteObject } from 'react-router';
import { LessonPage } from './LessonPage.tsx';

export const lessonRoutes: RouteObject[] = [{ path: 'lessons/:lessonId', element: <LessonPage /> }];
