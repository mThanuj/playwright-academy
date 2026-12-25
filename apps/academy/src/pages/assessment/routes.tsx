import type { RouteObject } from 'react-router';
import { ReferenceListPage } from '../reference/ReferenceListPage.tsx';
import { ReferencePageView } from '../reference/ReferencePageView.tsx';
import { ResultsPage } from '../results/ResultsPage.tsx';
import { SubmissionReportPage } from '../results/SubmissionReportPage.tsx';
import { AssessmentAttemptPage } from './AssessmentAttemptPage.tsx';
import { AssessmentPage } from './AssessmentPage.tsx';

export const assessmentRoutes: RouteObject[] = [
  { path: 'assessments/:assessmentId', element: <AssessmentPage /> },
  { path: 'results', element: <ResultsPage /> },
  { path: 'results/:submissionId', element: <SubmissionReportPage /> },
  { path: 'results/assessments/:attemptId', element: <AssessmentAttemptPage /> },
  { path: 'reference', element: <ReferenceListPage /> },
  { path: 'reference/:slug', element: <ReferencePageView /> },
];
