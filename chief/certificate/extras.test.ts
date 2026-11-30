// Run: node --experimental-strip-types --test chief/certificate/extras.test.ts
import assert from 'node:assert/strict';
import test from 'node:test';

import { AUTH_LABEL, MARK_LABEL, buildFleetExtras, certificateLine, hashLine, markText } from './extras-core.ts';

const attestation = {
  v: 1, delegation: 'op-1', envelope: 'env_1', item: 'item_1', recipient: 7, signature_field: '11', page: 1,
  box: [10, 55.3, 30, 2], delegate: 'Becki Brown', delegate_email: 'becki@example.test', principal: 'Dan Whaley',
  grant: 'DG-7Q2K9M4P', scope: 'All requests', granted_at: '2026-11-30',
};
const sig = { id: 11, recipientId: 7, envelopeItemId: 'item_1', type: 'SIGNATURE', page: 1, positionX: 10, positionY: 50,
  width: 30, height: 5, customText: '', inserted: true, fieldMeta: { type: 'signature' } };
const mark = (over = {}, att: Record<string, unknown> = attestation) => ({ id: 12, recipientId: 7, envelopeItemId: 'item_1',
  type: 'TEXT', page: 1, positionX: 10, positionY: 55.3, width: 30, height: 2, inserted: true,
  customText: markText(att), fieldMeta: { type: 'text', label: `${MARK_LABEL} ${JSON.stringify(att)}` }, ...over });
const base = (fields: unknown[], over = {}) => ({ envelopeId: 'env_1', teamId: 3, managedTeamIds: ['3'],
  recipients: [{ id: 7, signingStatus: 'SIGNED' }], completedRecipientIds: new Set([7]), fields: fields as never[],
  documentSha256: 'a'.repeat(64), ...over });

test('a completed, bound, inserted mark yields the exact line, auth label and hash', () => {
  const out = buildFleetExtras(base([sig, mark()]));
  assert.equal(out.byRecipient[7].line,
    'Signed by Becki Brown (becki@example.test) for Dan Whaley \u2014 authorized delegate, grant DG-7Q2K9M4P (All requests; granted 2026-11-30 by Dan Whaley)');
  assert.equal(out.byRecipient[7].authLabel, AUTH_LABEL);
  assert.equal(out.documentSha256, 'a'.repeat(64));
  assert.equal(hashLine('x'), 'Document as sent \u00b7 SHA-256 x');
  assert.equal(out.byRecipient[7].line, certificateLine(attestation));
});

test('lookalike TEXT typed by a signer (no label) is ignored', () => {
  const lookalike = { ...mark(), fieldMeta: { type: 'text' }, customText: 'Signed for Dan Whaley by Becki Brown (authorized)' };
  assert.deepEqual(buildFleetExtras(base([sig, lookalike])), { byRecipient: {}, documentSha256: null });
});

test('an unmanaged team gets no lines', () => {
  assert.deepEqual(buildFleetExtras(base([sig, mark()], { teamId: 9 })).byRecipient, {});
});

test('a recipient that has not completed gets no line', () => {
  assert.deepEqual(buildFleetExtras(base([sig, mark()], { completedRecipientIds: new Set() })).byRecipient, {});
  assert.deepEqual(buildFleetExtras(base([sig, mark()], { recipients: [{ id: 7, signingStatus: 'NOT_SIGNED' }] })).byRecipient, {});
});

test('a moved, altered, uninserted or mis-bound mark gives no line', () => {
  for (const over of [{ positionY: 60 }, { customText: 'Signed for Dan Whaley by Mallory (authorized)' }, { inserted: false },
    { recipientId: 8 }, { page: 2 }, { envelopeItemId: 'other' }]) {
    assert.deepEqual(buildFleetExtras(base([sig, mark(over)])).byRecipient, {}, JSON.stringify(over));
  }
  assert.deepEqual(buildFleetExtras(base([mark()])).byRecipient, {}, 'no SIGNATURE field to bind to');
  assert.deepEqual(buildFleetExtras(base([sig, mark({}, { ...attestation, envelope: 'env_2' })])).byRecipient, {});
});

test('one bad mark among several removes the line; two different delegations give none', () => {
  assert.deepEqual(buildFleetExtras(base([sig, mark(), mark({ id: 13, positionY: 1 })])).byRecipient, {});
  const other = { ...attestation, delegation: 'op-2' };
  assert.deepEqual(buildFleetExtras(base([sig, mark(), mark({ id: 13 }, other)])).byRecipient, {});
});
