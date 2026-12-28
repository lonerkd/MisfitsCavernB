import { redirect } from 'next/navigation';

// A support case moved to /help/<id>; old notification links land there.
export default async function OldCaseAddress({ params }: { params: Promise<{ id: string }> }): Promise<never> {
  const { id } = await params;
  redirect(`/help/${encodeURIComponent(id)}`);
}
