'use client';
// A meeting's Google Meet, on its card: make a link and keep it in the meeting's "Meet link" field, then join it, see who joined and
// post it to the project's Lounge channel (and through it to the channel's Discord webhook).
import React from 'react';
import { saveItem, type ProjectItem } from '@/lib/film/items';
import { meetLinkIn } from '@/lib/google/meet';
import { useToast } from '@/components/ui/Toast';
import { MeetLinkButton } from './MeetLinkButton';
import { MeetActions } from './MeetActions';

export function MeetingMeet({ item, userId }: { item: ProjectItem; userId: string | null }) {
  const { toast } = useToast();
  const link = meetLinkIn(typeof item.fields.meet === 'string' ? item.fields.meet : null);
  const when = [item.fields.date, item.fields.time].filter((v) => typeof v === 'string' && v).join(' ');
  if (link) return <MeetActions link={link} mine={!!userId && item.created_by === userId} projectId={item.project_id} postText={`${item.label}${when ? `, ${when}` : ''}. Join on Google Meet:`} />;
  return (
    <MeetLinkButton label="Add a Meet link" onLink={(made) => {
      void saveItem(item.id, { fields: { ...item.fields, meet: made } }).then((err) => { if (err) toast(`Could not save the Meet link: ${err}`, 'error'); });
    }} />
  );
}
