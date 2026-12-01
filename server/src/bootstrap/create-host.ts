/**
 * Composition root — wires modules, use-cases, auth, and HTTP once at start.
 * Location: server/src/bootstrap/create-host.ts
 */
import { createHash } from 'node:crypto';
import { createServer, type Server } from 'node:http';
import { writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { toNodeHandler } from 'better-auth/node';
import { loadConfig, type HostConfig } from '../config/load-config.ts';
import {
  createIdentityPorts,
  type AuthRuntimeHolder,
} from '../modules/identity/index.ts';
import { createPermissionsPorts } from '../modules/permissions/index.ts';
import { createOpsPorts } from '../modules/ops/index.ts';
import {
  createWorldPorts,
  createWorldPortsStub,
  createSqliteWorldWriteStore,
  type WorldPorts,
} from '../modules/world/index.ts';
import { createProjectPorts } from '../modules/project/index.ts';
import {
  createProjectInfraPorts,
  createProjectInfraPortsStub,
  type ProjectInfraPorts,
} from '../application/project-infra/index.ts';
import {
  createSagaInfraPorts,
  createSagaInfraPortsStub,
  type SagaInfraPorts,
} from '../application/saga-infra/index.ts';
import {
  createAssetPorts,
  createAssetPortsStub,
  type AssetPorts,
} from '../assets/index.ts';
import {
  createResumableUploadPorts,
  createResumableUploadPortsStub,
  type ResumableUploadPorts,
} from '../assets/uploads/index.ts';
import { createMediaPorts, type MediaPorts } from '../modules/media/index.ts';
import { createAiPorts, createAiPortsStub, type AiPorts } from '../modules/ai/index.ts';
import {
  createRulesetPorts,
  createRulesetPortsStub,
  type RulesetPorts,
} from '../modules/rulesets/index.ts';
import {
  createLookPorts,
  createLookPortsStub,
  type LookProfilePorts,
} from '../modules/look/index.ts';
import {
  createNpcCreaturePorts,
  createNpcCreaturePortsStub,
  type NpcCreaturePorts,
} from '../modules/npc-creature/index.ts';
import {
  createUserProfilePorts,
  createUserProfilePortsStub,
  type UserProfilePorts,
} from '../modules/user-profile/index.ts';
import {
  createSagaPorts,
  createSagaPortsStub,
  type SagaPorts,
} from '../modules/saga/index.ts';
import { createCharacterPorts, type CharacterPorts } from '../modules/character/index.ts';
import { createInventoryPorts, type InventoryPorts } from '../modules/inventory/index.ts';
import {
  createMarketplacePorts,
  createMarketplacePortsStub,
  type MarketplacePorts,
} from '../modules/marketplace/index.ts';
import {
  createSessionInfraPorts,
  type SessionInfraPorts,
} from '../modules/session/session-infra-ports.ts';
import { createSqliteWorldReadStore } from '../repositories/world/sqlite-world-read-store.ts';
import { createHealthUseCase } from '../application/health/index.ts';
import { createTransportUseCase } from '../application/transport/index.ts';
import { createAiProviderCredentialsUseCases } from '../application/ai-provider-credentials/index.ts';
import { createOllamaSettingsUseCases } from '../application/ollama-settings/index.ts';
import {
  createCharacterLoreUseCases,
  generateCharacterLoreStory,
  resolveCharacterLoreProviderConfig,
  type CharacterLoreUseCases,
} from '../application/character-lore/index.ts';
import {
  createAibertoAskUseCases,
  resolveAibertoAskRateLimit,
  type AibertoAskUseCases,
} from '../application/aiberto-ask/index.ts';
import {
  createAibertoToolsUseCases,
  resolveAibertoToolsBudget,
  type AibertoToolsUseCases,
} from '../application/aiberto-tools/index.ts';
import {
  createAibertoRateLimitStore,
  resolveTextInferenceProviderConfig,
} from '../modules/ai/index.ts';
import {
  createSessionRecapGenerateUseCases,
  createSqliteSessionRecapGenerateStore,
  generateSessionRecapStory,
  hydrateSessionRecapGenerateStoreFromDb,
  persistSessionRecapGenerateDraft,
  resolveSessionRecapProviderConfig,
  resolveSessionRecapRateLimit,
  type SessionRecapGenerateUseCases,
} from '../application/session-recap/index.ts';
import {
  createSessionMediaTokenUseCases,
  hydrateSessionMediaTokenFromDb,
  type SessionMediaTokenUseCases,
} from '../application/session-media-token/index.ts';
import { createSessionMediaTokenStore } from '../modules/session/session-media-token.ts';
import {
  createLookReferenceAnalysisHttpUseCases,
  type LookReferenceAnalysisUseCases,
} from '../application/look-reference-analysis/index.ts';
import {
  createItemThumbnailUseCases,
  type ItemThumbnailUseCases,
} from '../application/item-thumbnail/index.ts';
import {
  createItemModel3dUseCases,
  type ItemModel3dUseCases,
} from '../application/item-model3d/index.ts';
import {
  createCharacterAvatarMeshyUseCases,
  type CharacterAvatarMeshyUseCases,
} from '../application/character-avatar-meshy/index.ts';
import { createCharacterAvatarMeshyStore } from '../modules/character/character-avatar-meshy.ts';
import {
  analyzeLookReferencesWithVision,
  createLookReferenceMediaStore,
  createLookReferenceRateLimitStore,
  resolveLookRefRateLimit,
  resolveLookRefVisionProviderConfig,
} from '../modules/look/index.ts';
import {
  createItemThumbnailStore,
  seedItemThumbnailDefinition,
  type ItemThumbnailStore,
} from '../modules/inventory/item-thumbnail.ts';
import {
  createItemModel3dStore,
  seedItemModel3dDefinition,
  type ItemModel3dStore,
} from '../modules/inventory/item-model3d.ts';
import {
  createSqliteCharacterLoreStore,
  resolveCharacterLoreRateLimit,
  type CharacterLoreProjectRow,
  type CharacterLoreReferencePorts,
  type CharacterLoreWorldRow,
} from '../modules/character/character-lore.ts';
import {
  decryptProviderSecret,
  parseCredentialsEncryptionKey,
} from '../modules/ai/internal/crypto.ts';
import {
  OLLAMA_NONE_SECRET,
  OLLAMA_PROVIDER_ID,
} from '../modules/ai/internal/registry.ts';
import { assertSafeOllamaBaseUrl } from '../modules/ai/internal/ollama-url-policy.ts';
import {
  createSessionPorts,
  createSessionProjectLookup,
} from '../modules/session/index.ts';
import {
  createLobbyReadyHub,
  createRealtimeSessionRooms,
  type RealtimeFanoutMessage,
} from '../realtime/index.ts';
import { createRouteHandler, sendJson } from '../http/route-registry.ts';
import {
  bootstrapHostPersistence,
  type HostDatabase,
} from '../persistence/index.ts';
import {
  createCookieAuthProfile,
  wrapCookieAuthHandler,
  attachSessionWebSocket,
  ensureSoloIdentityFile,
  type HostBetterAuth,
} from '../auth/index.ts';
import { ensureDornhainDefaultCatalog } from './ensure-dornhain-default.ts';

export type HostInstance = {
  readonly config: HostConfig;
  readonly dataDirFingerprint: string;
  readonly schemaVersion: number;
  readonly world: WorldPorts;
  readonly assets: AssetPorts;
  /** MIG-501 optional resumable large uploads (capability-gated). */
  readonly uploads: ResumableUploadPorts;
  /** MIG-306 media policy ports (browser engines stay client-side). */
  readonly media: MediaPorts;
  /** MIG-402 AI provider credentials + Ollama prefs. */
  readonly ai: AiPorts;
  /** MIG-309 ruleset catalog ports. */
  readonly rulesets: RulesetPorts;
  /** MIG-304 LookProfile repository ports (HTTP cutover → MIG-600). */
  readonly look: LookProfilePorts;
  /** MIG-302 character sheet / membership ports (HTTP cutover → MIG-602). */
  readonly character: CharacterPorts;
  /** MIG-303 inventory + catalog ports (HTTP cutover → MIG-602). */
  readonly inventory: InventoryPorts;
  /** MIG-305 marketplace catalog + download counter ports (HTTP cutover → MIG-600). */
  readonly marketplace: MarketplacePorts;
  /** MIG-311 flat session infra ports for dual-path FE adapter (HTTP cutover → MIG-602). */
  readonly sessionInfra: SessionInfraPorts | null;
  /** MIG-307 NPC/creature definition + instance ports (HTTP cutover → MIG-600). */
  readonly npcCreature: NpcCreaturePorts;
  /** MIG-312 user_profiles + user-avatars ports (HTTP cutover → MIG-600). */
  readonly userProfile: UserProfilePorts;
  /** MIG-308 composed project infra ports — 11 RPCs (HTTP cutover → MIG-600). */
  readonly projectInfra: ProjectInfraPorts;
  /** MIG-310 composed saga infra ports — 11 RPCs (HTTP cutover → MIG-600). */
  readonly sagaInfra: SagaInfraPorts;
  /** RPC-SAGA-AUTHORING saga definition ports (#871). */
  readonly saga: SagaPorts;
  /** Better Auth instance when cookie profile is enabled (tests only). */
  readonly getAuth: () => HostBetterAuth | null;
  start: () => Promise<void>;
  stop: () => Promise<void>;
  isReady: () => boolean;
  acceptMutations: () => boolean;
};

function fingerprintDataDir(dataDir: string): string {
  return createHash('sha256').update(dataDir).digest('hex').slice(0, 16);
}

function redactLogMessage(message: string): string {
  return message.replace(/(?:token|key|secret|password)=[^\s]+/gi, '$1=[redacted]');
}

export function createHost(env: NodeJS.ProcessEnv = process.env): HostInstance | { error: string; code: number } {
  try {
    const loaded = loadConfig(env);
    if ('code' in loaded) {
      return { error: loaded.message, code: 1 };
    }
    const config = loaded;
    const dataDirFingerprint = fingerprintDataDir(config.dataDir);
    const identityResult = ensureSoloIdentityFile(config.dataDir);
    if (!identityResult.ok) {
      return { error: identityResult.error, code: 1 };
    }
    const actorId = identityResult.actorId;

    const persistence = bootstrapHostPersistence({ dataDir: config.dataDir });
    if (!persistence.ok) {
      const step = persistence.failedStepId ? ` (failed step: ${persistence.failedStepId})` : '';
      return { error: `${persistence.error}${step}`, code: 1 };
    }
    let db: HostDatabase | null = persistence.db;
    const schemaVersion = persistence.schemaVersion;

    // Solo product default: Dornhain must exist without Supabase seed migrations.
    if (db) {
      try {
        ensureDornhainDefaultCatalog(db, actorId);
      } catch (err) {
        const message = err instanceof Error ? err.message : String(err);
        return {
          error: `dornhain-default-seed-failed: ${redactLogMessage(message)}`,
          code: 1,
        };
      }
    }

    let ready = false;
    let acceptingMutations = true;
    let server: Server | null = null;
    let authDbClose: (() => void) | null = null;
    let betterAuth: HostBetterAuth | null = null;
    const authRuntime: AuthRuntimeHolder = {
      auth: null,
      origin: null,
      trustedOrigins: config.auth?.trustedOrigins ?? [],
    };
    const pingLogPath = join(config.dataDir, 'ping-log.jsonl');
    const projectTouchPath = join(config.dataDir, 'project-touch.jsonl');
    const worldTouchPath = join(config.dataDir, 'world-touch.jsonl');

    const identity = createIdentityPorts(actorId, authRuntime, config.dataDir);
    const project = createProjectPorts(db ?? undefined);
    const permissions = createPermissionsPorts(
      db,
      { actorHasAccessToSaga: project.actorHasAccessToSaga },
      project,
    );
    const world: WorldPorts = db
      ? createWorldPorts({
          authorize: permissions.authorize,
          store: createSqliteWorldReadStore(db),
          writeStore: createSqliteWorldWriteStore(db),
          db,
          actorCanAccessWorld: project.actorCanAccessWorld,
          resolveSagaProjectForWorld: project.resolveProjectIdForWorldAndPublicId,
          isActiveProjectMember: (projectId, actorIds) =>
            project.isActiveMember(projectId, actorIds) ||
            project.isProjectGm(projectId, actorIds),
          worldHasProjects: project.worldHasProjects,
        })
      : createWorldPortsStub();
    const largeUploadsEnabled = env.SAGATREE_LARGE_UPLOADS === '1';
    const assets: AssetPorts = db
      ? createAssetPorts({
          dataDir: config.dataDir,
          db,
          authorize: permissions.authorize,
          // Elevated finalize only when large-upload capability is on (#939).
          allowElevatedPublish: largeUploadsEnabled,
        })
      : createAssetPortsStub();
    const uploads: ResumableUploadPorts = db
      ? createResumableUploadPorts({
          dataDir: config.dataDir,
          db,
          authorize: permissions.authorize,
          assets,
          enabled: largeUploadsEnabled,
        })
      : createResumableUploadPortsStub(false);
    // Media owns asset-table policy surface; codecs remain in browser optimizer (infra-media).
    const media = createMediaPorts();
    const ai: AiPorts = db ? createAiPorts({ db, env }) : createAiPortsStub();
    const aiCredentials = createAiProviderCredentialsUseCases(ai);
    const aiOllama = createOllamaSettingsUseCases(ai);

    const characterLoreReferences: CharacterLoreReferencePorts = {
      getProject: async (projectId) => {
        const result = project.getProject(projectId);
        if (!result.ok) return null;
        const value = result.value;
        return {
          id: value.id,
          name: value.title,
          description: value.description,
          worldId: value.worldId,
          gmUserId: value.gmUserId,
        } satisfies CharacterLoreProjectRow;
      },
      isActiveMember: async (projectId, actorIds) =>
        project.isActiveMember(projectId, actorIds) || project.isProjectGm(projectId, actorIds),
      getWorld: async (worldId) => {
        if (!db) return null;
        const row = db
          .prepare(
            `SELECT id, owner_user_id AS ownerUserId, title, payload
             FROM worlds WHERE id = ? LIMIT 1`,
          )
          .get(worldId) as
          | { id: string; ownerUserId: string; title: string; payload: string }
          | undefined;
        if (!row) return null;
        let lore: string | null = null;
        try {
          const payload = JSON.parse(row.payload || '{}') as Record<string, unknown>;
          if (typeof payload.lore === 'string' && payload.lore.trim()) {
            lore = payload.lore.trim();
          } else if (typeof payload.description === 'string' && payload.description.trim()) {
            lore = payload.description.trim();
          } else {
            const modules =
              payload.modules && typeof payload.modules === 'object' && !Array.isArray(payload.modules)
                ? (payload.modules as Record<string, unknown>)
                : null;
            const promoted =
              modules?.promotedLore &&
              typeof modules.promotedLore === 'object' &&
              !Array.isArray(modules.promotedLore)
                ? (modules.promotedLore as Record<string, unknown>)
                : null;
            const facts = Array.isArray(promoted?.facts) ? promoted.facts : [];
            const joined = facts
              .map((f) => {
                if (typeof f === 'string') return f.trim();
                if (f && typeof f === 'object' && typeof (f as { text?: unknown }).text === 'string') {
                  return ((f as { text: string }).text).trim();
                }
                return '';
              })
              .filter(Boolean)
              .join('\n');
            lore = joined || null;
          }
        } catch {
          lore = null;
        }
        return {
          id: row.id,
          creatorUserId: row.ownerUserId,
          name: row.title,
          lore,
          settingType: null,
          // Host worlds have no public flag — fail closed (GM/owner path only).
          isPublic: false,
        } satisfies CharacterLoreWorldRow;
      },
    };

    async function resolveCharacterLoreProviderForUser(userId: string) {
      const store = ai.store;
      const row =
        store && typeof store.loadWithSecret === 'function'
          ? store.loadWithSecret(userId, OLLAMA_PROVIDER_ID)
          : null;
      if (row && row.status === 'active') {
        const meta = row.meta;
        const model = typeof meta.model === 'string' ? meta.model.trim() : '';
        if (model) {
          const useCloud = meta.useCloud === true;
          const baseRaw =
            typeof meta.baseUrl === 'string' && meta.baseUrl.trim()
              ? meta.baseUrl.trim()
              : useCloud
                ? 'https://ollama.com/v1'
                : 'http://127.0.0.1:11434';
          const safe = assertSafeOllamaBaseUrl(baseRaw);
          if (safe.ok) {
            let apiKey = '';
            if (row.secretCiphertext && row.secretCiphertext !== OLLAMA_NONE_SECRET) {
              const enc = parseCredentialsEncryptionKey(env.CREDENTIALS_ENCRYPTION_KEY);
              if (enc) {
                try {
                  apiKey = await decryptProviderSecret(row.secretCiphertext, enc);
                } catch {
                  apiKey = '';
                }
              }
            }
            if (useCloud) {
              if (apiKey) {
                return {
                  provider: 'openai-compatible' as const,
                  baseUrl: safe.url,
                  model,
                  apiKey,
                };
              }
            } else {
              const native = safe.url.replace(/\/v1\/?$/i, '');
              return {
                provider: 'ollama' as const,
                baseUrl: native,
                model,
                ...(apiKey ? { apiKey } : {}),
              };
            }
          }
        }
      }
      return resolveCharacterLoreProviderConfig((key) => env[key]);
    }

    const characterLore: CharacterLoreUseCases = createCharacterLoreUseCases({
      store: db ? createSqliteCharacterLoreStore(db) : undefined,
      references: characterLoreReferences,
      resolveProvider: resolveCharacterLoreProviderForUser,
      generateStory: generateCharacterLoreStory,
      rateLimitPerMinute: resolveCharacterLoreRateLimit(
        env.CHARACTER_AI_RATE_LIMIT_PER_MINUTE,
      ),
    });

    async function resolveAibertoTextProviderForUser(userId: string) {
      // 1) Explicit AIBERTO_AI_* env wins (dedicated companion config — Codex P2).
      const aibertoEnv = resolveTextInferenceProviderConfig((key) => {
        if (key.startsWith('AIBERTO_')) return env[key];
        return undefined;
      });
      if (aibertoEnv) return aibertoEnv;

      // 2) Per-user Ollama Organize row only (no CHARACTER_* env fallback here).
      const store = ai.store;
      const row =
        store && typeof store.loadWithSecret === 'function'
          ? store.loadWithSecret(userId, OLLAMA_PROVIDER_ID)
          : null;
      if (row && row.status === 'active') {
        const meta = row.meta;
        const model = typeof meta.model === 'string' ? meta.model.trim() : '';
        if (model) {
          const useCloud = meta.useCloud === true;
          const baseRaw =
            typeof meta.baseUrl === 'string' && meta.baseUrl.trim()
              ? meta.baseUrl.trim()
              : useCloud
                ? 'https://ollama.com/v1'
                : 'http://127.0.0.1:11434';
          const safe = assertSafeOllamaBaseUrl(baseRaw);
          if (safe.ok) {
            let apiKey = '';
            if (row.secretCiphertext && row.secretCiphertext !== OLLAMA_NONE_SECRET) {
              const enc = parseCredentialsEncryptionKey(env.CREDENTIALS_ENCRYPTION_KEY);
              if (enc) {
                try {
                  apiKey = await decryptProviderSecret(row.secretCiphertext, enc);
                } catch {
                  apiKey = '';
                }
              }
            }
            if (useCloud) {
              if (apiKey) {
                return {
                  provider: 'openai-compatible' as const,
                  baseUrl: safe.url,
                  model,
                  apiKey,
                };
              }
            } else {
              const native = safe.url.replace(/\/v1\/?$/i, '');
              return {
                provider: 'ollama' as const,
                baseUrl: native,
                model,
                ...(apiKey ? { apiKey } : {}),
              };
            }
          }
        }
      }

      // 3) Shared CHARACTER_/OLLAMA_ env fallback via text-inference resolver.
      return resolveTextInferenceProviderConfig((key) => env[key]);
    }

    const aibertoAsk: AibertoAskUseCases = createAibertoAskUseCases({
      envGet: (key) => env[key],
      authorize: (actor) => permissions.authorize('aiberto.ask', actor, {}),
      resolveProvider: resolveAibertoTextProviderForUser,
      rateLimitStore: createAibertoRateLimitStore(),
      rateLimitPerMinute: resolveAibertoAskRateLimit(
        env.AIBERTO_ASK_RATE_LIMIT_PER_MINUTE ||
          env.AIBERTO_AI_RATE_LIMIT_PER_MINUTE ||
          env.CHARACTER_AI_RATE_LIMIT_PER_MINUTE,
      ),
    });

    const lookVisionConfig = resolveLookRefVisionProviderConfig((key) => env[key]);
    const lookMediaStore = createLookReferenceMediaStore(config.dataDir);
    const lookReferenceAnalysis: LookReferenceAnalysisUseCases =
      createLookReferenceAnalysisHttpUseCases({
        rateLimit: createLookReferenceRateLimitStore(),
        rateLimitPerMinute: resolveLookRefRateLimit(
          env.LOOK_AI_RATE_LIMIT_PER_MINUTE || env.CHARACTER_AI_RATE_LIMIT_PER_MINUTE,
        ),
        providerConfigured: lookVisionConfig !== null,
        fetchStorageBytes: (storagePath, ownerUserId) =>
          lookMediaStore.fetchOwnerBytes(storagePath, ownerUserId),
        analyzeVision: lookVisionConfig
          ? (images, displayNameHint) =>
              analyzeLookReferencesWithVision(lookVisionConfig, images, displayNameHint)
          : undefined,
      });

    const meshyMockMode =
      env.ITEM_THUMBNAIL_MESHY_MOCK === '1' ||
      env.ITEM_MODEL3D_MESHY_MOCK === '1' ||
      env.CHARACTER_AVATAR_MESHY_MOCK === '1' ||
      env.MESHY_AVATAR_USE_MOCK === '1';
    const meshyEnvConfigured = Boolean(env.MESHY_API_KEY?.trim());
    const meshyConfigured = meshyMockMode || meshyEnvConfigured;
    let itemThumbnailAssetBase = 'http://127.0.0.1/assets';
    try {
      if (env.MESHY_ASSET_BASE_URL?.trim()) {
        itemThumbnailAssetBase = env.MESHY_ASSET_BASE_URL.trim().replace(/\/$/, '');
      }
    } catch {
      itemThumbnailAssetBase = 'http://127.0.0.1/assets';
    }
    const itemThumbnailStore: ItemThumbnailStore = createItemThumbnailStore(meshyConfigured, {
      assetBaseUrl: itemThumbnailAssetBase,
    });
    // Use-cases created after `assets` ports exist — see below.
    let itemThumbnail: ItemThumbnailUseCases = createItemThumbnailUseCases({
      store: itemThumbnailStore,
    });
    // Model3d store meshyConfigured tracks mock path for isolated generate; BYOK resolved in use-cases.
    const itemModel3dStore: ItemModel3dStore = createItemModel3dStore(meshyMockMode);
    let itemModel3d: ItemModel3dUseCases = createItemModel3dUseCases({
      store: itemModel3dStore,
      meshyMockMode,
      meshyEnvConfigured,
    });
    // Avatar Meshy store meshyConfigured tracks mock; BYOK resolved in use-cases.
    const characterAvatarMeshyStore = createCharacterAvatarMeshyStore(meshyMockMode);
    let characterAvatarMeshy: CharacterAvatarMeshyUseCases = createCharacterAvatarMeshyUseCases({
      store: characterAvatarMeshyStore,
      meshyMockMode,
      meshyEnvConfigured,
    });

    async function resolveSessionRecapProviderForUser(userId: string) {
      // Codex P2: honor per-user AI → Organize prefs before server env fallback.
      // Character-lore resolver checks user prefs first, then CHARACTER_AI_*.
      const fromUserOrCharacter = await resolveCharacterLoreProviderForUser(userId);
      if (fromUserOrCharacter) return fromUserOrCharacter;
      // SESSION_RECAP_* env when CHARACTER_* unset.
      return resolveSessionRecapProviderConfig((key) => env[key]);
    }

    const sessionRecapGenerate: SessionRecapGenerateUseCases =
      createSessionRecapGenerateUseCases({
        store: db ? createSqliteSessionRecapGenerateStore(db) : undefined,
        resolveProvider: resolveSessionRecapProviderForUser,
        generateSummary: generateSessionRecapStory,
        rateLimitPerMinute: resolveSessionRecapRateLimit(
          env.SESSION_RECAP_AI_RATE_LIMIT_PER_MINUTE ||
            env.CHARACTER_AI_RATE_LIMIT_PER_MINUTE,
        ),
        hydrateSession: db
          ? (sessionId, store) =>
              hydrateSessionRecapGenerateStoreFromDb(db, store, sessionId)
          : undefined,
        afterDraftPersist: db
          ? (row) => persistSessionRecapGenerateDraft(db, row)
          : undefined, // returns ok/approved-locked for race safety
      });

    // CUT-19 — LiveKit media token. Host SQLite replaces Supabase config flags.
    const livekitApiKey = (env.LIVEKIT_API_KEY ?? '').trim();
    const livekitApiSecret = (env.LIVEKIT_API_SECRET ?? '').trim();
    const livekitUrl = (env.LIVEKIT_URL ?? '').trim();
    const livekitConfig =
      livekitApiKey && livekitApiSecret && livekitUrl
        ? { apiKey: livekitApiKey, apiSecret: livekitApiSecret, url: livekitUrl }
        : null;
    const sessionMediaTokenStore = createSessionMediaTokenStore({
      livekit: livekitConfig,
      supabaseConfigured: Boolean(db),
      membershipLookupConfigured: Boolean(db),
    });
    const sessionMediaToken: SessionMediaTokenUseCases =
      createSessionMediaTokenUseCases({
        store: sessionMediaTokenStore,
        hydrateSession: db
          ? (sessionId) => hydrateSessionMediaTokenFromDb(db, sessionId)
          : undefined,
      });
    const rulesets: RulesetPorts = db
      ? createRulesetPorts({ db, authorize: permissions.authorize })
      : createRulesetPortsStub();
    const look: LookProfilePorts = db ? createLookPorts({ db }) : createLookPortsStub();
    const character = db ? createCharacterPorts(db) : createCharacterPorts();
    const inventory = db
      ? createInventoryPorts({
          db,
          world: {
            canReadWorldProfile: (actorIds, worldProfileId) => {
              if (project.actorCanAccessWorld(actorIds, worldProfileId)) return true;
              return world.canEditWorld(actorIds, worldProfileId);
            },
            canEditWorldProfile: (actorIds, worldProfileId) =>
              world.canEditWorld(actorIds, worldProfileId),
          },
          character: {
            getOwned: (actorId, characterId) =>
              character.getOwnedInventoryColumns(actorId, characterId),
            putOwned: (
              actorId,
              characterId,
              inventoryJson,
              schemaVersion,
              updatedAt,
              revalidateUnderLock,
            ) =>
              character.putOwnedInventoryColumns(
                actorId,
                characterId,
                inventoryJson,
                schemaVersion,
                updatedAt,
                revalidateUnderLock,
              ),
          },
        })
      : createInventoryPorts();
    const marketplace: MarketplacePorts = db
      ? createMarketplacePorts({ db })
      : createMarketplacePortsStub();
    const saga: SagaPorts = db
      ? createSagaPorts({
          db,
          authorize: permissions.authorize,
          project,
          loreAcl: permissions.sagaGovernance,
          world: {
            canEditWorld: (ids, worldId) => world.canEditWorld(ids, worldId),
            appendPromotedLoreFact: (worldId, fact) =>
              world.appendPromotedLoreFact(worldId, fact),
          },
          characterNames: { getDisplayName: (id) => character.getDisplayName(id) },
        })
      : createSagaPortsStub();
    const sessionProjectLookup = db ? createSessionProjectLookup(db) : null;
    const npcCreature: NpcCreaturePorts = db && sessionProjectLookup
      ? createNpcCreaturePorts({
          db,
          project,
          session: {
            sessionProjectId: (sessionId) =>
              sessionProjectLookup.projectIdForSession(sessionId),
            sessionBelongsToProject: (sessionId, projectId) =>
              sessionProjectLookup.projectIdForSession(sessionId) === projectId,
          },
          world: {
            canReadWorldProfile: (actorIds, worldProfileId) => {
              if (project.actorCanAccessWorld(actorIds, worldProfileId)) return true;
              return world.canEditWorld(actorIds, worldProfileId);
            },
            canEditWorldProfile: (actorIds, worldProfileId) =>
              world.canEditWorld(actorIds, worldProfileId),
          },
        })
      : createNpcCreaturePortsStub();
    const userProfile: UserProfilePorts = db
      ? createUserProfilePorts({
          db,
          dataDir: config.dataDir,
          // FE-HOST-08: authenticated display URL for AccountAvatarSection <img>.
          signAvatarUrl: (path) => {
            if (!path) return null;
            const base = config.auth?.baseURL?.replace(/\/$/, '') ?? '';
            if (!base) return null;
            return `${base}/api/v1/user-profile/me/avatar`;
          },
        })
      : createUserProfilePortsStub();
    const ops = createOpsPorts({
      isReady: () => ready,
      acceptMutations: () => acceptingMutations,
      dataDirFingerprint,
      authEnabled: Boolean(config.auth),
    });
    const health = createHealthUseCase(ops);
    const transport = createTransportUseCase({
      permissions,
      acceptMutations: () => acceptingMutations,
    });

    const fanoutLogPath = join(config.dataDir, 'realtime-fanout.jsonl');
    const onFanout = (message: RealtimeFanoutMessage) => {
      writeFileSync(
        fanoutLogPath,
        `${JSON.stringify({
          at: new Date().toISOString(),
          sessionId: message.sessionId,
          roomId: message.roomId,
          actorId: message.actorId,
          revision: message.revision,
          kind: message.kind,
        })}\n`,
        { flag: 'a', encoding: 'utf8' },
      );
    };

    // Session runtime + realtime rooms share one onCommitted publisher (ADR-ST-08).
    // Project ports required for lifecycle/access/recap ACL (create_project_session etc.).
    let realtimeRooms: ReturnType<typeof createRealtimeSessionRooms> | undefined;
    const sessionPorts = db
      ? createSessionPorts({
          db,
          project,
          onCommitted: (event) => {
            realtimeRooms?.onCommitted(event);
          },
        })
      : null;
    realtimeRooms = sessionPorts
      ? createRealtimeSessionRooms({ session: sessionPorts, onFanout })
      : undefined;
    /** CUT-04b — ephemeral lobby ready (host realtime fan-out; not durable). */
    const lobbyReadyHub = createLobbyReadyHub();
    const sessionInfraPorts = sessionPorts ? createSessionInfraPorts(sessionPorts) : null;

    // AIB-06 — after character/inventory/world/session ports exist (Owned + policy).
    const aibertoTools: AibertoToolsUseCases = createAibertoToolsUseCases({
      envGet: (key) => env[key],
      authorize: (actor) => permissions.authorize('aiberto.tools', actor, {}),
      authorizeWorldRead: (actor, resource) =>
        permissions.authorize('world.read', actor, resource),
      character,
      inventory,
      world,
      session: sessionPorts,
      rateLimitStore: createAibertoRateLimitStore(),
      budgetPerMinute: resolveAibertoToolsBudget(env.AIBERTO_TOOLS_RATE_LIMIT_PER_MINUTE),
    });

    const projectInfra: ProjectInfraPorts =
      db && sessionPorts
        ? createProjectInfraPorts({
            project,
            character,
            saga,
            world,
            permissions,
            session: sessionPorts,
            db,
            // FE-HOST-10: each remote demo user gets an owned Dornhain copy
            // (solo-link alone cannot cover admin + player).
            ensureOwnedDornhainStarter: (ownerUserId) => {
              const before = ensureDornhainDefaultCatalog(db, ownerUserId);
              return { projectId: before.projectId, created: before.seeded };
            },
          })
        : createProjectInfraPortsStub();

    const sagaInfra: SagaInfraPorts = db
      ? createSagaInfraPorts({ saga, project, world })
      : createSagaInfraPortsStub();

    const recordPing = () => {
      if (!acceptingMutations) return { ok: false as const, status: 503, error: 'host-shutting-down' };
      writeFileSync(pingLogPath, `${JSON.stringify({ at: new Date().toISOString() })}\n`, {
        flag: 'a',
        encoding: 'utf8',
      });
      return { ok: true as const };
    };

    const tryAuthorizedProjectTouch = (input: {
      actorId: string;
      projectId: string;
      claimedRole?: unknown;
      claimedOwnerUserId?: unknown;
    }) => {
      if (!acceptingMutations) return { ok: false as const, status: 503, error: 'host-shutting-down' };
      // Membership already authorized via Policy Service; claims are never persisted as authority.
      writeFileSync(
        projectTouchPath,
        `${JSON.stringify({
          at: new Date().toISOString(),
          actorId: input.actorId,
          projectId: input.projectId,
        })}\n`,
        { flag: 'a', encoding: 'utf8' },
      );
      return { ok: true as const, mutated: true };
    };

    const tryAuthorizedWorldTouch = (input: { actorId: string; worldId: string }) => {
      if (!acceptingMutations) return { ok: false as const, status: 503, error: 'host-shutting-down' };
      writeFileSync(
        worldTouchPath,
        `${JSON.stringify({
          at: new Date().toISOString(),
          actorId: input.actorId,
          worldId: input.worldId,
        })}\n`,
        { flag: 'a', encoding: 'utf8' },
      );
      return { ok: true as const, mutated: true };
    };

    // Handler is created once; authHandlerRef filled after cookie profile init in start().
    const authHandlerRef: { current: ReturnType<typeof wrapCookieAuthHandler> | null } = {
      current: null,
    };
    // Rebind thumbnail / model3d use-cases with durable AssetPorts (Codex P1).
    // Prefer Better Auth public origin; fall back to same-origin relative asset URLs.
    const assetPublicOrigin =
      config.auth?.baseURL?.replace(/\/$/, '') ||
      (config.host && config.port
        ? `http://${config.host === '0.0.0.0' ? '127.0.0.1' : config.host}:${config.port}`
        : '');
    itemThumbnail = createItemThumbnailUseCases({
      store: itemThumbnailStore,
      assets,
      publicOrigin: assetPublicOrigin,
    });
    const resolveUserMeshyConfigured = async (
      actor: import('../modules/identity/index.ts').Actor,
    ) => {
      try {
        // Meshy catalog modalities include image + 3d; null modality returns full catalog.
        const listed = await ai.listCredentials(actor);
        if (!listed.ok || !listed.value?.providers) return false;
        return listed.value.providers.some(
          (p) => p.providerId === 'meshy' && p.configured === true,
        );
      } catch {
        return false;
      }
    };
    itemModel3d = createItemModel3dUseCases({
      store: itemModel3dStore,
      assets,
      publicOrigin: assetPublicOrigin,
      meshyMockMode,
      meshyEnvConfigured,
      resolveUserMeshyConfigured,
      persistModel3dKey: (actorIds, definitionId, model3d) => {
        if (!inventory?.getDefinition || !inventory?.updateDefinition) return;
        const loaded = inventory.getDefinition(actorIds, definitionId);
        if (!loaded.ok || !loaded.value) return;
        const def = loaded.value;
        const nextPayload = { ...def.payload };
        if (model3d === null) {
          delete nextPayload.model3d;
        } else {
          nextPayload.model3d = model3d;
        }
        inventory.updateDefinition(actorIds, definitionId, {
          name: def.name,
          payload: nextPayload,
        });
      },
    });
    characterAvatarMeshy = createCharacterAvatarMeshyUseCases({
      store: characterAvatarMeshyStore,
      assets,
      publicOrigin: assetPublicOrigin,
      meshyMockMode,
      meshyEnvConfigured,
      resolveUserMeshyConfigured,
    });

    const ensureItemThumbnailDefinition = (
      actor: import('../modules/identity/index.ts').Actor,
      definitionId: string,
    ): void => {
      if (!definitionId || itemThumbnailStore.definitions.has(definitionId)) return;
      if (!inventory?.getDefinition) return;
      const actorIds = [actor.actorId];
      if (actor.kind === 'remote-account' && Array.isArray(actor.linkedSoloActorIds)) {
        for (const id of actor.linkedSoloActorIds) {
          if (typeof id === 'string' && id.length > 0) actorIds.push(id);
        }
      }
      const loaded = inventory.getDefinition(actorIds, definitionId);
      if (!loaded.ok || !loaded.value) return;
      const def = loaded.value;
      if (def.origin === 'standard') return;

      if (def.origin === 'world') {
        // Codex P1: readers must not become world owners — require edit authority.
        // canEditWorld ≡ world owner; pick the linked id that owns the world (never invent).
        if (!def.worldProfileId || !world?.canEditWorld) return;
        if (!world.canEditWorld(actorIds, def.worldProfileId)) return;
        const worldOwner =
          typeof def.ownerUserId === 'string' &&
          def.ownerUserId.length > 0 &&
          actorIds.includes(def.ownerUserId)
            ? def.ownerUserId
            : actorIds.find((id) => world.canEditWorld([id], def.worldProfileId!));
        if (!worldOwner) return;
        seedItemThumbnailDefinition(itemThumbnailStore, {
          id: def.id,
          scope: 'world',
          ownerUserId: worldOwner,
          worldProfileId: def.worldProfileId,
          status: def.status === 'archived' ? 'archived' : 'active',
          payload: {
            assetKey:
              typeof def.payload.assetKey === 'string' ? def.payload.assetKey : undefined,
            name: def.name,
            description:
              typeof def.payload.description === 'string'
                ? def.payload.description
                : undefined,
          },
        });
        return;
      }

      // personal
      if (typeof def.ownerUserId !== 'string' || !actorIds.includes(def.ownerUserId)) {
        return;
      }
      seedItemThumbnailDefinition(itemThumbnailStore, {
        id: def.id,
        scope: 'personal',
        ownerUserId: def.ownerUserId,
        worldProfileId: null,
        status: def.status === 'archived' ? 'archived' : 'active',
        payload: {
          assetKey:
            typeof def.payload.assetKey === 'string' ? def.payload.assetKey : undefined,
          name: def.name,
          description:
            typeof def.payload.description === 'string' ? def.payload.description : undefined,
        },
      });
    };

    const ensureItemModel3dDefinition = (
      actor: import('../modules/identity/index.ts').Actor,
      definitionId: string,
    ): void => {
      if (!definitionId || itemModel3dStore.definitions.has(definitionId)) return;
      if (!inventory?.getDefinition) return;
      const actorIds = [actor.actorId];
      if (actor.kind === 'remote-account' && Array.isArray(actor.linkedSoloActorIds)) {
        for (const id of actor.linkedSoloActorIds) {
          if (typeof id === 'string' && id.length > 0) actorIds.push(id);
        }
      }
      const loaded = inventory.getDefinition(actorIds, definitionId);
      if (!loaded.ok || !loaded.value) return;
      const def = loaded.value;
      if (def.origin === 'standard') return;

      if (def.origin === 'world') {
        if (!def.worldProfileId || !world?.canEditWorld) return;
        if (!world.canEditWorld(actorIds, def.worldProfileId)) return;
        const worldOwner =
          typeof def.ownerUserId === 'string' &&
          def.ownerUserId.length > 0 &&
          actorIds.includes(def.ownerUserId)
            ? def.ownerUserId
            : actorIds.find((id) => world.canEditWorld([id], def.worldProfileId!));
        if (!worldOwner) return;
        seedItemModel3dDefinition(itemModel3dStore, {
          id: def.id,
          scope: 'world',
          ownerUserId: worldOwner,
          worldProfileId: def.worldProfileId,
          status: def.status === 'archived' ? 'archived' : 'active',
          payload: {
            model3d:
              typeof def.payload.model3d === 'string' ? def.payload.model3d : undefined,
            assetKey:
              typeof def.payload.assetKey === 'string' ? def.payload.assetKey : undefined,
          },
        });
        return;
      }

      if (typeof def.ownerUserId !== 'string' || !actorIds.includes(def.ownerUserId)) {
        return;
      }
      seedItemModel3dDefinition(itemModel3dStore, {
        id: def.id,
        scope: 'personal',
        ownerUserId: def.ownerUserId,
        worldProfileId: null,
        status: def.status === 'archived' ? 'archived' : 'active',
        payload: {
          model3d: typeof def.payload.model3d === 'string' ? def.payload.model3d : undefined,
          assetKey:
            typeof def.payload.assetKey === 'string' ? def.payload.assetKey : undefined,
        },
      });
    };

    const handler = createRouteHandler({
      health,
      ops,
      permissions,
      identity,
      transport,
      realtime: realtimeRooms,
      lobbyReady: lobbyReadyHub,
      hostMode: config.mode,
      trustedOrigins: config.auth?.trustedOrigins ?? [],
      recordPing,
      authHandlerRef,
      tryAuthorizedProjectTouch,
      tryAuthorizedWorldTouch,
      aiCredentials,
      aiOllama,
      characterLore,
      aibertoAsk,
      aibertoTools,
      lookReferenceAnalysis,
      characterAvatarMeshy,
      sessionRecapGenerate,
      sessionMediaToken,
      itemThumbnail,
      ensureItemThumbnailDefinition,
      itemModel3d,
      ensureItemModel3dDefinition,
      character,
      world,
      npcCreature,
      look,
      inventory,
      project,
      sessionLookup: sessionProjectLookup,
      sessionInfra: sessionInfraPorts,
      projectInfra,
      sagaInfra,
      assets,
      marketplace,
      rulesets,
      userProfile,
    });

    return {
      config,
      dataDirFingerprint,
      schemaVersion,
      world,
      assets,
      uploads,
      media,
      ai,
      rulesets,
      look,
      character,
      inventory,
      marketplace,
      sessionInfra: sessionInfraPorts,
      npcCreature,
      userProfile,
      projectInfra,
      sagaInfra,
      saga,
      getAuth: () => betterAuth,
      isReady: () => ready,
      acceptMutations: () => acceptingMutations,
      async start() {
        if (server) return;

        if (config.auth) {
          const authDbPath = join(config.dataDir, 'auth.sqlite');
          const created = await createCookieAuthProfile({
            databasePath: authDbPath,
            baseURL: config.auth.baseURL,
            secret: config.auth.secret,
            trustedOrigins: config.auth.trustedOrigins,
            cookieSecure: config.auth.cookieSecure,
          });
          if (!created.ok) {
            throw new Error(created.error);
          }
          betterAuth = created.auth;
          authRuntime.auth = created.auth;
          authRuntime.origin = config.auth.baseURL;
          authRuntime.trustedOrigins = config.auth.trustedOrigins;
          authDbClose = () => {
            try {
              created.db.close();
            } catch {
              /* ignore */
            }
          };
          authHandlerRef.current = wrapCookieAuthHandler(
            toNodeHandler(created.auth),
            config.auth.baseURL,
          );
        }

        server = createServer((req, res) => {
          void Promise.resolve(handler(req, res)).catch(() => {
            sendJson(res, 500, { error: 'internal-error' });
          });
        });

        if (betterAuth && config.auth) {
          attachSessionWebSocket(server, {
            auth: betterAuth,
            origin: config.auth.baseURL,
            trustedOrigins: config.auth.trustedOrigins,
          });
        }

        await new Promise<void>((resolve, reject) => {
          server!.once('error', (err: NodeJS.ErrnoException) => {
            ready = false;
            reject(err);
          });
          server!.listen(config.port, config.host, () => {
            ready = true;
            resolve();
          });
        });
      },
      async stop() {
        acceptingMutations = false;
        ready = false;
        const current = server;
        server = null;
        betterAuth = null;
        authRuntime.auth = null;
        authRuntime.origin = null;
        authHandlerRef.current = null;
        if (authDbClose) {
          authDbClose();
          authDbClose = null;
        }
        if (db) {
          try {
            db.close();
          } catch {
            /* ignore */
          }
          db = null;
        }
        if (!current) return;
        await new Promise<void>((resolve, reject) => {
          current.close((err) => (err ? reject(err) : resolve()));
        });
      },
    };
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    return { error: redactLogMessage(message), code: 1 };
  }
}
