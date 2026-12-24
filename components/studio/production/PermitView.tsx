'use client';

import React from 'react';
import { PaperworkView } from './PaperworkView';

type CrewRow = { user_id: string; username: string; craft: string | null };

/**
 * Permits are paperwork (owner, 2026-12-05: Paperwork is their one home). This tool is Paperwork narrowed to permits: the places that
 * need one (from Locations' permit state), each permit's file and end date, and the entries of the old Permits list to copy in.
 */
export function PermitView({ crew, crewUnknown }: { crew: CrewRow[]; crewUnknown?: boolean }) {
  return <PaperworkView crew={crew} crewUnknown={crewUnknown} only="permit" />;
}
