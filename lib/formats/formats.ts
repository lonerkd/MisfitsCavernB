'use client';

// The suite's list of project formats (public.project_formats): what a
// project is, what its phases are called and which it skips. Reference data —
// read by everyone, extended by admins — so it's fetched once per page load
// and shared.

import { useEffect, useState } from 'react';
import { supabase } from '@/lib/supabase/client';
import { type ProjectFormat, toProjectFormat } from './core';

export * from './core';

let cache: Promise<ProjectFormat[]> | null = null;

export function loadFormats(force = false): Promise<ProjectFormat[]> {
  if (!cache || force) {
    cache = (async () => {
      const cols = 'name, blurb, icon, script_format, phase_labels, skip_phases, skip_milestones, approval_gates, phased, position';
      let res = await supabase.from('project_formats').select(`${cols}, kinds, layers, tools, words, stages, required_roles`).order('position');
      // A server that has not got the newer columns yet (the app deployed before the migration was applied) is read without them.
      const missing = (e: { code?: string; message: string } | null) => !!e && (e.code === '42703' || /column .*(kinds|layers|tools|words|stages|required_roles).* does not exist/i.test(e.message));
      if (missing(res.error)) res = (await supabase.from('project_formats').select(`${cols}, kinds, layers, tools, words, stages`).order('position')) as unknown as typeof res;
      if (missing(res.error)) res = (await supabase.from('project_formats').select(`${cols}, kinds, layers, tools, words`).order('position')) as unknown as typeof res;
      if (missing(res.error)) res = (await supabase.from('project_formats').select(`${cols}, kinds`).order('position')) as unknown as typeof res;
      if (missing(res.error)) res = (await supabase.from('project_formats').select(cols).order('position')) as unknown as typeof res;
      const { data, error } = res;
      if (error) { cache = null; throw new Error(error.message || 'Could not load project formats'); }
      return data.map(toProjectFormat);
    })();
  }
  return cache;
}

export function useFormats(): { formats: ProjectFormat[]; loading: boolean } {
  const [formats, setFormats] = useState<ProjectFormat[]>([]);
  const [loading, setLoading] = useState(true);
  useEffect(() => {
    let alive = true;
    loadFormats().then((f) => { if (alive) setFormats(f); }).catch(() => {}).finally(() => { if (alive) setLoading(false); });
    return () => { alive = false; };
  }, []);
  return { formats, loading };
}
