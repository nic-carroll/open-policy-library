/* Open Policy Library: Core Engines
   Word level redline diff, sentence level Authority Alignment,
   local search & grounded Q&A, TXT/MD/CSV importer, optional Gemini API & Sync connector. */

window.PolicyEngine = (function () {
  const STOP_WORDS = new Set([
    'a', 'an', 'and', 'are', 'as', 'at', 'be', 'by', 'for', 'from', 'has', 'have',
    'in', 'is', 'it', 'its', 'of', 'on', 'or', 'that', 'the', 'to', 'was', 'were',
    'will', 'with', 'this', 'these', 'those', 'their', 'they', 'such', 'any', 'all'
  ]);

  const MODALS_STRONG = /\b(must|shall|required|prohibited|never|mandatory)\b/gi;
  const MODALS_WEAK = /\b(may|should|optional|recommended|encouraged)\b/gi;
  const NUM_RX = /(?:\$[\d,]+(?:\.\d+)?|\b\d+(?:,\d{3})*(?:\.\d+)?%?(?:\s*(?:calendar|business|school|academic)?\s*(?:days?|hours?|months?|years?|miles?))?\b)/gi;

  function escapeHtml(s) {
    return String(s || '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  /* ---------- Word level LCS redline diff ---------- */
  function tokenizeWords(str) {
    return String(str || '').trim().split(/(\s+)/).filter(Boolean);
  }

  function diffWords(oldText, newText) {
    const a = tokenizeWords(oldText);
    const b = tokenizeWords(newText);
    const m = a.length;
    const n = b.length;

    // Guard for very large paragraphs
    if (m * n > 250000) {
      const out = [];
      if (oldText) out.push({ type: 'del', text: oldText });
      if (newText) out.push({ type: 'add', text: newText });
      return out;
    }

    const dp = Array.from({ length: m + 1 }, () => new Uint16Array(n + 1));
    for (let i = m - 1; i >= 0; i--) {
      for (let j = n - 1; j >= 0; j--) {
        if (a[i] === b[j]) dp[i][j] = dp[i + 1][j + 1] + 1;
        else dp[i][j] = dp[i + 1][j] >= dp[i][j + 1] ? dp[i + 1][j] : dp[i][j + 1];
      }
    }

    const ops = [];
    let i = 0;
    let j = 0;
    while (i < m && j < n) {
      if (a[i] === b[j]) {
        ops.push({ type: 'eq', text: a[i] });
        i++;
        j++;
      } else if (dp[i + 1][j] >= dp[i][j + 1]) {
        ops.push({ type: 'del', text: a[i] });
        i++;
      } else {
        ops.push({ type: 'add', text: b[j] });
        j++;
      }
    }
    while (i < m) { ops.push({ type: 'del', text: a[i++] }); }
    while (j < n) { ops.push({ type: 'add', text: b[j++] }); }

    const merged = [];
    for (const op of ops) {
      const prev = merged[merged.length - 1];
      if (prev && prev.type === op.type) prev.text += op.text;
      else merged.push({ type: op.type, text: op.text });
    }
    return merged;
  }

  function renderRedlineHtml(oldText, newText) {
    const ops = diffWords(oldText, newText);
    return ops.map(op => {
      const safe = escapeHtml(op.text);
      if (op.type === 'add') return '<ins class="redline-add">' + safe + '</ins>';
      if (op.type === 'del') return '<del class="redline-del">' + safe + '</del>';
      return safe;
    }).join('');
  }

  /* ---------- Sentence level Authority Alignment ---------- */
  function splitSentences(text) {
    return String(text || '')
      .replace(/\s+/g, ' ')
      .split(/(?<=[.!?])\s+/)
      .map(s => s.trim())
      .filter(s => s.length >= 20);
  }

  function contentTokens(sentence) {
    const words = String(sentence || '')
      .toLowerCase()
      .replace(/[^a-z0-9$\s]/g, ' ')
      .split(/\s+/)
      .filter(w => w.length > 2 && !STOP_WORDS.has(w));
    return new Set(words);
  }

  function similarity(setA, setB) {
    if (!setA.size || !setB.size) return 0;
    let inter = 0;
    for (const w of setA) {
      if (setB.has(w)) inter++;
    }
    const union = setA.size + setB.size - inter;
    return union ? inter / union : 0;
  }

  function extractNumbers(s) {
    const m = String(s || '').match(NUM_RX) || [];
    return m.map(x => x.toLowerCase().replace(/\s+/g, ' ').trim());
  }

  function modalStrength(s) {
    const strong = (String(s || '').match(MODALS_STRONG) || []).length;
    const weak = (String(s || '').match(MODALS_WEAK) || []).length;
    if (strong > 0 && weak === 0) return 'strong';
    if (weak > 0 && strong === 0) return 'weak';
    if (strong > 0 && weak > 0) return 'mixed';
    return 'neutral';
  }

  function analyzePolicyAlignment(policy, authorities) {
    const authSentences = [];
    for (const auth of (authorities || [])) {
      for (const sec of (auth.sections || [])) {
        for (const s of splitSentences(sec.text)) {
          authSentences.push({
            authId: auth.id,
            authCode: auth.code,
            authTitle: auth.title,
            authSource: auth.source,
            heading: sec.heading,
            text: s,
            tokens: contentTokens(s),
            nums: extractNumbers(s),
            modal: modalStrength(s)
          });
        }
      }
    }

    const polText = (policy.paragraphs || []).map(p => p.text).join(' ');
    const polSentences = splitSentences(polText);
    const findings = [];
    let same = 0;
    let differs = 0;
    let conflicts = 0;
    let localOnly = 0;
    const authHits = {};

    for (const ps of polSentences) {
      const pTokens = contentTokens(ps);
      const pNums = extractNumbers(ps);
      const pModal = modalStrength(ps);

      let best = null;
      let bestScore = 0;
      for (const as of authSentences) {
        const sc = similarity(pTokens, as.tokens);
        if (sc > bestScore) {
          bestScore = sc;
          best = as;
        }
      }

      if (!best || bestScore < 0.28) {
        localOnly++;
        findings.push({
          status: 'Local Only',
          score: Math.round(bestScore * 100),
          policySentence: ps,
          authoritySentence: '',
          authorityCode: '',
          authorityTitle: '',
          reason: 'No close equivalent found in the loaded governing authority manuals.'
        });
        continue;
      }

      authHits[best.authCode] = (authHits[best.authCode] || 0) + 1;

      const numsDiffer = (pNums.length > 0 || best.nums.length > 0) &&
        JSON.stringify(pNums) !== JSON.stringify(best.nums);
      const modalConflict = (pModal === 'weak' && best.modal === 'strong') ||
        (pModal === 'strong' && best.modal === 'weak');

      if (bestScore >= 0.72 && !numsDiffer && !modalConflict) {
        same++;
        findings.push({
          status: 'Same',
          score: Math.round(bestScore * 100),
          policySentence: ps,
          authoritySentence: best.text,
          authorityCode: best.authCode,
          authorityTitle: best.authTitle,
          reason: 'Substantially matches the governing authority wording.'
        });
      } else if (numsDiffer || modalConflict) {
        conflicts++;
        const reasons = [];
        if (numsDiffer) {
          reasons.push('Numeric or timeframe mismatch (Local: ' + (pNums.join(', ') || 'none') + '; Authority: ' + (best.nums.join(', ') || 'none') + ')');
        }
        if (modalConflict) {
          reasons.push('Obligation verb mismatch (Local uses ' + pModal + ' wording; Authority uses ' + best.modal + ' wording)');
        }
        findings.push({
          status: 'Possible Conflict',
          score: Math.round(bestScore * 100),
          policySentence: ps,
          authoritySentence: best.text,
          authorityCode: best.authCode,
          authorityTitle: best.authTitle,
          reason: reasons.join('. ') + '.'
        });
      } else {
        differs++;
        findings.push({
          status: 'Differs',
          score: Math.round(bestScore * 100),
          policySentence: ps,
          authoritySentence: best.text,
          authorityCode: best.authCode,
          authorityTitle: best.authTitle,
          reason: 'Addresses a similar requirement with different phrasing.'
        });
      }
    }

    const total = polSentences.length;
    const matched = same + differs + conflicts;
    const matchedPct = total ? Math.round((matched / total) * 100) : 0;
    const closestAuth = Object.entries(authHits).sort((a, b) => b[1] - a[1])[0]?.[0] || '';

    let verdict = 'Local Only';
    if (conflicts > 0) verdict = 'Needs Revision (Conflict)';
    else if (total > 0 && same === total) verdict = 'Redundant Candidate';
    else if (matchedPct >= 75 && same >= matched * 0.7 && conflicts === 0) verdict = 'Redundant Candidate';
    else if (differs > 0) verdict = 'Review Differences';
    else if (same > 0) verdict = 'Aligned';

    return {
      policyId: policy.id,
      total,
      matched,
      matchedPct,
      same,
      differs,
      conflicts,
      localOnly,
      closestAuth,
      verdict,
      findings
    };
  }

  /* ---------- Full Text Search & Local Q&A ---------- */
  function searchCorpus(query, state) {
    const q = String(query || '').trim().toLowerCase();
    if (!q) return [];
    const terms = q.replace(/[^a-z0-9$\s]/g, ' ').split(/\s+/).filter(w => w.length > 1 && !STOP_WORDS.has(w));
    const effectiveTerms = terms.length ? terms : [q];
    const results = [];

    for (const p of (state.policies || [])) {
      for (const para of (p.paragraphs || [])) {
        const hay = (p.number + ' ' + p.title + ' ' + p.area + ' ' + para.heading + ' ' + para.text).toLowerCase();
        let score = 0;
        if (hay.includes(q)) score += 12;
        for (const t of effectiveTerms) {
          if (hay.includes(t)) {
            score += 3;
            if ((p.title + ' ' + para.heading).toLowerCase().includes(t)) score += 4;
          }
        }
        if (score > 0) {
          results.push({
            kind: 'policy',
            docId: p.id,
            code: p.number || p.id,
            title: p.title,
            source: p.area,
            heading: para.heading,
            text: para.text,
            score
          });
        }
      }
    }

    for (const a of (state.authorities || [])) {
      for (const sec of (a.sections || [])) {
        const hay = (a.code + ' ' + a.title + ' ' + a.source + ' ' + sec.heading + ' ' + sec.text).toLowerCase();
        let score = 0;
        if (hay.includes(q)) score += 12;
        for (const t of effectiveTerms) {
          if (hay.includes(t)) {
            score += 3;
            if ((a.title + ' ' + sec.heading).toLowerCase().includes(t)) score += 4;
          }
        }
        if (score > 0) {
          results.push({
            kind: 'authority',
            docId: a.id,
            code: a.code,
            title: a.title,
            source: a.source,
            heading: sec.heading,
            text: sec.text,
            score
          });
        }
      }
    }

    return results.sort((a, b) => b.score - a.score).slice(0, 24);
  }

  function answerQuestionOffline(question, state) {
    const hits = searchCorpus(question, state).slice(0, 4);
    if (!hits.length) {
      return {
        mode: 'local',
        answer: 'No matching policy or governing authority passages were found for that question. Try searching with specific keywords such as training, procurement, FERPA, telework, MFA, or background checks.',
        citations: []
      };
    }

    const lines = [
      'Based on the loaded policy library and governing authority manuals, here are the most relevant provisions:'
    ];
    hits.forEach((hit, idx) => {
      lines.push((idx + 1) + '. [' + hit.code + '] ' + hit.title + ' (' + hit.heading + '): ' + hit.text);
    });

    return {
      mode: 'local',
      answer: lines.join('\n\n'),
      citations: hits.map(h => ({
        kind: h.kind,
        docId: h.docId,
        label: h.code + ': ' + h.title + ' (' + h.heading + ')'
      }))
    };
  }

  /* ---------- Optional Gemini API Integration ---------- */
  async function askGemini(question, state, apiKey) {
    const hits = searchCorpus(question, state).slice(0, 8);
    if (!hits.length) {
      return answerQuestionOffline(question, state);
    }

    const contextBlock = hits.map((h, i) =>
      'SOURCE ' + (i + 1) + ' (' + (h.kind === 'policy' ? state.institution.name : state.institution.authorityName) + ' | ' + h.code + ' ' + h.title + ' | ' + h.heading + '):\n' + h.text
    ).join('\n\n');

    const prompt = [
      'You are a policy compliance assistant for ' + state.institution.name + ' (' + state.institution.type + ').',
      'Answer the question using ONLY the provided policy and governing authority excerpts below.',
      'Cite the exact policy number or authority code in brackets (for example [IFBG] or [SBOE-IT-101]).',
      'If institutional policy conflicts with governing authority, explicitly highlight the difference.',
      'Do not use em dashes or en dashes in your response.',
      '',
      'QUESTION: ' + question,
      '',
      'EXCERPTS:',
      contextBlock
    ].join('\n');

    const resp = await fetch(
      'https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=' + encodeURIComponent(apiKey),
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          contents: [{ parts: [{ text: prompt }] }],
          generationConfig: { temperature: 0.2, maxOutputTokens: 900 }
        })
      }
    );

    if (!resp.ok) {
      const errText = await resp.text();
      throw new Error('Gemini API error (' + resp.status + '): ' + errText.slice(0, 180));
    }
    const json = await resp.json();
    const text = json?.candidates?.[0]?.content?.parts?.map(p => p.text).join('') || 'No response returned.';
    return {
      mode: 'gemini',
      answer: text.trim(),
      citations: hits.slice(0, 5).map(h => ({
        kind: h.kind,
        docId: h.docId,
        label: h.code + ': ' + h.title + ' (' + h.heading + ')'
      }))
    };
  }

  async function summarizeAlignmentGemini(policy, analysis, state, apiKey) {
    const findingsText = analysis.findings.map((f, i) =>
      (i + 1) + '. [' + f.status + '] Local: "' + f.policySentence + '" | Authority (' + (f.authorityCode || 'None') + '): "' + (f.authoritySentence || 'None') + '" | Note: ' + f.reason
    ).join('\n');

    const prompt = [
      'Review this sentence level alignment report for ' + state.institution.name + '.',
      'Policy: ' + policy.number + ' ' + policy.title,
      'Governing Authority: ' + state.institution.authorityName,
      'Provide a concise 3 bullet executive recommendation (keep, revise, or retire) and concrete suggested wording fixes for any conflicts. Do not use em dashes or en dashes.',
      '',
      findingsText
    ].join('\n');

    const resp = await fetch(
      'https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=' + encodeURIComponent(apiKey),
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          contents: [{ parts: [{ text: prompt }] }],
          generationConfig: { temperature: 0.2, maxOutputTokens: 600 }
        })
      }
    );
    if (!resp.ok) throw new Error('Gemini API returned HTTP ' + resp.status);
    const json = await resp.json();
    return (json?.candidates?.[0]?.content?.parts?.map(p => p.text).join('') || '').trim();
  }

  /* ---------- Document Importers (TXT / MD / CSV) ---------- */
  function parseDateLoose(str) {
    if (!str) return '';
    const s = String(str).replace(/\s*\/\s*/g, '/').trim();
    let m = s.match(/^(\d{4})-(\d{2})-(\d{2})/);
    if (m) return m[0];
    m = s.match(/(\d{1,2})\/(\d{1,2})\/(\d{2,4})/);
    if (m) {
      let y = parseInt(m[3], 10);
      if (y < 100) y += 2000;
      const mo = String(parseInt(m[1], 10)).padStart(2, '0');
      const d = String(parseInt(m[2], 10)).padStart(2, '0');
      return y + '-' + mo + '-' + d;
    }
    const months = ['january', 'february', 'march', 'april', 'may', 'june', 'july', 'august', 'september', 'october', 'november', 'december'];
    m = s.match(/(January|February|March|April|May|June|July|August|September|October|November|December)\s+(\d{1,2}),?\s+(\d{4})/i);
    if (m) {
      const mo = String(months.indexOf(m[1].toLowerCase()) + 1).padStart(2, '0');
      const d = String(parseInt(m[2], 10)).padStart(2, '0');
      return m[3] + '-' + mo + '-' + d;
    }
    return '';
  }

  function parseTextPolicy(filename, rawText, defaultArea, defaultCycle) {
    const text = String(rawText || '').replace(/\r\n/g, '\n');
    const lines = text.split('\n');
    const metaField = rx => {
      const m = text.match(rx);
      return m ? m[1].trim() : '';
    };

    const num = metaField(/(?:Policy\s*Number|Number|Code)\s*:\s*([A-Za-z0-9._-]+)/i);
    const subject = metaField(/(?:Subject|Title)\s*:\s*([^\n\t]+?)(?:\s{2,}(?:Issued|Revised|Reviewed|Number|Page|Updated)\b|$)/i);
    const area = metaField(/Area\s*:\s*([^\n\t]+?)(?:\s{2,}|Number:|Issued:|$)/i) || defaultArea || 'Administration';
    const owner = metaField(/(?:Responsible\s*Party|Owner)\s*:\s*([^\n\t]+?)(?:\s{2,}|Page|$)/i) || 'Policy Owner';
    const issued = parseDateLoose(metaField(/Issued\s*:\s*([^\n]+)/i));
    const revised = parseDateLoose(metaField(/Revised\s*:\s*([^\n]+)/i));
    const reviewed = parseDateLoose(metaField(/Reviewed\s*:\s*([^\n]+)/i));

    let title = subject;
    if (!title) {
      for (const l of lines) {
        const cleaned = l.replace(/^#+\s*/, '').trim();
        if (cleaned && !/^Page\s+\d+\s+of\s+\d+/i.test(cleaned) && cleaned.length >= 4) {
          title = cleaned;
          break;
        }
      }
    }
    if (!title) title = filename.replace(/\.[^.]+$/, '').replace(/[_-]+/g, ' ');

    // Split into paragraphs or Markdown sections
    const paragraphs = [];
    const blocks = text.split(/\n\s*\n+/).map(b => b.trim()).filter(Boolean);
    let idx = 1;
    for (const block of blocks) {
      if (/^Page\s+\d+\s+of\s+\d+$/i.test(block)) continue;
      if (/^Area:\s/i.test(block) && /Number:/i.test(block)) continue;
      const bLines = block.split('\n').map(x => x.trim()).filter(Boolean);
      if (!bLines.length) continue;
      if (bLines.length > 1 && (bLines[0].startsWith('#') || bLines[0].length < 65)) {
        const heading = bLines[0].replace(/^#+\s*/, '').replace(/:$/, '');
        const body = bLines.slice(1).join(' ');
        if (body.length > 15) {
          paragraphs.push({ id: 'p' + idx++, heading, text: body });
          continue;
        }
      }
      const joined = bLines.join(' ');
      if (joined === title) continue;
      if (joined.length > 15) {
        paragraphs.push({ id: 'p' + idx++, heading: 'Section ' + idx, text: joined });
      }
    }
    if (!paragraphs.length) {
      paragraphs.push({ id: 'p1', heading: 'Policy Text', text: text.trim() || 'Imported policy text.' });
    }

    const id = 'pol-imp-' + Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 6);
    return {
      id,
      number: num || ('POL-' + Math.floor(100 + Math.random() * 900)),
      title,
      area,
      owner,
      status: 'Published',
      stage: 'published',
      issued: issued || new Date().toISOString().slice(0, 10),
      revised: revised || '',
      reviewed: reviewed || '',
      cycleMonths: defaultCycle || 24,
      authorityRefs: [],
      paragraphs,
      versions: [
        { label: 'v1.0 (Imported)', date: new Date().toISOString().slice(0, 10), kind: 'Published', note: 'Imported from ' + filename }
      ]
    };
  }

  function parseCsvRows(csvText) {
    const rows = [];
    let row = [];
    let cell = '';
    let inQuotes = false;
    const text = String(csvText || '').replace(/\r\n/g, '\n');
    for (let i = 0; i < text.length; i++) {
      const ch = text[i];
      if (inQuotes) {
        if (ch === '"' && text[i + 1] === '"') { cell += '"'; i++; }
        else if (ch === '"') inQuotes = false;
        else cell += ch;
      } else {
        if (ch === '"') inQuotes = true;
        else if (ch === ',') { row.push(cell.trim()); cell = ''; }
        else if (ch === '\n') { row.push(cell.trim()); if (row.some(Boolean)) rows.push(row); row = []; cell = ''; }
        else cell += ch;
      }
    }
    if (cell.length || row.length) {
      row.push(cell.trim());
      if (row.some(Boolean)) rows.push(row);
    }
    return rows;
  }

  function parseCsvRegister(csvText, defaultCycle) {
    const rows = parseCsvRows(csvText);
    if (rows.length < 2) return [];
    const headers = rows[0].map(h => h.toLowerCase());
    const col = (...names) => headers.findIndex(h => names.some(n => h.includes(n)));
    const iTitle = col('title', 'policy', 'name', 'subject');
    const iNum = col('number', 'code', 'id');
    const iArea = col('area', 'category', 'collection', 'section');
    const iOwner = col('owner', 'responsible', 'department');
    const iStatus = col('status');
    const iIssued = col('issued', 'adopted');
    const iRevised = col('revised', 'updated');
    const iReviewed = col('reviewed');
    const iText = col('text', 'body', 'summary', 'description');

    const policies = [];
    for (let r = 1; r < rows.length; r++) {
      const line = rows[r];
      const title = (iTitle >= 0 ? line[iTitle] : line[0]) || '';
      if (!title) continue;
      const body = (iText >= 0 ? line[iText] : '') || 'Imported from CSV policy register. Open a revision to paste or attach the full policy text.';
      const statusRaw = (iStatus >= 0 ? line[iStatus] : 'Published') || 'Published';
      const isWithdrawn = /withdrawn|retired/i.test(statusRaw);
      policies.push({
        id: 'pol-csv-' + Date.now().toString(36) + '-' + r,
        number: (iNum >= 0 && line[iNum]) ? line[iNum] : ('CSV-' + r),
        title,
        area: (iArea >= 0 && line[iArea]) ? line[iArea] : 'Administration',
        owner: (iOwner >= 0 && line[iOwner]) ? line[iOwner] : 'Policy Owner',
        status: isWithdrawn ? 'Withdrawn' : 'Published',
        stage: isWithdrawn ? 'retired' : 'published',
        issued: parseDateLoose(iIssued >= 0 ? line[iIssued] : '') || new Date().toISOString().slice(0, 10),
        revised: parseDateLoose(iRevised >= 0 ? line[iRevised] : ''),
        reviewed: parseDateLoose(iReviewed >= 0 ? line[iReviewed] : ''),
        cycleMonths: defaultCycle || 24,
        authorityRefs: [],
        paragraphs: [{ id: 'p1', heading: 'Policy Provision', text: body }],
        versions: [{ label: 'v1.0 (CSV Import)', date: new Date().toISOString().slice(0, 10), kind: isWithdrawn ? 'Retired' : 'Published', note: 'Imported from CSV register.' }]
      });
    }
    return policies;
  }

  /* ---------- Optional Remote Sync Connector ---------- */
  async function pushRemoteSync(endpointUrl, state) {
    const resp = await fetch(endpointUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'text/plain;charset=utf-8' },
      body: JSON.stringify({ action: 'saveState', stamp: Date.now(), state })
    });
    if (!resp.ok) throw new Error('Sync endpoint returned HTTP ' + resp.status);
    return await resp.json().catch(() => ({ ok: true }));
  }

  async function pullRemoteSync(endpointUrl) {
    const sep = endpointUrl.includes('?') ? '&' : '?';
    const resp = await fetch(endpointUrl + sep + 'action=loadState');
    if (!resp.ok) throw new Error('Sync endpoint returned HTTP ' + resp.status);
    const data = await resp.json();
    if (data && data.state) return data.state;
    if (data && data.json) return JSON.parse(data.json);
    throw new Error('Remote endpoint did not return a valid policy library state.');
  }

  /* ---------- Brand Package Parser (.zip & .json) + WCAG Contrast ---------- */
  function hexToRgb(hex) {
    const clean = String(hex || '').replace('#', '').trim();
    if (!/^[0-9a-f]{3}([0-9a-f]{3})?$/i.test(clean)) return null;
    const full = clean.length === 3 ? clean.split('').map(c => c + c).join('') : clean;
    const n = parseInt(full, 16);
    return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
  }

  function luminance(rgb) {
    const a = rgb.map(v => {
      const s = v / 255;
      return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
    });
    return 0.2126 * a[0] + 0.7152 * a[1] + 0.0722 * a[2];
  }

  function contrastRatio(hexA, hexB) {
    const a = hexToRgb(hexA);
    const b = hexToRgb(hexB);
    if (!a || !b) return null;
    const l1 = luminance(a);
    const l2 = luminance(b);
    const hi = Math.max(l1, l2);
    const lo = Math.min(l1, l2);
    return Math.round(((hi + 0.05) / (lo + 0.05)) * 100) / 100;
  }

  function parseBrandPackageJson(pkg) {
    if (!pkg || typeof pkg !== 'object') throw new Error('Expected a JSON object.');
    const out = { branding: {} };
    if (pkg.name || pkg.districtName || pkg.institutionName) {
      out.name = pkg.name || pkg.districtName || pkg.institutionName;
    }
    if (pkg.shortName || pkg.acronym || pkg.code) out.shortName = pkg.shortName || pkg.acronym || pkg.code;
    if (pkg.type) out.type = pkg.type;
    if (pkg.governingBody) out.governingBody = pkg.governingBody;
    if (Array.isArray(pkg.areas) && pkg.areas.length) out.areas = pkg.areas;
    if (Array.isArray(pkg.signoffs) && pkg.signoffs.length) out.signoffs = pkg.signoffs;

    // Support both Open Policy Library schema and Nic's tokens/colors.json schema
    const c = pkg.colors || pkg.palette || pkg.tokens || {};
    const mastBg = (pkg.branding && pkg.branding.mastBg) || c.navy || c.night || c.masthead || c.dark || c.primaryDark || '';
    const accent = (pkg.branding && pkg.branding.brandAccent) || c.amber || c.gold || c.accent || c.secondary || '';
    const primary = pkg.accentColor || c.link || c.primary || c.brand || mastBg || '';

    if (primary) out.accentColor = primary;
    if (pkg.branding && typeof pkg.branding === 'object') {
      Object.assign(out.branding, pkg.branding);
    }
    if (mastBg) {
      out.branding.mastBg = mastBg;
      if (!out.branding.headerBg) out.branding.headerBg = mastBg;
    }
    if (accent) out.branding.brandAccent = accent;
    if (pkg.logoUrl || pkg.logo) out.branding.logoUrl = pkg.logoUrl || pkg.logo;
    if (pkg.fonts && typeof pkg.fonts === 'object') {
      if (pkg.fonts.ui || pkg.fonts.display) out.branding.uiFont = pkg.fonts.ui || pkg.fonts.display;
      if (pkg.fonts.body || pkg.fonts.doc) out.branding.docFont = pkg.fonts.body || pkg.fonts.doc;
    }
    return out;
  }

  async function inflateRawBytes(bytes) {
    if (typeof DecompressionStream === 'undefined') {
      throw new Error('Browser does not support native ZIP decompression.');
    }
    const ds = new DecompressionStream('deflate-raw');
    const writer = ds.writable.getWriter();
    writer.write(bytes);
    writer.close();
    const chunks = [];
    const reader = ds.readable.getReader();
    while (true) {
      const { value, done } = await reader.read();
      if (done) break;
      chunks.push(value);
    }
    const total = chunks.reduce((s, c) => s + c.length, 0);
    const out = new Uint8Array(total);
    let off = 0;
    for (const ch of chunks) { out.set(ch, off); off += ch.length; }
    return out;
  }

  function bytesToBase64(bytes) {
    let bin = '';
    for (let i = 0; i < bytes.length; i += 0x8000) {
      bin += String.fromCharCode.apply(null, bytes.subarray(i, i + 0x8000));
    }
    return btoa(bin);
  }

  async function unzipEntries(arrayBuffer) {
    const view = new DataView(arrayBuffer);
    const u8 = new Uint8Array(arrayBuffer);
    // Locate End of Central Directory (0x06054b50)
    let eocd = -1;
    for (let i = u8.length - 22; i >= Math.max(0, u8.length - 65558); i--) {
      if (view.getUint32(i, true) === 0x06054b50) { eocd = i; break; }
    }
    if (eocd < 0) throw new Error('Not a valid ZIP archive.');
    const cdCount = view.getUint16(eocd + 10, true);
    let ptr = view.getUint32(eocd + 16, true);
    const dec = new TextDecoder();
    const files = {};

    for (let k = 0; k < cdCount; k++) {
      if (view.getUint32(ptr, true) !== 0x02014b50) break;
      const method = view.getUint16(ptr + 10, true);
      const compSize = view.getUint32(ptr + 20, true);
      const nameLen = view.getUint16(ptr + 28, true);
      const extraLen = view.getUint16(ptr + 30, true);
      const commentLen = view.getUint16(ptr + 32, true);
      const localOff = view.getUint32(ptr + 42, true);
      const name = dec.decode(u8.subarray(ptr + 46, ptr + 46 + nameLen));
      ptr += 46 + nameLen + extraLen + commentLen;

      if (name.endsWith('/') || name.includes('__MACOSX')) continue;
      const lNameLen = view.getUint16(localOff + 26, true);
      const lExtraLen = view.getUint16(localOff + 28, true);
      const dataStart = localOff + 30 + lNameLen + lExtraLen;
      const raw = u8.subarray(dataStart, dataStart + compSize);
      if (method === 0) files[name] = raw;
      else if (method === 8) files[name] = await inflateRawBytes(raw);
    }
    return files;
  }

  async function parseBrandPackageZip(arrayBuffer) {
    const entries = await unzipEntries(arrayBuffer);
    const names = Object.keys(entries);
    const dec = new TextDecoder();
    const findFile = rx => names.find(n => rx.test(n));

    let result = { branding: {}, detectedFiles: [] };

    // 1. Check for brand.json / brand-package.json / colors.json
    const jsonName = findFile(/(?:brand(?:-package)?|tokens\/colors|colors)\.json$/i);
    if (jsonName) {
      const parsed = JSON.parse(dec.decode(entries[jsonName]));
      result = Object.assign(result, parseBrandPackageJson(parsed));
      result.detectedFiles.push(jsonName);
    }

    // 2. Check for brand.css tokens if any colors are still missing
    const cssName = findFile(/(?:brand|tokens|schemes)\.css$/i);
    if (cssName) {
      const css = dec.decode(entries[cssName]);
      const pickVar = rx => { const m = css.match(rx); return m ? m[1].trim() : ''; };
      const navy = pickVar(/--[a-z0-9-]*(?:navy|night|masthead|primary-dark)\s*:\s*(#[0-9a-f]{3,6})/i);
      const accent = pickVar(/--[a-z0-9-]*(?:amber|gold|accent)\s*:\s*(#[0-9a-f]{3,6})/i);
      const link = pickVar(/--[a-z0-9-]*(?:link|primary)\s*:\s*(#[0-9a-f]{3,6})/i);
      if (navy && !result.branding.mastBg) { result.branding.mastBg = navy; result.branding.headerBg = navy; }
      if (accent && !result.branding.brandAccent) result.branding.brandAccent = accent;
      if (link && !result.accentColor) result.accentColor = link;
      result.detectedFiles.push(cssName);
    }

    // 3. Check BRAND.md for institution title
    const mdName = findFile(/brand\.md$/i);
    if (mdName && !result.name) {
      const md = dec.decode(entries[mdName]);
      const h1 = md.match(/^#\s+(.+)$/m);
      if (h1) result.name = h1[1].replace(/\s*Brand\s*(?:Guide|Package|System).*$/i, '').trim();
      result.detectedFiles.push(mdName);
    }

    // 4. Pick best logo SVG or PNG (prefer on-dark / primary / crest / mark)
    const logoCandidates = names.filter(n => /\.(svg|png)$/i.test(n) && !/favicon|icon-\d+|1680|1024/i.test(n));
    const scoredLogos = logoCandidates.map(n => {
      let score = 0;
      if (/\.svg$/i.test(n)) score += 30;
      if (/on-dark|white/i.test(n)) score += 20;
      if (/primary|crest|seal|mark|logo/i.test(n)) score += 15;
      if (/lockup/i.test(n)) score += 5;
      if (/one-color/i.test(n)) score -= 8;
      return { name: n, score };
    }).sort((a, b) => b.score - a.score);

    const bestLogo = scoredLogos[0]?.name || findFile(/\.(svg|png)$/i);
    if (bestLogo && !result.branding.logoUrl) {
      const bytes = entries[bestLogo];
      if (/\.svg$/i.test(bestLogo)) {
        result.branding.logoUrl = 'data:image/svg+xml;base64,' + bytesToBase64(bytes);
      } else {
        result.branding.logoUrl = 'data:image/png;base64,' + bytesToBase64(bytes);
      }
      result.detectedFiles.push(bestLogo);
    }

    if (!result.detectedFiles.length) {
      throw new Error('No recognized brand tokens (colors.json, brand.json, brand.css) or logo files found in ZIP.');
    }
    return result;
  }

  /* ---------- Manual Markup + PDF/TXT Export & Import ---------- */
  function stripMarkupToClean(text) {
    return String(text || '')
      .replace(/\[-([\s\S]*?)-\]/g, '')
      .replace(/\[\+([\s\S]*?)\+\]/g, '$1')
      .replace(/\[~([\s\S]*?)~\]/g, '$1')
      .replace(/[ \t]{2,}/g, ' ')
      .trim();
  }

  function hasManualMarkup(text) {
    return /\[[-+~][\s\S]*?[-+~]\]/.test(String(text || ''));
  }

  function renderRichRedlineHtml(baseText, currentText, mode) {
    const cur = String(currentText || '');
    const base = String(baseText || '');
    if (mode === 'published') return escapeHtml(base);
    if (mode === 'clean') return escapeHtml(stripMarkupToClean(cur));
    if (hasManualMarkup(cur)) {
      const parts = cur.split(/(\[\+[\s\S]*?\+\]|\[-[\s\S]*?-\]|\[~[\s\S]*?~\])/g);
      return parts.map(part => {
        if (part.startsWith('[+') && part.endsWith('+]')) return '<ins class="redline-add">' + escapeHtml(part.slice(2, -2)) + '</ins>';
        if (part.startsWith('[-') && part.endsWith('-]')) return '<del class="redline-del">' + escapeHtml(part.slice(2, -2)) + '</del>';
        if (part.startsWith('[~') && part.endsWith('~]')) return '<span class="redline-moved">' + escapeHtml(part.slice(2, -2)) + '</span>';
        return escapeHtml(part);
      }).join('');
    }
    return base !== cur ? renderRedlineHtml(base, cur) : escapeHtml(cur);
  }

  function exportPolicyText(policy, paragraphs, mode) {
    const lines = [];
    lines.push((policy.title || 'Policy').toUpperCase());
    lines.push('Policy Number: ' + (policy.number || 'N/A'));
    lines.push('Area: ' + (policy.area || ''));
    lines.push('Responsible Party: ' + (policy.owner || ''));
    lines.push('Issued: ' + (policy.issued || 'Not set'));
    lines.push('Revised: ' + (policy.revised || 'Not set'));
    lines.push('Reviewed: ' + (policy.reviewed || 'Not set'));
    lines.push('');
    (paragraphs || []).forEach((p, idx) => {
      const num = p.num ? (p.num + ' ') : ((idx + 1) + '. ');
      let tag = '';
      if (mode === 'redline') {
        if (p.status === 'added') tag = ' [NEW SECTION]';
        else if (p.status === 'removed') tag = ' [REMOVED SECTION]';
        else if (p.movedFrom !== undefined) tag = ' [MOVED FROM POSITION ' + p.movedFrom + ']';
      }
      lines.push(num + (p.heading || 'Section') + tag);
      const raw = mode === 'published' ? (p.baseText !== undefined ? p.baseText : p.text) : p.text;
      lines.push(mode === 'redline' ? String(raw || '') : stripMarkupToClean(raw));
      lines.push('');
    });
    return lines.join('\n');
  }

  let pdfJsPromise = null;
  function loadPdfJs() {
    if (window.pdfjsLib) return Promise.resolve(window.pdfjsLib);
    if (pdfJsPromise) return pdfJsPromise;
    pdfJsPromise = new Promise((resolve, reject) => {
      const s = document.createElement('script');
      s.src = 'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.min.js';
      s.onload = () => {
        if (window.pdfjsLib) {
          window.pdfjsLib.GlobalWorkerOptions.workerSrc = 'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.worker.min.js';
          resolve(window.pdfjsLib);
        } else {
          reject(new Error('PDF reader library did not initialize.'));
        }
      };
      s.onerror = () => reject(new Error('Could not load PDF reader (requires internet access). You can paste text or upload a .txt/.md file offline.'));
      document.head.appendChild(s);
    });
    return pdfJsPromise;
  }

  async function parsePdfPolicy(filename, arrayBuffer, defaultArea, defaultCycle) {
    const pdfjs = await loadPdfJs();
    const doc = await pdfjs.getDocument({ data: arrayBuffer }).promise;
    const pages = [];
    for (let i = 1; i <= doc.numPages; i++) {
      const page = await doc.getPage(i);
      const tc = await page.getTextContent();
      let lastY = null;
      let pageStr = '';
      for (const item of tc.items) {
        const y = item.transform ? Math.round(item.transform[5]) : null;
        if (lastY !== null && y !== null && Math.abs(y - lastY) > 10) pageStr += '\n';
        else if (pageStr && !pageStr.endsWith(' ') && !pageStr.endsWith('\n')) pageStr += ' ';
        pageStr += item.str;
        lastY = y;
      }
      pages.push(pageStr);
    }
    const pol = parseTextPolicy(filename, pages.join('\n\n'), defaultArea, defaultCycle);
    pol.pageCount = doc.numPages;
    return pol;
  }

  let jsPdfPromise = null;
  function loadJsPdf() {
    if (window.jspdf && window.jspdf.jsPDF) return Promise.resolve(window.jspdf.jsPDF);
    if (jsPdfPromise) return jsPdfPromise;
    jsPdfPromise = new Promise((resolve, reject) => {
      const s = document.createElement('script');
      s.src = 'https://cdnjs.cloudflare.com/ajax/libs/jspdf/2.5.1/jspdf.umd.min.js';
      s.onload = () => {
        if (window.jspdf && window.jspdf.jsPDF) resolve(window.jspdf.jsPDF);
        else reject(new Error('PDF generator library did not initialize.'));
      };
      s.onerror = () => reject(new Error('Could not load PDF generator library.'));
      document.head.appendChild(s);
    });
    return jsPdfPromise;
  }

  function tokenizeRichSegments(baseText, currentText, mode) {
    const cur = String(currentText || '');
    const base = String(baseText || '');
    if (mode === 'clean' || mode === 'draft') return [{ type: 'eq', text: stripMarkupToClean(cur) }];
    if (mode === 'published') return [{ type: 'eq', text: base }];
    if (hasManualMarkup(cur)) {
      const parts = cur.split(/(\[\+[\s\S]*?\+\]|\[-[\s\S]*?-\]|\[~[\s\S]*?~\])/g).filter(Boolean);
      return parts.map(part => {
        if (part.startsWith('[+') && part.endsWith('+]')) return { type: 'add', text: part.slice(2, -2) };
        if (part.startsWith('[-') && part.endsWith('-]')) return { type: 'del', text: part.slice(2, -2) };
        if (part.startsWith('[~') && part.endsWith('~]')) return { type: 'mov', text: part.slice(2, -2) };
        return { type: 'eq', text: part };
      });
    }
    return base !== cur ? diffWords(base, cur) : [{ type: 'eq', text: cur }];
  }

  async function downloadPolicyPdf(opts) {
    const JsPDF = await loadJsPdf();
    const doc = new JsPDF({ unit: 'pt', format: 'letter' });
    const pageW = doc.internal.pageSize.getWidth();
    const pageH = doc.internal.pageSize.getHeight();
    const margin = 48;
    const maxW = pageW - margin * 2;
    const inst = opts.institution || {};
    const pol = opts.policy || {};
    const paragraphs = opts.paragraphs || [];
    const mode = opts.mode === 'redline' ? 'redline' : 'draft';
    const layout = opts.layout || 'published_box';
    const mastRgb = hexToRgb((inst.branding && inst.branding.mastBg) || inst.accentColor || '#0B2239') || [11, 34, 57];
    const accentRgb = hexToRgb((inst.branding && inst.branding.brandAccent) || '#F5C400') || [245, 196, 0];

    let y = margin;
    const ensureSpace = needed => {
      if (y + needed > pageH - margin - 20) {
        doc.addPage();
        y = margin;
      }
    };

    // Header rendering based on layout
    const titleStr = String(pol.title || opts.title || 'Policy Document');
    if (layout === 'published_box' || layout === 'accent_bar' || layout === 'primary_bar') {
      // Institution banner bar
      doc.setFillColor(mastRgb[0], mastRgb[1], mastRgb[2]);
      doc.rect(margin, y, maxW, 28, 'F');
      doc.setTextColor(255, 255, 255);
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(11);
      doc.text(String(inst.name || 'Policy Library').toUpperCase(), margin + 10, y + 18);
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(8.5);
      const badge = mode === 'redline' ? 'REDLINE DRAFT' : 'CLEAN DRAFT';
      doc.text(badge, pageW - margin - 10, y + 18, { align: 'right' });
      y += 34;

      // Title bar
      const usePrimaryBar = layout === 'primary_bar';
      const barRgb = usePrimaryBar ? mastRgb : accentRgb;
      const barTextDark = !usePrimaryBar && luminance(barRgb) > 0.35;
      doc.setFillColor(barRgb[0], barRgb[1], barRgb[2]);
      doc.rect(margin, y, maxW, 26, 'F');
      doc.setTextColor(barTextDark ? 15 : 255, barTextDark ? 23 : 255, barTextDark ? 42 : 255);
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(13);
      doc.text(titleStr, margin + 10, y + 17);
      y += 26;

      // Metadata grid box
      if (layout === 'published_box') {
        doc.setDrawColor(148, 163, 184);
        doc.setLineWidth(0.75);
        doc.rect(margin, y, maxW, 64);
        doc.setTextColor(51, 65, 85);
        doc.setFontSize(8.5);
        const metaRows = [
          ['Area:', pol.area || 'Policy', 'Number:', pol.number || 'Draft'],
          ['Owner:', pol.owner || 'Policy Owner', 'Issued:', pol.issued || 'Not set'],
          ['Authority:', inst.authorityShort || 'Governing Authority', 'Revised:', pol.revised || 'Not set'],
          ['Applies To:', inst.name || 'Institution', 'Reviewed:', pol.reviewed || 'Not set']
        ];
        let my = y + 13;
        for (const [k1, v1, k2, v2] of metaRows) {
          doc.setFont('helvetica', 'bold');
          doc.text(k1, margin + 8, my);
          doc.text(k2, margin + maxW / 2 + 8, my);
          doc.setFont('helvetica', 'normal');
          doc.text(String(v1).slice(0, 38), margin + 66, my);
          doc.text(String(v2).slice(0, 32), margin + maxW / 2 + 66, my);
          my += 14;
        }
        y += 76;
      } else {
        y += 14;
      }
    } else {
      // Plain document layout
      doc.setTextColor(15, 23, 42);
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(15);
      doc.text((pol.number ? pol.number + ': ' : '') + titleStr, margin, y + 14);
      y += 22;
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(9);
      doc.setTextColor(71, 85, 105);
      doc.text((inst.name || '') + '  |  ' + (pol.area || '') + '  |  Owner: ' + (pol.owner || ''), margin, y);
      y += 10;
      doc.setDrawColor(203, 213, 225);
      doc.line(margin, y, pageW - margin, y);
      y += 16;
    }

    if (mode === 'redline') {
      doc.setFontSize(8);
      doc.setFont('helvetica', 'bold');
      doc.setTextColor(6, 95, 70);
      doc.text('Green underline = Added', margin, y);
      doc.setTextColor(185, 28, 28);
      doc.text('Red strikethrough = Removed', margin + 125, y);
      doc.setTextColor(29, 78, 216);
      doc.text('Blue underline = Moved', margin + 275, y);
      y += 16;
    }

    // Body paragraphs
    const bodyParas = mode === 'draft' ? paragraphs.filter(x => x.status !== 'removed') : paragraphs;
    for (let idx = 0; idx < bodyParas.length; idx++) {
      const para = bodyParas[idx];
      ensureSpace(42);
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(10.5);
      const secKind = mode === 'redline' ? (para.status === 'added' ? 'add' : para.status === 'removed' ? 'del' : para.movedFrom !== undefined ? 'mov' : '') : '';
      const secRgb = secKind === 'add' ? [6, 95, 70] : secKind === 'del' ? [185, 28, 28] : secKind === 'mov' ? [29, 78, 216] : [15, 23, 42];
      doc.setTextColor(secRgb[0], secRgb[1], secRgb[2]);
      const heading = (para.num ? para.num + '  ' : '') + (para.heading || 'Section ' + (idx + 1));
      doc.text(heading, margin, y);
      if (secKind) {
        const hw = doc.getTextWidth(heading);
        doc.setDrawColor(secRgb[0], secRgb[1], secRgb[2]);
        doc.setLineWidth(0.8);
        if (secKind === 'del') doc.line(margin, y - 3.5, margin + hw, y - 3.5);
        else doc.line(margin, y + 2, margin + hw, y + 2);
        doc.setFontSize(7.5);
        const tagTxt = secKind === 'add' ? 'NEW SECTION' : secKind === 'del' ? 'REMOVED SECTION' : 'MOVED FROM POSITION ' + para.movedFrom;
        doc.text(tagTxt, margin + hw + 10, y);
        doc.setFillColor(secRgb[0], secRgb[1], secRgb[2]);
        doc.rect(margin - 8, y - 9, 2.5, 13, 'F');
      }
      y += 15;

      doc.setFont('helvetica', 'normal');
      doc.setFontSize(9.5);
      const lineH = 14;

      if (mode === 'draft') {
        doc.setTextColor(30, 41, 59);
        const clean = stripMarkupToClean(para.text || '');
        const lines = doc.splitTextToSize(clean || ' ', maxW);
        for (const line of lines) {
          ensureSpace(lineH);
          doc.text(line, margin, y);
          y += lineH;
        }
      } else {
        // Inline styled redline word wrapping
        const segs = para.status === 'removed'
          ? [{ type: 'del', text: stripMarkupToClean(para.text || '') }]
          : para.status === 'added'
            ? [{ type: 'add', text: stripMarkupToClean(para.text || '') }]
            : tokenizeRichSegments(para.baseText, para.text, 'tracked');
        let x = margin;
        for (const seg of segs) {
          const words = String(seg.text || '').split(/(\s+)/).filter(Boolean);
          for (const w of words) {
            if (w.includes('\n')) {
              const nlCount = (w.match(/\n/g) || []).length;
              y += lineH * nlCount;
              x = margin;
              ensureSpace(lineH);
              continue;
            }
            const ww = doc.getTextWidth(w);
            if (x > margin && x + ww > margin + maxW) {
              x = margin;
              y += lineH;
              ensureSpace(lineH);
            }
            if (seg.type === 'add') doc.setTextColor(6, 95, 70);
            else if (seg.type === 'del') doc.setTextColor(185, 28, 28);
            else if (seg.type === 'mov') doc.setTextColor(29, 78, 216);
            else doc.setTextColor(30, 41, 59);

            doc.text(w, x, y);
            if (w.trim()) {
              if (seg.type === 'add' || seg.type === 'mov') {
                doc.setDrawColor(seg.type === 'add' ? 6 : 29, seg.type === 'add' ? 95 : 78, seg.type === 'add' ? 70 : 216);
                doc.setLineWidth(0.6);
                doc.line(x, y + 1.8, x + ww, y + 1.8);
              } else if (seg.type === 'del') {
                doc.setDrawColor(185, 28, 28);
                doc.setLineWidth(0.7);
                doc.line(x, y - 3, x + ww, y - 3);
              }
            }
            x += ww;
          }
        }
        y += lineH;
      }
      y += 8;
    }

    // Page footers
    const totalPages = doc.internal.getNumberOfPages();
    const stamp = new Date().toISOString().slice(0, 10);
    for (let pNum = 1; pNum <= totalPages; pNum++) {
      doc.setPage(pNum);
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(8);
      doc.setTextColor(100, 116, 139);
      doc.text((inst.name || 'Policy Library') + ' | Generated ' + stamp, margin, pageH - 22);
      doc.text('Page ' + pNum + ' of ' + totalPages, pageW - margin, pageH - 22, { align: 'right' });
    }

    const baseName = String(pol.title || pol.number || 'POLICY').replace(/[^a-zA-Z0-9 _-]/g, '').trim().toUpperCase().slice(0, 48) || 'POLICY';
    const fileName = baseName + ' ' + mode + ' ' + stamp + '.pdf';
    doc.save(fileName);
    return fileName;
  }

  return {
    escapeHtml,
    hasManualMarkup,
    diffWords,
    renderRedlineHtml,
    renderRichRedlineHtml,
    stripMarkupToClean,
    exportPolicyText,
    parsePdfPolicy,
    downloadPolicyPdf,
    analyzePolicyAlignment,
    searchCorpus,
    answerQuestionOffline,
    askGemini,
    summarizeAlignmentGemini,
    parseTextPolicy,
    parseCsvRegister,
    pushRemoteSync,
    pullRemoteSync,
    contrastRatio,
    parseBrandPackageJson,
    parseBrandPackageZip
  };
})();
