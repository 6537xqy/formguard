/*!
 * FormGuard · 表单保险 — popup.js
 */
'use strict';

const $ = (sel) => document.querySelector(sel);
const Core = window.FormGuard.draft;

const DEFAULT_SETTINGS = { enabled: true, retentionDays: 14, maxDrafts: 100 };

let tabId = null;
let settings = Object.assign({}, DEFAULT_SETTINGS);
let pageKeyNow = '';
let status = null;

async function copyText(text) {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch (e) {
    const ta = document.createElement('textarea');
    ta.value = text;
    document.body.appendChild(ta);
    ta.select();
    let ok = false;
    try { ok = document.execCommand('copy'); } catch (err) { ok = false; }
    ta.remove();
    return ok;
  }
}

function flash(btn, text) {
  const original = btn.textContent;
  btn.textContent = text;
  setTimeout(() => { btn.textContent = original; }, 1300);
}

function draftText(draft) {
  return Object.keys(draft.fields || {}).map((k) => draft.fields[k]).join('\n\n');
}

async function loadSettings() {
  const res = await chrome.storage.local.get('fg:settings');
  settings = Object.assign({}, DEFAULT_SETTINGS, res['fg:settings'] || {});
}

async function allDrafts() {
  const all = await chrome.storage.local.get(null);
  return Object.keys(all)
    .filter((k) => k.indexOf('fg:draft:') === 0)
    .map((k) => all[k])
    .filter((d) => d && d.fields)
    .sort((a, b) => b.updatedAt - a.updatedAt);
}

function el(tag, cls, text) {
  const node = document.createElement(tag);
  if (cls) node.className = cls;
  if (text != null) node.textContent = text;
  return node;
}

function renderCurrent() {
  const box = $('#current');
  box.innerHTML = '';

  const draft = status && status.draft;
  if (!draft) {
    box.className = 'card card--empty';
    box.textContent = '这一页还没有草稿～在上面输入内容，就会自动帮你存一份。';
    return;
  }

  box.className = 'card';
  box.appendChild(el('p', 'card-title', draft.title || '（无标题页面）'));
  box.appendChild(el('p', 'card-sub',
    Core.ago(draft.updatedAt) + '保存 · ' + Core.fieldCount(draft.fields) + ' 处内容 · 共 ' + Core.charCount(draft.fields) + ' 字'));

  const firstKey = Object.keys(draft.fields)[0];
  if (firstKey) box.appendChild(el('p', 'snippet', Core.preview(draft.fields[firstKey], 120)));

  const actions = el('div', 'actions');

  const restore = el('button', 'btn btn--primary', '恢复到页面');
  restore.addEventListener('click', async () => {
    const res = await chrome.tabs.sendMessage(tabId, { type: 'fg:restore' }).catch(() => null);
    if (res && res.ok) flash(restore, '已恢复 ' + res.restored + ' 处 ✓');
    else flash(restore, '请刷新页面后再试');
  });

  const copy = el('button', 'btn', '复制');
  copy.addEventListener('click', async () => {
    const ok = await copyText(draftText(draft));
    flash(copy, ok ? '已复制 ✓' : '失败');
  });

  const del = el('button', 'btn btn--danger', '删除');
  del.addEventListener('click', async () => {
    await chrome.tabs.sendMessage(tabId, { type: 'fg:clear' }).catch(() => null);
    await chrome.storage.local.remove('fg:draft:' + draft.pageKey).catch(() => {});
    refresh();
  });

  actions.appendChild(restore);
  actions.appendChild(copy);
  actions.appendChild(del);
  box.appendChild(actions);
}

function renderOthers(list) {
  const box = $('#others');
  box.innerHTML = '';
  const others = list.filter((d) => d.pageKey !== pageKeyNow);
  $('#others-count').textContent = others.length ? '· ' + others.length : '';

  if (!others.length) {
    box.appendChild(el('p', 'empty-note', '还没有其他页面的草稿'));
    return;
  }

  others.slice(0, 30).forEach((d) => {
    const row = el('div', 'row');

    const main = el('div', 'row-main');
    main.appendChild(el('p', 'row-title', d.title || d.url || '（无标题页面）'));
    main.appendChild(el('p', 'row-sub', Core.ago(d.updatedAt) + ' · ' + Core.charCount(d.fields) + ' 字'));
    row.appendChild(main);

    const copy = el('button', 'btn', '复制');
    copy.addEventListener('click', async () => {
      const ok = await copyText(draftText(d));
      flash(copy, ok ? '✓' : '失败');
    });

    const del = el('button', 'btn btn--danger', '删');
    del.addEventListener('click', async () => {
      await chrome.storage.local.remove('fg:draft:' + d.pageKey);
      refresh();
    });

    row.appendChild(copy);
    row.appendChild(del);
    box.appendChild(row);
  });
}

async function refresh() {
  const list = await allDrafts();
  renderCurrent();
  renderOthers(list);
}

async function boot() {
  await loadSettings();
  $('#toggle').checked = settings.enabled !== false;

  try {
    const tabs = await chrome.tabs.query({ active: true, currentWindow: true });
    tabId = tabs[0] && tabs[0].id;
  } catch (e) { tabId = null; }

  if (tabId) {
    status = await chrome.tabs.sendMessage(tabId, { type: 'fg:status' }).catch(() => null);
    pageKeyNow = (status && status.pageKey) || '';
  }
  if (!status) pageKeyNow = '';

  await refresh();
}

$('#toggle').addEventListener('change', async (ev) => {
  settings.enabled = ev.target.checked;
  await chrome.storage.local.set({ 'fg:settings': settings });
});

$('#clear-all').addEventListener('click', async () => {
  const all = await chrome.storage.local.get(null);
  const keys = Object.keys(all).filter((k) => k.indexOf('fg:draft:') === 0);
  if (keys.length) await chrome.storage.local.remove(keys);
  refresh();
});

boot();
