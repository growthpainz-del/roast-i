import { base44 } from '@/api/base44Client';

// §3 calibration gate — only calibrated/locked lock_map elements count toward
// promotion eligibility. 'estimate' is the artist's pre-scan GUESS; a manifest
// built from uncalibrated guesses would launder guesses into the permanent
// registry. The gate makes that impossible — promotion is a one-way door into
// the architecture lineage, so the frequency anchors behind it must be
// measured, not assumed.
export function countCalibratedElements(intent) {
  if (!intent || !Array.isArray(intent.lock_map)) return 0;
  return intent.lock_map.filter(
    e => e.range_status === 'calibrated' || e.range_status === 'locked'
  ).length;
}

export function totalLockElements(intent) {
  if (!intent || !Array.isArray(intent.lock_map)) return 0;
  return intent.lock_map.length;
}

// §3 projection — map a validated DeclaredIntent to an Architecture template
// (ArchitectureManifest). Only calibrated/locked lock_map elements carry
// forward, as Hz-anchor notes appended to context_tag (the prompt-injection
// field). estimate-status ranges are dropped — guesses never enter the
// permanent registry. The manifest's arch_id mirrors the intent's so lineage
// joins across DeclaredIntent ↔ ArchitectProject ↔ ArchitectureManifest.
export function buildArchitectureTemplate(intent) {
  const calibrated = (intent?.lock_map || []).filter(
    e => e.range_status === 'calibrated' || e.range_status === 'locked'
  );
  const anchorSuffix = calibrated.length
    ? ` | calibrated anchors: ${calibrated
        .map(e => `${e.element} ${e.hz_range?.[0]}-${e.hz_range?.[1]}Hz`)
        .join(', ')}`
    : '';
  return {
    public_name: intent?.track_name || 'Untitled Architecture',
    arch_id: intent?.arch_id || '',
    engine_type:
      [intent?.genre, intent?.subgenre, intent?.feel].filter(Boolean).join(' · ') ||
      intent?.genre ||
      'Unknown',
    context_tag: ((intent?.style_spec || '') + anchorSuffix).trim(),
    last_sync: new Date().toISOString(),
  };
}

// §3 promotion action — upsert the ArchitectureManifest by arch_id (so
// re-promoting a refined intent updates the same manifest, not a duplicate)
// and bump the matching ArchitectProject to status:'locked' (validation
// complete, manifest published). Returns a result object the UI toasts from.
export async function promoteIntentToArchitecture(intent) {
  const calibratedCount = countCalibratedElements(intent);
  if (calibratedCount === 0) {
    return { error: 'no_calibrated_elements', calibratedCount: 0 };
  }
  if (intent?.is_draft) {
    return { error: 'is_draft', calibratedCount };
  }
  const manifest = buildArchitectureTemplate(intent);
  if (!manifest.arch_id) {
    return { error: 'no_arch_id', calibratedCount };
  }

  // Upsert manifest by arch_id — re-promoting a refined intent updates the
  // existing manifest rather than creating a stale duplicate.
  let record;
  try {
    const existing = await base44.entities.ArchitectureManifest.filter(
      { arch_id: manifest.arch_id },
      '-created_date',
      1
    );
    if (existing && existing[0]) {
      record = await base44.entities.ArchitectureManifest.update(existing[0].id, {
        public_name: manifest.public_name,
        engine_type: manifest.engine_type,
        context_tag: manifest.context_tag,
        last_sync: manifest.last_sync,
      });
    } else {
      record = await base44.entities.ArchitectureManifest.create(manifest);
    }
  } catch (e) {
    return { error: 'manifest_upsert_failed', detail: String(e?.message || e), calibratedCount };
  }

  // Bump the matching ArchitectProject → status:'locked'. Only claimed when a
  // project actually matched (honest reporting — no project, no lock claim).
  let projectLocked = false;
  try {
    const projects = await base44.entities.ArchitectProject.filter(
      { arch_id: manifest.arch_id },
      '-created_date',
      1
    );
    if (projects && projects[0]) {
      await base44.entities.ArchitectProject.update(projects[0].id, { status: 'locked' });
      projectLocked = true;
    }
  } catch (_) {}

  return { manifest: record, projectLocked, calibratedCount };
}