import { test } from 'node:test';
import assert from 'node:assert/strict';
import { ENTRIES, LIBRARIES, DEMO_CODE, CODE_LIFETIME, MAX_ATTEMPTS, normalizeIdentifier, isIdentifier, validateCode, createAccount, changeRelation, getAccess, filterHistory, countMessages } from '../src/model.js';

test('catalog contains eight independent ports across three libraries', () => {
  assert.equal(new Set(ENTRIES.map(entry => entry.id)).size, 8);
  assert.equal(new Set(ENTRIES.map(entry => entry.system)).size, 6);
  assert.equal(LIBRARIES.length, 3);
});

test('normalized phone and email identifiers and challenge limits', () => {
  const identifier = normalizeIdentifier(' Demo@Example.COM ');
  assert.equal(identifier, 'demo@example.com');
  const challenge = { identifier, sentAt: 100, attempts: 0 };
  assert.equal(isIdentifier('13800001234'), true);
  assert.equal(isIdentifier(identifier), true);
  assert.equal(isIdentifier('invalid@example'), false);
  assert.equal(validateCode(challenge, identifier, DEMO_CODE, 101), '');
  assert.match(validateCode(challenge, identifier, '000000', 101), /错误/);
  assert.match(validateCode(challenge, 'other@example.com', DEMO_CODE, 101), /先为当前/);
  assert.match(validateCode(challenge, identifier, DEMO_CODE, 100 + CODE_LIFETIME), /过期/);
  assert.match(validateCode({ ...challenge, attempts: MAX_ATTEMPTS }, identifier, DEMO_CODE, 101), /上限/);
});

test('registration reuses an existing account and isolates history', () => {
  const state = { accounts: [] };
  const first = createAccount(state, '13800001234', ['expert']);
  const duplicate = createAccount(state, '13800001234');
  const second = createAccount(state, 'second@example.com');
  assert.equal(duplicate.isNew, false);
  assert.equal(duplicate.account.id, first.account.id);
  assert.equal(changeRelation(first.account, ENTRIES[1], 'bind', 1), true);
  assert.equal(first.account.relations.expert.phone, '138****1234');
  assert.deepEqual(second.account.history, []);
});

test('business access separates roles; bind, unbind and rebind are traceable', () => {
  const { account } = createAccount({ accounts: [] }, 'demo@example.com', ['expert', 'member']);
  const expert = ENTRIES.find(entry => entry.id === 'expert');
  const admin = ENTRIES.find(entry => entry.id === 'talent-admin');
  const member = ENTRIES.find(entry => entry.id === 'member');
  assert.equal(getAccess(undefined, expert), 'login');
  assert.equal(getAccess(account, admin), 'denied');
  assert.equal(changeRelation(account, admin, 'bind', 0), false);
  assert.equal(getAccess(account, expert), 'business-login');
  assert.equal(changeRelation(account, member, 'bind', 1), true);
  assert.equal(changeRelation(account, expert, 'bind', 2), true);
  assert.equal(changeRelation(account, expert, 'bind', 3), false);
  assert.equal(getAccess(account, expert), 'sso');
  assert.equal(changeRelation(account, expert, 'unbind', 4), true);
  assert.equal(getAccess(account, expert), 'business-login');
  assert.equal(getAccess(account, member), 'sso');
  assert.equal(changeRelation(account, expert, 'bind', 5), true);
  assert.deepEqual(filterHistory(account, '人才库').map(record => record.action), ['bind', 'unbind', 'bind']);
  assert.equal(filterHistory(account, '人才库', 'unbind').length, 1);
});

test('notification count uses grants and only unread notices', () => {
  const { account } = createAccount({ accounts: [] }, 'demo@example.com', ['expert']);
  const messages = [{ id: 't', entryId: 'expert', kind: 'todo' }, { id: 'n', entryId: 'expert', kind: 'notice' }, { id: 'other', entryId: 'member', kind: 'notice' }];
  assert.equal(countMessages(messages, account), 2);
  account.read.push('n');
  assert.equal(countMessages(messages, account), 1);
});
