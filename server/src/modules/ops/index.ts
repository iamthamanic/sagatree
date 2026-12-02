/**
 * ops module public API — host lifecycle / health ports.
 * Location: server/src/modules/ops/index.ts
 */
export type HostHealth = {
  readonly ready: boolean;
  readonly mode: 'solo';
  readonly dataDirFingerprint: string;
  /** Fail-visible: FE cookie login needs Better Auth mounted. */
  readonly auth: 'better-auth' | 'off';
};

export type OpsPorts = {
  readonly getHealth: () => HostHealth;
  readonly acceptMutations: () => boolean;
};

export function createOpsPorts(deps: {
  isReady: () => boolean;
  acceptMutations: () => boolean;
  dataDirFingerprint: string;
  authEnabled: boolean;
}): OpsPorts {
  return {
    getHealth: () => ({
      ready: deps.isReady(),
      mode: 'solo',
      dataDirFingerprint: deps.dataDirFingerprint,
      auth: deps.authEnabled ? 'better-auth' : 'off',
    }),
    acceptMutations: deps.acceptMutations,
  };
}
