import { redirect } from 'next/navigation';

// Help moved to /help; old notification and bookmark links land there.
export default function OldHelpAddress(): never {
  redirect('/help');
}
