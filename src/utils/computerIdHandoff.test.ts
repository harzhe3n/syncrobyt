import test from 'node:test';
import assert from 'node:assert/strict';
import { parseComputerIdHandoff } from './computerIdHandoff';

test('parses and normalizes a Computer ID from the URL fragment', () => {
  assert.equal(
    parseComputerIdHandoff('#computerId=sbabcdefghjklmnpqr'),
    'SB-ABCD-EFGH-JKLM-NPQR'
  );
  assert.equal(
    parseComputerIdHandoff('#computerId=SB-ABCD-EFGH-JKLM-NPQR'),
    'SB-ABCD-EFGH-JKLM-NPQR'
  );
});

test('rejects invalid or missing Computer IDs in the URL fragment', () => {
  assert.equal(parseComputerIdHandoff('#computerId=not-a-computer-id'), null);
  assert.equal(parseComputerIdHandoff('#other=value'), null);
});
