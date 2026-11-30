// Delegated-signing certificate lines (EDD sign-delegated-signing §7.2). Pure logic, no imports from the app,
// so it runs under `node --test`. Send writes the marks and checks the rendered certificate; Sign only reads.
export const MARK_LABEL = 'fleet-delegation-v1';
export const AUTH_LABEL = 'Board sign-in (Tailscale), authorized delegate';

type Json = Record<string, unknown>;
export type FieldRow = {
  id: number | string;
  recipientId: number;
  envelopeItemId: string;
  type: string;
  page: number;
  positionX: unknown;
  positionY: unknown;
  width: unknown;
  height: unknown;
  customText: string;
  inserted: boolean;
  fieldMeta: unknown;
};
export type RecipientRow = { id: number; signingStatus: string };
export type FleetExtras = {
  byRecipient: Record<number, { line: string; authLabel: string }>;
  documentSha256: string | null;
};

export const markText = (a: Json) => `Signed for ${a.principal} by ${a.delegate} (authorized)`;
export const certificateLine = (a: Json) =>
  `Signed by ${a.delegate} (${a.delegate_email}) for ${a.principal} \u2014 authorized delegate, ` +
  `grant ${a.grant} (${a.scope}; granted ${a.granted_at} by ${a.principal})`;
export const hashLine = (sha256: string) => `Document as sent \u00b7 SHA-256 ${sha256}`;

const round4 = (v: unknown) => Math.round(Number(v) * 10000) / 10000;

const attestationOf = (field: FieldRow): Json | null => {
  const meta = field.fieldMeta as Json | null;
  const label = typeof meta?.label === 'string' ? meta.label : '';
  if (!label.startsWith(`${MARK_LABEL} `)) return null;
  try {
    const parsed = JSON.parse(label.slice(MARK_LABEL.length + 1));
    return parsed && typeof parsed === 'object' ? (parsed as Json) : null;
  } catch {
    return null;
  }
};

/**
 * A line is emitted for a recipient only when: the team is managed, the recipient is SIGNED with a completed
 * audit row, and an INSERTED mark of that recipient carries exactly its own geometry, envelope, item, recipient
 * and an existing SIGNATURE field of that recipient, with the expected text. Lookalike TEXT is ignored.
 */
export const buildFleetExtras = (input: {
  envelopeId: string;
  teamId: number | string;
  managedTeamIds: string[];
  recipients: RecipientRow[];
  completedRecipientIds: Set<number>;
  fields: FieldRow[];
  documentSha256: string | null;
}): FleetExtras => {
  const none: FleetExtras = { byRecipient: {}, documentSha256: null };
  if (!input.managedTeamIds.includes(String(input.teamId))) return none;
  const byRecipient: FleetExtras['byRecipient'] = {};
  for (const recipient of input.recipients) {
    if (recipient.signingStatus !== 'SIGNED' || !input.completedRecipientIds.has(recipient.id)) continue;
    const valid = new Map<string, Json>();
    let rejected = false;
    for (const field of input.fields.filter((f) => f.recipientId === recipient.id)) {
      const a = attestationOf(field);
      if (!a) continue;
      const signature = input.fields.find(
        (f) => f.recipientId === recipient.id && f.type === 'SIGNATURE' && String(f.id) === String(a.signature_field),
      );
      const box = Array.isArray(a.box) ? a.box.map(round4) : [];
      const same =
        field.inserted &&
        field.type === 'TEXT' &&
        field.customText === markText(a) &&
        a.envelope === input.envelopeId &&
        a.item === field.envelopeItemId &&
        a.recipient === field.recipientId &&
        a.page === field.page &&
        signature !== undefined &&
        box.length === 4 &&
        box[0] === round4(field.positionX) &&
        box[1] === round4(field.positionY) &&
        box[2] === round4(field.width) &&
        box[3] === round4(field.height);
      if (same) valid.set(String(a.delegation), a);
      else rejected = true;
    }
    if (rejected || valid.size !== 1) continue; // one verified delegation per recipient, or no line at all
    const [attestation] = [...valid.values()];
    byRecipient[recipient.id] = { line: certificateLine(attestation), authLabel: AUTH_LABEL };
  }
  const any = Object.keys(byRecipient).length > 0;
  return { byRecipient, documentSha256: any ? input.documentSha256 : null };
};
