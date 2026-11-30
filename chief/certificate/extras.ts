import { createHash } from 'node:crypto';

import { prisma } from '@documenso/prisma';

import { getFileServerSide } from '../../packages/lib/universal/upload/get-file.server';
import { buildFleetExtras, hashLine } from './extras-core';
import type { FleetExtras } from './extras-core';

const managedTeamIds = () =>
  (process.env.FLEET_DELEGATION_TEAM_IDS ?? '')
    .split(',')
    .map((id) => id.trim())
    .filter(Boolean);

/** Called from generateCertificatePdf. No query runs for a team that is not configured as managed. */
export const fleetCertificateExtras = async (
  envelope: { id: string; teamId: number },
  recipients: { id: number; signingStatus: string }[],
  auditLogs: { DOCUMENT_RECIPIENT_COMPLETED: { data: { recipientId?: number } }[] },
): Promise<FleetExtras> => {
  if (!managedTeamIds().includes(String(envelope.teamId))) return { byRecipient: {}, documentSha256: null };
  const fields = await prisma.field.findMany({ where: { envelopeId: envelope.id } });
  const item = await prisma.envelopeItem.findFirst({
    where: { envelopeId: envelope.id },
    orderBy: { order: 'asc' },
    include: { documentData: true },
  });
  const bytes = item
    ? await getFileServerSide({ type: item.documentData.type, data: item.documentData.initialData })
    : null;
  return buildFleetExtras({
    envelopeId: envelope.id,
    teamId: envelope.teamId,
    managedTeamIds: managedTeamIds(),
    recipients,
    completedRecipientIds: new Set(
      auditLogs.DOCUMENT_RECIPIENT_COMPLETED.map((log) => log.data.recipientId).filter((id): id is number => id !== undefined),
    ),
    fields,
    documentSha256: bytes ? createHash('sha256').update(bytes).digest('hex') : null,
  });
};

/** One text run per line (Send's post-seal check extracts it as one string). Pass `Konva.Text`. */
export const renderFleetLine = <T extends new (config: Record<string, unknown>) => unknown>(
  Text: T,
  text: string,
  options: Record<string, unknown>,
) => new Text({ fontFamily: 'Inter', wrap: 'char', lineHeight: 1.2, ...options, text }) as InstanceType<T>;

export { hashLine };
