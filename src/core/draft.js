/*!
 * FormGuard · 表单保险 — draft.js
 * 纯函数：页面标识、敏感字段判断、草稿清理、字数统计。
 */
(function (root, factory) {
  var api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  root.FormGuard = root.FormGuard || {};
  root.FormGuard.draft = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  var TRACKING = ['utm_source', 'utm_medium', 'utm_campaign', 'utm_term', 'utm_content', 'utm_id', 'fbclid', 'gclid', 'spm'];
  var DAY = 24 * 60 * 60 * 1000;

  var SKIP_TYPES = {
    password: 1, hidden: 1, file: 1, checkbox: 1, radio: 1,
    submit: 1, button: 1, image: 1, reset: 1
  };

  var SENSITIVE_AUTOCOMPLETE = /^(cc-|current-password|new-password|one-time-code)/i;
  var SENSITIVE_NAME = /pass(word|wd)?|pwd|passcode|cvv|cvc|csc|card[-_]?number|credit[-_]?card|id[-_]?card|iban|ssn|otp|totp|\bpin\b|secret|token|api[-_]?key|密码|口令|验证码|卡号|身份证|银行卡/i;

  /* 把同一篇文章的不同链接（带 utm / #hash）归到同一个页面标识 */
  function pageKey(url) {
    try {
      var u = new URL(url);
      var params = u.searchParams;
      for (var i = 0; i < TRACKING.length; i++) params.delete(TRACKING[i]);
      var qs = params.toString();
      u.hash = '';
      return u.origin + u.pathname + (qs ? '?' + qs : '');
    } catch (e) {
      return String(url || '');
    }
  }

  /* 敏感字段：密码、银行卡、验证码…… 一律不存 */
  function isSensitive(field) {
    field = field || {};
    var type = String(field.type || 'text').toLowerCase();
    if (SKIP_TYPES[type]) return true;

    var ac = String(field.autocomplete || '');
    if (ac && SENSITIVE_AUTOCOMPLETE.test(ac)) return true;

    var hay = [field.name, field.id, field.placeholder, field.label, field.autocomplete].join(' ');
    return SENSITIVE_NAME.test(hay);
  }

  /* 登录 / 支付 / 验证类页面整体跳过 */
  function isSensitiveUrl(url) {
    try {
      var u = new URL(url);
      return /(^|\/)(login|signin|sign-in|logout|register|signup|sign-up|checkout|payment|billing|auth|oauth|sso|verify|reset)(\/|$)/i.test(u.pathname);
    } catch (e) {
      return false;
    }
  }

  /* 按保留天数 + 最大条数清理草稿，返回留下的那份 */
  function prune(drafts, now, retentionDays, maxDrafts) {
    now = now || Date.now();
    var days = retentionDays > 0 ? retentionDays : 14;
    var max = maxDrafts > 0 ? maxDrafts : 100;
    var cutoff = now - days * DAY;

    var list = [];
    Object.keys(drafts || {}).forEach(function (key) {
      var d = drafts[key];
      if (!d || !d.updatedAt) return;
      if (d.updatedAt < cutoff) return;
      list.push(d);
    });

    list.sort(function (a, b) { return b.updatedAt - a.updatedAt; });

    var out = {};
    list.slice(0, max).forEach(function (d) {
      out[d.pageKey || ('k' + d.updatedAt)] = d;
    });
    return out;
  }

  function charCount(fields) {
    var n = 0;
    Object.keys(fields || {}).forEach(function (k) { n += String(fields[k] || '').length; });
    return n;
  }

  function fieldCount(fields) {
    return Object.keys(fields || {}).length;
  }

  function preview(text, max) {
    max = max || 60;
    var s = String(text == null ? '' : text).replace(/\s+/g, ' ').trim();
    return s.length > max ? s.slice(0, max) + '…' : s;
  }

  function ago(ts, now) {
    now = now || Date.now();
    var diff = Math.max(0, now - ts);
    var m = Math.floor(diff / 60000);
    if (m < 1) return '刚刚';
    if (m < 60) return m + ' 分钟前';
    var h = Math.floor(m / 60);
    if (h < 24) return h + ' 小时前';
    return Math.floor(h / 24) + ' 天前';
  }

  return {
    pageKey: pageKey,
    isSensitive: isSensitive,
    isSensitiveUrl: isSensitiveUrl,
    prune: prune,
    charCount: charCount,
    fieldCount: fieldCount,
    preview: preview,
    ago: ago,
    DAY: DAY
  };
});
