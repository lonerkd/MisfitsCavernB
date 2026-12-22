'use client';

// The map of a project (creative core F, BACKLOG 3.80): the Path drawn as a place, laid out from the same ProjectProgress the
// phase panel reads (./map). Stages are regions along one road, milestones the places in each, the tools a stage opens what you
// pick up there, and a pin says where the project stands. A region is chosen to see its places; the one the project is in opens
// first. It says nothing for a project with no stages, and it never counts days, streaks or what is "late".

import React, { useState } from 'react';
import { Check, MapPin, Minus } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { PlaceLink, TOOL_ICON, accentVars } from '@/components/progress/Bricks';
import type { Place, ProjectProgress } from '@/lib/os/progress';
import { pathMap, regionLine, type MapPack, type MapRegion } from './map';
import m from './map.module.css';

export function PathMap({ projectId, progress, pack, accent, onNavigate }: {
  projectId: string;
  progress: ProjectProgress;
  /** What the project's pack shows and calls its tools (creative core B); left out, every tool the stages open is shown. */
  pack?: MapPack | null;
  accent?: string | null;
  onNavigate?: (place: Place) => boolean;
}) {
  const model = pathMap(progress, pack);
  const [chosen, setChosen] = useState<number | null>(null);
  if (!model) return null;
  const open = model.regions[chosen ?? model.hereIndex] ?? model.regions[model.hereIndex];
  const hereRegion = model.regions[model.hereIndex];

  return (
    <section id="map" className={m.map} style={accentVars(accent)} aria-labelledby="map-title" data-testid="path-map">
      <div className={m.head}>
        <div className={m.eyebrow}>The map</div>
        <h2 id="map-title" className={m.title}>You are in {hereRegion.label}</h2>
        <p className={m.sub}>
          {model.here
            ? <>Next place: {model.here.label}{model.here.region !== model.hereIndex ? `, back in ${model.regions[model.here.region].label}` : ''}</>
            : 'Every place so far is reached.'}
        </p>
      </div>

      <ol className={m.road} aria-label="Stages of this project">
        {model.regions.map((r) => {
          const selected = r.index === open.index;
          return (
            <li key={r.id} className={m.stop} data-state={r.state}>
              <Button
                variant="ghost" size="sm"
                className={`${m.region} ${selected ? m.regionSelected : ''}`}
                data-state={r.state}
                aria-pressed={selected}
                aria-current={r.state === 'here' ? 'step' : undefined}
                aria-label={`${r.label}: ${regionLine(r)}${r.state === 'here' ? ', you are here' : ''}`}
                onClick={() => setChosen(r.index)}
              >
                <span className={m.regionName}>
                  {r.state === 'here' && <MapPin size={14} aria-hidden className={m.pin} />}
                  {r.label}
                </span>
                {' '}
                <span className={m.regionLine} aria-hidden>{regionLine(r)}</span>
                {r.of > 0 && (
                  <span className={m.dots} aria-hidden>
                    {r.places.filter((pl) => pl.state !== 'not-for').map((pl) => (
                      <span key={pl.id} className={m.dot} data-state={pl.state} data-here={pl.here || undefined} />
                    ))}
                  </span>
                )}
              </Button>
            </li>
          );
        })}
      </ol>

      <RegionDetail region={open} projectId={projectId} onNavigate={onNavigate} hereLabel={hereRegion.label} />
    </section>
  );
}

/** The mark on a place of the road: reached, not for this project, or where the project stands. */
function PlaceMark({ state, here }: { state: string; here?: boolean }) {
  const Mark = state === 'done' ? Check : state === 'not-for' ? Minus : here ? MapPin : null;
  return Mark && <Mark size={12} />;
}

function RegionDetail({ region, projectId, onNavigate, hereLabel }: {
  region: MapRegion;
  projectId: string;
  onNavigate?: (place: Place) => boolean;
  hereLabel: string;
}) {
  const picked = region.tools.filter((t) => t.picked);
  const waiting = region.tools.filter((t) => !t.picked);
  return (
    <div className={m.detail} aria-live="polite">
      <h3 className={m.detailTitle}>{region.label}</h3>
      {region.places.length > 0 ? (
        <ol className={m.places} aria-label={`Places in ${region.label}`}>
          {region.places.map((pl) => (
            <li key={pl.id} className={m.place} data-state={pl.state} data-here={pl.here || undefined}>
              <span className={m.marker} aria-hidden>
                <PlaceMark state={pl.state} here={pl.here} />
              </span>
              <span className={m.placeText}>
                <PlaceLink place={pl.place} projectId={projectId} onNavigate={onNavigate} className={m.placeLink} title={pl.hint}
                  label={`${pl.label}${pl.state === 'done' ? ', reached' : pl.state === 'not-for' ? ', not for this project' : pl.here ? ', you are here' : ''}`}>
                  {pl.label}
                </PlaceLink>
                <span className={m.placeNote}>
                  {pl.here ? 'You are here. ' : ''}
                  {pl.state === 'not-for' ? 'Not for this project, by its brief.' : pl.progress ? `${pl.progress.value} of ${pl.progress.of}` : pl.state === 'open' ? pl.hint : ''}
                </span>
              </span>
            </li>
          ))}
        </ol>
      ) : (
        <p className={m.empty}>No places to reach in {region.label} for this project.</p>
      )}

      {region.tools.length > 0 && (
        <div className={m.tools}>
          <div className={m.toolsLabel}>
            {waiting.length === 0 ? 'Picked up here' : picked.length === 0 ? `Picked up when the project reaches ${region.label}` : 'Picked up here, and still to pick up'}
          </div>
          <ul className={m.toolList}>
            {region.tools.map((t) => {
              const Icon = TOOL_ICON[t.id];
              const glyph = <Icon size={14} aria-hidden />;
              return (
                <li key={t.id}>
                  {t.picked ? (
                    <PlaceLink place={t.place} projectId={projectId} onNavigate={onNavigate} className={m.tool} title={t.blurb}>
                      {glyph}{t.label}{t.early && <span className={m.early}> · early</span>}
                    </PlaceLink>
                  ) : (
                    <span className={`${m.tool} ${m.toolWaiting}`} title={`${t.blurb} Opens in ${region.label}; the project is in ${hereLabel}.`}>
                      {glyph}{t.label}
                    </span>
                  )}
                </li>
              );
            })}
          </ul>
        </div>
      )}
    </div>
  );
}
