import test from 'node:test';
import assert from 'node:assert/strict';
import {
  validateSignupInput,
  validateLoginInput,
  registerAccountInList,
  authenticateAccountInList,
  attachLicenseInList,
  generateLicenseKey,
  getVisiblePortalTabs,
  resolvePortalTab,
} from './accountStore';

test('validateSignupInput enforces name, email, and 6-char password', () => {
  const bad = validateSignupInput({ fullName: 'A', email: 'invalid', password: '123' });
  assert.equal(bad.valid, false);
  assert.ok(bad.errors.fullName);
  assert.ok(bad.errors.email);
  assert.ok(bad.errors.password);

  const good = validateSignupInput({
    fullName: 'Araz',
    email: 'araz@syncrobyt.app',
    password: 'secretpassword',
  });
  assert.equal(good.valid, true);
  assert.deepEqual(good.errors, {});
});

test('validateLoginInput validates email and non-empty password', () => {
  const bad = validateLoginInput({ email: 'nope', password: '' });
  assert.equal(bad.valid, false);
  assert.ok(bad.errors.email);
  assert.ok(bad.errors.password);

  const good = validateLoginInput({ email: 'araz@syncrobyt.app', password: 'secret' });
  assert.equal(good.valid, true);
});

test('registerAccountInList prevents duplicates and authenticates properly', () => {
  const first = registerAccountInList([], {
    fullName: 'Araz',
    email: 'Araz@SyncroByt.app',
    password: 'mypassword',
  });
  assert.equal(first.ok, true);
  assert.equal(first.accounts.length, 1);
  assert.equal(first.account?.email, 'araz@syncrobyt.app');

  const dup = registerAccountInList(first.accounts, {
    fullName: 'Araz 2',
    email: 'araz@syncrobyt.app',
    password: 'otherpassword',
  });
  assert.equal(dup.ok, false);
  assert.ok(dup.error);

  const wrongPw = authenticateAccountInList(first.accounts, {
    email: 'araz@syncrobyt.app',
    password: 'wrong',
  });
  assert.equal(wrongPw.ok, false);

  const rightPw = authenticateAccountInList(first.accounts, {
    email: 'araz@syncrobyt.app',
    password: 'mypassword',
  });
  assert.equal(rightPw.ok, true);
  assert.equal(rightPw.account?.fullName, 'Araz');
});

test('attachLicenseInList assigns formatted SyncroByt license key to account', () => {
  const reg = registerAccountInList([], {
    fullName: 'Araz',
    email: 'araz@syncrobyt.app',
    password: 'mypassword',
  });
  const res = attachLicenseInList(reg.accounts, 'araz@syncrobyt.app', 'windows', '$3');
  assert.match(res.license.key, /^SYNC-2026-[A-F0-9]{4}-[A-F0-9]{4}$/);
  assert.equal(res.updatedAccount?.license?.key, res.license.key);
  assert.equal(res.updatedAccount?.license?.osPlatform, 'windows');
  assert.equal(res.updatedAccount?.license?.priceDisplay, '$3');
  assert.match(generateLicenseKey('test@example.com', 'windows'), /^SYNC-2026-/);
});

test('checkout tab only appears when user is logged in', () => {
  const loggedOutTabs = getVisiblePortalTabs(false).map((t) => t.id);
  assert.deepEqual(loggedOutTabs, ['signup', 'login']);
  assert.equal(loggedOutTabs.includes('checkout'), false);
  assert.equal(resolvePortalTab('checkout', false), 'signup');
  assert.equal(resolvePortalTab('login', false), 'login');

  const loggedInTabs = getVisiblePortalTabs(true).map((t) => t.id);
  assert.deepEqual(loggedInTabs, ['account', 'checkout']);
  assert.equal(resolvePortalTab('checkout', true), 'checkout');
  assert.equal(resolvePortalTab('signup', true), 'account');
});
