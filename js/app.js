/* Open Policy Library: Application Controller
   Universal policy lifecycle, tracked changes, review cycles, and governing authority
   alignment platform for K12 school districts and higher education institutions. */

(() => {
  const STORAGE_KEY = 'open_policy_library_state_v3';
  const SETTINGS_KEY = 'open_policy_library_settings_v1';

  const STAGES = [
    ['drafting', 'Drafting'],
    ['review', 'In Review'],
    ['final', 'Final Review'],
    ['approval', 'In Approval'],
    ['approved', 'Approved'],
    ['published', 'Published'],
    ['retired', 'Retired']
  ];
  const STAGE_MAP = Object.fromEntries(STAGES);
  const DRAFT_STATUSES = ['Drafting', 'In Review', 'Final Review', 'In Approval', 'Approved', 'Published', 'Withdrawn'];
  const ITEM_STATUSES = ['Not Started', 'In Review', 'Changes Drafted', 'No Changes Needed', 'Retire Proposed', 'Sent to Owner', 'Done'];
  const ROLES = ['Super Administrator', 'Policy Administrator', 'Policy Owner', 'Reviewer', 'Viewer'];

  let STATE = null;
  let SETTINGS = { geminiApiKey: '', syncUrl: '', autoSync: false };
  const UI = {
    view: 'leadership',
    id: null,
    publicMode: false,
    manualTab: 'contents',
    manualQ: '',
    manualPolicyId: null,
    manualFavorites: [],
    manualExpandAll: true,
    regFilter: { q: '', area: '', status: '', stage: '', due: '' },
    alignFilter: { q: '', verdict: '' },
    draftFilter: { q: '', kind: '', showClosed: false },
    draftMode: 'tracked',
    draftCategory: '',
    schedTab: 'over',
    browseAuthId: null,
    searchQ: '',
    askThread: [],
    actFilter: { q: '', kind: '' }
  };

  const $ = id => document.getElementById(id);
  const E = window.PolicyEngine;

  function h(tag, attrs, ...children) {
    const el = document.createElement(tag);
    for (const [k, v] of Object.entries(attrs || {})) {
      if (v === null || v === undefined || v === false) continue;
      if (k === 'class') el.className = v;
      else if (k === 'html') el.innerHTML = v;
      else if (k.startsWith('on') && typeof v === 'function') el.addEventListener(k.slice(2), v);
      else el.setAttribute(k, v === true ? '' : String(v));
    }
    for (const kid of children.flat(Infinity)) {
      if (kid === null || kid === undefined || kid === false) continue;
      el.append(kid.nodeType ? kid : document.createTextNode(String(kid)));
    }
    return el;
  }

  /* ---------- Persistence & Settings ---------- */
  function loadSettings() {
    try {
      const raw = localStorage.getItem(SETTINGS_KEY);
      if (raw) SETTINGS = Object.assign(SETTINGS, JSON.parse(raw));
    } catch (e) { /* ignore storage errors */ }
  }

  function saveSettings() {
    try { localStorage.setItem(SETTINGS_KEY, JSON.stringify(SETTINGS)); } catch (e) { /* ignore */ }
  }

  function requestedPreset() {
    const p = new URLSearchParams(location.search).get('preset') || window.DEFAULT_PRESET || '';
    return (p && window.POLICY_PRESETS[p]) ? p : '';
  }

  function storageKeyFor(presetOverride) {
    const p = presetOverride || requestedPreset();
    return p ? (STORAGE_KEY + '_' + p) : STORAGE_KEY;
  }

  function loadState() {
    const req = requestedPreset();
    const key = storageKeyFor(req);
    try {
      const raw = localStorage.getItem(key);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed && parsed.institution && Array.isArray(parsed.policies)) {
          if (!req || parsed.presetId === req) return parsed;
        }
      }
    } catch (e) { /* fallback to preset */ }
    if (req && window.POLICY_PRESETS[req]) return window.POLICY_PRESETS[req]();
    return window.POLICY_PRESETS.k12();
  }

  function saveState(logMessage, logKind) {
    if (logMessage) {
      const actor = activeUser();
      STATE.activity.unshift({
        id: 'act-' + Date.now().toString(36) + Math.random().toString(36).slice(2, 5),
        at: new Date().toISOString(),
        by: actor ? actor.name : 'Administrator',
        kind: logKind || 'Update',
        text: logMessage
      });
      if (STATE.activity.length > 300) STATE.activity.length = 300;
    }
    try {
      localStorage.setItem(storageKeyFor(), JSON.stringify(STATE));
    } catch (e) {
      toast('Browser storage limit reached. Use JSON backup in Institution Setup.');
    }
    if (SETTINGS.autoSync && SETTINGS.syncUrl) {
      E.pushRemoteSync(SETTINGS.syncUrl, STATE).catch(() => {});
    }
  }

  function switchPreset(presetId) {
    const builder = window.POLICY_PRESETS[presetId];
    if (!builder) return;
    STATE = builder();
    UI.askThread = [];
    UI.regFilter = { q: '', area: '', status: '', stage: '', due: '' };
    saveState();
    applyBrand();
    go(presetId === 'blank' ? 'setup' : 'leadership');
    toast('Loaded preset: ' + STATE.institution.name);
  }

  /* ---------- Dates, Health, Permissions ---------- */
  function todayIso() { return new Date().toISOString().slice(0, 10); }

  function niceDate(iso) {
    if (!iso) return 'Not set';
    const d = new Date(iso.slice(0, 10) + 'T12:00:00Z');
    if (isNaN(d.getTime())) return String(iso);
    return d.toLocaleDateString('en-US', { year: 'numeric', month: 'short', day: 'numeric' });
  }

  function addMonths(iso, months) {
    const d = new Date(iso.slice(0, 10) + 'T12:00:00Z');
    d.setUTCMonth(d.getUTCMonth() + Number(months || 24));
    return d.toISOString().slice(0, 10);
  }

  function daysBetween(isoA, isoB) {
    return Math.round((Date.parse(isoA + 'T12:00:00Z') - Date.parse(isoB + 'T12:00:00Z')) / 86400000);
  }

  function policyReviewStatus(p) {
    if (p.status === 'Withdrawn' || p.stage === 'retired') return { state: 'retired', due: '', days: null };
    const base = p.reviewed || p.revised || p.issued;
    if (!base) return { state: 'none', due: '', days: null };
    const due = addMonths(base, p.cycleMonths || STATE.institution.defaultCycleMonths || 24);
    const days = daysBetween(due, todayIso());
    const state = days < 0 ? 'over' : days <= 90 ? 'soon' : 'ok';
    return { state, due, days };
  }

  function activeUser() {
    return (STATE.users || []).find(u => u.id === STATE.activeUserId) || STATE.users[0] || {
      id: 'u-default', name: 'Policy Administrator', title: 'Administrator', role: 'Super Administrator', canEdit: true
    };
  }

  function canEdit() {
    const u = activeUser();
    return !!(u && u.canEdit);
  }

  function policyById(id) { return (STATE.policies || []).find(p => p.id === id); }
  function revisionById(id) { return (STATE.revisions || []).find(r => r.id === id); }
  function reviewById(id) { return (STATE.reviews || []).find(r => r.id === id); }
  function authById(id) { return (STATE.authorities || []).find(a => a.id === id); }

  function allAlignmentReports() {
    return (STATE.policies || [])
      .filter(p => p.status !== 'Withdrawn')
      .map(p => ({ policy: p, report: E.analyzePolicyAlignment(p, STATE.authorities) }));
  }

  /* ---------- UI Helpers (Toast, Modal, CSV) ---------- */
  let toastTimer = null;
  function toast(msg) {
    const el = $('snack');
    el.textContent = msg;
    el.hidden = false;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => { el.hidden = true; }, 3200);
  }

  function openDialog(title, contentNode) {
    const dlg = $('app-dialog');
    $('dlg-title').textContent = title;
    const body = $('dlg-body');
    body.replaceChildren(contentNode);
    if (!dlg.open) dlg.showModal();
  }

  function closeDialog() {
    const dlg = $('app-dialog');
    if (dlg.open) dlg.close();
  }

  function downloadFile(filename, content, mime) {
    const blob = new Blob([content], { type: mime || 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  function exportRegisterCsv(rows) {
    const header = ['Number', 'Title', 'Area', 'Owner', 'Status', 'Stage', 'Issued', 'Last Revised', 'Last Reviewed', 'Review Due'];
    const esc = v => {
      const s = String(v === null || v === undefined ? '' : v);
      return /[",\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s;
    };
    const lines = [header].concat(rows.map(p => {
      const rv = policyReviewStatus(p);
      return [p.number, p.title, p.area, p.owner, p.status, STAGE_MAP[p.stage] || p.stage, p.issued, p.revised, p.reviewed, rv.due];
    })).map(r => r.map(esc).join(',')).join('\n');
    downloadFile((STATE.institution.shortName || 'policy').toLowerCase() + '_policy_register.csv', lines, 'text/csv;charset=utf-8');
    toast('Downloaded CSV policy register (' + rows.length + ' rows)');
  }

  function pillForDue(rv) {
    if (rv.state === 'retired') return h('span', { class: 'pill neutral' }, 'Retired');
    if (rv.state === 'over') return h('span', { class: 'pill bad', title: Math.abs(rv.days) + ' days overdue' }, 'Overdue (' + niceDate(rv.due) + ')');
    if (rv.state === 'soon') return h('span', { class: 'pill warn', title: rv.days + ' days remaining' }, 'Due Soon (' + niceDate(rv.due) + ')');
    if (rv.state === 'ok') return h('span', { class: 'pill ok' }, niceDate(rv.due));
    return h('span', { class: 'pill neutral' }, 'No date');
  }

  function pillForStage(stage) {
    const cls = stage === 'published' ? 'ok' : stage === 'retired' ? 'neutral' : stage === 'approved' ? 'primary' : 'info';
    return h('span', { class: 'pill ' + cls }, STAGE_MAP[stage] || stage);
  }

  function pillForVerdict(verdict) {
    if (verdict.includes('Conflict')) return h('span', { class: 'pill bad' }, verdict);
    if (verdict.includes('Redundant')) return h('span', { class: 'pill warn' }, verdict);
    if (verdict.includes('Differences')) return h('span', { class: 'pill info' }, verdict);
    if (verdict === 'Aligned') return h('span', { class: 'pill ok' }, verdict);
    return h('span', { class: 'pill neutral' }, verdict);
  }

  function renderLifecycleStepper(currentKey, onStepClick) {
    const steps = STAGES.slice(0, 6);
    const activeIdx = Math.max(0, steps.findIndex(([k]) => k === currentKey));
    return h('div', { class: 'lifecycle-stepper no-print', role: 'list', 'aria-label': 'Policy Lifecycle Stage' },
      steps.map(([key, label], idx) => {
        const cls = idx < activeIdx ? 'done' : idx === activeIdx ? 'current' : '';
        const clickable = typeof onStepClick === 'function' && canEdit();
        return h('button', {
          type: 'button',
          class: 'ls-step ' + cls + (clickable ? ' clickable' : ''),
          disabled: !clickable,
          onclick: clickable ? () => onStepClick(key, label) : null
        },
          h('span', { class: 'ls-dot' }, idx < activeIdx ? '\u2713' : String(idx + 1)),
          h('span', {}, label)
        );
      })
    );
  }

  /* ---------- Navigation & Branding ---------- */
  const ICONS = {
    dashboard: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="3" width="7" height="9" rx="1"/><rect x="14" y="3" width="7" height="5" rx="1"/><rect x="14" y="12" width="7" height="9" rx="1"/><rect x="3" y="16" width="7" height="5" rx="1"/></svg>',
    manual: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20"/><path d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z"/></svg>',
    register: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/><line x1="16" y1="13" x2="8" y2="13"/><line x1="16" y1="17" x2="8" y2="17"/></svg>',
    ask: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/></svg>',
    search: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="11" cy="11" r="8"/><line x1="21" y1="21" x2="16.65" y2="16.65"/></svg>',
    browse: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M22 19a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h5l2 3h9a2 2 0 0 1 2 2z"/></svg>',
    changes: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="23 4 23 10 17 10"/><path d="M20.49 15a9 9 0 1 1-2.12-9.36L23 10"/></svg>',
    shield: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/></svg>',
    grid: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="3" width="18" height="18" rx="2"/><line x1="3" y1="9" x2="21" y2="9"/><line x1="9" y1="21" x2="9" y2="9"/></svg>',
    check: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="9 11 12 14 22 4"/><path d="M21 12v7a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11"/></svg>',
    edit: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"/><path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"/></svg>',
    clock: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10"/><polyline points="12 6 12 12 16 14"/></svg>',
    sliders: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9c.26.604.852.997 1.51 1H21a2 2 0 0 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z"/></svg>',
    users: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M23 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/></svg>',
    help: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10"/><path d="M9.09 9a3 3 0 0 1 5.83 1c0 2-3 3-3 3"/><line x1="12" y1="17" x2="12.01" y2="17"/></svg>'
  };

  function getNavGroups() {
    const authLabel = STATE.institution.authorityShort || 'Authority';
    const openRevs = (STATE.revisions || []).filter(r => !['Published', 'Withdrawn'].includes(r.status)).length;
    const pendingChanges = (STATE.revisions || []).reduce((acc, r) => acc + (r.changes || []).filter(c => c.decision === 'pending').length, 0);
    return [
      {
        label: 'Overview',
        items: [
          { id: 'leadership', label: 'Dashboard', icon: 'dashboard' },
          { id: 'manual', label: 'Public Policy Manual', icon: 'manual' }
        ]
      },
      {
        label: 'Policy Library',
        items: [
          { id: 'register', label: 'All Policies', icon: 'register', count: (STATE.policies || []).length },
          { id: 'ask', label: 'Ask a Question', icon: 'ask' },
          { id: 'search', label: 'Search Text', icon: 'search' },
          { id: 'browse', label: 'Browse Documents', icon: 'browse' },
          { id: 'changes', label: 'What Changed', icon: 'changes' }
        ]
      },
      {
        label: 'Governance & Alignment',
        items: [
          { id: 'alignment', label: authLabel + ' Alignment', icon: 'shield' },
          { id: 'topicmatrix', label: 'Topic Matrix', icon: 'grid' },
          { id: 'bulkdecide', label: 'Decide Changes', icon: 'check', count: pendingChanges || null },
          { id: 'drafts', label: 'Revisions & Cycles', icon: 'edit', count: openRevs || null }
        ]
      },
      {
        label: 'Administration',
        items: [
          { id: 'setup', label: 'Branding & Setup', icon: 'sliders' },
          { id: 'access', label: 'Access & Roles', icon: 'users' },
          { id: 'activity', label: 'Activity Log', icon: 'clock' },
          { id: 'lifecycle', label: 'How a Policy Moves', icon: 'help' }
        ]
      }
    ];
  }

  const DETAIL_PARENT = {
    policy: 'register',
    alignmentdetail: 'alignment',
    draft: 'drafts',
    review: 'drafts',
    guide: 'lifecycle'
  };

  function fontStack(name) {
    if (name === 'Assistant') return '"Assistant", system-ui, sans-serif';
    if (name === 'Arial') return 'Arial, Helvetica, sans-serif';
    if (name === 'Georgia') return 'Georgia, "Times New Roman", serif';
    if (name === 'Nunito Sans') return '"Nunito Sans", system-ui, sans-serif';
    if (name === 'System UI') return 'system-ui, -apple-system, "Segoe UI", sans-serif';
    return '"Inter", system-ui, -apple-system, "Segoe UI", sans-serif';
  }

  function getBranding() {
    const inst = STATE.institution;
    const b = inst.branding || {};
    return {
      logoUrl: b.logoUrl || '',
      bannerLogoUrl: b.bannerLogoUrl || b.logoUrl || '',
      logoLinkUrl: b.logoLinkUrl || inst.publicPortalUrl || '',
      headerStyle: b.headerStyle || 'banner',
      bannerCentered: !!b.bannerCentered,
      mastBg: b.mastBg || '',
      brandAccent: b.brandAccent || '',
      headerBg: b.headerBg || '#0B2239',
      headerFg: b.headerFg || '#FFFFFF',
      uiFont: b.uiFont || 'Inter',
      docFont: b.docFont || 'Nunito Sans',
      footerText: b.footerText || (inst.name + ' Board Policy Manual'),
      accessibilityUrl: b.accessibilityUrl || '',
      contactText: b.contactText || ('Questions regarding policies may be directed to ' + inst.governingBody + '.')
    };
  }

  function applyBrand() {
    const inst = STATE.institution;
    const b = getBranding();
    const primary = inst.accentColor || '#1B4D7E';
    const mastBg = b.mastBg || (STATE.presetId === 'columbia' ? '#2B2D85' : STATE.presetId === 'aiken' ? '#144D7A' : STATE.presetId === 'higher_ed' ? '#0B2545' : 'color-mix(in srgb, ' + primary + ' 72%, #071426)');
    const brandAccent = b.brandAccent || (STATE.presetId === 'columbia' ? '#DA1B00' : STATE.presetId === 'aiken' ? '#E0A800' : '#E0A938');

    document.documentElement.style.setProperty('--md-primary', primary);
    document.documentElement.style.setProperty('--mast-bg', mastBg);
    document.documentElement.style.setProperty('--brand-accent', brandAccent);
    document.documentElement.style.setProperty('--header-bg', b.headerBg || mastBg);
    document.documentElement.style.setProperty('--header-fg', b.headerFg || '#FFFFFF');
    document.documentElement.style.setProperty('--brand-font', fontStack(b.uiFont));
    document.documentElement.style.setProperty('--doc-font', fontStack(b.docFont));

    document.body.classList.toggle('public-mode', !!UI.publicMode);
    $('public-exit-bar').hidden = !UI.publicMode;
    $('public-banner-note').textContent = 'Viewing Branded Public Policy Portal: ' + inst.name;

    // Top Brand Banner (shown in Public Portal mode)
    const banner = $('brand-banner');
    const bannerInner = $('brand-banner-inner');
    banner.hidden = !UI.publicMode;
    banner.classList.toggle('centered', !!b.bannerCentered);
    if (UI.publicMode) {
      const logoNode = (b.bannerLogoUrl || b.logoUrl)
        ? h('img', { src: b.bannerLogoUrl || b.logoUrl, alt: inst.name + ' logo' })
        : h('div', { style: 'display:flex;align-items:center;gap:12px' },
            h('div', { style: 'font-size:1.35rem;font-weight:800;line-height:1.2' }, inst.name),
            h('span', { style: 'font-size:0.85rem;opacity:0.85' }, inst.governingBody + ' Policy Manual')
          );
      const wrapLink = b.logoLinkUrl
        ? h('a', { class: 'brand-banner-logo', href: b.logoLinkUrl, target: '_blank', rel: 'noopener noreferrer' }, logoNode)
        : h('div', { class: 'brand-banner-logo' }, logoNode);
      bannerInner.replaceChildren(wrapLink);
    }

    // Sidebar Crest Image or Clean 2-Letter Monogram
    const mark = $('brand-mark');
    const smImg = $('brand-logo-sm');
    if (b.logoUrl) {
      mark.hidden = true;
      smImg.src = b.logoUrl;
      smImg.hidden = false;
    } else {
      smImg.hidden = true;
      mark.hidden = false;
      mark.textContent = (inst.shortName || inst.name.slice(0, 2)).slice(0, 2).toUpperCase();
    }

    $('brand-name').textContent = inst.name;
    $('brand-sub').textContent = 'Policy Library';
    $('foot-left').textContent = b.footerText;
    document.title = inst.name + ' | Policy Library';

    const sw = $('preset-switcher');
    if (sw && STATE.presetId) sw.value = STATE.presetId;

    const u = activeUser();
    $('active-user-label').textContent = u.name;
    const roleEl = $('active-user-role');
    if (roleEl) roleEl.textContent = u.role;
    const av = $('user-avatar');
    if (av) {
      const parts = String(u.name || 'PA').replace(/^(Dr\.|Mr\.|Ms\.|Mrs\.)\s*/i, '').split(/\s+/);
      av.textContent = ((parts[0]?.[0] || 'P') + (parts[1]?.[0] || '')).toUpperCase();
    }
  }

  function closeMobileMenu() {
    const sb = $('sidebar');
    const scrim = $('sidebar-scrim');
    if (sb) sb.classList.remove('open');
    if (scrim) scrim.hidden = true;
  }

  function renderNav() {
    const groups = getNavGroups();
    const activePage = DETAIL_PARENT[UI.view] || UI.view;
    const nav = $('sidebar-nav');
    nav.replaceChildren(...groups.map(grp =>
      h('div', { class: 'nav-group' },
        h('div', { class: 'nav-group-label' }, grp.label),
        ...grp.items.map(it =>
          h('button', {
            type: 'button',
            class: 'nav-item' + (activePage === it.id ? ' active' : ''),
            onclick: () => { closeMobileMenu(); go(it.id); }
          },
            h('span', { html: ICONS[it.icon] || ICONS.dashboard, style: 'display:inline-flex' }),
            h('span', {}, it.label),
            it.count ? h('span', { class: 'nav-badge' }, it.count) : null
          )
        )
      )
    ));
  }

  function go(view, id) {
    UI.view = view;
    UI.id = id || null;
    if (view === 'manual' && id) UI.manualPolicyId = id;
    const targetHash = id ? '#' + view + '/' + encodeURIComponent(id) : '#' + view;
    if (location.hash !== targetHash) history.replaceState(null, '', targetHash);
    render();
    window.scrollTo({ top: 0, behavior: 'instant' });
  }

  function render() {
    applyBrand();
    renderNav();
    for (const sec of document.querySelectorAll('main > section.view')) {
      sec.hidden = sec.id !== UI.view;
    }
    const map = {
      manual: renderManual,
      leadership: renderDashboard,
      register: renderRegister,
      policy: renderPolicyDetail,
      ask: renderAsk,
      search: renderSearch,
      browse: renderBrowse,
      changes: renderChanges,
      alignment: renderAlignment,
      alignmentdetail: renderAlignmentDetail,
      topicmatrix: renderTopicMatrix,
      bulkdecide: renderBulkDecide,
      drafts: renderDrafts,
      draft: renderDraftEditor,
      review: renderReviewDetail,
      setup: renderSetup,
      access: renderAccess,
      activity: renderActivity,
      lifecycle: renderLifecycle,
      guide: renderGuide
    };
    const fn = map[UI.view] || renderDashboard;
    fn();
  }

  /* ================================================================
     0. BRANDED PUBLIC POLICY MANUAL (BoardPolicyOnline Style)
     ================================================================ */
  function renderManual() {
    const root = $('manual');
    const inst = STATE.institution;
    const b = getBranding();
    const published = (STATE.policies || []).filter(p => p.status !== 'Withdrawn');
    const areas = [...new Set([...(inst.areas || []), ...published.map(p => p.area)])];
    const selected = UI.manualPolicyId ? published.find(p => p.id === UI.manualPolicyId) : null;
    const flatOrdered = [];
    for (const area of areas) {
      for (const p of published.filter(x => x.area === area)) flatOrdered.push(p);
    }

    const searchInput = h('input', {
      type: 'search',
      placeholder: 'Quick Search...',
      value: UI.manualQ,
      oninput: e => {
        UI.manualQ = e.target.value;
        if (UI.manualQ.trim()) UI.manualTab = 'search';
        renderManual();
      }
    });

    // Sidebar Content by Tab
    let treeBody = null;
    if (UI.manualTab === 'search') {
      const hits = UI.manualQ.trim() ? E.searchCorpus(UI.manualQ, { policies: published, authorities: [] }) : [];
      treeBody = h('div', { class: 'manual-tree' },
        hits.length ? hits.map(hit =>
          h('button', {
            type: 'button',
            class: 'tree-item' + (selected && selected.id === hit.docId ? ' active' : ''),
            style: 'width:100%;flex-direction:column;gap:2px;margin-bottom:4px',
            onclick: () => { UI.manualPolicyId = hit.docId; renderManual(); }
          },
            h('div', {}, h('span', { class: 'tree-code' }, hit.code + ' '), hit.title),
            h('div', { class: 'small muted', style: 'font-size:0.75rem' }, hit.heading)
          )
        ) : h('p', { class: 'small muted', style: 'padding:12px' }, UI.manualQ ? 'No matching policies found.' : 'Type keywords above to search the manual.')
      );
    } else if (UI.manualTab === 'favorites') {
      const favs = published.filter(p => UI.manualFavorites.includes(p.id));
      treeBody = h('div', { class: 'manual-tree' },
        favs.length ? favs.map(p =>
          h('button', {
            type: 'button',
            class: 'tree-item' + (selected && selected.id === p.id ? ' active' : ''),
            style: 'width:100%',
            onclick: () => { UI.manualPolicyId = p.id; renderManual(); }
          }, h('span', { class: 'tree-code' }, p.number), h('span', {}, p.title))
        ) : h('p', { class: 'small muted', style: 'padding:12px' }, 'No favorite policies yet. Open any policy and click Favorite to bookmark it here.')
      );
    } else {
      treeBody = h('div', { class: 'manual-tree' },
        areas.map(area => {
          const list = published.filter(p => p.area === area);
          if (!list.length) return null;
          return h('details', { class: 'tree-group', open: UI.manualExpandAll },
            h('summary', {}, h('span', {}, area), h('span', { class: 'small muted' }, list.length)),
            h('div', { class: 'tree-items' }, list.map(p => {
              const isNested = !!p.parentCode || p.docType === 'AR' || p.docType === 'FILE';
              const prefix = p.docType ? (p.docType + ' ') : '';
              return h('button', {
                type: 'button',
                class: 'tree-item' + (isNested ? ' nested' : '') + (selected && selected.id === p.id ? ' active' : ''),
                onclick: () => { UI.manualPolicyId = p.id; renderManual(); }
              }, h('span', { class: 'tree-code' }, prefix + p.number), h('span', {}, p.title));
            }))
          );
        }).filter(Boolean)
      );
    }

    const sidebar = h('aside', { class: 'manual-sidebar', 'aria-label': 'Policy Manual Navigation' },
      h('div', { class: 'manual-search-box' },
        searchInput,
        h('button', { type: 'button', class: 'btn filled sm', onclick: () => { UI.manualTab = 'search'; renderManual(); } }, 'Search')
      ),
      h('div', { class: 'manual-tabs' },
        ['contents', 'search', 'favorites'].map(tab =>
          h('button', {
            type: 'button',
            class: 'manual-tab' + (UI.manualTab === tab ? ' active' : ''),
            onclick: () => { UI.manualTab = tab; renderManual(); }
          }, tab === 'favorites' ? ('Favorites (' + UI.manualFavorites.length + ')') : tab)
        )
      ),
      UI.manualTab === 'contents' ? h('div', { class: 'manual-tree-controls' },
        h('button', { type: 'button', class: 'btn text sm', onclick: () => { UI.manualExpandAll = true; renderManual(); } }, 'Expand All'),
        h('button', { type: 'button', class: 'btn text sm', onclick: () => { UI.manualExpandAll = false; renderManual(); } }, 'Collapse All')
      ) : null,
      treeBody,
      h('div', { style: 'padding:10px 12px;border-top:1px solid var(--md-outline-variant);background:var(--md-surface-container-low)' },
        h('button', {
          type: 'button', class: 'btn outlined sm', style: 'width:100%',
          onclick: () => { UI.manualPolicyId = null; renderManual(); }
        }, 'Recent Revisions & Home')
      )
    );

    // Right Pane: Reader or Landing Page
    const curIdx = selected ? flatOrdered.findIndex(p => p.id === selected.id) : -1;
    const isFav = selected && UI.manualFavorites.includes(selected.id);

    const toolbar = h('div', { class: 'doc-toolbar' },
      h('div', { class: 'doc-toolbar-group' },
        h('button', { type: 'button', class: 'btn text sm', onclick: () => { UI.manualPolicyId = null; renderManual(); } }, 'Home'),
        selected ? h('button', {
          type: 'button',
          class: 'btn ' + (isFav ? 'tonal' : 'text') + ' sm',
          onclick: () => {
            if (isFav) UI.manualFavorites = UI.manualFavorites.filter(x => x !== selected.id);
            else UI.manualFavorites.push(selected.id);
            renderManual();
          }
        }, isFav ? 'Favorited' : 'Favorite') : null,
        selected ? h('button', {
          type: 'button', class: 'btn text sm',
          onclick: () => {
            const link = location.origin + location.pathname + '#manual/' + encodeURIComponent(selected.id);
            if (navigator.clipboard) navigator.clipboard.writeText(link).catch(() => {});
            toast('Copied direct policy link');
          }
        }, 'Copy Link') : null,
        h('button', { type: 'button', class: 'btn text sm', onclick: () => window.print() }, 'Print / PDF')
      ),
      h('div', { class: 'doc-toolbar-group' },
        selected ? h('button', {
          type: 'button', class: 'btn outlined sm', disabled: curIdx <= 0,
          onclick: () => { if (curIdx > 0) { UI.manualPolicyId = flatOrdered[curIdx - 1].id; renderManual(); } }
        }, 'Previous') : null,
        selected ? h('button', {
          type: 'button', class: 'btn outlined sm', disabled: curIdx < 0 || curIdx >= flatOrdered.length - 1,
          onclick: () => { if (curIdx < flatOrdered.length - 1) { UI.manualPolicyId = flatOrdered[curIdx + 1].id; renderManual(); } }
        }, 'Next') : null,
        !UI.publicMode ? h('button', {
          type: 'button', class: 'btn filled sm',
          onclick: () => { UI.publicMode = true; render(); }
        }, 'Preview Public Portal') : null
      )
    );

    let readerBody = null;
    let breadcrumb = inst.name.toUpperCase() + ' POLICY MANUAL';

    if (selected) {
      breadcrumb += '  |  ' + selected.area + '  |  ' + (selected.docType ? selected.docType + ' ' : '') + selected.number;
      const companions = published.filter(x => x.parentCode === selected.number || (selected.parentCode && x.number === selected.parentCode));
      readerBody = h('div', { class: 'manual-doc-body' },
        h('div', { style: 'border-bottom:2px solid var(--md-primary);padding-bottom:10px' },
          h('div', { class: 'small muted', style: 'font-weight:600;text-transform:uppercase;letter-spacing:0.04em' }, selected.area),
          h('h2', { style: 'margin-top:4px' }, (selected.docType ? selected.docType + ' ' : '') + selected.number + ' ' + selected.title),
          h('div', { class: 'small muted', style: 'margin-top:6px' },
            'Issued: ' + niceDate(selected.issued) + '  |  Last Revised: ' + niceDate(selected.revised) + '  |  Last Reviewed: ' + niceDate(selected.reviewed)
          )
        ),
        ...(selected.paragraphs || []).map(para =>
          h('div', {},
            h('h3', { style: 'font-size:1rem;margin-bottom:4px' }, para.heading),
            h('p', { style: 'white-space:pre-wrap' }, para.text)
          )
        ),
        companions.length ? h('div', { class: 'legal-refs-box' },
          h('strong', {}, 'Related Administrative Rules & Exhibits: '),
          h('div', { style: 'display:flex;gap:8px;flex-wrap:wrap;margin-top:6px' }, companions.map(cp =>
            h('button', {
              type: 'button', class: 'cite-chip',
              onclick: () => { UI.manualPolicyId = cp.id; renderManual(); }
            }, (cp.docType ? cp.docType + ' ' : '') + cp.number + ': ' + cp.title)
          ))
        ) : null,
        (selected.legalRefs && selected.legalRefs.length) ? h('div', { class: 'legal-refs-box' },
          h('strong', {}, 'Legal References:'),
          h('ul', { style: 'margin:6px 0 0 18px;padding:0' }, selected.legalRefs.map(lr => h('li', {}, lr)))
        ) : null,
        !UI.publicMode ? h('div', { class: 'no-print', style: 'padding-top:10px;border-top:1px solid var(--md-outline-variant);display:flex;gap:8px' },
          h('button', { type: 'button', class: 'btn outlined sm', onclick: () => go('policy', selected.id) }, 'Open in Admin Register'),
          canEdit() ? h('button', { type: 'button', class: 'btn tonal sm', onclick: () => startRevisionForPolicy(selected) }, 'Start Tracked Revision') : null
        ) : null
      );
    } else {
      const recentLogs = (STATE.changeLog || []).slice(0, 5);
      readerBody = h('div', { class: 'manual-doc-body' },
        h('h2', {}, inst.name + ' Policy Manual'),
        h('p', {}, 'Welcome to the official online policy manual for ' + inst.name + ', maintained under the authority of ' + inst.governingBody + '.'),
        h('div', { class: 'grid-2', style: 'gap:14px;margin-top:6px' },
          h('div', { class: 'legal-refs-box' },
            h('h3', { style: 'margin-bottom:6px' }, 'Navigation & Search'),
            h('p', { class: 'small muted' }, 'Browse policy sections in the left contents tree, filter by keyword using Quick Search, or bookmark policies into Favorites.')
          ),
          h('div', { class: 'legal-refs-box' },
            h('h3', { style: 'margin-bottom:6px' }, 'Questions or Comments'),
            h('p', { class: 'small muted' }, b.contactText)
          )
        ),
        h('div', { style: 'margin-top:8px' },
          h('h3', { style: 'margin-bottom:8px' }, 'Recent Modifications'),
          recentLogs.length ? recentLogs.map(cl =>
            h('div', { style: 'padding:8px 0;border-bottom:1px solid var(--md-outline-variant);display:flex;justify-content:space-between;gap:12px;flex-wrap:wrap' },
              h('div', {},
                h('span', { class: 'pill ok', style: 'margin-right:8px' }, niceDate(cl.date)),
                h('a', {
                  href: '#manual/' + cl.docId,
                  onclick: e => { e.preventDefault(); if (policyById(cl.docId)) { UI.manualPolicyId = cl.docId; renderManual(); } }
                }, cl.title)
              ),
              h('span', { class: 'small muted' }, cl.kind)
            )
          ) : h('p', { class: 'small muted' }, 'No recent modifications recorded yet.')
        )
      );
    }

    const reader = h('div', { class: 'manual-reader' },
      toolbar,
      h('div', { class: 'doc-breadcrumb' }, breadcrumb),
      readerBody
    );

    root.replaceChildren(h('div', { class: 'manual-layout' }, sidebar, reader));
    if (UI.manualTab === 'search' && UI.manualQ) {
      searchInput.focus();
      searchInput.setSelectionRange(UI.manualQ.length, UI.manualQ.length);
    }
  }

  /* ================================================================
     1. DASHBOARD VIEW
     ================================================================ */
  function renderDashboard() {
    const root = $('leadership');
    const policies = STATE.policies || [];
    const activePolicies = policies.filter(p => p.status !== 'Withdrawn');
    const statuses = activePolicies.map(p => ({ p, rv: policyReviewStatus(p) }));
    const okCount = statuses.filter(x => x.rv.state === 'ok').length;
    const soonCount = statuses.filter(x => x.rv.state === 'soon').length;
    const overCount = statuses.filter(x => x.rv.state === 'over').length;
    const activeRevs = (STATE.revisions || []).filter(r => !['Published', 'Withdrawn'].includes(r.status));
    const reports = allAlignmentReports();
    const conflictPolicies = reports.filter(r => r.report.conflicts > 0);
    const redundantPolicies = reports.filter(r => r.report.verdict === 'Redundant Candidate');

    const healthPct = activePolicies.length ? Math.round((okCount / activePolicies.length) * 100) : 100;
    const radius = 30;
    const circ = 2 * Math.PI * radius;
    const dashOffset = circ * (1 - healthPct / 100);

    const head = h('div', { class: 'hero-card' },
      h('div', { class: 'hero-left' },
        h('div', { class: 'hero-eyebrow' }, STATE.institution.type + '  |  ' + STATE.institution.governingBody),
        h('div', { class: 'hero-title' }, STATE.institution.name + ' Policy Library'),
        h('div', { class: 'hero-sub' }, 'Live policy health, tracked revisions, formal sign offs, and sentence level ' + STATE.institution.authorityShort + ' alignment in one branded workspace.'),
        h('div', { class: 'hero-actions' },
          h('button', { type: 'button', class: 'hero-btn-primary', onclick: () => go('manual') }, 'Open Public Manual'),
          canEdit() ? h('button', { type: 'button', class: 'hero-btn-ghost', onclick: () => openNewPolicyModal() }, '+ New Policy') : null,
          h('button', { type: 'button', class: 'hero-btn-ghost', onclick: () => go('ask') }, 'Ask a Question'),
          h('button', { type: 'button', class: 'hero-btn-ghost', onclick: () => go('setup') }, 'Customize Brand')
        )
      ),
      h('div', { class: 'hero-gauge' },
        h('div', { class: 'gauge-ring' },
          h('div', {
            html: '<svg viewBox="0 0 74 74"><circle cx="37" cy="37" r="' + radius + '" fill="none" stroke="rgba(255,255,255,0.18)" stroke-width="6"/><circle cx="37" cy="37" r="' + radius + '" fill="none" stroke="var(--brand-accent)" stroke-width="6" stroke-linecap="round" stroke-dasharray="' + circ.toFixed(1) + '" stroke-dashoffset="' + dashOffset.toFixed(1) + '"/></svg>'
          }),
          h('div', { class: 'gauge-pct' }, healthPct + '%')
        ),
        h('div', { class: 'gauge-info' },
          h('strong', {}, 'Policy Health Score'),
          h('span', {}, okCount + ' of ' + activePolicies.length + ' active policies current'),
          h('span', {}, conflictPolicies.length ? (conflictPolicies.length + ' ' + STATE.institution.authorityShort + ' conflict(s) flagged') : 'No authority conflicts')
        )
      )
    );

    const kpis = h('div', { class: 'kpis' },
      kpiTile(activePolicies.length, 'Active Policies', policies.length + ' total including retired', '', () => { UI.regFilter = { q: '', area: '', status: 'Published', stage: '', due: '' }; go('register'); }),
      kpiTile(okCount, 'Within Review Cycle', activePolicies.length ? Math.round((okCount / activePolicies.length) * 100) + '% current' : 'No active policies', 'good', () => { UI.regFilter = { q: '', area: '', status: 'Published', stage: '', due: 'ok' }; go('register'); }),
      kpiTile(soonCount, 'Due in Next 90 Days', 'Upcoming scheduled reviews', 'warn', () => { UI.regFilter = { q: '', area: '', status: 'Published', stage: '', due: 'soon' }; go('register'); }),
      kpiTile(overCount, 'Overdue for Review', 'Past review cycle date', overCount ? 'bad' : 'good', () => { UI.regFilter = { q: '', area: '', status: 'Published', stage: '', due: 'over' }; go('register'); }),
      kpiTile(activeRevs.length, 'Revisions in Progress', activeRevs.reduce((s, r) => s + (r.changes || []).filter(c => c.decision === 'pending').length, 0) + ' pending edits to decide', '', () => go('drafts')),
      kpiTile(conflictPolicies.length, STATE.institution.authorityShort + ' Conflicts', redundantPolicies.length + ' redundant candidates', conflictPolicies.length ? 'bad' : 'good', () => { UI.alignFilter = { q: '', verdict: 'Needs Revision (Conflict)' }; go('alignment'); })
    );

    // Health by Area
    const areas = [...new Set([...(STATE.institution.areas || []), ...activePolicies.map(p => p.area)])];
    const areaRows = areas.map(area => {
      const list = statuses.filter(x => x.p.area === area);
      if (!list.length) return null;
      const cOk = list.filter(x => x.rv.state === 'ok').length;
      const cSoon = list.filter(x => x.rv.state === 'soon').length;
      const cOver = list.filter(x => x.rv.state === 'over').length;
      const cNone = list.length - cOk - cSoon - cOver;
      const t = list.length;
      return h('div', {
        class: 'bar-row clickable',
        onclick: () => { UI.regFilter = { q: '', area, status: 'Published', stage: '', due: '' }; go('register'); }
      },
        h('span', { class: 'bar-label', title: area }, area),
        h('div', { class: 'bar-track' },
          cOk ? h('div', { class: 'bar-seg ok', style: 'width:' + (100 * cOk / t) + '%' }) : null,
          cSoon ? h('div', { class: 'bar-seg soon', style: 'width:' + (100 * cSoon / t) + '%' }) : null,
          cOver ? h('div', { class: 'bar-seg over', style: 'width:' + (100 * cOver / t) + '%' }) : null,
          cNone ? h('div', { class: 'bar-seg none', style: 'width:' + (100 * cNone / t) + '%' }) : null
        ),
        h('span', { class: 'bar-val' }, t + ' (' + cOver + ' overdue)')
      );
    }).filter(Boolean);

    const healthCard = h('div', { class: 'panel' },
      h('div', { class: 'panel-head' },
        h('div', {}, h('h3', {}, 'Policy Health by Area'), h('p', {}, 'Published policies by review cycle status. Click any area to filter.')),
        h('div', { class: 'legend' },
          h('span', { class: 'legend-item' }, h('span', { class: 'swatch', style: 'background:var(--md-tertiary)' }), 'Current'),
          h('span', { class: 'legend-item' }, h('span', { class: 'swatch', style: 'background:var(--md-caution)' }), 'Due Soon'),
          h('span', { class: 'legend-item' }, h('span', { class: 'swatch', style: 'background:var(--md-error)' }), 'Overdue')
        )
      ),
      areaRows.length ? h('div', { class: 'bar-list' }, areaRows) : h('p', { class: 'muted small' }, 'No published policies yet. Use Institution Setup to import policies.')
    );

    // Where the work is (Lifecycle Stages)
    const stageCounts = STAGES.map(([key, label]) => ({
      key, label, count: policies.filter(p => p.stage === key).length
    }));
    const maxStage = Math.max(1, ...stageCounts.map(s => s.count));
    const stageCard = h('div', { class: 'panel' },
      h('div', { class: 'panel-head' },
        h('div', {}, h('h3', {}, 'Where the Work Is'), h('p', {}, 'Every policy by lifecycle stage. Click a stage to view matching policies.'))
      ),
      h('div', { class: 'bar-list' }, stageCounts.map(s =>
        h('div', {
          class: 'bar-row clickable',
          onclick: () => { UI.regFilter = { q: '', area: '', status: '', stage: s.key, due: '' }; go('register'); }
        },
          h('span', { class: 'bar-label' }, s.label),
          h('div', { class: 'bar-track' }, h('div', { class: 'bar-seg primary', style: 'width:' + (100 * s.count / maxStage) + '%' })),
          h('span', { class: 'bar-val' }, s.count)
        )
      ))
    );

    // Revisions in Progress
    const revsCard = h('div', { class: 'panel' },
      h('div', { class: 'panel-head' },
        h('div', {}, h('h3', {}, 'Revisions in Progress'), h('p', {}, 'Open policy revisions, pending edits, and open reviewer comments.')),
        h('button', { type: 'button', class: 'btn text sm', onclick: () => go('drafts') }, 'All Revisions')
      ),
      activeRevs.length ? h('div', { class: 'table-wrapper auto-height', tabindex: '0', role: 'region', 'aria-label': 'Active revisions' },
        h('table', {},
          h('thead', {}, h('tr', {}, h('th', {}, 'Policy / Revision'), h('th', {}, 'Step'), h('th', {}, 'To Decide'), h('th', {}, 'Comments'), h('th', {}, 'Due'))),
          h('tbody', {}, activeRevs.map(r => {
            const p = policyById(r.policyId);
            const pend = (r.changes || []).filter(c => c.decision === 'pending').length;
            const openCmts = (r.comments || []).filter(c => c.status === 'open').length;
            return h('tr', { class: 'clickable', onclick: () => go('draft', r.id) },
              h('td', {}, h('strong', {}, p ? (p.number + ': ' + p.title) : r.title), h('div', { class: 'small muted' }, r.title)),
              h('td', {}, h('span', { class: 'pill info' }, r.status)),
              h('td', {}, pend ? h('span', { class: 'pill warn' }, pend + ' pending') : h('span', { class: 'pill ok' }, 'All decided')),
              h('td', {}, openCmts ? openCmts + ' open' : 'None'),
              h('td', {}, niceDate(r.due))
            );
          }))
        )
      ) : h('p', { class: 'muted small' }, 'No active revisions right now.')
    );

    // Needs Attention + Recent Activity
    const attentionItems = [
      ...conflictPolicies.map(x => ({
        badge: h('span', { class: 'pill bad' }, 'Conflict'),
        text: x.policy.number + ' ' + x.policy.title + ' (' + x.report.conflicts + ' sentence conflict' + (x.report.conflicts > 1 ? 's' : '') + ')',
        action: () => go('alignmentdetail', x.policy.id)
      })),
      ...statuses.filter(x => x.rv.state === 'over').map(x => ({
        badge: h('span', { class: 'pill warn' }, 'Overdue'),
        text: x.p.number + ' ' + x.p.title + ' (due ' + niceDate(x.rv.due) + ')',
        action: () => go('policy', x.p.id)
      }))
    ].slice(0, 6);

    const attentionCard = h('div', { class: 'panel' },
      h('div', { class: 'panel-head' },
        h('div', {}, h('h3', {}, 'Needs Attention'), h('p', {}, 'Governing authority conflicts and overdue reviews.'))
      ),
      attentionItems.length ? h('div', { class: 'bar-list' }, attentionItems.map(it =>
        h('div', { class: 'bar-row clickable', style: 'grid-template-columns:auto 1fr auto', onclick: it.action },
          it.badge,
          h('span', { class: 'bar-label' }, it.text),
          h('span', { class: 'small', style: 'color:var(--md-primary)' }, 'Open')
        )
      )) : h('p', { class: 'muted small' }, 'All policies are current with no detected conflicts.')
    );

    const recentCard = h('div', { class: 'panel' },
      h('div', { class: 'panel-head' },
        h('div', {}, h('h3', {}, 'Recent Activity'), h('p', {}, 'Latest edits, decisions, sign offs, and imports.')),
        h('button', { type: 'button', class: 'btn text sm', onclick: () => go('activity') }, 'Full Log')
      ),
      (STATE.activity || []).length ? h('div', { class: 'bar-list' }, STATE.activity.slice(0, 6).map(a =>
        h('div', { style: 'display:flex;justify-content:space-between;gap:12px;padding:6px 0;border-bottom:1px solid var(--md-outline-variant)' },
          h('div', {},
            h('span', { class: 'pill neutral', style: 'margin-right:8px' }, a.kind),
            h('strong', {}, a.by + ': '),
            h('span', { class: 'small' }, a.text)
          ),
          h('span', { class: 'small muted', style: 'white-space:nowrap' }, niceDate(a.at))
        )
      )) : h('p', { class: 'muted small' }, 'No recorded activity yet.')
    );

    // How Old the Published Policies Are (Vertical Bar Chart)
    const ageBuckets = [
      { key: 'pre2010', label: 'Before 2010', tone: 'old', match: y => y > 0 && y < 2010 },
      { key: '2010_14', label: '2010 to 2014', tone: 'old', match: y => y >= 2010 && y <= 2014 },
      { key: '2015_19', label: '2015 to 2019', tone: 'mid', match: y => y >= 2015 && y <= 2019 },
      { key: '2020_23', label: '2020 to 2023', tone: '', match: y => y >= 2020 && y <= 2023 },
      { key: '2024_26', label: '2024 to 2026', tone: 'fresh', match: y => y >= 2024 }
    ].map(b => {
      const count = activePolicies.filter(p => {
        const dt = p.revised || p.reviewed || p.issued || '';
        const yr = parseInt(String(dt).slice(0, 4), 10) || 0;
        return b.match(yr);
      }).length;
      return Object.assign({}, b, { count });
    });
    const maxAge = Math.max(1, ...ageBuckets.map(b => b.count));

    const ageCard = h('div', { class: 'panel' },
      h('div', { class: 'panel-head' },
        h('div', {},
          h('h3', {}, 'How Old the Published Policies Are'),
          h('p', {}, 'Published policies grouped by the year they were last revised or issued.')
        )
      ),
      h('div', { class: 'age-chart' }, ageBuckets.map(b =>
        h('button', {
          type: 'button',
          class: 'age-col',
          onclick: () => { UI.regFilter = { q: '', area: '', status: 'Published', stage: '', due: '' }; go('register'); }
        },
          h('span', { class: 'age-col-val' }, b.count),
          h('div', { class: 'age-col-track' },
            h('div', {
              class: 'age-col-fill ' + b.tone,
              style: 'height:' + (b.count ? Math.max(12, Math.round((b.count / maxAge) * 100)) : 0) + '%'
            })
          ),
          h('span', { class: 'age-col-lbl' }, b.label)
        )
      ))
    );

    // Interactive Review Schedule Card (Overdue / Due Within 90 Days / Current / No Review Date)
    const schedCounts = {
      over: statuses.filter(x => x.rv.state === 'over'),
      soon: statuses.filter(x => x.rv.state === 'soon'),
      ok: statuses.filter(x => x.rv.state === 'ok'),
      none: statuses.filter(x => x.rv.state === 'none')
    };
    const schedTabs = [
      ['over', 'Overdue (' + schedCounts.over.length + ')'],
      ['soon', 'Due Within 90 Days (' + schedCounts.soon.length + ')'],
      ['ok', 'Current (' + schedCounts.ok.length + ')'],
      ['none', 'No Review Date (' + schedCounts.none.length + ')']
    ];
    if (!schedCounts[UI.schedTab]) UI.schedTab = 'over';
    const schedRows = schedCounts[UI.schedTab];

    const reviewScheduleCard = h('div', { class: 'panel' },
      h('div', { class: 'panel-head' },
        h('div', {},
          h('h3', {}, 'Review Schedule'),
          h('p', {}, 'Every active policy organized by upcoming review deadline. Click any row to open the policy.')
        ),
        h('div', { class: 'schedule-tabs', role: 'tablist' }, schedTabs.map(([k, label]) =>
          h('button', {
            type: 'button',
            class: 'sched-tab' + (UI.schedTab === k ? ' active' : ''),
            onclick: () => { UI.schedTab = k; renderDashboard(); }
          }, label)
        ))
      ),
      schedRows.length ? h('div', { class: 'table-wrapper auto-height', tabindex: '0', role: 'region', 'aria-label': 'Review Schedule' },
        h('table', {},
          h('thead', {}, h('tr', {},
            h('th', {}, 'Policy'),
            h('th', {}, 'Area'),
            h('th', {}, 'Owner'),
            h('th', {}, 'Last Reviewed'),
            h('th', {}, 'Review Due')
          )),
          h('tbody', {}, schedRows.slice(0, 12).map(({ p, rv }) =>
            h('tr', { class: 'clickable', onclick: () => go('policy', p.id) },
              h('td', {}, h('strong', {}, p.number + ': ' + p.title)),
              h('td', {}, p.area),
              h('td', {}, p.owner),
              h('td', {}, niceDate(p.reviewed || p.revised || p.issued)),
              h('td', {}, pillForDue(rv))
            )
          ))
        )
      ) : h('p', { class: 'small muted' }, 'No policies in this review schedule bucket.')
    );

    root.replaceChildren(
      head,
      kpis,
      h('div', { class: 'grid-2' }, healthCard, ageCard),
      reviewScheduleCard,
      h('div', { class: 'grid-2' }, stageCard, revsCard),
      h('div', { class: 'grid-2' }, attentionCard, recentCard)
    );
  }

  function kpiTile(val, lbl, why, tone, onclick) {
    return h('button', {
      type: 'button',
      class: 'kpi clickable' + (tone ? ' ' + tone : ''),
      onclick
    },
      h('span', { class: 'val' }, val),
      h('span', { class: 'lbl' }, lbl),
      why ? h('span', { class: 'why' }, why) : null
    );
  }

  /* ================================================================
     2. ALL POLICIES REGISTER
     ================================================================ */
  function renderRegister() {
    const root = $('register');
    const f = UI.regFilter;
    const all = STATE.policies || [];
    const areas = [...new Set([...(STATE.institution.areas || []), ...all.map(p => p.area)])].sort();

    const filtered = all.filter(p => {
      if (f.q) {
        const hay = (p.number + ' ' + p.title + ' ' + p.owner + ' ' + p.area).toLowerCase();
        if (!hay.includes(f.q.toLowerCase())) return false;
      }
      if (f.area && p.area !== f.area) return false;
      if (f.status && p.status !== f.status) return false;
      if (f.stage && p.stage !== f.stage) return false;
      if (f.due) {
        const rv = policyReviewStatus(p);
        if (rv.state !== f.due) return false;
      }
      return true;
    });

    const head = h('div', { class: 'view-head' },
      h('div', { class: 'text' },
        h('h2', {}, 'All Policies'),
        h('p', { class: 'muted' }, 'Complete policy, standard, and procedure register for ' + STATE.institution.name + '. Click any policy to view versions, history, metadata, or start a tracked revision.')
      ),
      h('div', { class: 'actions' },
        h('button', { type: 'button', class: 'btn outlined', onclick: () => exportRegisterCsv(filtered) }, 'Export CSV'),
        canEdit() ? h('button', { type: 'button', class: 'btn filled', onclick: () => openNewPolicyModal() }, '+ Add Policy') : null
      )
    );

    const searchIn = h('input', {
      type: 'search',
      placeholder: 'Filter by title, number, owner, or area',
      value: f.q,
      oninput: e => { f.q = e.target.value; renderRegister(); }
    });

    const controls = h('div', { class: 'panel' },
      h('div', { class: 'controls' },
        h('div', { class: 'field grow' }, h('label', {}, 'Search Register'), searchIn),
        h('div', { class: 'field' },
          h('label', {}, 'Area'),
          h('select', { onchange: e => { f.area = e.target.value; renderRegister(); } },
            h('option', { value: '' }, 'All Areas'),
            areas.map(a => h('option', { value: a, selected: f.area === a }, a))
          )
        ),
        h('div', { class: 'field' },
          h('label', {}, 'Status'),
          h('select', { onchange: e => { f.status = e.target.value; renderRegister(); } },
            h('option', { value: '' }, 'All Statuses'),
            h('option', { value: 'Published', selected: f.status === 'Published' }, 'Published'),
            h('option', { value: 'Withdrawn', selected: f.status === 'Withdrawn' }, 'Withdrawn / Retired')
          )
        ),
        h('div', { class: 'field' },
          h('label', {}, 'Lifecycle Stage'),
          h('select', { onchange: e => { f.stage = e.target.value; renderRegister(); } },
            h('option', { value: '' }, 'All Stages'),
            STAGES.map(([k, l]) => h('option', { value: k, selected: f.stage === k }, l))
          )
        ),
        h('div', { class: 'field' },
          h('label', {}, 'Review State'),
          h('select', { onchange: e => { f.due = e.target.value; renderRegister(); } },
            h('option', { value: '' }, 'Any Review State'),
            h('option', { value: 'ok', selected: f.due === 'ok' }, 'Current'),
            h('option', { value: 'soon', selected: f.due === 'soon' }, 'Due in 90 Days'),
            h('option', { value: 'over', selected: f.due === 'over' }, 'Overdue')
          )
        ),
        (f.q || f.area || f.status || f.stage || f.due) ? h('button', {
          type: 'button', class: 'btn text',
          onclick: () => { UI.regFilter = { q: '', area: '', status: '', stage: '', due: '' }; renderRegister(); }
        }, 'Clear Filters') : null
      ),
      h('div', { class: 'small muted' }, 'Showing ' + filtered.length + ' of ' + all.length + ' policies')
    );

    const table = h('div', { class: 'table-wrapper', tabindex: '0', role: 'region', 'aria-label': 'Policy Register' },
      h('table', {},
        h('thead', {}, h('tr', {},
          h('th', {}, 'Number'),
          h('th', {}, 'Policy Title'),
          h('th', {}, 'Area'),
          h('th', {}, 'Owner'),
          h('th', {}, 'Status'),
          h('th', {}, 'Last Revised'),
          h('th', {}, 'Review Due'),
          h('th', {}, 'Stage')
        )),
        h('tbody', {}, filtered.length ? filtered.map(p => {
          const rv = policyReviewStatus(p);
          return h('tr', { class: 'clickable', onclick: () => go('policy', p.id) },
            h('td', { class: 'mono' }, p.number || 'N/A'),
            h('td', {}, h('strong', {}, p.title)),
            h('td', {}, p.area),
            h('td', {}, p.owner),
            h('td', {}, h('span', { class: 'pill ' + (p.status === 'Withdrawn' ? 'neutral' : 'ok') }, p.status === 'Withdrawn' ? 'Retired' : 'Active')),
            h('td', {}, niceDate(p.revised || p.issued)),
            h('td', {}, pillForDue(rv)),
            h('td', {}, pillForStage(p.stage))
          );
        }) : h('tr', {}, h('td', { colspan: '8', class: 'muted', style: 'text-align:center;padding:24px' }, 'No policies match the current filters.')))
      )
    );

    root.replaceChildren(head, controls, table);
    if (f.q) { searchIn.focus(); searchIn.setSelectionRange(f.q.length, f.q.length); }
  }

  /* ================================================================
     3. POLICY DETAIL VIEW
     ================================================================ */
  function renderPolicyDetail() {
    const root = $('policy');
    const p = policyById(UI.id);
    if (!p) {
      root.replaceChildren(h('div', { class: 'panel' }, h('h3', {}, 'Policy not found'), h('button', { type: 'button', class: 'btn filled', onclick: () => go('register') }, 'Back to All Policies')));
      return;
    }
    const rv = policyReviewStatus(p);
    const revs = (STATE.revisions || []).filter(r => r.policyId === p.id);
    const align = E.analyzePolicyAlignment(p, STATE.authorities);

    const head = h('div', { class: 'view-head' },
      h('div', { class: 'text' },
        h('div', { style: 'display:flex;gap:8px;align-items:center;flex-wrap:wrap' },
          h('button', { type: 'button', class: 'btn text sm', onclick: () => go('register') }, 'All Policies'),
          h('span', { class: 'pill neutral mono' }, p.number),
          pillForStage(p.stage),
          pillForDue(rv)
        ),
        h('h2', {}, p.title),
        h('p', { class: 'muted' }, p.area + ' | Owner: ' + p.owner + ' | Review Cycle: ' + (p.cycleMonths || 24) + ' months')
      ),
      h('div', { class: 'actions' },
        h('button', { type: 'button', class: 'btn outlined', onclick: () => go('alignmentdetail', p.id) }, STATE.institution.authorityShort + ' Alignment (' + align.conflicts + ' conflicts)'),
        canEdit() ? h('button', { type: 'button', class: 'btn filled', onclick: () => startRevisionForPolicy(p) }, 'Start Revision') : null,
        h('button', { type: 'button', class: 'btn tonal', onclick: () => window.print() }, 'Print / PDF')
      )
    );

    // Document Text Sheet
    const docSheet = h('div', { class: 'doc-sheet' },
      h('dl', { class: 'doc-meta-grid' },
        h('div', {}, h('dt', {}, 'Policy Number'), h('dd', {}, p.number || 'Not set')),
        h('div', {}, h('dt', {}, 'Area'), h('dd', {}, p.area)),
        h('div', {}, h('dt', {}, 'Responsible Owner'), h('dd', {}, p.owner)),
        h('div', {}, h('dt', {}, 'Issued'), h('dd', {}, niceDate(p.issued))),
        h('div', {}, h('dt', {}, 'Last Revised'), h('dd', {}, niceDate(p.revised))),
        h('div', {}, h('dt', {}, 'Last Reviewed'), h('dd', {}, niceDate(p.reviewed)))
      ),
      ...(p.paragraphs || []).map(para =>
        h('div', { class: 'para-block' },
          h('div', { class: 'para-heading' }, para.heading),
          h('div', { class: 'para-body' }, para.text)
        )
      )
    );

    // Manage Sidebar
    const ownerIn = h('input', { value: p.owner || '' });
    const areaIn = h('select', {}, (STATE.institution.areas || []).concat([p.area]).filter((v, i, a) => a.indexOf(v) === i).map(a => h('option', { value: a, selected: p.area === a }, a)));
    const stageIn = h('select', {}, STAGES.map(([k, l]) => h('option', { value: k, selected: p.stage === k }, l)));
    const cycleIn = h('input', { type: 'number', min: '6', max: '120', value: p.cycleMonths || 24 });
    const revDateIn = h('input', { type: 'date', value: p.reviewed || '' });

    const manageCard = h('div', { class: 'panel' },
      h('h3', {}, 'Manage Metadata'),
      h('div', { class: 'field full' }, h('label', {}, 'Policy Owner'), ownerIn),
      h('div', { class: 'field full' }, h('label', {}, 'Area'), areaIn),
      h('div', { class: 'field full' }, h('label', {}, 'Lifecycle Stage'), stageIn),
      h('div', { class: 'grid-2', style: 'gap:10px' },
        h('div', { class: 'field' }, h('label', {}, 'Cycle (Months)'), cycleIn),
        h('div', { class: 'field' }, h('label', {}, 'Last Reviewed'), revDateIn)
      ),
      canEdit() ? h('div', { style: 'display:flex;gap:8px;flex-wrap:wrap' },
        h('button', {
          type: 'button', class: 'btn filled sm',
          onclick: () => {
            p.owner = ownerIn.value.trim() || p.owner;
            p.area = areaIn.value;
            p.stage = stageIn.value;
            p.status = p.stage === 'retired' ? 'Withdrawn' : 'Published';
            p.cycleMonths = parseInt(cycleIn.value, 10) || 24;
            p.reviewed = revDateIn.value;
            saveState('Updated metadata for ' + p.number + ' ' + p.title, 'Policy');
            toast('Saved policy metadata');
            renderPolicyDetail();
          }
        }, 'Save Metadata'),
        h('button', {
          type: 'button', class: 'btn outlined sm',
          onclick: () => {
            p.reviewed = todayIso();
            saveState('Marked ' + p.number + ' ' + p.title + ' reviewed today', 'Review');
            toast('Marked reviewed today');
            renderPolicyDetail();
          }
        }, 'Mark Reviewed Today')
      ) : h('p', { class: 'small muted' }, 'Switch to an editor role to update metadata.')
    );

    const revsCard = h('div', { class: 'panel' },
      h('div', { class: 'panel-head' },
        h('h3', {}, 'Revisions (' + revs.length + ')'),
        canEdit() ? h('button', { type: 'button', class: 'btn text sm', onclick: () => startRevisionForPolicy(p) }, '+ New') : null
      ),
      revs.length ? revs.map(r =>
        h('div', { class: 'change-card', style: 'cursor:pointer', onclick: () => go('draft', r.id) },
          h('div', { style: 'display:flex;justify-content:space-between;gap:8px' },
            h('strong', {}, r.title),
            h('span', { class: 'pill info' }, r.status)
          ),
          h('span', { class: 'small muted' }, 'Due ' + niceDate(r.due) + ' | ' + (r.changes || []).filter(c => c.decision === 'pending').length + ' pending changes')
        )
      ) : h('p', { class: 'small muted' }, 'No revisions recorded for this policy.')
    );

    const verCard = h('div', { class: 'panel' },
      h('div', { class: 'panel-head' }, h('h3', {}, 'Version History'),
        canEdit() ? h('button', { class: 'btn tonal sm', onclick: () => {
          const label = prompt('Version label (for example: Board Approved Revision)');
          if (!label) return;
          const date = prompt('Version date (YYYY-MM-DD)', todayIso()) || todayIso();
          const note = prompt('Short note about this version (optional)') || '';
          p.versions = p.versions || [];
          p.versions.unshift({ label: label, date: date, kind: 'Manual', note: note });
          p.versions.sort((a, b) => String(b.date).localeCompare(String(a.date)));
          saveState('Added version ' + label + ' to ' + p.number, 'Policy');
          toast('Version added');
          renderPolicyDetail();
        } }, '+ Add a Version') : null
      ),
      (p.versions || []).length ? p.versions.map(v =>
        h('div', { style: 'padding:6px 0;border-bottom:1px solid var(--md-outline-variant)' },
          h('div', { style: 'display:flex;justify-content:space-between' }, h('strong', {}, v.label), h('span', { class: 'small muted' }, niceDate(v.date))),
          h('div', { class: 'small muted' }, v.note || v.kind)
        )
      ) : h('p', { class: 'small muted' }, 'No version records.')
    );

    const stepper = renderLifecycleStepper(p.stage || 'published', (newKey, newLabel) => {
      p.stage = newKey;
      p.status = newKey === 'retired' ? 'Withdrawn' : 'Published';
      saveState('Moved ' + p.number + ' ' + p.title + ' to ' + newLabel, 'Policy');
      toast('Updated lifecycle stage to ' + newLabel);
      renderPolicyDetail();
    });

    root.replaceChildren(
      head,
      stepper,
      h('div', { class: 'grid-asymmetric' }, docSheet, h('div', { style: 'display:flex;flex-direction:column;gap:16px' }, manageCard, revsCard, verCard))
    );
  }

  /* ================================================================
     4. ASK A QUESTION (OFFLINE + OPTIONAL GEMINI)
     ================================================================ */
  function renderAsk() {
    const root = $('ask');
    const hasKey = !!(SETTINGS.geminiApiKey && SETTINGS.geminiApiKey.trim());

    const head = h('div', { class: 'view-head' },
      h('div', { class: 'text' },
        h('h2', {}, 'Ask a Question'),
        h('p', { class: 'muted' }, 'Ask in plain language. Answers are grounded only in ' + STATE.institution.name + ' policies and ' + STATE.institution.authorityName + ', with clickable source citations.')
      ),
      h('div', { class: 'actions' },
        h('span', { class: 'pill ' + (hasKey ? 'ok' : 'info') }, hasKey ? 'Gemini AI Connected' : 'Local Grounded Mode'),
        h('button', { type: 'button', class: 'btn outlined sm', onclick: () => go('setup') }, hasKey ? 'AI Settings' : 'Add Gemini API Key')
      )
    );

    const samples = STATE.presetId === 'higher_ed'
      ? ['How quickly must critical server vulnerabilities be patched?', 'Can a budget manager approve their own reimbursement?', 'What is the rule for working remotely outside the state?']
      : ['How often is cybersecurity awareness training required?', 'What is the competitive bidding threshold for purchases?', 'How many days do schools have to fulfill a FERPA record request?'];

    const qInput = h('input', { type: 'text', placeholder: 'Ask a policy question in plain words...', autofocus: true });
    const askBtn = h('button', { type: 'submit', class: 'btn filled' }, hasKey ? 'Ask Gemini' : 'Find Answer');

    async function handleAsk(questionText) {
      const q = String(questionText || '').trim();
      if (!q) return;
      UI.askThread.push({ role: 'user', text: q });
      renderAsk();
      try {
        const res = hasKey
          ? await E.askGemini(q, STATE, SETTINGS.geminiApiKey.trim())
          : E.answerQuestionOffline(q, STATE);
        UI.askThread.push({ role: 'assistant', text: res.answer, citations: res.citations, mode: res.mode });
      } catch (err) {
        const fallback = E.answerQuestionOffline(q, STATE);
        UI.askThread.push({
          role: 'assistant',
          text: 'Gemini API request failed (' + err.message + '). Showing local grounded excerpts instead:\n\n' + fallback.answer,
          citations: fallback.citations,
          mode: 'local'
        });
      }
      renderAsk();
    }

    const form = h('form', {
      class: 'panel',
      onsubmit: e => { e.preventDefault(); handleAsk(qInput.value); }
    },
      h('div', { class: 'controls' },
        h('div', { class: 'field grow' }, h('label', {}, 'Your Question'), qInput),
        askBtn,
        UI.askThread.length ? h('button', { type: 'button', class: 'btn text', onclick: () => { UI.askThread = []; renderAsk(); } }, 'Clear Thread') : null
      ),
      h('div', { style: 'display:flex;gap:8px;flex-wrap:wrap;align-items:center' },
        h('span', { class: 'small muted' }, 'Try one:'),
        samples.map(s => h('button', { type: 'button', class: 'cite-chip', onclick: () => handleAsk(s) }, s))
      )
    );

    const thread = h('div', { class: 'chat-thread' }, UI.askThread.map(m => {
      if (m.role === 'user') return h('div', { class: 'chat-msg user' }, m.text);
      return h('div', { class: 'chat-msg assistant' },
        h('div', { style: 'display:flex;justify-content:space-between;margin-bottom:6px' },
          h('strong', {}, m.mode === 'gemini' ? 'Gemini Policy Assistant' : 'Policy Library Grounded Search'),
          h('span', { class: 'pill neutral' }, m.mode === 'gemini' ? 'AI Synthesized' : 'Offline Excerpts')
        ),
        h('div', { style: 'white-space:pre-wrap;line-height:1.6' }, m.text),
        (m.citations && m.citations.length) ? h('div', { class: 'citation-list' }, m.citations.map(c =>
          h('button', {
            type: 'button',
            class: 'cite-chip',
            onclick: () => c.kind === 'policy' ? go('policy', c.docId) : go('browse')
          }, c.label)
        )) : null
      );
    }));

    const totalPolSecs = (STATE.policies || []).reduce((s, p) => s + (p.paragraphs || []).length, 0);
    const sourcesCard = h('div', { class: 'panel' },
      h('div', { class: 'panel-head' },
        h('div', {},
          h('h3', {}, 'What You Can Search'),
          h('p', {}, 'Every answer is grounded in these loaded policy manuals and governing authority collections.')
        ),
        h('button', { type: 'button', class: 'btn text sm', onclick: () => go('browse') }, 'Browse All Documents')
      ),
      h('div', { class: 'source-grid' },
        h('button', { type: 'button', class: 'source-card clickable', onclick: () => go('register') },
          h('span', { class: 'pill primary' }, 'Local Policy Library'),
          h('strong', {}, STATE.institution.name + ' Policies'),
          h('span', { class: 'small muted' }, (STATE.policies || []).length + ' policies | ' + totalPolSecs + ' searchable sections')
        ),
        ...(STATE.authorities || []).map(a =>
          h('button', {
            type: 'button', class: 'source-card clickable',
            onclick: () => { UI.browseAuthId = a.id; go('browse'); }
          },
            h('span', { class: 'pill info' }, STATE.institution.authorityShort),
            h('strong', {}, a.code + ': ' + a.title),
            h('span', { class: 'small muted' }, (a.sections || []).length + ' sections | Updated ' + niceDate(a.updated))
          )
        )
      )
    );

    root.replaceChildren(head, form, thread, sourcesCard);
  }

  /* ================================================================
     5. SEARCH TEXT
     ================================================================ */
  function renderSearch() {
    const root = $('search');
    const results = UI.searchQ ? E.searchCorpus(UI.searchQ, STATE) : [];

    const qIn = h('input', {
      type: 'search',
      placeholder: 'Search full text across local policies and governing authority manuals...',
      value: UI.searchQ,
      oninput: e => { UI.searchQ = e.target.value; renderSearch(); }
    });

    root.replaceChildren(
      h('div', { class: 'view-head' },
        h('div', { class: 'text' },
          h('h2', {}, 'Search Text'),
          h('p', { class: 'muted' }, 'Full text search across every institutional policy and ' + STATE.institution.authorityName + '.')
        )
      ),
      h('div', { class: 'panel' },
        h('div', { class: 'field full' }, h('label', {}, 'Search Query'), qIn),
        h('div', { class: 'small muted' }, UI.searchQ ? (results.length + ' matching sections found') : 'Enter keywords such as MFA, procurement, FERPA, telework, or background check.')
      ),
      h('div', { style: 'display:flex;flex-direction:column;gap:12px' }, results.map(r =>
        h('div', { class: 'panel', style: 'cursor:pointer', onclick: () => r.kind === 'policy' ? go('policy', r.docId) : go('browse') },
          h('div', { style: 'display:flex;justify-content:space-between;gap:8px;flex-wrap:wrap' },
            h('div', {},
              h('span', { class: 'pill ' + (r.kind === 'policy' ? 'primary' : 'info'), style: 'margin-right:8px' }, r.kind === 'policy' ? 'Local Policy' : STATE.institution.authorityShort),
              h('strong', {}, r.code + ': ' + r.title)
            ),
            h('span', { class: 'small muted' }, r.source + ' | ' + r.heading)
          ),
          h('p', { class: 'small', style: 'line-height:1.6' }, r.text)
        )
      ))
    );
    if (UI.searchQ) { qIn.focus(); qIn.setSelectionRange(UI.searchQ.length, UI.searchQ.length); }
  }

  /* ================================================================
     6. BROWSE DOCUMENTS
     ================================================================ */
  function renderBrowse() {
    const root = $('browse');
    const auths = STATE.authorities || [];
    const pols = STATE.policies || [];
    const selectedAuth = UI.browseAuthId ? auths.find(a => a.id === UI.browseAuthId) : null;

    if (selectedAuth) {
      root.replaceChildren(
        h('div', { class: 'view-head' },
          h('div', { class: 'text' },
            h('div', { style: 'display:flex;gap:8px;align-items:center;flex-wrap:wrap' },
              h('button', { type: 'button', class: 'btn text sm', onclick: () => { UI.browseAuthId = null; renderBrowse(); } }, 'Back to all documents'),
              h('span', { class: 'pill info mono' }, selectedAuth.code)
            ),
            h('h2', {}, selectedAuth.title),
            h('p', { class: 'muted' }, selectedAuth.source + ' | Updated ' + niceDate(selectedAuth.updated) + ' | ' + (selectedAuth.sections || []).length + ' sections')
          ),
          h('div', { class: 'actions' },
            selectedAuth.url ? h('a', { class: 'btn outlined sm', href: selectedAuth.url, target: '_blank', rel: 'noopener noreferrer' }, 'Read official source') : null,
            h('button', { type: 'button', class: 'btn tonal sm', onclick: () => window.print() }, 'Print / PDF')
          )
        ),
        h('div', { class: 'doc-sheet' },
          (selectedAuth.sections || []).map((sec, i) =>
            h('div', { class: 'para-block' },
              h('div', { class: 'para-heading' }, (i + 1) + '. ' + sec.heading),
              h('div', { class: 'para-body' }, sec.text)
            )
          )
        )
      );
      return;
    }

    root.replaceChildren(
      h('div', { class: 'view-head' },
        h('div', { class: 'text' },
          h('h2', {}, 'Browse Documents'),
          h('p', { class: 'muted' }, 'Open any institutional policy or governing authority manual for clean section by section reading.')
        )
      ),
      h('div', { class: 'panel' },
        h('div', { class: 'panel-head' },
          h('div', {}, h('h3', {}, STATE.institution.authorityName + ' (' + auths.length + ')'), h('p', {}, 'Click any manual card to read every section.'))
        ),
        auths.length ? h('div', { class: 'source-grid' }, auths.map(a =>
          h('button', {
            type: 'button', class: 'source-card clickable',
            onclick: () => { UI.browseAuthId = a.id; renderBrowse(); }
          },
            h('span', { class: 'pill info mono' }, a.code),
            h('strong', {}, a.title),
            h('span', { class: 'small muted' }, (a.sections || []).length + ' sections | Updated ' + niceDate(a.updated))
          )
        )) : h('p', { class: 'small muted' }, 'No governing authority manuals loaded. Add them in Branding & Setup.')
      ),
      h('div', { class: 'panel' },
        h('div', { class: 'panel-head' },
          h('div', {}, h('h3', {}, STATE.institution.name + ' Policies (' + pols.length + ')'), h('p', {}, 'Click any policy card to view full text, versions, and history.'))
        ),
        pols.length ? h('div', { class: 'source-grid' }, pols.map(p =>
          h('button', {
            type: 'button', class: 'source-card clickable',
            onclick: () => go('policy', p.id)
          },
            h('div', { style: 'display:flex;justify-content:space-between;gap:6px;width:100%' },
              h('span', { class: 'pill primary mono' }, p.number || 'POL'),
              h('span', { class: 'small muted' }, p.area)
            ),
            h('strong', {}, p.title),
            h('span', { class: 'small muted' }, (p.paragraphs || []).length + ' sections | Revised ' + niceDate(p.revised || p.issued))
          )
        )) : h('p', { class: 'small muted' }, 'No institutional policies loaded yet.')
      )
    );
  }

  /* ================================================================
     7. WHAT CHANGED (REDLINE LOG)
     ================================================================ */
  function renderChanges() {
    const root = $('changes');
    const log = STATE.changeLog || [];

    root.replaceChildren(
      h('div', { class: 'view-head' },
        h('div', { class: 'text' },
          h('h2', {}, 'What Changed'),
          h('p', { class: 'muted' }, 'Redline record of published policy updates and governing authority changes.')
        )
      ),
      log.length ? h('div', { style: 'display:flex;flex-direction:column;gap:14px' }, log.map(item =>
        h('div', { class: 'panel' },
          h('div', { class: 'panel-head' },
            h('div', {},
              h('span', { class: 'pill ' + (item.kind === 'Authority Changed' ? 'warn' : 'ok'), style: 'margin-right:8px' }, item.kind),
              h('strong', {}, item.title)
            ),
            h('span', { class: 'small muted' }, item.source + ' | ' + niceDate(item.date))
          ),
          h('div', { class: 'para-body small', html: E.renderRedlineHtml(item.oldText, item.newText) })
        )
      )) : h('div', { class: 'panel' }, h('p', { class: 'muted' }, 'No published change redlines recorded yet. Publishing a revision automatically logs its redline here.'))
    );
  }

  /* ================================================================
     8. AUTHORITY ALIGNMENT
     ================================================================ */
  function renderAlignment() {
    const root = $('alignment');
    const reports = allAlignmentReports();
    const f = UI.alignFilter;
    const filtered = reports.filter(x => {
      if (f.q && !(x.policy.number + ' ' + x.policy.title + ' ' + x.report.closestAuth).toLowerCase().includes(f.q.toLowerCase())) return false;
      if (f.verdict && x.report.verdict !== f.verdict) return false;
      return true;
    });

    const conflicts = reports.filter(x => x.report.conflicts > 0).length;
    const redundant = reports.filter(x => x.report.verdict === 'Redundant Candidate').length;
    const diffs = reports.filter(x => x.report.verdict === 'Review Differences').length;
    const aligned = reports.filter(x => x.report.verdict === 'Aligned').length;

    root.replaceChildren(
      h('div', { class: 'view-head' },
        h('div', { class: 'text' },
          h('h2', {}, STATE.institution.authorityShort + ' Alignment'),
          h('p', { class: 'muted' }, 'Every active ' + STATE.institution.name + ' policy compared sentence by sentence against ' + STATE.institution.authorityName + '. Flags numeric or timeframe mismatches, must/may obligation conflicts, and redundant policies that can be retired.')
        ),
        h('div', { class: 'actions' },
          h('button', { type: 'button', class: 'btn outlined', onclick: () => go('topicmatrix') }, 'Topic Matrix'),
          h('button', { type: 'button', class: 'btn filled', onclick: () => go('bulkdecide') }, 'Decide Pending Changes')
        )
      ),
      h('div', { class: 'kpis' },
        kpiTile(conflicts, 'Policies with Conflicts', 'Numeric or modal mismatch', conflicts ? 'bad' : 'good', () => { f.verdict = 'Needs Revision (Conflict)'; renderAlignment(); }),
        kpiTile(redundant, 'Redundant Candidates', 'May restate authority verbatim', redundant ? 'warn' : '', () => { f.verdict = 'Redundant Candidate'; renderAlignment(); }),
        kpiTile(diffs, 'Review Differences', 'Similar topic, varied wording', '', () => { f.verdict = 'Review Differences'; renderAlignment(); }),
        kpiTile(aligned, 'Aligned Policies', 'No conflicts detected', 'good', () => { f.verdict = 'Aligned'; renderAlignment(); })
      ),
      h('div', { class: 'panel' },
        h('div', { class: 'controls' },
          h('div', { class: 'field grow' },
            h('label', {}, 'Search Policies'),
            h('input', { type: 'search', value: f.q, placeholder: 'Filter by policy or authority code', oninput: e => { f.q = e.target.value; renderAlignment(); } })
          ),
          h('div', { class: 'field' },
            h('label', {}, 'Verdict Filter'),
            h('select', { onchange: e => { f.verdict = e.target.value; renderAlignment(); } },
              h('option', { value: '' }, 'All Verdicts'),
              ['Needs Revision (Conflict)', 'Redundant Candidate', 'Review Differences', 'Aligned', 'Local Only'].map(v =>
                h('option', { value: v, selected: f.verdict === v }, v)
              )
            )
          ),
          (f.q || f.verdict) ? h('button', { type: 'button', class: 'btn text', onclick: () => { UI.alignFilter = { q: '', verdict: '' }; renderAlignment(); } }, 'Clear') : null
        )
      ),
      h('div', { class: 'table-wrapper', tabindex: '0', role: 'region', 'aria-label': 'Authority Alignment Table' },
        h('table', {},
          h('thead', {}, h('tr', {},
            h('th', {}, 'Policy'),
            h('th', {}, 'Closest ' + STATE.institution.authorityShort + ' Text'),
            h('th', {}, 'Matched'),
            h('th', {}, 'Same'),
            h('th', {}, 'Differs'),
            h('th', {}, 'Conflicts'),
            h('th', {}, 'Local Only'),
            h('th', {}, 'Verdict')
          )),
          h('tbody', {}, filtered.map(({ policy: p, report: r }) =>
            h('tr', { class: 'clickable', onclick: () => go('alignmentdetail', p.id) },
              h('td', {}, h('strong', {}, p.number + ': ' + p.title), h('div', { class: 'small muted' }, p.area)),
              h('td', { class: 'mono' }, r.closestAuth || 'None'),
              h('td', {}, r.matchedPct + '%'),
              h('td', {}, r.same),
              h('td', {}, r.differs),
              h('td', {}, r.conflicts ? h('span', { class: 'pill bad' }, r.conflicts) : '0'),
              h('td', {}, r.localOnly),
              h('td', {}, pillForVerdict(r.verdict))
            )
          ))
        )
      )
    );
  }

  /* ================================================================
     9. ALIGNMENT DRILLDOWN DETAIL
     ================================================================ */
  function renderAlignmentDetail() {
    const root = $('alignmentdetail');
    const p = policyById(UI.id);
    if (!p) { go('alignment'); return; }
    const report = E.analyzePolicyAlignment(p, STATE.authorities);
    const hasKey = !!(SETTINGS.geminiApiKey && SETTINGS.geminiApiKey.trim());
    const aiBox = h('div', { class: 'panel tinted', hidden: true });

    root.replaceChildren(
      h('div', { class: 'view-head' },
        h('div', { class: 'text' },
          h('div', { style: 'display:flex;gap:8px;align-items:center' },
            h('button', { type: 'button', class: 'btn text sm', onclick: () => go('alignment') }, 'Back to Alignment'),
            pillForVerdict(report.verdict)
          ),
          h('h2', {}, p.number + ': ' + p.title),
          h('p', { class: 'muted' }, 'Sentence by sentence comparison against ' + STATE.institution.authorityName + '.')
        ),
        h('div', { class: 'actions' },
          hasKey ? h('button', {
            type: 'button', class: 'btn tonal',
            onclick: async e => {
              const btn = e.target;
              btn.disabled = true;
              btn.textContent = 'Analyzing...';
              try {
                const summary = await E.summarizeAlignmentGemini(p, report, STATE, SETTINGS.geminiApiKey.trim());
                aiBox.hidden = false;
                aiBox.replaceChildren(h('h3', {}, 'Gemini Alignment Recommendation'), h('div', { style: 'white-space:pre-wrap;line-height:1.6' }, summary));
              } catch (err) {
                toast('Gemini error: ' + err.message);
              } finally {
                btn.disabled = false;
                btn.textContent = 'Gemini AI Summary';
              }
            }
          }, 'Gemini AI Summary') : null,
          canEdit() ? h('button', { type: 'button', class: 'btn filled', onclick: () => startRevisionForPolicy(p) }, 'Start Revision to Fix') : null
        )
      ),
      aiBox,
      h('div', { class: 'table-wrapper auto-height', tabindex: '0', role: 'region', 'aria-label': 'Sentence Comparison' },
        h('table', {},
          h('thead', {}, h('tr', {},
            h('th', {}, 'Finding'),
            h('th', {}, STATE.institution.name + ' Says'),
            h('th', {}, STATE.institution.authorityShort + ' Says'),
            h('th', {}, 'Analysis')
          )),
          h('tbody', {}, report.findings.map(f =>
            h('tr', {},
              h('td', {}, h('span', {
                class: 'pill ' + (f.status === 'Possible Conflict' ? 'bad' : f.status === 'Same' ? 'ok' : f.status === 'Differs' ? 'info' : 'neutral')
              }, f.status)),
              h('td', {}, f.policySentence),
              h('td', {}, f.authoritySentence ? h('div', {}, h('div', { class: 'mono small', style: 'margin-bottom:4px;color:var(--md-primary)' }, f.authorityCode), f.authoritySentence) : h('span', { class: 'muted small' }, 'No matching authority sentence')),
              h('td', { class: 'small muted' }, f.reason)
            )
          ))
        )
      )
    );
  }

  /* ================================================================
     10. TOPIC MATRIX & COMPLIANCE REVIEW
     ================================================================ */
  function renderTopicMatrix() {
    const root = $('topicmatrix');
    const items = STATE.topicMatrix || [];

    root.replaceChildren(
      h('div', { class: 'view-head' },
        h('div', { class: 'text' },
          h('h2', {}, 'Topic Matrix & Compliance Review'),
          h('p', { class: 'muted' }, 'Confirm whether each local policy is redundant of ' + STATE.institution.authorityShort + ', track whether a local policy is required, and assign updates with due dates.')
        ),
        h('div', { class: 'actions' },
          canEdit() ? h('button', { type: 'button', class: 'btn filled', onclick: () => openAddTopicModal() }, '+ Add Topic Row') : null
        )
      ),
      h('div', { class: 'table-wrapper auto-height', tabindex: '0', role: 'region', 'aria-label': 'Topic Matrix' },
        h('table', {},
          h('thead', {}, h('tr', {},
            h('th', {}, 'Topic'),
            h('th', {}, STATE.institution.authorityShort + ' Requirement'),
            h('th', {}, 'Local Policy'),
            h('th', {}, 'Redundant?'),
            h('th', {}, 'Needs Update?'),
            h('th', {}, 'Assigned To'),
            h('th', {}, 'Due'),
            h('th', {}, 'Status')
          )),
          h('tbody', {}, items.length ? items.map(it => {
            const p = policyById(it.policyId);
            return h('tr', {},
              h('td', {}, h('strong', {}, it.topic)),
              h('td', { class: 'small' }, it.authoritySummary),
              h('td', {}, p ? h('a', { href: '#policy/' + p.id, onclick: e => { e.preventDefault(); go('policy', p.id); } }, p.number + ': ' + p.title) : 'Gap (No Policy)'),
              h('td', {}, it.redundant),
              h('td', {}, it.needsUpdate),
              h('td', {}, it.assignedTo),
              h('td', {}, niceDate(it.due)),
              h('td', {},
                canEdit() ? h('select', {
                  style: 'height:32px;border:1px solid var(--md-outline-variant);border-radius:6px;padding:0 8px',
                  onchange: e => {
                    it.status = e.target.value;
                    saveState('Updated topic "' + it.topic + '" status to ' + it.status, 'Compliance');
                    toast('Updated topic status');
                  }
                }, ['Not Started', 'In Review', 'In Progress', 'Ready for Board', 'Complete'].map(s =>
                  h('option', { value: s, selected: it.status === s }, s)
                )) : h('span', { class: 'pill info' }, it.status)
              )
            );
          }) : h('tr', {}, h('td', { colspan: '8', class: 'muted', style: 'text-align:center;padding:24px' }, 'No topic matrix entries yet.')))
        )
      )
    );
  }

  /* ================================================================
     11. BULK DECIDE PENDING CHANGES
     ================================================================ */
  function renderBulkDecide() {
    const root = $('bulkdecide');
    const queue = [];
    for (const r of (STATE.revisions || [])) {
      if (['Published', 'Withdrawn'].includes(r.status)) continue;
      const p = policyById(r.policyId);
      for (const c of (r.changes || [])) {
        if (c.decision === 'pending') queue.push({ rev: r, policy: p, change: c });
      }
    }

    function decide(rev, change, decision, customText) {
      change.decision = decision;
      change.decidedBy = activeUser().name;
      change.decidedAt = new Date().toISOString();
      const para = (rev.paragraphs || []).find(x => x.id === change.paraId);
      if (para) {
        if (decision === 'accepted') para.text = customText || change.newText;
        if (decision === 'rejected') para.text = change.oldText;
      }
      if (customText) change.newText = customText;
      rev.updated = new Date().toISOString();
      saveState(decision.toUpperCase() + ' edit on ' + (policyById(rev.policyId)?.number || rev.title), 'Decision');
      renderBulkDecide();
      toast('Marked change as ' + decision);
    }

    root.replaceChildren(
      h('div', { class: 'view-head' },
        h('div', { class: 'text' },
          h('h2', {}, 'Decide Pending Changes'),
          h('p', { class: 'muted' }, 'Review every pending suggested edit across active revisions in one place without bottlenecks. Accept, reject, or reword each change with full audit logging.')
        ),
        h('div', { class: 'actions' },
          (canEdit() && queue.length) ? h('button', {
            type: 'button', class: 'btn good',
            onclick: () => {
              queue.forEach(({ rev, change }) => {
                change.decision = 'accepted';
                change.decidedBy = activeUser().name;
                change.decidedAt = new Date().toISOString();
                const para = (rev.paragraphs || []).find(x => x.id === change.paraId);
                if (para) para.text = change.newText;
              });
              saveState('Batch accepted ' + queue.length + ' pending policy changes', 'Decision');
              toast('Accepted all ' + queue.length + ' pending changes');
              renderBulkDecide();
            }
          }, 'Accept All (' + queue.length + ')') : null
        )
      ),
      queue.length ? h('div', { style: 'display:flex;flex-direction:column;gap:14px' }, queue.map(({ rev, policy: p, change: c }) =>
        h('div', { class: 'panel' },
          h('div', { class: 'panel-head' },
            h('div', {},
              h('span', { class: 'pill warn', style: 'margin-right:8px' }, c.category),
              h('strong', {}, p ? (p.number + ': ' + p.title) : rev.title),
              h('span', { class: 'small muted', style: 'margin-left:8px' }, 'Proposed by ' + c.author)
            ),
            h('button', { type: 'button', class: 'btn text sm', onclick: () => go('draft', rev.id) }, 'Open Full Revision')
          ),
          c.rationale ? h('p', { class: 'small muted' }, 'Rationale: ' + c.rationale) : null,
          h('div', { class: 'para-body', style: 'background:var(--md-surface-container-low);padding:12px;border-radius:8px', html: E.renderRedlineHtml(c.oldText, c.newText) }),
          canEdit() ? h('div', { style: 'display:flex;gap:8px;flex-wrap:wrap' },
            h('button', { type: 'button', class: 'btn good sm', onclick: () => decide(rev, c, 'accepted') }, 'Accept'),
            h('button', { type: 'button', class: 'btn danger sm', onclick: () => decide(rev, c, 'rejected') }, 'Reject'),
            h('button', {
              type: 'button', class: 'btn outlined sm',
              onclick: () => openRewordModal(c.newText, updated => decide(rev, c, 'accepted', updated))
            }, 'Reword and Accept')
          ) : null
        )
      )) : h('div', { class: 'panel' }, h('p', { class: 'muted' }, 'No pending changes waiting for decision across active revisions.'))
    );
  }

  /* ================================================================
     12. REVISIONS & REVIEW CYCLES
     ================================================================ */
  function renderDrafts() {
    const root = $('drafts');
    const f = UI.draftFilter;

    const openReviewsCount = (STATE.reviews || []).filter(r => r.status !== 'Closed').length;
    const activeRevs = (STATE.revisions || []).filter(r => !['Published', 'Withdrawn'].includes(r.status));
    const inReviewCount = activeRevs.filter(r => r.status === 'In Review' || r.status === 'Final Review').length;
    const inApprovalCount = activeRevs.filter(r => r.status === 'In Approval').length;
    const awaitingPostCount = activeRevs.filter(r => r.status === 'Approved').length;

    const combined = [
      ...(STATE.reviews || []).map(r => ({ kind: 'Review Cycle', id: r.id, name: r.name, by: r.requestedBy, due: r.due, status: r.status, updated: r.due, open: () => go('review', r.id) })),
      ...(STATE.revisions || []).map(r => {
        const p = policyById(r.policyId);
        return { kind: 'Revision', id: r.id, name: (p ? p.number + ': ' : '') + r.title, by: r.requestedBy, due: r.due, status: r.status, updated: r.updated, open: () => go('draft', r.id) };
      })
    ].filter(item => {
      if (!f.showClosed && ['Published', 'Withdrawn', 'Closed'].includes(item.status)) return false;
      if (f.kind && item.kind !== f.kind) return false;
      if (f.q && !(item.name + ' ' + item.by + ' ' + item.status).toLowerCase().includes(f.q.toLowerCase())) return false;
      return true;
    });

    root.replaceChildren(
      h('div', { class: 'view-head' },
        h('div', { class: 'text' },
          h('h2', {}, 'Revisions & Review Cycles'),
          h('p', { class: 'muted' }, 'Review cycles coordinate multi policy audits across reviewers. Revisions open the full policy document with tracked changes, comments, sign offs, and clean PDF export.')
        ),
        h('div', { class: 'actions' },
          canEdit() ? h('button', { type: 'button', class: 'btn outlined', onclick: () => openStartReviewModal() }, '+ Start Review Cycle') : null,
          canEdit() ? h('button', { type: 'button', class: 'btn filled', onclick: () => openStartRevisionModal() }, '+ Start Revision') : null
        )
      ),
      h('div', { class: 'kpis' },
        kpiTile(openReviewsCount, 'Open Reviews', 'Active multi policy cycles', '', () => { f.kind = 'Review Cycle'; renderDrafts(); }),
        kpiTile(activeRevs.length, 'Revisions in Progress', 'Open policy drafts', '', () => { f.kind = 'Revision'; renderDrafts(); }),
        kpiTile(inReviewCount, 'In Review', 'Colleague & final review', inReviewCount ? 'warn' : '', () => { f.kind = 'Revision'; f.q = 'Review'; renderDrafts(); }),
        kpiTile(inApprovalCount, 'In Approval', 'Awaiting formal sign offs', '', () => { f.kind = 'Revision'; f.q = 'Approval'; renderDrafts(); }),
        kpiTile(awaitingPostCount, 'Approved, Awaiting Posting', 'Ready to publish live', awaitingPostCount ? 'good' : '', () => { f.kind = 'Revision'; f.q = 'Approved'; renderDrafts(); })
      ),
      h('div', { class: 'panel' },
        h('div', { class: 'controls' },
          h('div', { class: 'seg-bar', role: 'tablist' }, [
            ['', 'All'],
            ['Review Cycle', 'Reviews'],
            ['Revision', 'Revisions']
          ].map(([val, label]) =>
            h('button', {
              type: 'button',
              class: f.kind === val ? 'active' : '',
              onclick: () => { f.kind = val; renderDrafts(); }
            }, label)
          )),
          h('div', { class: 'field grow' },
            h('label', {}, 'Filter Work'),
            h('input', { type: 'search', value: f.q, placeholder: 'Search revisions or review cycles', oninput: e => { f.q = e.target.value; renderDrafts(); } })
          ),
          h('label', { style: 'display:inline-flex;align-items:center;gap:8px;padding-bottom:10px;font-size:0.875rem' },
            h('input', { type: 'checkbox', checked: f.showClosed, onchange: e => { f.showClosed = e.target.checked; renderDrafts(); } }),
            'Show published and closed'
          )
        )
      ),
      h('div', { class: 'table-wrapper auto-height', tabindex: '0', role: 'region', 'aria-label': 'Revisions and Review Cycles' },
        h('table', {},
          h('thead', {}, h('tr', {},
            h('th', {}, 'Name'),
            h('th', {}, 'Kind'),
            h('th', {}, 'Requested By'),
            h('th', {}, 'Due'),
            h('th', {}, 'Status'),
            h('th', {}, 'Updated')
          )),
          h('tbody', {}, combined.length ? combined.map(it =>
            h('tr', { class: 'clickable', onclick: it.open },
              h('td', {}, h('strong', {}, it.name)),
              h('td', {}, h('span', { class: 'pill ' + (it.kind === 'Revision' ? 'primary' : 'info') }, it.kind)),
              h('td', {}, it.by),
              h('td', {}, niceDate(it.due)),
              h('td', {}, h('span', { class: 'pill ' + (it.status === 'Published' ? 'ok' : it.status === 'Withdrawn' ? 'neutral' : 'warn') }, it.status)),
              h('td', {}, niceDate(it.updated))
            )
          ) : h('tr', {}, h('td', { colspan: '6', class: 'muted', style: 'text-align:center;padding:24px' }, 'No active revisions or review cycles.')))
        )
      )
    );
  }

  /* ================================================================
     13. TRACKED CHANGES REVISION EDITOR (PDF / TXT / INLINE MARKUP)
     ================================================================ */
  function renderDraftEditor() {
    const root = $('draft');
    const rev = revisionById(UI.id);
    if (!rev) { go('drafts'); return; }
    const p = policyById(rev.policyId);
    const b = getBranding();
    const categories = STATE.institution.changeCategories || ['General language'];
    const pendingList = (rev.changes || []).filter(c => c.decision === 'pending');

    if (!['tracked', 'clean', 'compare', 'published'].includes(UI.draftMode)) UI.draftMode = 'tracked';
    if (!UI.draftLayout) UI.draftLayout = 'published_box';

    // Structural (topic level) tracking: add, remove, move whole sections
    const tracking = rev.trackChanges !== false;
    rev.paragraphs = rev.paragraphs || [];
    rev.paragraphs.forEach((x, i) => { if (x.origPos === undefined && x.status !== 'added') x.origPos = i + 1; });
    function sectionLabel(para) { return para.num ? para.num + ' ' + (para.heading || '') : (para.heading || 'Section'); }
    function logStructural(kind, para, rationale, extra) {
      rev.changes = rev.changes || [];
      rev.changes.push(Object.assign({
        id: 'chg-' + Date.now().toString(36) + Math.random().toString(36).slice(2, 5),
        kind: kind,
        paraId: para.id,
        category: 'Structure',
        author: activeUser().name,
        at: new Date().toISOString(),
        oldText: kind === 'add' ? '' : E.stripMarkupToClean(para.text || ''),
        newText: kind === 'remove' ? '' : E.stripMarkupToClean(para.text || ''),
        rationale: rationale,
        decision: 'pending',
        decidedBy: '',
        decidedAt: ''
      }, extra || {}));
    }
    function dropPendingFor(paraId, kind) {
      rev.changes = (rev.changes || []).filter(c => !(c.paraId === paraId && c.kind === kind && c.decision === 'pending'));
    }
    function addSectionAt(atIdx, heading) {
      const nid = 'p' + Date.now().toString(36);
      const np = { id: nid, num: '', heading: heading || 'New Section', baseText: '', text: '' };
      if (tracking) np.status = 'added';
      rev.paragraphs.splice(atIdx, 0, np);
      if (tracking) logStructural('add', np, 'Added new section at position ' + (atIdx + 1));
      UI.editingParaId = nid;
      rev.updated = new Date().toISOString();
      saveState('Added section to revision "' + rev.title + '"', 'Edit');
      renderDraftEditor();
    }
    function removeSectionAt(idx) {
      const para = rev.paragraphs[idx];
      if (!para) return;
      if (!tracking || para.status === 'added') {
        rev.paragraphs.splice(idx, 1);
        rev.changes = (rev.changes || []).filter(c => !(c.paraId === para.id && c.decision === 'pending'));
      } else {
        para.status = 'removed';
        logStructural('remove', para, 'Removed section ' + sectionLabel(para));
      }
      UI.editingParaId = null;
      rev.updated = new Date().toISOString();
      saveState('Removed section "' + para.heading + '"', 'Edit');
      renderDraftEditor();
      toast(tracking && para.status === 'removed' ? 'Section marked as removed in the redline' : 'Removed section');
    }
    function restoreSection(para) {
      para.status = undefined;
      (rev.changes || []).forEach(c => {
        if (c.paraId === para.id && c.kind === 'remove' && c.decision === 'pending') {
          c.decision = 'rejected'; c.decidedBy = activeUser().name; c.decidedAt = new Date().toISOString();
        }
      });
      saveState('Restored section "' + para.heading + '"', 'Edit');
      renderDraftEditor();
    }
    function moveSection(from, to) {
      if (from === to || to < 0 || to >= rev.paragraphs.length) return;
      const [m] = rev.paragraphs.splice(from, 1);
      rev.paragraphs.splice(to, 0, m);
      if (tracking && m.status !== 'added') {
        if (m.movedFrom === undefined) m.movedFrom = m.origPos || (from + 1);
        dropPendingFor(m.id, 'move');
        if (m.movedFrom === to + 1) {
          m.movedFrom = undefined;
        } else {
          logStructural('move', m, 'Moved section ' + sectionLabel(m) + ' from position ' + m.movedFrom + ' to position ' + (to + 1), { fromPos: m.movedFrom, toPos: to + 1 });
        }
      }
      rev.updated = new Date().toISOString();
      saveState('Moved section "' + m.heading + '" to position ' + (to + 1), 'Edit');
      renderDraftEditor();
      toast('Moved section to position ' + (to + 1));
    }
    function applyDecision(c, decision) {
      c.decision = decision;
      c.decidedBy = activeUser().name;
      c.decidedAt = new Date().toISOString();
      const idx = rev.paragraphs.findIndex(x => x.id === c.paraId);
      const para = idx >= 0 ? rev.paragraphs[idx] : null;
      if (!para) return;
      const kind = c.kind || 'text';
      if (kind === 'text') {
        para.text = decision === 'accepted' ? E.stripMarkupToClean(c.newText) : c.oldText;
      } else if (kind === 'add') {
        if (decision === 'accepted') para.status = undefined;
        else rev.paragraphs.splice(idx, 1);
      } else if (kind === 'remove') {
        if (decision === 'accepted') rev.paragraphs.splice(idx, 1);
        else para.status = undefined;
      } else if (kind === 'move') {
        if (decision === 'accepted') {
          para.movedFrom = undefined;
        } else {
          const back = Math.max(0, Math.min(rev.paragraphs.length - 1, (c.fromPos || 1) - 1));
          rev.paragraphs.splice(idx, 1);
          rev.paragraphs.splice(back, 0, para);
          para.movedFrom = undefined;
        }
      }
    }

    const head = h('div', { class: 'view-head' },
      h('div', { class: 'text' },
        h('div', { style: 'display:flex;gap:8px;align-items:center;flex-wrap:wrap' },
          h('button', { type: 'button', class: 'btn text sm', onclick: () => go('drafts') }, 'All Revisions'),
          h('span', { class: 'pill primary' }, rev.status),
          p ? h('span', { class: 'pill neutral mono' }, p.number) : null
        ),
        h('h2', {}, rev.title),
        h('p', { class: 'muted' }, (p ? p.title + ' | ' : '') + 'Requested by ' + rev.requestedBy + ' | Due ' + niceDate(rev.due))
      ),
      h('div', { class: 'actions no-print' },
        (canEdit() && rev.status !== 'Published') ? h('button', {
          type: 'button', class: 'btn filled sm',
          onclick: () => publishRevision(rev)
        }, 'Publish Revision') : null
      )
    );

    // 6-Step Horizontal Lifecycle Stepper
    const revStageKeyMap = { 'Drafting': 'drafting', 'In Review': 'review', 'Final Review': 'final', 'In Approval': 'approval', 'Approved': 'approved', 'Published': 'published' };
    const stageKeyToRevStatus = { drafting: 'Drafting', review: 'In Review', final: 'Final Review', approval: 'In Approval', approved: 'Approved', published: 'Published' };
    const revStepper = renderLifecycleStepper(revStageKeyMap[rev.status] || 'drafting', (newKey, newLabel) => {
      if (newKey === 'published') { publishRevision(rev); return; }
      rev.status = stageKeyToRevStatus[newKey] || rev.status;
      if (p) p.stage = newKey;
      rev.updated = new Date().toISOString();
      saveState('Moved revision "' + rev.title + '" to ' + newLabel, 'Revision');
      toast('Moved revision to ' + newLabel);
      renderDraftEditor();
    });

    // Reviewer Assignment & Send for Review Bar
    const reviewersIn = h('input', {
      type: 'text',
      value: (rev.reviewers || []).join(', '),
      placeholder: 'Type names separated with commas'
    });
    const reviewCloseIn = h('input', {
      type: 'date',
      value: rev.due || ''
    });
    const reviewAssignBar = (canEdit() && rev.status !== 'Published' && rev.status !== 'Withdrawn')
      ? h('div', { class: 'review-assign-bar no-print' },
          h('div', { class: 'field grow' }, h('label', {}, 'Reviewers'), reviewersIn),
          h('div', { class: 'field' }, h('label', {}, 'Review Closes'), reviewCloseIn),
          h('button', {
            type: 'button', class: 'btn filled sm',
            onclick: () => {
              const names = reviewersIn.value.split(',').map(x => x.trim()).filter(Boolean);
              rev.reviewers = names.length ? names : rev.reviewers;
              if (reviewCloseIn.value) rev.due = reviewCloseIn.value;
              rev.status = 'In Review';
              if (p) p.stage = 'review';
              rev.updated = new Date().toISOString();
              saveState('Sent revision "' + rev.title + '" for review to ' + (rev.reviewers || []).join(', '), 'Review');
              toast('Sent for review');
              renderDraftEditor();
            }
          }, 'Send for review'),
          h('button', {
            type: 'button', class: 'btn outlined sm',
            onclick: () => {
              rev.status = 'Withdrawn';
              rev.updated = new Date().toISOString();
              saveState('Cancelled revision "' + rev.title + '"', 'Revision');
              toast('Cancelled revision');
              go('drafts');
            }
          }, 'Cancel this revision')
        )
      : null;

    // Import PDF / TXT directly into this revision
    const revFileIn = h('input', { type: 'file', accept: '.pdf,.txt,.md', hidden: true });
    revFileIn.addEventListener('change', async () => {
      const f = revFileIn.files[0];
      if (!f) return;
      try {
        toast('Reading ' + f.name + '...');
        const parsed = f.name.toLowerCase().endsWith('.pdf')
          ? await E.parsePdfPolicy(f.name, await f.arrayBuffer(), p ? p.area : 'Administration', 24)
          : E.parseTextPolicy(f.name, await f.text(), p ? p.area : 'Administration', 24);
        const oldParas = rev.paragraphs || [];
        rev.paragraphs = parsed.paragraphs.map((np, i) => ({
          id: 'p' + (i + 1) + '_' + Date.now().toString(36).slice(-3),
          num: np.num || '',
          heading: np.heading,
          baseText: (oldParas[i] && oldParas[i].baseText !== undefined) ? oldParas[i].baseText : np.text,
          text: np.text
        }));
        rev.updated = new Date().toISOString();
        saveState('Imported ' + f.name + ' into revision "' + rev.title + '"', 'Import');
        renderDraftEditor();
        toast('Loaded ' + rev.paragraphs.length + ' paragraphs from ' + f.name);
      } catch (err) {
        toast('Import failed: ' + err.message);
      }
      revFileIn.value = '';
    });

    async function handlePdfDownload(pdfMode) {
      try {
        toast('Generating ' + (pdfMode === 'redline' ? 'Redline' : 'Draft') + ' PDF...');
        const fileName = await E.downloadPolicyPdf({
          institution: STATE.institution,
          policy: p || { title: rev.title, number: 'DRAFT', area: 'Policy', owner: rev.requestedBy },
          title: rev.title,
          paragraphs: rev.paragraphs || [],
          mode: pdfMode,
          layout: UI.draftLayout
        });
        toast('Downloaded ' + fileName);
      } catch (err) {
        toast('Opening print dialog fallback...');
        const prev = UI.draftMode;
        UI.draftMode = pdfMode === 'redline' ? 'tracked' : 'clean';
        UI.editingParaId = null;
        renderDraftEditor();
        setTimeout(() => { window.print(); UI.draftMode = prev; renderDraftEditor(); }, 80);
      }
    }

    const modes = [
      ['tracked', 'Tracked Changes'],
      ['clean', 'Clean Draft'],
      ['compare', 'Compare with Published'],
      ['published', 'Published Version']
    ];

    const editorBar = h('div', { class: 'editor-bar no-print' },
      h('div', { class: 'editor-bar-row' },
        h('div', { class: 'seg-bar', role: 'tablist' }, modes.map(([k, label]) =>
          h('button', {
            type: 'button',
            class: UI.draftMode === k ? 'active' : '',
            onclick: () => { UI.draftMode = k; UI.editingParaId = null; renderDraftEditor(); }
          }, (UI.draftMode === k ? '\u2713 ' : '') + label)
        )),
        h('div', { class: 'redline-legend', title: 'Redline color key' },
          h('span', { class: 'leg-add' }, 'added'),
          h('span', { class: 'leg-del' }, 'removed'),
          h('span', { class: 'leg-mov' }, 'moved')
        )
      ),
      h('div', { class: 'editor-bar-row' },
        h('div', { style: 'display:flex;align-items:center;gap:12px;flex-wrap:wrap' },
          h('label', { style: 'display:inline-flex;align-items:center;gap:6px;font-size:0.82rem;font-weight:600;cursor:pointer' },
            h('input', {
              type: 'checkbox',
              checked: rev.trackChanges !== false,
              onchange: e => { rev.trackChanges = e.target.checked; saveState(); renderDraftEditor(); }
            }),
            'Track changes'
          ),
          h('label', { style: 'display:inline-flex;align-items:center;gap:6px;font-size:0.82rem;font-weight:600' },
            'Layout',
            h('select', {
              style: 'height:32px;border:1px solid var(--md-outline-variant);border-radius:8px;padding:0 10px;font-size:0.8rem;background:#FFFFFF',
              onchange: e => { UI.draftLayout = e.target.value; renderDraftEditor(); }
            },
              h('option', { value: 'published_box', selected: UI.draftLayout === 'published_box' }, 'As published (Official Header Box)'),
              h('option', { value: 'accent_bar', selected: UI.draftLayout === 'accent_bar' }, 'Accent Title Bar'),
              h('option', { value: 'primary_bar', selected: UI.draftLayout === 'primary_bar' }, 'Primary Title Bar'),
              h('option', { value: 'clean_doc', selected: UI.draftLayout === 'clean_doc' }, 'Plain Document')
            )
          )
        ),
        h('div', { style: 'display:flex;align-items:center;gap:6px;flex-wrap:wrap' },
          h('button', { type: 'button', class: 'btn outlined sm', onclick: () => handlePdfDownload('draft') }, 'Draft PDF'),
          h('button', { type: 'button', class: 'btn outlined sm', onclick: () => handlePdfDownload('redline') }, 'Redline PDF'),
          h('button', {
            type: 'button', class: 'btn outlined sm',
            onclick: () => {
              const txt = E.exportPolicyText(p || { title: rev.title, number: 'DRAFT' }, UI.draftMode === 'tracked' ? rev.paragraphs : rev.paragraphs.filter(x => x.status !== 'removed'), UI.draftMode === 'tracked' ? 'redline' : 'clean');
              downloadFile(((p && p.number) || 'policy').replace(/[^a-z0-9_-]/gi, '_') + '_' + UI.draftMode + '.txt', txt, 'text/plain;charset=utf-8');
              toast('Downloaded TXT copy');
            }
          }, 'Download TXT'),
          canEdit() ? h('button', {
            type: 'button', class: 'btn tonal sm',
            onclick: () => revFileIn.click()
          }, 'Import PDF / TXT') : null,
          revFileIn
        )
      )
    );

    // Official Policy Document Header Box (4 Layout Choices)
    let paperHeader = null;
    if (UI.draftLayout === 'published_box') {
      paperHeader = h('div', { class: 'paper-header-box' },
        h('div', { class: 'paper-logo-row' },
          (b.bannerLogoUrl || b.logoUrl)
            ? h('img', { src: b.bannerLogoUrl || b.logoUrl, alt: STATE.institution.name })
            : h('strong', {}, STATE.institution.name)
        ),
        h('div', {},
          h('div', { class: 'paper-title-banner' }, p ? p.title : rev.title),
          h('div', { class: 'paper-meta-table' },
            h('div', { class: 'paper-meta-row' }, h('span', {}, 'Area:'), h('span', {}, p ? p.area : 'Policy')),
            h('div', { class: 'paper-meta-row' }, h('span', {}, 'Number:'), h('span', { class: 'mono' }, p ? p.number : 'Draft')),
            h('div', { class: 'paper-meta-row' }, h('span', {}, 'Applies To:'), h('span', {}, STATE.institution.name)),
            h('div', { class: 'paper-meta-row' }, h('span', {}, 'Issued:'), h('span', {}, p ? niceDate(p.issued) : 'Draft')),
            h('div', { class: 'paper-meta-row' }, h('span', {}, 'Policy Owner:'), h('span', {}, p ? p.owner : rev.requestedBy)),
            h('div', { class: 'paper-meta-row' }, h('span', {}, 'Last Revised:'), h('span', {}, p ? niceDate(p.revised) : 'Not set')),
            h('div', { class: 'paper-meta-row' }, h('span', {}, 'Authority:'), h('span', {}, STATE.institution.authorityShort)),
            h('div', { class: 'paper-meta-row' }, h('span', {}, 'Reviewed:'), h('span', {}, p ? niceDate(p.reviewed) : 'Not set'))
          )
        )
      );
    } else if (UI.draftLayout === 'accent_bar' || UI.draftLayout === 'primary_bar') {
      paperHeader = h('div', { class: 'paper-header-box' },
        h('div', { class: 'paper-title-banner' + (UI.draftLayout === 'primary_bar' ? ' primary-bar' : '') }, (p ? p.number + ': ' + p.title : rev.title)),
        h('div', { class: 'small muted' }, STATE.institution.name + ' | ' + (p ? p.area + ' | Owner: ' + p.owner : rev.requestedBy))
      );
    } else {
      paperHeader = h('div', { style: 'border-bottom:2px solid var(--md-primary);padding-bottom:10px;margin-bottom:6px' },
        h('h3', { style: 'font-size:1.25rem' }, p ? (p.number + ': ' + p.title) : rev.title),
        h('div', { class: 'small muted', style: 'margin-top:4px' }, (p ? p.area + ' | Owner: ' + p.owner : '') + ' | ' + STATE.institution.name)
      );
    }

    // Inline Paragraph Editor helper: live track changes editor
    // Typing inserts green text, deleting strikes text in red, and selecting text shows a floating markup toolbar.
    function buildInlineEditor(para, idx) {
      const numIn = h('input', { class: 'ipe-num-in', placeholder: 'No.', value: para.num || '' });
      const headIn = h('input', { class: 'ipe-num-in', style: 'flex:1;width:100%', placeholder: 'Section heading', value: para.heading || '' });
      const startHtml = (para.text || para.baseText)
        ? E.renderRichRedlineHtml(para.baseText, para.text, 'tracked')
        : '';
      const ed = h('div', { class: 'ipe-rich', contenteditable: 'true', spellcheck: 'true', html: startHtml, 'data-placeholder': 'Type the section text here' });
      const floatBar = h('div', { class: 'ipe-float', hidden: true });
      const wrap = h('div', { class: 'ipe-rich-wrap' }, ed, floatBar);
      const trackLive = tracking && para.status !== 'added';

      function serialize(node) {
        let out = '';
        node.childNodes.forEach(n => {
          if (n.nodeType === 3) { out += n.nodeValue; return; }
          if (n.nodeType !== 1) return;
          const tag = n.tagName;
          if (tag === 'BR') { out += '\n'; return; }
          const inner = n.textContent;
          if (!inner && tag !== 'DIV' && tag !== 'P') return;
          if (tag === 'INS' || n.classList.contains('redline-add')) out += '[+' + inner + '+]';
          else if (tag === 'DEL' || n.classList.contains('redline-del')) out += '[-' + inner + '-]';
          else if (n.classList.contains('redline-moved')) out += '[~' + inner + '~]';
          else if (tag === 'DIV' || tag === 'P') out += (out && !out.endsWith('\n') ? '\n' : '') + serialize(n);
          else out += serialize(n);
        });
        return out;
      }
      function closestMark(node, sel) {
        while (node && node !== ed) {
          if (node.nodeType === 1 && node.matches(sel)) return node;
          node = node.parentNode;
        }
        return null;
      }
      function placeCaret(node, offset) {
        const s = window.getSelection();
        const r = document.createRange();
        r.setStart(node, offset);
        r.collapse(true);
        s.removeAllRanges();
        s.addRange(r);
      }
      function strikeRange(range, caretAtStart) {
        // Text that was added in this draft simply disappears; original text gets a red strike.
        const frag = range.extractContents();
        const keep = document.createDocumentFragment();
        frag.childNodes.forEach(n => {
          if (n.nodeType === 1 && (n.tagName === 'INS' || n.classList.contains('redline-add'))) return;
          const t = n.textContent;
          if (t) keep.appendChild(document.createTextNode(t));
        });
        const txt = keep.textContent;
        if (!txt) return;
        let del = h('del', { class: 'redline-del' }, txt);
        range.insertNode(del);
        // Merge with neighboring struck text so the redline reads as one strike
        const isDel = n => n && n.nodeType === 1 && (n.tagName === 'DEL' || n.classList.contains('redline-del'));
        if (isDel(del.previousSibling)) { const pv = del.previousSibling; pv.textContent += del.textContent; del.remove(); del = pv; }
        if (isDel(del.nextSibling)) { const nx = del.nextSibling; del.textContent += nx.textContent; nx.remove(); }
        if (caretAtStart) {
          const r = document.createRange(); r.setStartBefore(del); r.collapse(true);
          const s = window.getSelection(); s.removeAllRanges(); s.addRange(r);
        } else {
          const r = document.createRange(); r.setStartAfter(del); r.collapse(true);
          const s = window.getSelection(); s.removeAllRanges(); s.addRange(r);
        }
      }
      function insertTracked(text) {
        const s = window.getSelection();
        if (!s.rangeCount) return;
        let range = s.getRangeAt(0);
        if (!range.collapsed) { strikeRange(range, false); range = s.getRangeAt(0); }
        const inDel = closestMark(range.startContainer, 'del, .redline-del');
        if (inDel) { range.setStartAfter(inDel); range.collapse(true); }
        const inIns = closestMark(range.startContainer, 'ins, .redline-add');
        if (inIns) {
          const tn = document.createTextNode(text);
          range.insertNode(tn);
          placeCaret(tn, tn.length);
          ed.normalize();
          return;
        }
        const ins = h('ins', { class: 'redline-add' }, text);
        range.insertNode(ins);
        placeCaret(ins.firstChild, text.length);
      }
      ed.addEventListener('beforeinput', e => {
        if (!trackLive) return;
        const t = e.inputType;
        if (t === 'insertText' || t === 'insertReplacementText') {
          e.preventDefault();
          insertTracked(e.data || (e.dataTransfer && e.dataTransfer.getData('text/plain')) || '');
        } else if (t === 'insertFromPaste' || t === 'insertFromDrop') {
          e.preventDefault();
          const txt = e.dataTransfer ? e.dataTransfer.getData('text/plain') : '';
          if (txt) insertTracked(txt);
        } else if (t === 'insertLineBreak' || t === 'insertParagraph') {
          e.preventDefault();
          insertTracked('\n');
        } else if (t.startsWith('delete')) {
          e.preventDefault();
          const s = window.getSelection();
          if (!s.rangeCount) return;
          const backward = t.includes('Backward');
          if (s.isCollapsed) {
            const unit = t.includes('Word') ? 'word' : 'character';
            s.modify('extend', backward ? 'backward' : 'forward', unit);
          }
          if (s.isCollapsed) return;
          const range = s.getRangeAt(0);
          const inIns = closestMark(range.commonAncestorContainer, 'ins, .redline-add');
          if (inIns) { range.deleteContents(); if (!inIns.textContent) inIns.remove(); return; }
          // Skip over text already struck so repeated Backspace keeps walking left
          strikeRange(range, backward);
        }
      });
      if (!trackLive) {
        ed.addEventListener('paste', e => {
          e.preventDefault();
          document.execCommand('insertText', false, (e.clipboardData || window.clipboardData).getData('text/plain'));
        });
      }

      function selInEditor() {
        const s = window.getSelection();
        if (!s.rangeCount || s.isCollapsed) return null;
        const r = s.getRangeAt(0);
        return ed.contains(r.commonAncestorContainer) ? r : null;
      }
      function wrapSel(kind) {
        const r = selInEditor();
        if (!r) { toast('Highlight words inside the paragraph first to mark them.'); return; }
        const txt = r.toString();
        r.deleteContents();
        let node;
        if (kind === 'clear') node = document.createTextNode(txt);
        else if (kind === 'add') node = h('ins', { class: 'redline-add' }, txt);
        else if (kind === 'del') node = h('del', { class: 'redline-del' }, txt);
        else node = h('span', { class: 'redline-moved' }, txt);
        r.insertNode(node);
        ed.normalize();
        floatBar.hidden = true;
        ed.focus();
      }
      const mk = (label, cls, fn) => h('button', { type: 'button', class: 'ipe-pill ' + cls, onmousedown: e => e.preventDefault(), onclick: fn }, label);
      const markButtons = () => [
        mk('Strike', 'strike', () => wrapSel('del')),
        mk('Cut', '', () => {
          const r = selInEditor();
          if (r && navigator.clipboard) navigator.clipboard.writeText(r.toString()).catch(() => {});
          wrapSel('del');
          toast('Copied selection and struck it through');
        }),
        mk('Mark Moved', 'moved', () => wrapSel('mov')),
        mk('Mark New', 'added', () => wrapSel('add')),
        mk('Clear', '', () => wrapSel('clear'))
      ];
      floatBar.append(...markButtons());
      function updateFloat() {
        const r = selInEditor();
        if (!r || !r.toString().trim()) { floatBar.hidden = true; return; }
        const rect = r.getBoundingClientRect();
        const box = wrap.getBoundingClientRect();
        floatBar.hidden = false;
        const fw = floatBar.offsetWidth || 340;
        let left = rect.left - box.left + rect.width / 2 - fw / 2;
        left = Math.max(0, Math.min(left, box.width - fw));
        floatBar.style.left = left + 'px';
        floatBar.style.top = Math.max(-44, rect.top - box.top - 44) + 'px';
      }
      ed.addEventListener('mouseup', () => setTimeout(updateFloat, 0));
      ed.addEventListener('keyup', e => { if (e.shiftKey || e.key.startsWith('Arrow')) updateFloat(); });
      ed.addEventListener('blur', () => setTimeout(() => { if (!selInEditor()) floatBar.hidden = true; }, 150));

      function commitSave() {
        const prev = para.text || '';
        let next = serialize(ed).replace(/\u00a0/g, ' ').trim();
        // Collapse empty marks and merge redundant pieces
        next = next.replace(/\[\+\+\]|\[--\]|\[~~\]/g, '');
        next = next.replace(/-\]\[-/g, '').replace(/\+\]\[\+/g, '').replace(/~\]\[~/g, '');
        if (!E.hasManualMarkup(next) && next === E.stripMarkupToClean(para.baseText || '')) next = para.baseText || next;
        para.num = numIn.value.trim();
        para.heading = headIn.value.trim() || para.heading;
        if (next !== prev) {
          para.text = next;
          if (tracking && para.status !== 'added') {
            rev.changes = rev.changes || [];
            rev.changes.push({
              id: 'chg-' + Date.now().toString(36),
              kind: 'text',
              paraId: para.id,
              category: categories[0] || 'General language',
              author: activeUser().name,
              at: new Date().toISOString(),
              oldText: prev,
              newText: next,
              rationale: 'Edited inline in ' + (para.num || para.heading),
              decision: 'pending',
              decidedBy: '',
              decidedAt: ''
            });
          } else if (!tracking) {
            para.text = E.stripMarkupToClean(next);
            para.baseText = para.text;
          } else {
            para.text = E.stripMarkupToClean(next);
          }
          rev.updated = new Date().toISOString();
          saveState('Edited paragraph "' + para.heading + '" in "' + rev.title + '"', 'Edit');
          toast('Saved paragraph edit');
        } else {
          saveState('Updated heading for "' + para.heading + '"', 'Edit');
        }
        UI.editingParaId = null;
        renderDraftEditor();
      }

      ed.addEventListener('keydown', e => {
        if (e.key === 'Escape') { UI.editingParaId = null; renderDraftEditor(); }
        if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); commitSave(); }
      });

      const moveSelect = h('select', {
        class: 'ipe-select',
        onchange: e => {
          const targetIdx = parseInt(e.target.value, 10);
          if (isNaN(targetIdx) || targetIdx === idx) return;
          UI.editingParaId = null;
          moveSection(idx, targetIdx);
        }
      },
        h('option', { value: '' }, 'Move to...'),
        rev.paragraphs.map((op, oi) => h('option', { value: String(oi), disabled: oi === idx }, (oi + 1) + '. ' + op.heading))
      );

      setTimeout(() => {
        ed.focus();
        const r = document.createRange();
        r.selectNodeContents(ed);
        r.collapse(false);
        const s = window.getSelection(); s.removeAllRanges(); s.addRange(r);
      }, 20);

      return h('div', { class: 'inline-para-editor no-print', id: 'para-' + para.id },
        h('div', { class: 'ipe-top' },
          h('span', { class: 'ipe-label' }, para.status === 'added' ? 'New Section' : 'Paragraph'),
          h('div', { class: 'ipe-markup-bar' }, ...markButtons()),
          h('button', { type: 'button', class: 'ipe-pill', onclick: () => { UI.editingParaId = null; renderDraftEditor(); } }, '\u00d7')
        ),
        h('div', { style: 'display:grid;grid-template-columns:74px 1fr;gap:8px' }, numIn, headIn),
        wrap,
        h('div', { class: 'ipe-actions' },
          h('button', { type: 'button', class: 'ipe-btn save', onclick: commitSave }, 'Save'),
          h('button', { type: 'button', class: 'ipe-btn', onclick: () => { UI.editingParaId = null; renderDraftEditor(); } }, 'Cancel'),
          h('button', { type: 'button', class: 'ipe-btn', onclick: () => addSectionAt(idx + 1) }, 'Add section below'),
          h('button', { type: 'button', class: 'ipe-btn', disabled: idx === 0, onclick: () => moveSection(idx, idx - 1) }, 'Move up'),
          h('button', { type: 'button', class: 'ipe-btn', disabled: idx >= rev.paragraphs.length - 1, onclick: () => moveSection(idx, idx + 1) }, 'Move down'),
          h('button', { type: 'button', class: 'ipe-btn remove', onclick: () => removeSectionAt(idx) }, 'Remove section'),
          moveSelect
        ),
        h('div', { class: 'ipe-hint' }, trackLive
          ? 'Type in the paragraph: what you add shows green, what you delete shows a red strike. Select any words to mark them red, blue, or green by hand. Enter saves, Shift+Enter adds a line break, Esc cancels.'
          : 'This is a new section, so everything you type counts as added. Enter saves, Esc cancels.')
      );
    }

    // Document paragraphs (with topic level redlines: added, removed, moved sections)
    const showMarks = UI.draftMode === 'tracked' || UI.draftMode === 'compare';
    const editable = canEdit() && UI.draftMode !== 'published';
    const visibleParas = (rev.paragraphs || []).map((para, idx) => ({ para, idx })).filter(({ para }) => {
      if (UI.draftMode === 'clean' && para.status === 'removed') return false;
      if (UI.draftMode === 'published' && para.status === 'added') return false;
      return true;
    });

    function ghostFor(mp) {
      return h('div', { class: 'para-ghost no-print' },
        h('span', { class: 'ghost-tag' }, 'Moved from here'),
        h('span', {}, sectionLabel(mp) + ' now sits at position ' + (rev.paragraphs.indexOf(mp) + 1)),
        h('button', { type: 'button', class: 'btn text sm', onclick: () => {
          const el = document.getElementById('para-' + mp.id);
          if (el) { el.scrollIntoView({ behavior: 'smooth', block: 'center' }); el.classList.add('flash-target'); setTimeout(() => el.classList.remove('flash-target'), 1800); }
        } }, 'Go to it')
      );
    }

    function showSelectionComment(block, para, selTxt) {
      document.querySelectorAll('.sel-comment-pill').forEach(x => x.remove());
      const s = window.getSelection();
      if (!s.rangeCount) return;
      const rect = s.getRangeAt(0).getBoundingClientRect();
      const box = block.getBoundingClientRect();
      const pill = h('button', {
        type: 'button', class: 'sel-comment-pill no-print',
        style: 'left:' + Math.max(0, rect.right - box.left - 40) + 'px;top:' + Math.max(-30, rect.top - box.top - 36) + 'px',
        onmousedown: e => e.preventDefault(),
        onclick: e => { e.stopPropagation(); pill.remove(); openCommentModal(rev, para, selTxt); }
      }, '+ Comment');
      block.appendChild(pill);
      setTimeout(() => document.addEventListener('mousedown', function off(ev) {
        if (ev.target !== pill) { pill.remove(); document.removeEventListener('mousedown', off); }
      }), 0);
    }

    function paraBlock(para, idx) {
      if (UI.editingParaId === para.id && editable) return buildInlineEditor(para, idx);
      const paraChanges = (rev.changes || []).filter(c => c.paraId === para.id);
      const latestChange = paraChanges[paraChanges.length - 1];
      const hasDiff = para.baseText !== para.text;
      const paraCmts = (rev.comments || []).filter(c => c.paraId === para.id);
      const isAdded = showMarks && para.status === 'added';
      const isRemoved = showMarks && para.status === 'removed';
      const isMoved = showMarks && para.movedFrom !== undefined && para.status !== 'removed';
      const bodyHtml = isRemoved
        ? '<del class="redline-del">' + E.escapeHtml(E.stripMarkupToClean(para.text || '')) + '</del>'
        : isAdded
          ? '<ins class="redline-add">' + E.escapeHtml(E.stripMarkupToClean(para.text || '')) + '</ins>'
          : E.renderRichRedlineHtml(para.baseText, para.text, UI.draftMode);

      const cls = ['para-block'];
      if (hasDiff && showMarks) cls.push('has-change');
      if (isAdded) cls.push('sec-added');
      if (isRemoved) cls.push('sec-removed');
      if (isMoved) cls.push('sec-moved');

      const tools = editable && !isRemoved ? h('div', { class: 'para-tools no-print' },
        h('button', { type: 'button', title: 'Move this section up', disabled: idx === 0, onclick: () => moveSection(idx, idx - 1) }, '\u2191 Up'),
        h('button', { type: 'button', title: 'Move this section down', disabled: idx >= rev.paragraphs.length - 1, onclick: () => moveSection(idx, idx + 1) }, '\u2193 Down'),
        h('button', { type: 'button', title: 'Add a new section below this one', onclick: () => addSectionAt(idx + 1) }, '+ Section below'),
        h('button', { type: 'button', class: 'danger', title: 'Remove this section (shows as a red strike in the redline)', onclick: () => removeSectionAt(idx) }, 'Remove')
      ) : null;

      const block = h('div', {
        id: 'para-' + para.id,
        class: cls.join(' '),
        style: editable && !isRemoved ? 'cursor:pointer' : '',
        onclick: e => {
          if (e.target.closest('button')) return;
          const selTxt = String(window.getSelection() || '').trim();
          if (selTxt) { showSelectionComment(block, para, selTxt); return; }
          if (editable && !isRemoved) { UI.editingParaId = para.id; renderDraftEditor(); }
        }
      },
        h('div', { class: 'para-head' },
          h('span', { class: 'para-heading' },
            editable && !isRemoved ? h('span', { class: 'drag-grip no-print', draggable: 'true', title: 'Drag to move this section' }, '\u283F') : null,
            (para.num ? para.num + '  ' : '') + para.heading
          ),
          h('div', { class: 'no-print', style: 'display:flex;gap:6px;align-items:center;flex-wrap:wrap' },
            isAdded ? h('span', { class: 'sec-tag add' }, 'New section') : null,
            isRemoved ? h('span', { class: 'sec-tag del' }, 'Removed section') : null,
            isMoved ? h('span', { class: 'sec-tag mov' }, 'Moved from position ' + para.movedFrom) : null,
            latestChange ? h('span', { class: 'pill ' + (latestChange.decision === 'accepted' ? 'ok' : latestChange.decision === 'rejected' ? 'bad' : 'warn') }, latestChange.decision) : null,
            isRemoved && canEdit() ? h('button', { type: 'button', class: 'btn tonal sm', onclick: () => restoreSection(para) }, 'Restore') : null,
            editable && !isRemoved ? h('button', { type: 'button', class: 'btn text sm', onclick: () => { UI.editingParaId = para.id; renderDraftEditor(); } }, 'Edit') : null,
            h('button', { type: 'button', class: 'btn text sm comment-pill', onclick: () => openCommentModal(rev, para) }, '+ Comment' + (paraCmts.length ? ' (' + paraCmts.length + ')' : ''))
          )
        ),
        h('div', { class: 'para-body', html: bodyHtml }),
        tools,
        paraCmts.length ? h('div', { style: 'margin-top:8px;display:flex;flex-direction:column;gap:6px' }, paraCmts.map(cm =>
          h('div', { style: 'background:var(--md-surface-container-low);padding:8px 10px;border-radius:8px;font-size:0.82rem' },
            h('div', { style: 'display:flex;justify-content:space-between;gap:8px' },
              h('strong', {}, cm.author),
              h('span', { class: 'pill ' + (cm.status === 'resolved' ? 'ok' : 'info') }, cm.status)
            ),
            cm.quote ? h('p', { class: 'muted', style: 'margin-top:4px;font-style:italic' }, '\u201C' + cm.quote + '\u201D') : null,
            h('p', { style: 'margin-top:4px' }, cm.text),
            cm.reply ? h('p', { class: 'muted', style: 'margin-top:4px' }, 'Reply (' + cm.replyBy + '): ' + cm.reply) : null,
            (canEdit() && cm.status !== 'resolved') ? h('button', {
              type: 'button', class: 'btn text sm no-print', style: 'margin-top:4px',
              onclick: () => {
                cm.status = 'resolved';
                saveState('Resolved comment on ' + rev.title, 'Comment');
                renderDraftEditor();
              }
            }, 'Resolve') : null
          )
        )) : null
      );

      if (editable && !isRemoved) {
        const grip = block.querySelector('.drag-grip');
        if (grip) grip.addEventListener('dragstart', e => {
          UI.dragParaIdx = idx;
          block.classList.add('dragging');
          if (e.dataTransfer) { e.dataTransfer.effectAllowed = 'move'; e.dataTransfer.setData('text/plain', para.id); try { e.dataTransfer.setDragImage(block, 20, 20); } catch (err) {} }
        });
        if (grip) grip.addEventListener('click', e => e.stopPropagation());
        block.addEventListener('dragend', () => { block.classList.remove('dragging'); UI.dragParaIdx = null; });
        block.addEventListener('dragover', e => {
          if (UI.dragParaIdx === null || UI.dragParaIdx === undefined) return;
          e.preventDefault();
          const r = block.getBoundingClientRect();
          const below = e.clientY > r.top + r.height / 2;
          block.classList.toggle('drop-below', below);
          block.classList.toggle('drop-above', !below);
        });
        block.addEventListener('dragleave', () => block.classList.remove('drop-above', 'drop-below'));
        block.addEventListener('drop', e => {
          e.preventDefault();
          const below = block.classList.contains('drop-below');
          block.classList.remove('drop-above', 'drop-below');
          const from = UI.dragParaIdx;
          UI.dragParaIdx = null;
          if (from === null || from === undefined) return;
          let to = idx + (below ? 1 : 0);
          if (from < to) to -= 1;
          moveSection(from, to);
        });
      }
      return block;
    }

    const movedParas = showMarks ? (rev.paragraphs || []).filter(x => x.movedFrom !== undefined && x.status !== 'removed') : [];
    const sheetKids = [];
    visibleParas.forEach(({ para, idx }, k) => {
      movedParas.filter(mp => mp.movedFrom === k + 1 && mp !== para).forEach(mp => sheetKids.push(ghostFor(mp)));
      sheetKids.push(paraBlock(para, idx));
    });
    movedParas.filter(mp => mp.movedFrom > visibleParas.length).forEach(mp => sheetKids.push(ghostFor(mp)));

    const docSheet = h('div', { class: 'doc-sheet' },
      paperHeader,
      showMarks ? h('div', { class: 'redline-legend no-print' },
        h('span', { class: 'lg add' }, 'Green = added'),
        h('span', { class: 'lg del' }, 'Red strike = removed'),
        h('span', { class: 'lg mov' }, 'Blue = moved'),
        editable ? h('span', { class: 'small muted' }, 'Drag the \u283F grip, or use Up and Down, to move a whole section.') : null
      ) : null,
      ...sheetKids,
      editable ? h('div', { class: 'no-print', style: 'padding-top:6px' },
        h('button', { type: 'button', class: 'btn outlined sm', onclick: () => addSectionAt(rev.paragraphs.length) }, '+ Add Section')
      ) : null
    );

    // Right Sidebar: 1. Live Authority Comparison Panel
    const livePolicyObj = {
      id: p ? p.id : rev.id,
      number: p ? p.number : 'DRAFT',
      title: p ? p.title : rev.title,
      paragraphs: (rev.paragraphs || []).map(x => ({ id: x.id, heading: x.heading, text: E.stripMarkupToClean(x.text) }))
    };
    const liveAlign = E.analyzePolicyAlignment(livePolicyObj, STATE.authorities);
    const firstConflict = liveAlign.findings.find(f => f.status === 'Possible Conflict') || liveAlign.findings.find(f => f.authoritySentence);

    const authSidePanel = h('div', { class: 'panel no-print' },
      h('div', { class: 'panel-head' },
        h('div', {},
          h('h3', {}, STATE.institution.authorityShort + ' Comparison'),
          h('div', { style: 'margin-top:6px' }, pillForVerdict(liveAlign.verdict))
        )
      ),
      firstConflict ? h('div', { style: 'display:flex;flex-direction:column;gap:8px;font-size:0.83rem' },
        h('div', { style: 'background:var(--md-surface-container-low);padding:10px 12px;border-radius:8px;border:1px solid var(--md-outline-variant)' },
          h('div', { class: 'mono', style: 'color:var(--md-primary);font-weight:700;margin-bottom:4px' }, firstConflict.authorityCode || STATE.institution.authorityShort),
          h('p', {}, firstConflict.authoritySentence || 'No direct authority excerpt matched.')
        ),
        h('p', { class: 'small muted' }, firstConflict.reason)
      ) : h('p', { class: 'small muted' }, 'No conflicts detected against loaded ' + STATE.institution.authorityShort + ' manuals.'),
      p ? h('div', { style: 'display:flex;gap:8px;flex-wrap:wrap' },
        h('button', { type: 'button', class: 'btn outlined sm', onclick: () => go('alignmentdetail', p.id) }, 'Sentence by Sentence')
      ) : null
    );

    // Right Sidebar: 2. Changes to Decide (with Accept All / Reject All)
    const filteredChanges = (rev.changes || []).filter(c => !UI.draftCategory || c.category === UI.draftCategory);
    const changesPanel = h('div', { class: 'panel no-print' },
      h('div', { class: 'panel-head' },
        h('h3', {}, 'Changes to Decide (' + pendingList.length + ')'),
        (canEdit() && pendingList.length) ? h('div', { style: 'display:flex;gap:6px' },
          h('button', {
            type: 'button', class: 'btn good sm',
            onclick: () => {
              pendingList.forEach(c => applyDecision(c, 'accepted'));
              saveState('Accepted all ' + pendingList.length + ' changes on "' + rev.title + '"', 'Decision');
              renderDraftEditor();
              toast('Accepted all pending changes');
            }
          }, 'Accept all'),
          h('button', {
            type: 'button', class: 'btn danger sm',
            onclick: () => {
              pendingList.slice().reverse().forEach(c => applyDecision(c, 'rejected'));
              saveState('Rejected all ' + pendingList.length + ' changes on "' + rev.title + '"', 'Decision');
              renderDraftEditor();
              toast('Rejected all pending changes');
            }
          }, 'Reject all')
        ) : null
      ),
      filteredChanges.length ? filteredChanges.map(c =>
        h('div', { class: 'change-card ' + c.decision },
          h('div', { style: 'display:flex;justify-content:space-between;gap:8px;flex-wrap:wrap;align-items:center' },
            h('span', { class: 'pill neutral' }, c.category),
            h('div', { style: 'display:flex;gap:6px;align-items:center' },
              h('button', {
                type: 'button', class: 'btn text sm',
                onclick: () => {
                  const el = document.getElementById('para-' + c.paraId);
                  if (!el) { toast('That paragraph is no longer in this draft.'); return; }
                  el.scrollIntoView({ behavior: 'smooth', block: 'center' });
                  el.classList.add('flash-target');
                  setTimeout(() => el.classList.remove('flash-target'), 1800);
                }
              }, 'Show'),
              h('span', { class: 'pill ' + (c.decision === 'accepted' ? 'ok' : c.decision === 'rejected' ? 'bad' : 'warn') }, c.decision)
            )
          ),
          h('div', { class: 'small muted' }, 'By ' + c.author + (c.rationale ? ' | ' + c.rationale : '')),
          (c.kind && c.kind !== 'text')
            ? h('div', { class: 'struct-line ' + c.kind },
                c.kind === 'add' ? 'New section added' : c.kind === 'remove' ? 'Whole section removed' : 'Section moved from position ' + c.fromPos + ' to ' + c.toPos)
            : h('div', { class: 'small', html: E.renderRichRedlineHtml(c.oldText, c.newText, 'tracked') }),
          (canEdit() && c.decision === 'pending') ? h('div', { style: 'display:flex;gap:6px;flex-wrap:wrap' },
            h('button', {
              type: 'button', class: 'btn good sm',
              onclick: () => {
                applyDecision(c, 'accepted');
                saveState('Accepted tracked change on "' + rev.title + '"', 'Decision');
                renderDraftEditor();
              }
            }, 'Accept'),
            h('button', {
              type: 'button', class: 'btn danger sm',
              onclick: () => {
                applyDecision(c, 'rejected');
                saveState('Rejected tracked change on "' + rev.title + '"', 'Decision');
                renderDraftEditor();
              }
            }, 'Reject')
          ) : null
        )
      ) : h('p', { class: 'small muted' }, 'No tracked changes yet. Click any paragraph on the left to edit inline.')
    );

    // Right Sidebar: 3. Stage & Sign-offs
    const statusSel = h('select', {
      onchange: e => {
        rev.status = e.target.value;
        if (p && rev.status !== 'Published' && rev.status !== 'Withdrawn') {
          const map = { 'Drafting': 'drafting', 'In Review': 'review', 'Final Review': 'final', 'In Approval': 'approval', 'Approved': 'approved' };
          if (map[rev.status]) p.stage = map[rev.status];
        }
        rev.updated = new Date().toISOString();
        saveState('Moved revision "' + rev.title + '" to ' + rev.status, 'Revision');
        renderDraftEditor();
      }
    }, DRAFT_STATUSES.map(st => h('option', { value: st, selected: rev.status === st }, st)));

    const signoffsPanel = h('div', { class: 'panel no-print' },
      h('h3', {}, 'Approval Sign Offs'),
      canEdit() ? h('div', { class: 'field full' }, h('label', {}, 'Revision Stage'), statusSel) : null,
      (STATE.institution.signoffs || []).map(step => {
        const rec = (rev.signoffs || {})[step.key];
        return h('div', { style: 'display:flex;justify-content:space-between;align-items:center;gap:8px;padding:8px 0;border-bottom:1px solid var(--md-outline-variant)' },
          h('div', {},
            h('div', { style: 'font-weight:600;font-size:0.84rem' }, step.label),
            rec ? h('div', { class: 'small muted' }, rec.by + ' on ' + niceDate(rec.date)) : h('div', { class: 'small muted' }, 'Pending')
          ),
          rec ? h('span', { class: 'pill ok' }, 'Signed') : (canEdit() ? h('button', {
            type: 'button', class: 'btn outlined sm',
            onclick: () => {
              rev.signoffs = rev.signoffs || {};
              rev.signoffs[step.key] = { by: activeUser().name, date: todayIso(), note: 'Approved in Policy Library.' };
              rev.updated = new Date().toISOString();
              saveState('Recorded sign off "' + step.label + '" on "' + rev.title + '"', 'Sign-off');
              renderDraftEditor();
              toast('Recorded sign off: ' + step.label);
            }
          }, 'Record') : h('span', { class: 'pill neutral' }, 'Pending'))
        );
      })
    );

    const reviewersCard = h('div', { class: 'panel no-print' },
      h('h3', {}, 'Reviewers'),
      (rev.reviewers || []).length ? (rev.reviewers || []).map(name => {
        const cmts = (rev.comments || []).filter(c => c.author === name).length;
        return h('div', { style: 'display:flex;justify-content:space-between;gap:8px;padding:6px 0;border-bottom:1px solid var(--md-outline-variant)' },
          h('strong', { style: 'font-size:0.84rem' }, name),
          h('span', { class: 'pill ' + (cmts ? 'ok' : 'neutral') }, cmts ? cmts + ' comment' + (cmts > 1 ? 's' : '') : 'No comments yet')
        );
      }) : h('p', { class: 'small muted' }, 'No reviewers assigned. Add names above and click Send for review.'),
      h('div', { class: 'small muted' }, 'Review closes ' + niceDate(rev.due))
    );

    const revKey = rev.title;
    const historyItems = (STATE.activity || []).filter(a => a.text && a.text.includes(revKey)).slice(0, 8);
    const historyCard = h('div', { class: 'panel no-print' },
      h('h3', {}, 'History'),
      historyItems.length ? historyItems.map(a =>
        h('div', { style: 'padding:6px 0;border-bottom:1px solid var(--md-outline-variant);font-size:0.8rem' },
          h('div', { style: 'display:flex;justify-content:space-between;gap:8px' },
            h('strong', {}, a.by),
            h('span', { class: 'muted' }, niceDate(a.at))
          ),
          h('div', { class: 'muted' }, a.text)
        )
      ) : h('p', { class: 'small muted' }, 'No history recorded for this revision yet.')
    );

    root.replaceChildren(...[
      head,
      revStepper,
      reviewAssignBar,
      editorBar,
      h('div', { class: 'grid-asymmetric' }, docSheet, h('div', { style: 'display:flex;flex-direction:column;gap:16px' }, changesPanel, reviewersCard, authSidePanel, signoffsPanel, historyCard))
    ].filter(Boolean));
  }

  function publishRevision(rev) {
    const p = policyById(rev.policyId);
    if (!p) return;
    const oldJoined = (p.paragraphs || []).map(x => x.text).join('\n\n');
    const cleanParas = (rev.paragraphs || []).filter(x => x.status !== 'removed').map(x => ({ id: x.id, num: x.num || '', heading: x.heading, text: E.stripMarkupToClean(x.text) }));
    const newJoined = cleanParas.map(x => x.text).join('\n\n');

    p.paragraphs = cleanParas;
    p.revised = todayIso();
    p.reviewed = todayIso();
    p.status = 'Published';
    p.stage = 'published';
    p.versions = p.versions || [];
    p.versions.unshift({
      label: 'Published Revision (' + todayIso() + ')',
      date: todayIso(),
      kind: 'Published',
      note: rev.title
    });

    rev.status = 'Published';
    rev.updated = new Date().toISOString();

    STATE.changeLog = STATE.changeLog || [];
    STATE.changeLog.unshift({
      id: 'cl-' + Date.now().toString(36),
      date: todayIso(),
      source: STATE.institution.name + ' Policy Library',
      docId: p.id,
      title: p.number + ': ' + p.title,
      kind: 'Updated',
      oldText: oldJoined,
      newText: newJoined
    });

    saveState('Published revision "' + rev.title + '" to ' + p.number + ' ' + p.title, 'Published');
    toast('Published revision and logged redline in What Changed');
    go('policy', p.id);
  }

  /* ================================================================
     14. REVIEW CYCLE DETAIL
     ================================================================ */
  function renderReviewDetail() {
    const root = $('review');
    const rc = reviewById(UI.id);
    if (!rc) { go('drafts'); return; }

    root.replaceChildren(
      h('div', { class: 'view-head' },
        h('div', { class: 'text' },
          h('div', { style: 'display:flex;gap:8px;align-items:center' },
            h('button', { type: 'button', class: 'btn text sm', onclick: () => go('drafts') }, 'Back to Revisions'),
            h('span', { class: 'pill info' }, rc.type)
          ),
          h('h2', {}, rc.name),
          h('p', { class: 'muted' }, 'Requested by ' + rc.requestedBy + ' | Due ' + niceDate(rc.due))
        )
      ),
      h('div', { class: 'table-wrapper auto-height', tabindex: '0', role: 'region', 'aria-label': 'Review Cycle Items' },
        h('table', {},
          h('thead', {}, h('tr', {},
            h('th', {}, 'Policy'),
            h('th', {}, 'Reviewer'),
            h('th', {}, 'Status'),
            h('th', {}, 'Notes'),
            h('th', {}, 'Action')
          )),
          h('tbody', {}, (rc.items || []).map(it => {
            const p = policyById(it.policyId);
            return h('tr', {},
              h('td', {}, p ? h('a', { href: '#policy/' + p.id, onclick: e => { e.preventDefault(); go('policy', p.id); } }, p.number + ': ' + p.title) : it.policyId),
              h('td', {}, it.reviewer),
              h('td', {},
                canEdit() ? h('select', {
                  style: 'height:32px;border:1px solid var(--md-outline-variant);border-radius:6px;padding:0 8px',
                  onchange: e => {
                    it.status = e.target.value;
                    saveState('Updated review status for ' + (p ? p.number : it.policyId) + ' to ' + it.status, 'Review');
                    toast('Saved review status');
                  }
                }, ITEM_STATUSES.map(st => h('option', { value: st, selected: it.status === st }, st))) : h('span', { class: 'pill info' }, it.status)
              ),
              h('td', { class: 'small' }, it.notes),
              h('td', {}, p && canEdit() ? h('button', { type: 'button', class: 'btn outlined sm', onclick: () => startRevisionForPolicy(p) }, 'Start Revision') : null)
            );
          }))
        )
      )
    );
  }

  /* ================================================================
     15. INSTITUTION SETUP, IMPORTER & SYNC
     ================================================================ */
  function renderSetup() {
    const root = $('setup');
    const inst = STATE.institution;

    const nameIn = h('input', { value: inst.name });
    const shortIn = h('input', { value: inst.shortName });
    const typeIn = h('select', {}, ['K12 School District', 'Higher Education Institution', 'Charter School Network', 'Technical College', 'Public Agency'].map(t =>
      h('option', { value: t, selected: inst.type === t }, t)
    ));
    const colorIn = h('input', { type: 'color', value: inst.accentColor || '#0B57D0', style: 'height:42px;padding:2px 6px' });
    const govIn = h('input', { value: inst.governingBody });
    const authNameIn = h('input', { value: inst.authorityName });
    const authShortIn = h('input', { value: inst.authorityShort });
    const cycleIn = h('input', { type: 'number', min: '6', max: '120', value: inst.defaultCycleMonths || 24 });
    const signoffsIn = h('textarea', { rows: '4' }, (inst.signoffs || []).map(s => s.label).join('\n'));

    const profileCard = h('div', { class: 'panel' },
      h('div', { class: 'panel-head' },
        h('div', {}, h('h3', {}, 'Institution Profile & Governance'), h('p', {}, 'Configure your university or school district identity, accent color, review cycle, and approval sign off chain.'))
      ),
      h('div', { class: 'grid-2', style: 'gap:12px' },
        h('div', { class: 'field' }, h('label', {}, 'Institution Name'), nameIn),
        h('div', { class: 'field' }, h('label', {}, 'Short Acronym'), shortIn),
        h('div', { class: 'field' }, h('label', {}, 'Institution Type'), typeIn),
        h('div', { class: 'field' }, h('label', {}, 'Primary Accent Color'), colorIn),
        h('div', { class: 'field' }, h('label', {}, 'Governing Body (e.g., Board of Education or Cabinet)'), govIn),
        h('div', { class: 'field' }, h('label', {}, 'Default Review Cycle (Months)'), cycleIn),
        h('div', { class: 'field' }, h('label', {}, 'Governing Authority Name'), authNameIn),
        h('div', { class: 'field' }, h('label', {}, 'Authority Short Label'), authShortIn)
      ),
      h('div', { class: 'field full' }, h('label', {}, 'Approval Sign Off Steps (one per line)'), signoffsIn),
      h('div', { style: 'display:flex;gap:8px;flex-wrap:wrap' },
        h('button', {
          type: 'button', class: 'btn filled',
          onclick: () => {
            inst.name = nameIn.value.trim() || inst.name;
            inst.shortName = shortIn.value.trim() || inst.shortName;
            inst.type = typeIn.value;
            inst.accentColor = colorIn.value;
            inst.governingBody = govIn.value.trim() || inst.governingBody;
            inst.authorityName = authNameIn.value.trim() || inst.authorityName;
            inst.authorityShort = authShortIn.value.trim() || inst.authorityShort;
            inst.defaultCycleMonths = parseInt(cycleIn.value, 10) || 24;
            const steps = signoffsIn.value.split('\n').map(s => s.trim()).filter(Boolean);
            if (steps.length) {
              inst.signoffs = steps.map((label, idx) => ({ key: 'step_' + idx, label }));
            }
            saveState('Updated institution configuration for ' + inst.name, 'Setup');
            applyBrand();
            renderNav();
            toast('Saved institution settings');
          }
        }, 'Save Institution Settings'),
        h('button', { type: 'button', class: 'btn outlined', onclick: () => switchPreset('columbia') }, 'Load Columbia Branded Demo'),
        h('button', { type: 'button', class: 'btn outlined', onclick: () => switchPreset('aiken') }, 'Load Aiken Branded Demo'),
        h('button', { type: 'button', class: 'btn outlined', onclick: () => switchPreset('k12') }, 'Load Oakhaven K12 Demo'),
        h('button', { type: 'button', class: 'btn outlined', onclick: () => switchPreset('higher_ed') }, 'Load Higher Ed Demo'),
        h('button', { type: 'button', class: 'btn text', onclick: () => switchPreset('blank') }, 'Reset to Blank')
      )
    );

    // Branding Studio & Uploadable Brand Package Card (.zip & .json)
    const b = getBranding();
    const curMast = b.mastBg || (STATE.presetId === 'columbia' ? '#2B2D85' : STATE.presetId === 'aiken' ? '#144D7A' : STATE.presetId === 'higher_ed' ? '#0B2545' : '#0B2239');
    const curAccent = b.brandAccent || (STATE.presetId === 'columbia' ? '#DA1B00' : STATE.presetId === 'aiken' ? '#E0A800' : '#E0A938');

    const logoUrlIn = h('input', { value: b.logoUrl.startsWith('data:') ? '(Uploaded inline logo image)' : b.logoUrl, placeholder: 'https://example.org/logo.png or upload image below' });
    let pendingLogoData = b.logoUrl;
    const logoFileIn = h('input', { type: 'file', accept: 'image/png,image/jpeg,image/svg+xml,image/webp', hidden: true });
    logoFileIn.addEventListener('change', () => {
      const f = logoFileIn.files[0];
      if (!f) return;
      const reader = new FileReader();
      reader.onload = () => {
        pendingLogoData = String(reader.result || '');
        logoUrlIn.value = '(Uploaded: ' + f.name + ')';
        toast('Loaded logo image: ' + f.name + '. Click Save Branding to apply.');
      };
      reader.readAsDataURL(f);
      logoFileIn.value = '';
    });

    const mastBgIn = h('input', { type: 'color', value: curMast, style: 'height:42px;padding:2px 6px' });
    const brandAccentIn = h('input', { type: 'color', value: curAccent, style: 'height:42px;padding:2px 6px' });
    const logoLinkIn = h('input', { value: b.logoLinkUrl, placeholder: 'https://www.yourdomain.edu' });
    const centeredIn = h('select', {},
      h('option', { value: 'true', selected: b.bannerCentered }, 'Centered Logo Banner'),
      h('option', { value: 'false', selected: !b.bannerCentered }, 'Left Aligned Banner')
    );
    const headerBgIn = h('input', { type: 'color', value: b.headerBg || curMast, style: 'height:42px;padding:2px 6px' });
    const headerFgIn = h('input', { type: 'color', value: b.headerFg || '#FFFFFF', style: 'height:42px;padding:2px 6px' });
    const uiFontIn = h('select', {}, ['Inter', 'Assistant', 'Nunito Sans', 'System UI', 'Georgia'].map(fn => h('option', { value: fn, selected: b.uiFont === fn }, fn)));
    const docFontIn = h('select', {}, ['Nunito Sans', 'Inter', 'Arial', 'Georgia', 'Assistant'].map(fn => h('option', { value: fn, selected: b.docFont === fn }, fn)));
    const footerIn = h('input', { value: b.footerText, placeholder: 'Footer copyright or manual title' });
    const contactIn = h('input', { value: b.contactText, placeholder: 'Contact note shown on Public Manual home page' });

    async function handleBrandPackageFile(f) {
      if (!f) return;
      try {
        let parsed = null;
        if (f.name.toLowerCase().endsWith('.zip')) {
          parsed = await E.parseBrandPackageZip(await f.arrayBuffer());
        } else {
          parsed = E.parseBrandPackageJson(JSON.parse(await f.text()));
        }
        if (parsed.name) inst.name = parsed.name;
        if (parsed.shortName) inst.shortName = parsed.shortName;
        if (parsed.type) inst.type = parsed.type;
        if (parsed.accentColor) inst.accentColor = parsed.accentColor;
        if (parsed.governingBody) inst.governingBody = parsed.governingBody;
        if (Array.isArray(parsed.areas) && parsed.areas.length) inst.areas = parsed.areas;
        if (Array.isArray(parsed.signoffs) && parsed.signoffs.length) inst.signoffs = parsed.signoffs;
        if (parsed.branding) inst.branding = Object.assign({}, inst.branding || {}, parsed.branding);

        const detail = parsed.detectedFiles && parsed.detectedFiles.length
          ? ' (' + parsed.detectedFiles.join(', ') + ')'
          : '';
        saveState('Imported Brand Package ' + f.name + detail, 'Branding');
        applyBrand();
        render();
        toast('Applied Brand Package: ' + inst.name);
      } catch (err) {
        toast('Brand package error: ' + err.message);
      }
    }

    const brandPkgIn = h('input', { type: 'file', accept: '.zip,.json', hidden: true });
    brandPkgIn.addEventListener('change', async () => {
      await handleBrandPackageFile(brandPkgIn.files[0]);
      brandPkgIn.value = '';
    });

    const pkgDrop = h('div', {
      class: 'dropzone',
      ondragover: e => { e.preventDefault(); e.currentTarget.style.borderColor = 'var(--md-primary)'; },
      ondragleave: e => { e.currentTarget.style.borderColor = ''; },
      ondrop: async e => {
        e.preventDefault();
        e.currentTarget.style.borderColor = '';
        if (e.dataTransfer && e.dataTransfer.files[0]) await handleBrandPackageFile(e.dataTransfer.files[0]);
      }
    },
      h('strong', {}, 'Upload a District or University Brand Package (.zip or .json)'),
      h('p', { class: 'small muted' }, 'Automatically reads tokens/colors.json, tokens/brand.css, BRAND.md, and logos/svg/*.svg or .png from standard brand packages (NextGen SIS, EduSite, or exported JSON).'),
      h('div', { style: 'display:flex;gap:8px;flex-wrap:wrap;justify-content:center' },
        h('button', { type: 'button', class: 'btn filled sm', onclick: () => brandPkgIn.click() }, 'Upload Brand Package (.zip / .json)'),
        h('button', {
          type: 'button', class: 'btn outlined sm',
          onclick: () => {
            const pkg = {
              schema: 'open-policy-brand-package-v1',
              name: inst.name,
              shortName: inst.shortName,
              type: inst.type,
              accentColor: inst.accentColor,
              governingBody: inst.governingBody,
              colors: {
                navy: curMast,
                amber: curAccent,
                link: inst.accentColor || '#1B4D7E',
                paper: '#F5F7FB',
                surface: '#FFFFFF'
              },
              areas: inst.areas,
              signoffs: inst.signoffs,
              branding: getBranding()
            };
            downloadFile((inst.shortName || 'brand').toLowerCase() + '_brand_package.json', JSON.stringify(pkg, null, 2), 'application/json');
            toast('Exported reusable Brand Package JSON');
          }
        }, 'Export Brand Package (.json)')
      ),
      brandPkgIn
    );

    const wcagWhite = E.contrastRatio('#FFFFFF', curMast);
    const wcagAccent = E.contrastRatio(curAccent, curMast);
    const swatchBar = h('div', {
      style: 'display:flex;align-items:center;justify-content:space-between;gap:14px;flex-wrap:wrap;padding:12px 16px;border-radius:10px;background:var(--md-surface-container-low);border:1px solid var(--md-outline-variant)'
    },
      h('div', { style: 'display:flex;align-items:center;gap:12px;flex-wrap:wrap' },
        b.logoUrl ? h('img', { src: b.logoUrl, alt: 'Active crest', style: 'height:38px;width:auto;background:' + curMast + ';padding:4px;border-radius:8px' }) : null,
        h('span', { class: 'legend-item' }, h('span', { class: 'swatch', style: 'background:' + curMast + ';width:14px;height:14px' }), 'Sidebar ' + curMast),
        h('span', { class: 'legend-item' }, h('span', { class: 'swatch', style: 'background:' + curAccent + ';width:14px;height:14px' }), 'Accent ' + curAccent),
        h('span', { class: 'legend-item' }, h('span', { class: 'swatch', style: 'background:' + (inst.accentColor || '#1B4D7E') + ';width:14px;height:14px' }), 'Links ' + (inst.accentColor || '#1B4D7E'))
      ),
      h('div', { style: 'display:flex;gap:8px;flex-wrap:wrap' },
        wcagWhite ? h('span', { class: 'pill ' + (wcagWhite >= 4.5 ? 'ok' : 'warn') }, 'White on Sidebar: ' + wcagWhite + ':1') : null,
        wcagAccent ? h('span', { class: 'pill ' + (wcagAccent >= 3.0 ? 'ok' : 'warn') }, 'Accent Contrast: ' + wcagAccent + ':1') : null
      )
    );

    const brandingCard = h('div', { class: 'panel' },
      h('div', { class: 'panel-head' },
        h('div', {},
          h('h3', {}, 'White Label Branding & District Brand Package'),
          h('p', {}, 'Drop in any school district or university brand package (.zip or .json), or customize your crest, colors, and fonts below.')
        ),
        h('button', {
          type: 'button', class: 'btn tonal sm',
          onclick: () => { UI.publicMode = true; go('manual'); }
        }, 'Preview Branded Public Portal')
      ),
      pkgDrop,
      swatchBar,
      h('div', { class: 'grid-2', style: 'gap:12px' },
        h('div', { class: 'field' }, h('label', {}, 'Sidebar & Hero Color'), mastBgIn),
        h('div', { class: 'field' }, h('label', {}, 'Brand Accent Highlight'), brandAccentIn),
        h('div', { class: 'field' }, h('label', {}, 'Public Banner Background'), headerBgIn),
        h('div', { class: 'field' }, h('label', {}, 'Public Banner Text Color'), headerFgIn),
        h('div', { class: 'field' }, h('label', {}, 'Logo Image URL (or Upload Below)'), logoUrlIn),
        h('div', { class: 'field' }, h('label', {}, 'Logo Click Destination URL'), logoLinkIn),
        h('div', { class: 'field' }, h('label', {}, 'Interface Font'), uiFontIn),
        h('div', { class: 'field' }, h('label', {}, 'Policy Document Font'), docFontIn),
        h('div', { class: 'field' }, h('label', {}, 'Public Banner Alignment'), centeredIn),
        h('div', { class: 'field' }, h('label', {}, 'Custom Footer Text'), footerIn)
      ),
      h('div', { class: 'field full' }, h('label', {}, 'Public Manual Contact Note'), contactIn),
      h('div', { style: 'display:flex;gap:8px;flex-wrap:wrap' },
        h('button', {
          type: 'button', class: 'btn filled',
          onclick: () => {
            const typed = logoUrlIn.value.trim();
            const finalLogo = typed.startsWith('(Uploaded') ? pendingLogoData : typed;
            inst.branding = {
              logoUrl: finalLogo,
              logoLinkUrl: logoLinkIn.value.trim(),
              headerStyle: 'banner',
              bannerCentered: centeredIn.value === 'true',
              mastBg: mastBgIn.value,
              brandAccent: brandAccentIn.value,
              headerBg: headerBgIn.value,
              headerFg: headerFgIn.value,
              uiFont: uiFontIn.value,
              docFont: docFontIn.value,
              footerText: footerIn.value.trim() || (inst.name + ' Policy Library'),
              accessibilityUrl: b.accessibilityUrl || '',
              contactText: contactIn.value.trim()
            };
            saveState('Updated institutional branding for ' + inst.name, 'Branding');
            applyBrand();
            renderSetup();
            toast('Saved branding settings');
          }
        }, 'Save Branding'),
        h('button', { type: 'button', class: 'btn outlined sm', onclick: () => logoFileIn.click() }, 'Upload Logo (PNG / SVG / JPG)'),
        h('button', {
          type: 'button', class: 'btn text sm',
          onclick: () => {
            pendingLogoData = '';
            logoUrlIn.value = '';
            if (inst.branding) inst.branding.logoUrl = '';
            applyBrand();
            renderSetup();
            toast('Cleared logo image');
          }
        }, 'Clear Logo'),
        logoFileIn
      )
    );

    // Document Importer Card
    const fileInput = h('input', { type: 'file', multiple: true, accept: '.pdf,.txt,.md,.csv', hidden: true });
    fileInput.addEventListener('change', async () => {
      let importedCount = 0;
      for (const file of fileInput.files) {
        try {
          const lower = file.name.toLowerCase();
          if (lower.endsWith('.pdf')) {
            toast('Extracting PDF: ' + file.name + '...');
            const pol = await E.parsePdfPolicy(file.name, await file.arrayBuffer(), inst.areas[0] || 'Administration', inst.defaultCycleMonths);
            STATE.policies.push(pol);
            importedCount++;
          } else if (lower.endsWith('.csv')) {
            const rows = E.parseCsvRegister(await file.text(), inst.defaultCycleMonths);
            STATE.policies.push(...rows);
            importedCount += rows.length;
          } else {
            const pol = E.parseTextPolicy(file.name, await file.text(), inst.areas[0] || 'Administration', inst.defaultCycleMonths);
            STATE.policies.push(pol);
            importedCount++;
          }
        } catch (err) {
          toast('Skipped ' + file.name + ': ' + err.message);
        }
      }
      if (importedCount) {
        saveState('Imported ' + importedCount + ' policy document(s) from local files', 'Import');
        toast('Imported ' + importedCount + ' policy record(s)');
        render();
      }
      fileInput.value = '';
    });

    const authFileInput = h('input', { type: 'file', multiple: true, accept: '.txt,.md', hidden: true });
    authFileInput.addEventListener('change', async () => {
      let count = 0;
      for (const file of authFileInput.files) {
        const text = await file.text();
        const parsed = E.parseTextPolicy(file.name, text, inst.authorityShort, 24);
        STATE.authorities.push({
          id: 'auth-imp-' + Date.now().toString(36) + count,
          source: inst.authorityName,
          code: parsed.number,
          title: parsed.title,
          updated: todayIso(),
          url: '',
          sections: parsed.paragraphs.map(p => ({ heading: p.heading, text: p.text }))
        });
        count++;
      }
      if (count) {
        saveState('Imported ' + count + ' governing authority manual(s)', 'Import');
        toast('Imported ' + count + ' authority manual(s)');
        render();
      }
      authFileInput.value = '';
    });

    const importCard = h('div', { class: 'panel' },
      h('div', { class: 'panel-head' },
        h('div', {}, h('h3', {}, 'Import Policies & Governing Authority Manuals'), h('p', {}, 'Upload TXT, Markdown, or CSV policy registers directly from your computer. Multi file selection is supported.'))
      ),
      h('div', { class: 'dropzone' },
        h('strong', {}, 'Upload Institutional Policies (.txt, .md, .csv)'),
        h('p', { class: 'small muted' }, 'Automatically extracts policy number, title, area, owner, dates, and sections.'),
        h('div', { style: 'display:flex;gap:8px;flex-wrap:wrap;justify-content:center' },
          h('button', { type: 'button', class: 'btn filled sm', onclick: () => fileInput.click() }, 'Choose Policy Files'),
          h('button', { type: 'button', class: 'btn outlined sm', onclick: () => openNewPolicyModal() }, 'Paste Policy Text')
        ),
        fileInput
      ),
      h('div', { class: 'dropzone' },
        h('strong', {}, 'Upload Governing Authority Manuals (.txt, .md)'),
        h('p', { class: 'small muted' }, 'Add State DOE rules, Board of Regents manuals, or accreditation standards for sentence level alignment.'),
        h('button', { type: 'button', class: 'btn tonal sm', onclick: () => authFileInput.click() }, 'Choose Authority Files'),
        authFileInput
      )
    );

    // AI & Sync Card
    const keyIn = h('input', { type: 'password', value: SETTINGS.geminiApiKey || '', placeholder: 'AIza... (stored only in this browser)' });
    const syncIn = h('input', { type: 'url', value: SETTINGS.syncUrl || '', placeholder: 'https://script.google.com/macros/s/.../exec' });
    const backupIn = h('input', { type: 'file', accept: '.json', hidden: true });
    backupIn.addEventListener('change', async () => {
      const f = backupIn.files[0];
      if (!f) return;
      try {
        const parsed = JSON.parse(await f.text());
        if (!parsed.institution || !Array.isArray(parsed.policies)) throw new Error('Invalid policy library backup file.');
        STATE = parsed;
        saveState('Restored policy library from JSON backup', 'Setup');
        applyBrand();
        render();
        toast('Restored backup: ' + STATE.institution.name);
      } catch (err) {
        toast('Restore failed: ' + err.message);
      }
      backupIn.value = '';
    });

    const aiSyncCard = h('div', { class: 'panel' },
      h('h3', {}, 'Gemini AI, Shared Sync & Backup'),
      h('div', { class: 'grid-2', style: 'gap:12px' },
        h('div', { class: 'field' }, h('label', {}, 'Optional Gemini API Key (for Ask a Question & Alignment Summaries)'), keyIn),
        h('div', { class: 'field' }, h('label', {}, 'Optional Google Sheets Apps Script / REST Sync URL'), syncIn)
      ),
      h('div', { style: 'display:flex;gap:8px;flex-wrap:wrap' },
        h('button', {
          type: 'button', class: 'btn filled sm',
          onclick: () => {
            SETTINGS.geminiApiKey = keyIn.value.trim();
            SETTINGS.syncUrl = syncIn.value.trim();
            saveSettings();
            toast('Saved browser AI and sync settings');
          }
        }, 'Save Connector Settings'),
        h('button', {
          type: 'button', class: 'btn outlined sm',
          onclick: async () => {
            if (!syncIn.value.trim()) { toast('Enter a Sync URL first'); return; }
            try {
              await E.pushRemoteSync(syncIn.value.trim(), STATE);
              toast('Pushed state to remote sync endpoint');
            } catch (err) { toast('Push failed: ' + err.message); }
          }
        }, 'Push to Remote'),
        h('button', {
          type: 'button', class: 'btn outlined sm',
          onclick: async () => {
            if (!syncIn.value.trim()) { toast('Enter a Sync URL first'); return; }
            try {
              const remote = await E.pullRemoteSync(syncIn.value.trim());
              STATE = remote;
              saveState();
              render();
              toast('Pulled latest state from remote');
            } catch (err) { toast('Pull failed: ' + err.message); }
          }
        }, 'Pull from Remote'),
        h('button', {
          type: 'button', class: 'btn tonal sm',
          onclick: () => {
            downloadFile((inst.shortName || 'policy').toLowerCase() + '_library_backup_' + todayIso() + '.json', JSON.stringify(STATE, null, 2), 'application/json');
            toast('Downloaded full JSON backup');
          }
        }, 'Download JSON Backup'),
        h('button', { type: 'button', class: 'btn text sm', onclick: () => backupIn.click() }, 'Restore JSON Backup'),
        backupIn
      )
    );

    root.replaceChildren(
      h('div', { class: 'view-head' },
        h('div', { class: 'text' },
          h('h2', {}, 'Branding, Institution Setup & Importer'),
          h('p', { class: 'muted' }, 'White label and configure this Policy Library for any K12 school district or university in minutes.')
        )
      ),
      brandingCard,
      profileCard,
      importCard,
      aiSyncCard
    );
  }

  /* ================================================================
     16. ACCESS & ROLES
     ================================================================ */
  function renderAccess() {
    const root = $('access');
    const nameIn = h('input', { placeholder: 'Full name' });
    const titleIn = h('input', { placeholder: 'Job title' });
    const roleIn = h('select', {}, ROLES.map(r => h('option', { value: r }, r)));

    root.replaceChildren(
      h('div', { class: 'view-head' },
        h('div', { class: 'text' },
          h('h2', {}, 'Access & Roles'),
          h('p', { class: 'muted' }, 'Manage who can edit policies, approve revisions, or view the library. Click "Act As" on any row to preview that role.')
        )
      ),
      h('div', { class: 'table-wrapper auto-height', tabindex: '0', role: 'region', 'aria-label': 'People With Access' },
        h('table', {},
          h('thead', {}, h('tr', {}, h('th', {}, 'Person'), h('th', {}, 'Title'), h('th', {}, 'Role'), h('th', {}, 'Can Edit'), h('th', {}, 'Granted'), h('th', {}, 'Action'))),
          h('tbody', {}, (STATE.users || []).map(u =>
            h('tr', {},
              h('td', {}, h('strong', {}, u.name), u.id === STATE.activeUserId ? h('span', { class: 'pill ok', style: 'margin-left:8px' }, 'Active') : null),
              h('td', {}, u.title),
              h('td', {}, u.role),
              h('td', {}, u.canEdit ? 'Yes' : 'Read only'),
              h('td', {}, niceDate(u.granted)),
              h('td', {},
                h('button', {
                  type: 'button', class: 'btn outlined sm',
                  onclick: () => {
                    STATE.activeUserId = u.id;
                    saveState();
                    render();
                    toast('Switched active user to ' + u.name + ' (' + u.role + ')');
                  }
                }, 'Act As')
              )
            )
          ))
        )
      ),
      canEdit() ? h('div', { class: 'panel' },
        h('h3', {}, 'Give Someone Access'),
        h('div', { class: 'controls' },
          h('div', { class: 'field grow' }, h('label', {}, 'Name'), nameIn),
          h('div', { class: 'field grow' }, h('label', {}, 'Title'), titleIn),
          h('div', { class: 'field' }, h('label', {}, 'Role'), roleIn),
          h('button', {
            type: 'button', class: 'btn filled',
            onclick: () => {
              if (!nameIn.value.trim()) return;
              const role = roleIn.value;
              STATE.users.push({
                id: 'u-' + Date.now().toString(36),
                name: nameIn.value.trim(),
                title: titleIn.value.trim() || role,
                role,
                canEdit: role !== 'Viewer',
                granted: todayIso()
              });
              saveState('Granted ' + role + ' access to ' + nameIn.value.trim(), 'Access');
              renderAccess();
              toast('Added user');
            }
          }, 'Grant Access')
        )
      ) : null
    );
  }

  /* ================================================================
     17. ACTIVITY LOG
     ================================================================ */
  function renderActivity() {
    const root = $('activity');
    const f = UI.actFilter;
    const list = (STATE.activity || []).filter(a => {
      if (f.kind && a.kind !== f.kind) return false;
      if (f.q && !(a.by + ' ' + a.text + ' ' + a.kind).toLowerCase().includes(f.q.toLowerCase())) return false;
      return true;
    });
    const kinds = [...new Set((STATE.activity || []).map(a => a.kind))];

    root.replaceChildren(
      h('div', { class: 'view-head' },
        h('div', { class: 'text' },
          h('h2', {}, 'Activity Log'),
          h('p', { class: 'muted' }, 'Complete audit trail of revisions, tracked edits, decisions, sign offs, comments, and imports.')
        )
      ),
      h('div', { class: 'panel' },
        h('div', { class: 'controls' },
          h('div', { class: 'field grow' },
            h('label', {}, 'Search Activity'),
            h('input', { type: 'search', value: f.q, placeholder: 'Filter by person or description', oninput: e => { f.q = e.target.value; renderActivity(); } })
          ),
          h('div', { class: 'field' },
            h('label', {}, 'Action Kind'),
            h('select', { onchange: e => { f.kind = e.target.value; renderActivity(); } },
              h('option', { value: '' }, 'All Kinds'),
              kinds.map(k => h('option', { value: k, selected: f.kind === k }, k))
            )
          )
        )
      ),
      h('div', { class: 'table-wrapper', tabindex: '0', role: 'region', 'aria-label': 'Activity Log' },
        h('table', {},
          h('thead', {}, h('tr', {}, h('th', {}, 'Date'), h('th', {}, 'Person'), h('th', {}, 'Kind'), h('th', {}, 'Detail'))),
          h('tbody', {}, list.map(a =>
            h('tr', {},
              h('td', { class: 'small', style: 'white-space:nowrap' }, niceDate(a.at)),
              h('td', {}, h('strong', {}, a.by)),
              h('td', {}, h('span', { class: 'pill neutral' }, a.kind)),
              h('td', {}, a.text)
            )
          ))
        )
      )
    );
  }

  /* ================================================================
     18. HOW A POLICY MOVES & 19. DIRECTIONS
     ================================================================ */
  function renderLifecycle() {
    const root = $('lifecycle');
    const inst = STATE.institution;
    const signers = (inst.signoffs || []).map(s => s.label).join(', ') || 'the required approvers';
    const steps = [
      { n: '1', title: 'Drafting', who: 'Policy owner or policy administrator', items: ['Start a revision from any policy, or add a new policy', 'Edit paragraphs inline; every change is tracked and color coded', 'Import an existing PDF or TXT copy to begin from the current text'], then: 'Add reviewers and click Send for review.' },
      { n: '2', title: 'In Review', who: 'Named colleagues and subject matter experts', items: ['Comment on any paragraph', 'Suggest wording changes for the owner to decide', 'Review closes on the date set by the owner'], then: 'The owner accepts or rejects each change, then moves to Final Review.' },
      { n: '3', title: 'Final Review', who: 'Policy administrator and legal counsel', items: ['Check alignment against ' + inst.authorityName, 'Confirm every change has a decision', 'Download the Redline PDF and Draft PDF for the packet'], then: 'Move the revision to In Approval.' },
      { n: '4', title: 'In Approval', who: signers, items: ['Each approver records a sign off', 'Approvers can view the clean draft and the redline side by side'], then: 'When every sign off is recorded, the revision becomes Approved.' },
      { n: '5', title: 'Approved', who: inst.governingBody, items: ['Adopted by ' + inst.governingBody, 'Waiting to be posted to the public manual'], then: 'Click Publish Revision.' },
      { n: '6', title: 'Published', who: 'Policy administrator', items: ['The live policy text is replaced with the approved version', 'A new version is added and the redline appears in What Changed', 'The review clock resets'], then: 'The policy returns to the review schedule.' },
      { n: '7', title: 'Scheduled Review', who: 'Policy owner', items: ['The Dashboard flags policies Due Within 90 Days and Overdue', 'Mark Reviewed Today if no changes are needed'], then: 'Start a new revision when changes are needed.' },
      { n: '8', title: 'Retired', who: 'Policy administrator with approval', items: ['Used when a policy is redundant with ' + inst.authorityShort + ' or no longer needed', 'The record and history are kept for audit'], then: 'The policy is removed from the public manual.' }
    ];

    root.replaceChildren(
      h('div', { class: 'view-head' },
        h('div', { class: 'text' },
          h('h2', {}, 'How a Policy Moves'),
          h('p', { class: 'muted' }, 'The path every ' + inst.name + ' policy follows, from draft to published and back into review.')
        )
      ),
      renderLifecycleStepper('drafting'),
      h('div', { class: 'lifecycle-grid' }, steps.map(s =>
        h('div', { class: 'step-card' },
          h('div', { style: 'display:flex;align-items:center;gap:10px' },
            h('div', { class: 'step-num' }, s.n),
            h('h3', {}, s.title)
          ),
          h('div', { class: 'small' }, h('strong', {}, 'Who: '), s.who),
          h('ul', { class: 'small muted', style: 'margin:0 0 0 18px;padding:0;line-height:1.55' }, s.items.map(it => h('li', {}, it))),
          h('div', { class: 'legal-refs-box', style: 'border-left-color:var(--brand-accent);padding:10px 12px' }, h('strong', {}, 'Then: '), s.then)
        )
      ))
    );
  }

  function renderGuide() {
    const root = $('guide');
    const cards = [
      ['Switching Between K12 and Higher Ed', 'Use the preset selector in the top bar to explore Oakhaven County School District (K12), Crestview State University (Higher Ed), or start blank for your own organization.'],
      ['Importing Your Existing Policies', 'Open Setup & Import to upload .txt, .md, or .csv policy files in bulk, plus your State DOE, Board of Regents, or accreditation manuals.'],
      ['Running Authority Alignment', 'Open the Alignment tab to see sentence by sentence matches, numeric or modal conflicts (such as 30 days vs 14 days, or may vs must), and redundant policy candidates.'],
      ['Using Tracked Changes & Sign Offs', 'Open any policy and click Start Revision. Edit any section to generate inline redlines, collect paragraph comments, record formal sign offs, and publish directly to the live register.'],
      ['Optional Gemini AI & Google Sheets Sync', 'Everything works offline in your browser by default. Add a Gemini API key in Setup for AI Q&A and alignment summaries, or connect the included Google Apps Script (apps-script/Code.gs) for shared team sync.']
    ];
    root.replaceChildren(
      h('div', { class: 'view-head' },
        h('div', { class: 'text' },
          h('h2', {}, 'Directions'),
          h('p', { class: 'muted' }, 'Quick guide to using and deploying the Open Policy Library.')
        )
      ),
      h('div', { class: 'grid-2' }, cards.map(([title, body]) =>
        h('div', { class: 'panel' }, h('h3', {}, title), h('p', { class: 'small muted', style: 'line-height:1.6' }, body))
      ))
    );
  }

  /* ================================================================
     MODALS (New Policy, Edit Paragraph, Comment, Reword, Start Rev/Review)
     ================================================================ */
  function openNewPolicyModal() {
    const numIn = h('input', { placeholder: 'e.g., IFBG or ITS-0201', autofocus: true });
    const titleIn = h('input', { placeholder: 'Policy title' });
    const areaIn = h('select', {}, (STATE.institution.areas || ['Administration']).map(a => h('option', { value: a }, a)));
    const ownerIn = h('input', { placeholder: 'Responsible office or role' });
    const bodyIn = h('textarea', { rows: '6', placeholder: 'Paste policy text (separate sections with blank lines)...' });

    const form = h('form', {
      style: 'display:flex;flex-direction:column;gap:12px',
      onsubmit: e => {
        e.preventDefault();
        if (!titleIn.value.trim()) return;
        const parsed = E.parseTextPolicy(titleIn.value.trim() + '.txt', bodyIn.value, areaIn.value, STATE.institution.defaultCycleMonths);
        parsed.number = numIn.value.trim() || parsed.number;
        parsed.title = titleIn.value.trim();
        parsed.area = areaIn.value;
        parsed.owner = ownerIn.value.trim() || 'Policy Owner';
        STATE.policies.unshift(parsed);
        saveState('Added new policy ' + parsed.number + ': ' + parsed.title, 'Policy');
        closeDialog();
        go('policy', parsed.id);
        toast('Added policy ' + parsed.number);
      }
    },
      h('div', { class: 'grid-2', style: 'gap:10px' },
        h('div', { class: 'field' }, h('label', {}, 'Policy Number'), numIn),
        h('div', { class: 'field' }, h('label', {}, 'Area'), areaIn)
      ),
      h('div', { class: 'field full' }, h('label', {}, 'Title'), titleIn),
      h('div', { class: 'field full' }, h('label', {}, 'Policy Owner'), ownerIn),
      h('div', { class: 'field full' }, h('label', {}, 'Policy Text'), bodyIn),
      h('div', { class: 'dlg-actions' },
        h('button', { type: 'button', class: 'btn text', onclick: closeDialog }, 'Cancel'),
        h('button', { type: 'submit', class: 'btn filled' }, 'Add Policy')
      )
    );
    openDialog('Add Policy', form);
  }

  function startRevisionForPolicy(p) {
    const rev = {
      id: 'rev-' + Date.now().toString(36),
      policyId: p.id,
      title: p.title + ' (' + todayIso().slice(0, 4) + ' Revision)',
      status: 'Drafting',
      requestedBy: activeUser().name,
      due: addMonths(todayIso(), 2),
      updated: new Date().toISOString(),
      trackChanges: true,
      reviewers: [p.owner],
      signoffs: {},
      paragraphs: (p.paragraphs || []).map(x => ({ id: x.id, heading: x.heading, baseText: x.text, text: x.text })),
      changes: [],
      comments: []
    };
    p.stage = 'drafting';
    STATE.revisions.unshift(rev);
    saveState('Started revision for ' + p.number + ': ' + p.title, 'Revision');
    go('draft', rev.id);
    toast('Started new revision');
  }

  function openStartRevisionModal() {
    const polSel = h('select', {}, (STATE.policies || []).map(p => h('option', { value: p.id }, p.number + ': ' + p.title)));
    const titleIn = h('input', { placeholder: 'Revision name (e.g., 2026 Compliance Update)', autofocus: true });
    const dueIn = h('input', { type: 'date', value: addMonths(todayIso(), 2) });

    const form = h('form', {
      style: 'display:flex;flex-direction:column;gap:12px',
      onsubmit: e => {
        e.preventDefault();
        const p = policyById(polSel.value);
        if (!p) { toast('Add a policy first'); return; }
        const rev = {
          id: 'rev-' + Date.now().toString(36),
          policyId: p.id,
          title: titleIn.value.trim() || (p.title + ' Revision'),
          status: 'Drafting',
          requestedBy: activeUser().name,
          due: dueIn.value || addMonths(todayIso(), 2),
          updated: new Date().toISOString(),
          trackChanges: true,
          reviewers: [p.owner],
          signoffs: {},
          paragraphs: (p.paragraphs || []).map(x => ({ id: x.id, heading: x.heading, baseText: x.text, text: x.text })),
          changes: [],
          comments: []
        };
        p.stage = 'drafting';
        STATE.revisions.unshift(rev);
        saveState('Started revision "' + rev.title + '"', 'Revision');
        closeDialog();
        go('draft', rev.id);
      }
    },
      h('div', { class: 'field full' }, h('label', {}, 'Select Policy'), polSel),
      h('div', { class: 'field full' }, h('label', {}, 'Revision Title'), titleIn),
      h('div', { class: 'field full' }, h('label', {}, 'Target Due Date'), dueIn),
      h('div', { class: 'dlg-actions' },
        h('button', { type: 'button', class: 'btn text', onclick: closeDialog }, 'Cancel'),
        h('button', { type: 'submit', class: 'btn filled' }, 'Create Revision')
      )
    );
    openDialog('Start a Policy Revision', form);
  }

  function openStartReviewModal() {
    const nameIn = h('input', { placeholder: 'e.g., 2027 Annual Policy Audit', autofocus: true });
    const typeIn = h('select', {}, ['Annual Review', 'Compliance Review', STATE.institution.authorityShort + ' Alignment Review', 'Ad Hoc Review'].map(t => h('option', { value: t }, t)));
    const dueIn = h('input', { type: 'date', value: addMonths(todayIso(), 3) });

    const form = h('form', {
      style: 'display:flex;flex-direction:column;gap:12px',
      onsubmit: e => {
        e.preventDefault();
        if (!nameIn.value.trim()) return;
        const rc = {
          id: 'rc-' + Date.now().toString(36),
          name: nameIn.value.trim(),
          type: typeIn.value,
          requestedBy: activeUser().name,
          due: dueIn.value || addMonths(todayIso(), 3),
          status: 'Active',
          items: (STATE.policies || []).filter(p => p.status !== 'Withdrawn').slice(0, 6).map(p => ({
            policyId: p.id, reviewer: p.owner, status: 'Not Started', notes: ''
          }))
        };
        STATE.reviews.unshift(rc);
        saveState('Started review cycle "' + rc.name + '"', 'Review');
        closeDialog();
        go('review', rc.id);
      }
    },
      h('div', { class: 'field full' }, h('label', {}, 'Review Cycle Name'), nameIn),
      h('div', { class: 'field full' }, h('label', {}, 'Review Type'), typeIn),
      h('div', { class: 'field full' }, h('label', {}, 'Due Date'), dueIn),
      h('div', { class: 'dlg-actions' },
        h('button', { type: 'button', class: 'btn text', onclick: closeDialog }, 'Cancel'),
        h('button', { type: 'submit', class: 'btn filled' }, 'Create Review Cycle')
      )
    );
    openDialog('Start a Review Cycle', form);
  }

  function openEditParagraphModal(rev, para, categories) {
    const headIn = h('input', { value: para.heading });
    const textIn = h('textarea', { rows: '6', autofocus: true }, para.text);
    const catIn = h('select', {}, categories.map(c => h('option', { value: c }, c)));
    const whyIn = h('input', { placeholder: 'Brief rationale for this edit' });

    const form = h('form', {
      style: 'display:flex;flex-direction:column;gap:12px',
      onsubmit: e => {
        e.preventDefault();
        const prev = para.text;
        const next = textIn.value.trim();
        para.heading = headIn.value.trim() || para.heading;
        if (next !== prev) {
          para.text = next;
          rev.changes = rev.changes || [];
          rev.changes.push({
            id: 'chg-' + Date.now().toString(36),
            paraId: para.id,
            category: catIn.value,
            author: activeUser().name,
            at: new Date().toISOString(),
            oldText: prev,
            newText: next,
            rationale: whyIn.value.trim(),
            decision: 'pending',
            decidedBy: '',
            decidedAt: ''
          });
          rev.updated = new Date().toISOString();
          saveState('Proposed tracked edit in "' + rev.title + '" (' + para.heading + ')', 'Edit');
          toast('Saved tracked change');
        }
        closeDialog();
        renderDraftEditor();
      }
    },
      h('div', { class: 'field full' }, h('label', {}, 'Section Heading'), headIn),
      h('div', { class: 'field full' }, h('label', {}, 'Section Text'), textIn),
      h('div', { class: 'grid-2', style: 'gap:10px' },
        h('div', { class: 'field' }, h('label', {}, 'Change Category'), catIn),
        h('div', { class: 'field' }, h('label', {}, 'Rationale'), whyIn)
      ),
      h('div', { class: 'dlg-actions' },
        h('button', { type: 'button', class: 'btn text', onclick: closeDialog }, 'Cancel'),
        h('button', { type: 'submit', class: 'btn filled' }, 'Save Tracked Edit')
      )
    );
    openDialog('Edit Section (Tracked Changes)', form);
  }

  function openCommentModal(rev, para, quote) {
    const cIn = h('textarea', { rows: '4', placeholder: 'Add a review comment or question...', autofocus: true });
    const form = h('form', {
      style: 'display:flex;flex-direction:column;gap:12px',
      onsubmit: e => {
        e.preventDefault();
        if (!cIn.value.trim()) return;
        rev.comments = rev.comments || [];
        rev.comments.push({
          id: 'cmt-' + Date.now().toString(36),
          paraId: para.id,
          author: activeUser().name,
          at: new Date().toISOString(),
          text: cIn.value.trim(),
          quote: quote || '',
          status: 'open',
          reply: '',
          replyBy: ''
        });
        saveState('Commented on "' + rev.title + '" (' + para.heading + ')', 'Comment');
        closeDialog();
        renderDraftEditor();
        toast('Added comment');
      }
    },
      h('p', { class: 'small muted' }, 'Section: ' + para.heading),
      quote ? h('blockquote', { style: 'margin:0;padding:8px 12px;border-left:3px solid var(--md-primary);background:var(--md-surface-container-low);border-radius:0 8px 8px 0;font-size:0.85rem' }, '\u201C' + quote + '\u201D') : null,
      h('div', { class: 'field full' }, h('label', {}, 'Comment'), cIn),
      h('div', { class: 'dlg-actions' },
        h('button', { type: 'button', class: 'btn text', onclick: closeDialog }, 'Cancel'),
        h('button', { type: 'submit', class: 'btn filled' }, 'Post Comment')
      )
    );
    openDialog('Add Paragraph Comment', form);
  }

  function openRewordModal(currentText, onSave) {
    const tIn = h('textarea', { rows: '5', autofocus: true }, currentText);
    const form = h('form', {
      style: 'display:flex;flex-direction:column;gap:12px',
      onsubmit: e => {
        e.preventDefault();
        closeDialog();
        onSave(tIn.value.trim());
      }
    },
      h('div', { class: 'field full' }, h('label', {}, 'Reworded Text'), tIn),
      h('div', { class: 'dlg-actions' },
        h('button', { type: 'button', class: 'btn text', onclick: closeDialog }, 'Cancel'),
        h('button', { type: 'submit', class: 'btn filled' }, 'Save and Accept')
      )
    );
    openDialog('Reword Suggested Change', form);
  }

  function openAddTopicModal() {
    const topicIn = h('input', { placeholder: 'e.g., Records Retention', autofocus: true });
    const authIn = h('input', { placeholder: 'Governing authority requirement summary' });
    const polSel = h('select', {}, h('option', { value: '' }, 'Gap (No Local Policy)'), (STATE.policies || []).map(p => h('option', { value: p.id }, p.number + ': ' + p.title)));
    const assignedIn = h('input', { placeholder: 'Assigned owner' });

    const form = h('form', {
      style: 'display:flex;flex-direction:column;gap:12px',
      onsubmit: e => {
        e.preventDefault();
        if (!topicIn.value.trim()) return;
        STATE.topicMatrix.push({
          id: 'tm-' + Date.now().toString(36),
          topic: topicIn.value.trim(),
          authoritySummary: authIn.value.trim() || 'Review against governing manual.',
          policyId: polSel.value,
          redundant: 'No',
          authorityRequiresLocal: 'Yes',
          needsUpdate: 'Review',
          assignedTo: assignedIn.value.trim() || activeUser().name,
          due: addMonths(todayIso(), 2),
          status: 'Not Started'
        });
        saveState('Added topic matrix row: ' + topicIn.value.trim(), 'Compliance');
        closeDialog();
        renderTopicMatrix();
      }
    },
      h('div', { class: 'field full' }, h('label', {}, 'Topic'), topicIn),
      h('div', { class: 'field full' }, h('label', {}, STATE.institution.authorityShort + ' Requirement'), authIn),
      h('div', { class: 'field full' }, h('label', {}, 'Local Policy'), polSel),
      h('div', { class: 'field full' }, h('label', {}, 'Assigned To'), assignedIn),
      h('div', { class: 'dlg-actions' },
        h('button', { type: 'button', class: 'btn text', onclick: closeDialog }, 'Cancel'),
        h('button', { type: 'submit', class: 'btn filled' }, 'Add Topic')
      )
    );
    openDialog('Add Topic Matrix Row', form);
  }

  /* ---------- Dialog Light Dismiss Fallback & Boot ---------- */
  function setupDialogFallback() {
    const dlg = $('app-dialog');
    $('dlg-close-x').addEventListener('click', closeDialog);
    if (!('closedBy' in HTMLDialogElement.prototype)) {
      const outside = e => {
        const r = dlg.getBoundingClientRect();
        return e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom;
      };
      let pressedOutside = false;
      dlg.addEventListener('pointerdown', e => { pressedOutside = outside(e); });
      dlg.addEventListener('pointerup', e => { if (pressedOutside && outside(e)) closeDialog(); });
    }
  }

  function parseHash() {
    const raw = (location.hash || '#leadership').slice(1);
    const parts = raw.split('/');
    UI.view = parts[0] || 'leadership';
    UI.id = parts[1] ? decodeURIComponent(parts[1]) : null;
  }

  function init() {
    loadSettings();
    STATE = loadState();
    setupDialogFallback();

    if (new URLSearchParams(location.search).get('mode') === 'public') {
      UI.publicMode = true;
      if (!location.hash || location.hash === '#leadership') location.hash = '#manual';
    }

    $('preset-switcher').addEventListener('change', e => switchPreset(e.target.value));
    $('user-switcher-btn').addEventListener('click', () => { closeMobileMenu(); go('access'); });
    $('public-preview-btn').addEventListener('click', () => { closeMobileMenu(); UI.publicMode = true; go('manual'); });
    $('exit-public-btn').addEventListener('click', () => { UI.publicMode = false; go('leadership'); });

    const menuBtn = $('menu-toggle-btn');
    const closeBtn = $('sb-close-btn');
    const scrim = $('sidebar-scrim');
    if (menuBtn) {
      menuBtn.addEventListener('click', () => {
        $('sidebar').classList.add('open');
        scrim.hidden = false;
      });
    }
    if (closeBtn) closeBtn.addEventListener('click', closeMobileMenu);
    if (scrim) scrim.addEventListener('click', closeMobileMenu);

    const gSearch = $('global-search-input');
    if (gSearch) {
      gSearch.addEventListener('keydown', e => {
        if (e.key === 'Enter' && gSearch.value.trim()) {
          UI.searchQ = gSearch.value.trim();
          go('search');
        }
      });
    }

    window.addEventListener('hashchange', () => { parseHash(); render(); });

    parseHash();
    render();
  }

  document.addEventListener('DOMContentLoaded', init);
})();
