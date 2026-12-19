import { ProjectHubSkeleton } from '@/components/projects/hub/ProjectHubSkeleton';

// The hub's frame while the route loads — the same composed shape the page
// itself shows while its data loads, so there is no second, different wait.
export default function ProjectLoading() {
  return <ProjectHubSkeleton />;
}
