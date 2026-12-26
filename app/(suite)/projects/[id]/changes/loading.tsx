import { PanelLoading } from '@/components/ui/Loading';

// The Changes page's frame while the route loads: the same wait the page shows while its first page of changes loads.
export default function ChangesLoading() {
  return <div style={{ maxWidth: 760, margin: '0 auto', padding: '24px 20px 48px' }}><PanelLoading label="Loading the changes" /></div>;
}
