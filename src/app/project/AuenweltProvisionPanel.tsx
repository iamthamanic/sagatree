/**
 * AuenweltProvisionPanel — Opt-in Auenwelt test-saga provision UI (Phase B).
 * Location: src/app/project/AuenweltProvisionPanel.tsx
 *
 * Dornhain remains the default starter. This panel never auto-runs on load.
 */
import { useState } from 'react';
import { AUENWELT_JOURNEY, AUENWELT_PACKAGE_ID } from '../../domains/world/auenwelt';
import { projectService } from '../../infrastructure/project/project-service';
import { Button } from '../../shared/ui/button';

export type AuenweltProvisionPanelProps = {
  readonly onProvisioned?: () => void;
};

export function AuenweltProvisionPanel({ onProvisioned }: AuenweltProvisionPanelProps) {
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const provision = async () => {
    setBusy(true);
    setError(null);
    setMessage(null);
    try {
      const result = await projectService.provisionAuenweltTestSaga(false);
      const journey = result.journey.length > 0 ? result.journey.join(' → ') : AUENWELT_JOURNEY.join(' → ');
      setMessage(
        result.created
          ? `Auenwelt angelegt · ${result.projectPublicId || result.projectId} · ${journey}`
          : `Auenwelt bereits vorhanden · ${result.projectPublicId || result.projectId} (idempotent)`,
      );
      onProvisioned?.();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Auenwelt-Provision fehlgeschlagen');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div
      className="space-y-2 rounded-md border border-border/70 p-3"
      data-auenwelt-provision="v1"
    >
      <h3 className="text-sm font-medium">Auenwelt — Test-Saga</h3>
      <p className="text-xs text-muted-foreground">
        Eigenständige Welt + Saga + Abenteuer. Dornhain bleibt unverändert und Default.
      </p>
      <p className="text-xs text-muted-foreground" data-auenwelt-package-id>
        {AUENWELT_PACKAGE_ID} · {AUENWELT_JOURNEY.join(' → ')}
      </p>
      <Button
        type="button"
        size="sm"
        className="min-h-11"
        disabled={busy}
        data-auenwelt-provision-run
        onClick={() => void provision()}
      >
        {busy ? 'Provisioniert…' : 'Auenwelt provisionieren'}
      </Button>
      {message ? (
        <p className="text-xs text-muted-foreground" data-auenwelt-provision-message>
          {message}
        </p>
      ) : null}
      {error ? (
        <p className="text-xs text-destructive" role="alert" data-auenwelt-provision-error>
          {error}
        </p>
      ) : null}
    </div>
  );
}
