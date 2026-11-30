/**
 * auenwelt/types — Crosswalk + provision report contracts (Phase B).
 * Location: src/domains/world/auenwelt/types.ts
 */

export type AuenweltEntityKind =
  | 'world'
  | 'saga'
  | 'saga_version'
  | 'project'
  | 'place'
  | 'map'
  | 'place_map_link'
  | 'character'
  | 'npc_definition'
  | 'npc_instance'
  | 'item_definition'
  | 'monster_definition'
  | 'actor_placement';

export type AuenweltCrosswalkEntry = {
  readonly kind: AuenweltEntityKind;
  readonly sourceId: string;
  readonly runtimeId: string;
};

export type AuenweltCapabilityStatus =
  | 'IMPORTED_NATIVE'
  | 'PRESERVED_SOURCE'
  | 'IMPLEMENTED_AND_TESTED'
  | 'FAILED'
  | 'BLOCKED_CAPABILITY';

export type AuenweltCapabilityReportRow = {
  readonly dataKind: string;
  readonly status: AuenweltCapabilityStatus;
  readonly detail: string;
};

export type AuenweltProvisionCounts = {
  readonly created: number;
  readonly reused: number;
  readonly byKind: Readonly<Record<string, number>>;
};

export type AuenweltDryRunReport = {
  readonly packageId: string;
  readonly dataVersion: string;
  readonly wouldCreate: AuenweltProvisionCounts;
  readonly wouldReuse: AuenweltProvisionCounts;
  readonly journey: readonly string[];
};

export type AuenweltProvisionResult = {
  readonly created: boolean;
  readonly worldId: string;
  readonly worldPublicId: string;
  readonly sagaId: string;
  readonly sagaVersionId: string;
  readonly projectId: string;
  readonly projectPublicId: string;
  readonly crosswalk: readonly AuenweltCrosswalkEntry[];
  readonly counts: AuenweltProvisionCounts;
  readonly capabilities: readonly AuenweltCapabilityReportRow[];
  readonly rolePlacementNotes: readonly string[];
};
