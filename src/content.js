/*!
 * FormGuard · 表单保险 — content.js
 * 监听输入 → 防抖保存到 chrome.storage.local；重新打开页面时提示恢复；提交表单后自动清理。
 */
(function () {
  'use strict';
  if (window.__formguardReady) return;
  window.__formguardReady = true;

  var Core = window.FormGuard.draft;
  var DEFAULTS = { enabled: true, retentionDays: 14, maxDrafts: 100 };
  var TEXT_TYPES = { text: 1, search: 1, email: 1, url: 1, tel: 1, number: 1 };
  var SAVE_DELAY = 700;

  var settings = Object.assign({}, DEFAULTS);
  var pageKey = Core.pageKey(location.href);
  var storeKey = 'fg:draft:' + pageKey;
  var timer = null;
  var writeChain = Promise.resolve();
  var lastDraft = null;

  /* ---------------- 字段识别 ---------------- */

  function isTextField(el) {
    if (!el || el.nodeType !== 1) return false;
    if (el.tagName === 'TEXTAREA') return true;
    if (el.tagName === 'INPUT') {
      var type = (el.getAttribute('type') || 'text').toLowerCase();
      return !!TEXT_TYPES[type];
    }
    return !!el.isContentEditable;
  }

  function describe(el) {
    return {
      type: el.tagName === 'INPUT' ? (el.getAttribute('type') || 'text')
        : (el.isContentEditable ? 'contenteditable' : 'textarea'),
      name: el.getAttribute('name') || '',
      id: el.id || '',
      placeholder: el.getAttribute('placeholder') || '',
      autocomplete: el.getAttribute('autocomplete') || ''
    };
  }

  function inPasswordForm(el) {
    var form = el.form || (el.closest && el.closest('form'));
    if (!form) return false;
    return !!form.querySelector('input[type="password"]');
  }

  function fieldKey(el, all) {
    if (el.id) return 'id:' + el.id;
    var name = el.getAttribute('name');
    if (name) return 'name:' + name;
    return 'idx:' + all.indexOf(el);
  }

  function collectFields() {
    var nodes = document.querySelectorAll('input, textarea, [contenteditable]');
    var all = Array.prototype.slice.call(nodes);
    var seen = {};
    var out = [];

    for (var i = 0; i < all.length; i++) {
      var el = all[i];
      if (!isTextField(el)) continue;
      if (el.disabled || el.readOnly) continue;
      if (Core.isSensitive(describe(el))) continue;
      if (inPasswordForm(el)) continue;

      var key = fieldKey(el, all);
      if (seen[key]) continue;
      seen[key] = true;
      out.push({ el: el, key: key });
    }
    return out;
  }

  function readValue(el) {
    if (el.isContentEditable) return (el.innerText || el.textContent || '').replace(/\u00a0/g, ' ').trim();
    return el.value || '';
  }

  function writeValue(el, value) {
    if (el.isContentEditable) {
      el.textContent = value;
      el.dispatchEvent(new Event('input', { bubbles: true }));
      return;
    }
    var proto = el.tagName === 'TEXTAREA' ? HTMLTextAreaElement.prototype : HTMLInputElement.prototype;
    var setter = Object.getOwnPropertyDescriptor(proto, 'value').set;
    setter.call(el, value);
    el.dispatchEvent(new Event('input', { bubbles: true }));
    el.dispatchEvent(new Event('change', { bubbles: true }));
  }

  /* ---------------- 保存 ---------------- */

  function snapshot() {
    var fields = {};
    var count = 0;
    collectFields().forEach(function (f) {
      var v = readValue(f.el);
      if (v && v.trim()) {
        fields[f.key] = v;
        count++;
      }
    });
    return { fields: fields, count: count };
  }

  function scheduleSave() {
    if (!settings.enabled) return;
    clearTimeout(timer);
    timer = setTimeout(save, SAVE_DELAY);
  }

  function save() {
    var snap = snapshot();

    if (!snap.count) {
      lastDraft = null;
      writeChain = writeChain.then(function () {
        return chrome.storage.local.remove(storeKey);
      }).catch(function () {});
      return;
    }

    var draft = {
      pageKey: pageKey,
      url: location.href,
      title: document.title || '',
      updatedAt: Date.now(),
      fields: snap.fields,
      count: snap.count
    };
    lastDraft = draft;

    writeChain = writeChain.then(function () {
      var patch = {};
      patch[storeKey] = draft;
      return chrome.storage.local.set(patch);
    }).catch(function () {});
  }

  function loadDraft() {
    return chrome.storage.local.get(storeKey).then(function (res) {
      return res[storeKey] || null;
    }).catch(function () { return null; });
  }

  /* ---------------- 恢复 ---------------- */

  function applyDraft(draft, force) {
    if (!draft || !draft.fields) return 0;
    var map = {};
    collectFields().forEach(function (f) { map[f.key] = f.el; });

    var restored = 0;
    Object.keys(draft.fields).forEach(function (key) {
      var el = map[key];
      if (!el) return;
      var cur = readValue(el);
      if (!force && cur && cur.trim()) return;
      writeValue(el, draft.fields[key]);
      restored++;
    });
    return restored;
  }

  /* ---------------- 提示条 ---------------- */

  function removeToast() {
    var old = document.getElementById('formguard-toast-host');
    if (old) old.remove();
  }

  function showToast(draft) {
    removeToast();

    var host = document.createElement('div');
    host.id = 'formguard-toast-host';
    host.style.cssText = 'all:initial;position:fixed;right:18px;bottom:18px;z-index:2147483647;';
    var shadow = host.attachShadow({ mode: 'open' });

    var minutes = Core.ago(draft.updatedAt);
    var chars = Core.charCount(draft.fields);

    shadow.innerHTML =
      '<style>' +
      '.box{font-family:-apple-system,BlinkMacSystemFont,"Segoe UI","PingFang SC","Microsoft YaHei",sans-serif;' +
      'background:#1f2937;color:#f9fafb;border-radius:14px;padding:14px 16px;width:330px;box-shadow:0 12px 32px rgba(0,0,0,.28);font-size:13px;line-height:1.6}' +
      '.t{font-weight:600;margin:0 0 4px;font-size:13.5px}' +
      '.d{margin:0 0 12px;color:#cbd5e1;font-size:12.5px}' +
      '.row{display:flex;gap:8px}' +
      'button{font-family:inherit;font-size:12.5px;border-radius:9px;padding:7px 12px;cursor:pointer;border:1px solid transparent}' +
      '.ok{background:#f59e0b;color:#1f2937;font-weight:600;flex:1}' +
      '.no{background:transparent;color:#cbd5e1;border-color:#475569}' +
      '</style>' +
      '<div class="box">' +
      '<p class="t">表单保险：发现一份草稿</p>' +
      '<p class="d">' + minutes + ' 保存过，' + Core.fieldCount(draft.fields) + ' 处内容，共 ' + chars + ' 字。要恢复到页面上吗？</p>' +
      '<div class="row"><button class="ok" type="button">恢复</button><button class="no" type="button">忽略</button></div>' +
      '</div>';

    shadow.querySelector('.ok').addEventListener('click', function () {
      var n = applyDraft(draft, false);
      removeToast();
      if (n) flash('已恢复 ' + n + ' 处内容 ✓');
    });
    shadow.querySelector('.no').addEventListener('click', removeToast);

    (document.body || document.documentElement).appendChild(host);
  }

  function flash(text) {
    var host = document.createElement('div');
    host.style.cssText = 'all:initial;position:fixed;right:18px;bottom:18px;z-index:2147483647;';
    var shadow = host.attachShadow({ mode: 'open' });
    shadow.innerHTML =
      '<style>.b{font-family:-apple-system,"PingFang SC","Microsoft YaHei",sans-serif;background:#065f46;color:#ecfdf5;' +
      'padding:10px 14px;border-radius:10px;font-size:13px;box-shadow:0 8px 24px rgba(0,0,0,.2)}</style>' +
      '<div class="b">' + text + '</div>';
    (document.body || document.documentElement).appendChild(host);
    setTimeout(function () { host.remove(); }, 2400);
  }

  /* ---------------- 事件 ---------------- */

  function onEdit(ev) {
    var t = ev.target;
    if (!t || t.nodeType !== 1) return;
    if (!isTextField(t)) return;
    scheduleSave();
  }

  function onSubmit(ev) {
    // 表单提交了，说明内容已经交出去，草稿可以清掉
    var form = ev.target;
    if (!form || form.nodeType !== 1) return;
    if (!form.querySelector || !form.querySelector('textarea, input')) return;
    clearTimeout(timer);
    lastDraft = null;
    writeChain = writeChain.then(function () {
      return chrome.storage.local.remove(storeKey);
    }).catch(function () {});
  }

  function attach() {
    document.addEventListener('input', onEdit, true);
    document.addEventListener('change', onEdit, true);
    document.addEventListener('submit', onSubmit, true);
  }

  function checkDraft() {
    loadDraft().then(function (draft) {
      if (!draft || !draft.fields) return;
      if (Date.now() - draft.updatedAt < 1500) return; // 刚刚保存的，不用提示

      // 页面上已经有内容了，就不打扰
      var hasContent = collectFields().some(function (f) {
        var v = readValue(f.el);
        return v && v.trim();
      });
      if (hasContent) return;

      showToast(draft);
    });
  }

  /* ---------------- 和 popup 通信 ---------------- */

  chrome.runtime.onMessage.addListener(function (msg, sender, sendResponse) {
    if (!msg || typeof msg.type !== 'string' || msg.type.indexOf('fg:') !== 0) return;

    if (msg.type === 'fg:status') {
      loadDraft().then(function (draft) {
        sendResponse({ ok: true, pageKey: pageKey, draft: draft, enabled: settings.enabled });
      });
      return true;
    }

    if (msg.type === 'fg:restore') {
      loadDraft().then(function (draft) {
        var n = draft ? applyDraft(draft, true) : 0;
        sendResponse({ ok: !!draft, restored: n });
      });
      return true;
    }

    if (msg.type === 'fg:clear') {
      clearTimeout(timer);
      lastDraft = null;
      chrome.storage.local.remove(storeKey).then(function () {
        sendResponse({ ok: true });
      });
      return true;
    }
  });

  /* ---------------- 启动 ---------------- */

  chrome.storage.local.get('fg:settings').then(function (res) {
    settings = Object.assign({}, DEFAULTS, res['fg:settings'] || {});
    if (!settings.enabled) return;
    if (Core.isSensitiveUrl(location.href)) return;
    attach();
    setTimeout(checkDraft, 800);
  }).catch(function () {});
})();
