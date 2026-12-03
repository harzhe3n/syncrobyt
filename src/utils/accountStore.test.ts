import test from 'node:test';
import assert from 'node:assert/strict';
import {
  validateSignupInput,
  validateLoginInput,
  getVisiblePortalTabs,
  resolvePortalTab,
} from './accountStore';

test('validateSignupInput enforces name, email, Iraqi phone, and 6-char password', () => {
  const bad = validateSignupInput({ fullName: 'A', email: 'invalid', phone: '123', password: '123' });
  assert.equal(bad.valid, false);
  assert.ok(bad.errors.fullName);
  assert.ok(bad.errors.email);
  assert.ok(bad.errors.phone);
  assert.ok(bad.errors.password);

  const good = validateSignupInput({
    fullName: 'Araz',
    email: 'araz@syncrobyt.app',
    phone: '0750 123 4567',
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
