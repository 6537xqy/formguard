import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const D = require('../src/core/draft.js');

test('pageKey：去掉 utm 追踪参数和 #hash，其他参数保留', () => {
  const a = D.pageKey('https://mp.example.com/s/abc?utm_source=wechat&utm_medium=share#comments');
  const b = D.pageKey('https://mp.example.com/s/abc');
  assert.equal(a, b);
  assert.equal(a, 'https://mp.example.com/s/abc');

  const c = D.pageKey('https://mp.example.com/s/abc?page=2&utm_campaign=x');
  assert.equal(c, 'https://mp.example.com/s/abc?page=2');
});

test('pageKey：坏 URL 不会抛错', () => {
  assert.equal(D.pageKey('not a url'), 'not a url');
  assert.equal(D.pageKey(''), '');
});

test('敏感字段一律不保存', () => {
  const cases = [
    { type: 'password', name: 'pwd' },
    { type: 'text', autocomplete: 'cc-number' },
    { type: 'text', autocomplete: 'one-time-code' },
    { type: 'text', name: 'card_number' },
    { type: 'text', name: 'cvv' },
    { type: 'text', placeholder: '请输入验证码' },
    { type: 'text', name: 'idCard' },
    { type: 'hidden', name: 'csrf' },
    { type: 'file', name: 'upload' }
  ];
  cases.forEach((c) => assert.equal(D.isSensitive(c), true, JSON.stringify(c)));
});

test('普通文本框不会被误判为敏感', () => {
  const cases = [
    { type: 'text', name: 'comment', placeholder: '写点什么…' },
    { type: 'textarea', name: 'content' },
    { type: 'text', name: 'title', id: 'post-title' },
    { type: 'contenteditable', name: 'editor' }
  ];
  cases.forEach((c) => assert.equal(D.isSensitive(c), false, JSON.stringify(c)));
});

test('登录 / 支付类页面整体跳过', () => {
  assert.equal(D.isSensitiveUrl('https://example.com/login'), true);
  assert.equal(D.isSensitiveUrl('https://example.com/checkout/pay'), true);
  assert.equal(D.isSensitiveUrl('https://example.com/account/signin?next=/'), true);
  assert.equal(D.isSensitiveUrl('https://example.com/article/login-guide'), false);
  assert.equal(D.isSensitiveUrl('https://example.com/p/123'), false);
});

test('prune：过期草稿会被清掉', () => {
  const now = 1_800_000_000_000;
  const drafts = {
    'https://a.com/1': { pageKey: 'https://a.com/1', updatedAt: now - 1 * D.DAY },
    'https://a.com/2': { pageKey: 'https://a.com/2', updatedAt: now - 30 * D.DAY }
  };
  const left = D.prune(drafts, now, 14, 100);
  assert.deepEqual(Object.keys(left), ['https://a.com/1']);
});

test('prune：超过条数上限时只留最新的', () => {
  const now = 1_800_000_000_000;
  const drafts = {};
  for (let i = 0; i < 5; i++) {
    drafts['p' + i] = { pageKey: 'p' + i, updatedAt: now - i * 1000 };
  }
  const left = D.prune(drafts, now, 14, 2);
  assert.deepEqual(Object.keys(left).sort(), ['p0', 'p1']);
});

test('字数、条数、预览、时间文案', () => {
  const fields = { a: '你好', b: 'hello world' };
  assert.equal(D.charCount(fields), 13);
  assert.equal(D.fieldCount(fields), 2);
  assert.equal(D.preview('  一二三四五六  ', 3), '一二三…');
  assert.equal(D.preview('短'), '短');
  assert.equal(D.ago(Date.now() - 30 * 1000), '刚刚');
  assert.equal(D.ago(Date.now() - 5 * 60 * 1000), '5 分钟前');
  assert.equal(D.ago(Date.now() - 3 * 3600 * 1000), '3 小时前');
  assert.equal(D.ago(Date.now() - 2 * D.DAY), '2 天前');
});
