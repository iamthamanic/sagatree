/**
 * auenwelt/role-placement — Map Dornhain copy roles onto Auenwelt locations (Phase B).
 * Location: src/domains/world/auenwelt/role-placement.ts
 *
 * Does not invent story. Unmatched roles stay honestly unlocated.
 */
import { AUENWELT_SOURCE_IDS } from './constants';

export type AuenweltRolePlacement =
  | {
      readonly dornhainSource: string;
      readonly displayName: string;
      readonly role: string;
      readonly placement: 'room' | 'place';
      readonly targetSourceId: string;
      readonly note: string;
    }
  | {
      readonly dornhainSource: string;
      readonly displayName: string;
      readonly role: string;
      readonly placement: 'unlocated';
      readonly note: string;
    };

export function auenweltRolePlacementPlan(): readonly AuenweltRolePlacement[] {
  return [
    {
      dornhainSource: 'npc.innkeeper',
      displayName: 'Wirtin Mara',
      role: 'innkeeper',
      placement: 'room',
      targetSourceId: AUENWELT_SOURCE_IDS.roomGastraum,
      note: 'Innkeeper → Gastraum (Demo under Vlonvhel).',
    },
    {
      dornhainSource: 'npc.guard',
      displayName: 'Stadtwache Torm',
      role: 'guard',
      placement: 'place',
      targetSourceId: AUENWELT_SOURCE_IDS.place,
      note: 'Guard → Vlonvhel (Terra Cona capital).',
    },
    {
      dornhainSource: 'npc.bandit-a',
      displayName: 'Bandit Rusk',
      role: 'bandit',
      placement: 'unlocated',
      note: 'No forest/camp node in Terra Cona hierarchy.',
    },
    {
      dornhainSource: 'npc.bandit-b',
      displayName: 'Banditin Vexa',
      role: 'bandit',
      placement: 'unlocated',
      note: 'No forest/camp node in Terra Cona hierarchy.',
    },
    {
      dornhainSource: 'dh-mon-bandit',
      displayName: 'Whisper Road Bandit',
      role: 'bandit_monster',
      placement: 'unlocated',
      note: 'Honest unlocated until forest context imported.',
    },
    {
      dornhainSource: 'dh-mon-wolf',
      displayName: 'Dornhain Timber Wolf',
      role: 'beast',
      placement: 'unlocated',
      note: 'Honest unlocated.',
    },
  ];
}
