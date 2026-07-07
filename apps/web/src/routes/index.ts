import type { RouteObject } from 'react-router';
import { RootLayout } from '../components/RootLayout';
import { withRole } from '../components/RoleRoute';
import { HomePage } from './HomePage';
import { RegisterPage } from './RegisterPage';
import { LoginPage } from './LoginPage';
import { OnboardingPage, onboardingLoader } from './OnboardingPage';
import { SafetyPage } from './SafetyPage';
import { TherapistsPage, therapistsLoader } from './TherapistsPage';
import { TherapistProfilePage, therapistProfileLoader } from './TherapistProfilePage';
import { MatchesPage } from './MatchesPage';
import { BookingPage } from './BookingPage';
import { SessionsPage } from './SessionsPage';
import { MessagesPage } from './MessagesPage';
import { ConversationPage } from './ConversationPage';
import { ClientsPage } from './ClientsPage';
import { ClientDetailPage } from './ClientDetailPage';
import { AvailabilityPage } from './AvailabilityPage';
import { ToolsHubPage } from './ToolsHubPage';
import { MoodPage } from './MoodPage';
import { JournalPage } from './JournalPage';
import { ExercisesPage, exercisesLoader } from './ExercisesPage';
import { ExercisePlayerPage, exerciseLoader } from './ExercisePlayerPage';
import { AssignmentsPage } from './AssignmentsPage';
import { CareGoalsPage } from './CareGoalsPage';
import { AdminMatchesPage } from './AdminMatchesPage';
import { AdminTherapistsPage } from './AdminTherapistsPage';
import { MyProfilePage } from './MyProfilePage';
import { AdminMatchDetailPage } from './AdminMatchDetailPage';
import { ItemsPage, itemsLoader } from './ItemsPage';
import { ItemDetailPage, itemDetailLoader } from './ItemDetailPage';
import { AccountPage } from './AccountPage';

export const routes: RouteObject[] = [
  {
    id: 'root',
    path: '/',
    Component: RootLayout,
    children: [
      { index: true, Component: HomePage },
      { path: 'register', Component: RegisterPage },
      { path: 'login', Component: LoginPage },
      // Member-only flows
      {
        path: 'onboarding',
        Component: withRole(OnboardingPage, ['MEMBER']),
        loader: onboardingLoader,
      },
      { path: 'matches', Component: withRole(MatchesPage, ['MEMBER']) },
      { path: 'sessions', Component: withRole(SessionsPage, ['MEMBER']) },
      { path: 'tools', Component: withRole(ToolsHubPage, ['MEMBER']) },
      { path: 'tools/mood', Component: withRole(MoodPage, ['MEMBER']) },
      { path: 'tools/journal', Component: withRole(JournalPage, ['MEMBER']) },
      { path: 'therapists/:slug/book', Component: withRole(BookingPage, ['MEMBER']) },
      // Admin-only
      { path: 'admin/therapists', Component: withRole(AdminTherapistsPage, ['SUPER_ADMIN']) },
      { path: 'admin/matches', Component: withRole(AdminMatchesPage, ['SUPER_ADMIN']) },
      { path: 'admin/matches/:id', Component: withRole(AdminMatchDetailPage, ['SUPER_ADMIN']) },
      // Therapist-only
      { path: 'clients', Component: withRole(ClientsPage, ['THERAPIST']) },
      { path: 'clients/:memberId', Component: withRole(ClientDetailPage, ['THERAPIST']) },
      { path: 'availability', Component: withRole(AvailabilityPage, ['THERAPIST']) },
      { path: 'profile', Component: withRole(MyProfilePage, ['THERAPIST']) },
      // Shared by members + therapists
      {
        path: 'account',
        Component: withRole(AccountPage, ['MEMBER', 'THERAPIST', 'SUPER_ADMIN', 'EDITOR']),
      },
      { path: 'messages', Component: withRole(MessagesPage, ['MEMBER', 'THERAPIST']) },
      { path: 'messages/:id', Component: withRole(ConversationPage, ['MEMBER', 'THERAPIST']) },
      { path: 'tools/assigned', Component: withRole(AssignmentsPage, ['MEMBER', 'THERAPIST']) },
      { path: 'tools/goals', Component: withRole(CareGoalsPage, ['MEMBER', 'THERAPIST']) },
      // Public (browse without an account)
      { path: 'tools/exercises', Component: ExercisesPage, loader: exercisesLoader },
      { path: 'tools/exercises/:slug', Component: ExercisePlayerPage, loader: exerciseLoader },
      { path: 'therapists', Component: TherapistsPage, loader: therapistsLoader },
      { path: 'therapists/:slug', Component: TherapistProfilePage, loader: therapistProfileLoader },
      { path: 'safety', Component: SafetyPage },
      // Example content resource from the template (kept as a reference).
      { path: 'items', Component: ItemsPage, loader: itemsLoader },
      { path: 'items/:slug', Component: ItemDetailPage, loader: itemDetailLoader },
    ],
  },
];
