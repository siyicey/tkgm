/* ============================================================================
   MEVZUAT ROBOTLARI — 80 SORULUK DENEME MERKEZİ EKLENTİSİ (GAZİ FORMATI)
   %100 Çevrim Dışı · Yerel Depolama (mevzuat_denemeleri_v1)
   Güncelleme (overwrite) Destekli Tam Sürüm
============================================================================ */
(function () {
  'use strict';

  const VAULT_KEY = 'mevzuat_robotlari_v1';
  const DENEME_KEY = 'mevzuat_denemeleri_v1';
  const LETTERS = ['A', 'B', 'C', 'D', 'E'];

  function esc(str) {
    if (str === null || str === undefined) return '';
    return String(str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function stripBom(str) {
    return String(str || '').replace(/^\uFEFF/, '').trim();
  }

  function todayStr() {
    const d = new Date();
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  }

  function fmtSec(sec) {
    const s = Math.max(0, Math.floor(sec));
    const hh = Math.floor(s / 3600);
    const mm = Math.floor((s % 3600) / 60);
    const ss = s % 60;
    if (hh > 0) return `${String(hh).padStart(2, '0')}:${String(mm).padStart(2, '0')}:${String(ss).padStart(2, '0')}`;
    return `${String(mm).padStart(2, '0')}:${String(ss).padStart(2, '0')}`;
  }

  function loadDB() {
    try {
      const raw = localStorage.getItem(DENEME_KEY);
      if (!raw) return { version: 1, exams: [] };
      const parsed = JSON.parse(raw);
      if (!parsed || !Array.isArray(parsed.exams)) return { version: 1, exams: [] };
      return parsed;
    } catch (e) {
      return { version: 1, exams: [] };
    }
  }

  function saveDB(db) {
    localStorage.setItem(DENEME_KEY, JSON.stringify(db));
    updateHeaderBadge();
  }

  function loadVault() {
    try {
      const raw = localStorage.getItem(VAULT_KEY);
      return raw ? JSON.parse(raw) : { articles: [], questions: [] };
    } catch (e) {
      return { articles: [], questions: [] };
    }
  }

  function findArticleByCode(code) {
    if (!code) return null;
    const vault = loadVault();
    const target = String(code).trim().toLocaleLowerCase('tr-TR');
    return (vault.articles || []).find(a => a.code && String(a.code).trim().toLocaleLowerCase('tr-TR') === target) || null;
  }

  function injectStyles() {
    if (document.getElementById('dm-styles')) return;
    const style = document.createElement('style');
    style.id = 'dm-styles';
    style.textContent = `
      .dm-overlay {
        position: fixed;
        inset: 0;
        background: rgba(6, 10, 20, 0.94);
        backdrop-filter: blur(6px);
        z-index: 1500;
        display: none;
        flex-direction: column;
        overflow: hidden;
      }
      .dm-overlay.open { display: flex; }
      .dm-topbar {
        display: flex;
        flex-wrap: wrap;
        align-items: center;
        justify-content: space-between;
        gap: 12px;
        padding: 14px 22px;
        background: linear-gradient(135deg, #111827, #162033);
        border-bottom: 1px solid #263449;
        flex-shrink: 0;
      }
      .dm-body {
        flex: 1;
        overflow-y: auto;
        padding: 20px 22px 44px;
      }
      .dm-container {
        max-width: 1180px;
        margin: 0 auto;
      }
      .dm-grid {
        display: grid;
        grid-template-columns: repeat(auto-fill, minmax(320px, 1fr));
        gap: 14px;
      }
      .dm-exam-card {
        background: #162033;
        border: 1px solid #263449;
        border-radius: 14px;
        padding: 16px 18px;
        display: flex;
        flex-direction: column;
        justify-content: space-between;
        gap: 12px;
        transition: border-color 0.18s, transform 0.18s;
      }
      .dm-exam-card:hover {
        border-color: #10b981;
        transform: translateY(-2px);
      }
      .dm-nav-grid {
        display: grid;
        grid-template-columns: repeat(auto-fill, minmax(36px, 1fr));
        gap: 5px;
        padding: 10px;
        background: #0b1120;
        border: 1px solid #263449;
        border-radius: 10px;
        margin-bottom: 16px;
        max-height: 150px;
        overflow-y: auto;
      }
      .dm-nav-btn {
        position: relative;
        height: 30px;
        border-radius: 6px;
        border: 1px solid #344763;
        background: #162033;
        color: #94a3b8;
        font-family: ui-monospace, Consolas, monospace;
        font-size: 0.75rem;
        font-weight: 700;
        cursor: pointer;
      }
      .dm-nav-btn:hover { border-color: #06b6d4; color: #fff; }
      .dm-nav-btn.current {
        border-color: #06b6d4;
        box-shadow: 0 0 0 2px rgba(6, 182, 212, 0.35);
        color: #fff;
      }
      .dm-nav-btn.answered { background: rgba(56, 189, 248, 0.22); border-color: #38bdf8; color: #e0f2fe; }
      .dm-nav-btn.correct { background: rgba(16, 185, 129, 0.24); border-color: #10b981; color: #6ee7b7; }
      .dm-nav-btn.wrong { background: rgba(239, 68, 68, 0.24); border-color: #ef4444; color: #fca5a5; }
      .dm-nav-btn.flagged::after {
        content: "";
        position: absolute;
        top: -3px; right: -3px;
        width: 8px; height: 8px;
        border-radius: 50%;
        background: #f59e0b;
        border: 1px solid #0b1120;
      }
      .dm-sec-table {
        width: 100%;
        border-collapse: collapse;
        font-size: 0.85rem;
        margin-top: 10px;
      }
      .dm-sec-table th, .dm-sec-table td {
        padding: 9px 12px;
        border-bottom: 1px solid #263449;
        text-align: left;
      }
      .dm-sec-table th {
        background: #0b1120;
        color: #94a3b8;
        font-size: 0.74rem;
        text-transform: uppercase;
      }
      .dm-import-box {
        background: #111827;
        border: 1px solid #344763;
        border-radius: 14px;
        padding: 18px;
        margin-bottom: 18px;
      }
      .dm-toast {
        position: fixed;
        top: 18px;
        left: 50%;
        transform: translateX(-50%);
        z-index: 2500;
        background: #162033;
        border: 1px solid #10b981;
        color: #f1f5f9;
        padding: 10px 18px;
        border-radius: 10px;
        font-size: 0.86rem;
        font-weight: 600;
        box-shadow: 0 12px 30px rgba(0,0,0,0.55);
      }
      .dm-toast.err { border-color: #ef4444; color: #fecaca; }
      .dm-toast.warn { border-color: #f59e0b; color: #fde68a; }
    `;
    document.head.appendChild(style);
  }

  function toast(msg, kind = 'ok') {
    const el = document.createElement('div');
    el.className = `dm-toast ${kind === 'err' ? 'err' : (kind === 'warn' ? 'warn' : '')}`;
    el.textContent = msg;
    document.body.appendChild(el);
    setTimeout(() => el.remove(), 3400);
  }

  const dm = {
    view: 'list',
    showImport: false,
    session: null,
    timerHandle: null
  };

  function stopTimer() {
    if (dm.timerHandle) {
      clearInterval(dm.timerHandle);
      dm.timerHandle = null;
    }
  }

  function updateHeaderBadge() {
    const btn = document.getElementById('dm-header-btn');
    if (!btn) return;
    const db = loadDB();
    btn.innerHTML = `🎓 Deneme Merkezi <span class="badge badge-mono" style="margin-left:4px;">${db.exams.length}</span>`;
  }

  function importExamPayload(rawText) {
    const cleaned = stripBom(rawText);
    if (!cleaned) throw new Error('JSON alanı boş.');
    const parsed = JSON.parse(cleaned);
    const db = loadDB();

    const incomingExams = [];
    if (Array.isArray(parsed.exams)) {
      parsed.exams.forEach(ex => incomingExams.push(ex));
    } else if (parsed.exam && Array.isArray(parsed.questions)) {
      incomingExams.push({ ...parsed.exam, questions: parsed.questions });
    } else if (parsed.id && Array.isArray(parsed.questions)) {
      incomingExams.push(parsed);
    } else {
      throw new Error('Geçersiz deneme formatı. {"exam": {...}, "questions": [...]} bekleniyor.');
    }

    let addedExams = 0;
    let mergedQuestions = 0;
    let updatedQuestions = 0;
    const allowOverwrite = !!parsed.overwrite;

    incomingExams.forEach(inc => {
      if (!inc || !inc.id || !Array.isArray(inc.questions)) return;
      let existing = db.exams.find(x => x.id === inc.id);
      if (!existing) {
        existing = {
          id: String(inc.id),
          title: inc.title || 'Adsız Deneme Sınavı',
          subtitle: inc.subtitle || 'Gazi Üniversitesi Formatı (5 Şıklı)',
          durationMin: Number(inc.durationMin) || 120,
          createdAt: inc.createdAt || todayStr(),
          questions: [],
          history: Array.isArray(inc.history) ? inc.history : []
        };
        db.exams.unshift(existing);
        addedExams++;
      } else {
        if (inc.title) existing.title = inc.title;
        if (inc.subtitle) existing.subtitle = inc.subtitle;
        if (inc.durationMin) existing.durationMin = Number(inc.durationMin);
      }

      inc.questions.forEach(q => {
        if (!q || !q.question || !Array.isArray(q.options) || q.options.length < 4) return;
        const dupIdx = existing.questions.findIndex(ex =>
          (q.no !== undefined && ex.no === q.no) ||
          ex.question.trim().toLocaleLowerCase('tr-TR') === q.question.trim().toLocaleLowerCase('tr-TR')
        );
        const mappedQ = {
          no: q.no !== undefined ? Number(q.no) : (existing.questions.length + 1),
          section: q.section || q.category || 'Genel',
          articleCode: q.articleCode || '',
          question: q.question,
          options: q.options.slice(0, 5),
          correctIndex: Number(q.correctIndex) || 0,
          explanation: q.explanation || ''
        };
        if (dupIdx !== -1) {
          if (allowOverwrite || inc.overwrite) {
            existing.questions[dupIdx] = mappedQ;
            updatedQuestions++;
          }
          return;
        }
        existing.questions.push(mappedQ);
        mergedQuestions++;
      });

      existing.questions.sort((a, b) => (a.no || 0) - (b.no || 0));
    });

    saveDB(db);
    const parts = [];
    if (addedExams > 0) parts.push(`${addedExams} deneme oluşturuldu`);
    if (mergedQuestions > 0) parts.push(`${mergedQuestions} yeni soru eklendi`);
    if (updatedQuestions > 0) parts.push(`${updatedQuestions} soru güncellendi`);
    return parts.length ? parts.join(', ') + '.' : 'Değişiklik yapılmadı (tüm sorular zaten mevcut).';
  }

  function startExam(examObj, mode) {
    stopTimer();
    const qs = (examObj.questions || []).map((q, idx) => ({ ...q, no: q.no || (idx + 1) }));
    if (qs.length === 0) {
      toast('Bu denemede henüz soru bulunmuyor.', 'warn');
      return;
    }
    const durationMin = Number(examObj.durationMin) || Math.round(qs.length * 1.5);
    const totalSec = durationMin * 60;

    dm.session = {
      examId: examObj.id || null,
      isSavedExam: !!examObj.isSavedExam,
      title: examObj.title,
      mode,
      questions: qs,
      index: 0,
      answers: new Array(qs.length).fill(null),
      flagged: new Array(qs.length).fill(false),
      sourceOpen: new Array(qs.length).fill(false),
      elapsedSec: 0,
      remainingSec: totalSec,
      reviewFilter: 'all'
    };

    dm.view = 'quiz';

    dm.timerHandle = setInterval(() => {
      const s = dm.session;
      if (!s || dm.view !== 'quiz') return;
      s.elapsedSec++;
      if (s.mode === 'real') {
        s.remainingSec--;
        const el = document.getElementById('dm-live-timer');
        if (el) {
          el.textContent = `⏳ Kalan: ${fmtSec(s.remainingSec)}`;
          if (s.remainingSec <= 300) el.style.color = '#ef4444';
        }
        if (s.remainingSec <= 0) {
          toast('120 dakikalık sınav süresi doldu! Sınav değerlendirildi.', 'warn');
          finishExam(true);
        }
      } else {
        const el = document.getElementById('dm-live-timer');
        if (el) el.textContent = `⏱️ Süre: ${fmtSec(s.elapsedSec)}`;
      }
    }, 1000);

    renderOverlay();
  }

  function finishExam(force = false) {
    const s = dm.session;
    if (!s) return;
    const blankCount = s.answers.filter(a => a === null).length;
    if (!force && blankCount > 0) {
      const ok = window.confirm(`Henüz cevaplanmamış ${blankCount} boş sorunuz var. Sınavı bitirip değerlendirmek istiyor musunuz?`);
      if (!ok) return;
    }

    stopTimer();
    let correct = 0;
    let wrong = 0;
    let blank = 0;
    s.questions.forEach((q, idx) => {
      const a = s.answers[idx];
      if (a === null) blank++;
      else if (a === q.correctIndex) correct++;
      else wrong++;
    });

    const score = +((correct / s.questions.length) * 100).toFixed(2);
    if (s.isSavedExam && s.examId) {
      const db = loadDB();
      const ex = db.exams.find(x => x.id === s.examId);
      if (ex) {
        if (!Array.isArray(ex.history)) ex.history = [];
        ex.history.unshift({
          date: todayStr(),
          mode: s.mode,
          correct,
          wrong,
          blank,
          score,
          elapsedSec: s.elapsedSec
        });
        ex.history = ex.history.slice(0, 20);
        saveDB(db);
      }
    }

    dm.view = 'result';
    renderOverlay();
  }

  function launchKarmaFromVault() {
    const vault = loadVault();
    const qs = (vault.questions || []).filter(q => Array.isArray(q.options) && q.options.length >= 4);
    if (qs.length === 0) {
      toast('Ana kasada kayıtlı soru bulunamadı.', 'warn');
      return;
    }
    const shuffled = [...qs].sort(() => Math.random() - 0.5).slice(0, 80);
    const mapped = shuffled.map((q, idx) => {
      let artCode = q.articleCode || '';
      if (!artCode && q.articleId) {
        const found = (vault.articles || []).find(a => a.id === q.articleId);
        if (found && found.code) artCode = found.code;
      }
      return {
        no: idx + 1,
        section: q.category || 'Genel',
        articleCode: artCode,
        question: q.question,
        options: q.options.slice(0, 5),
        correctIndex: Number(q.correctIndex) || 0,
        explanation: q.explanation || ''
      };
    });

    startExam({
      id: null,
      isSavedExam: false,
      title: `Kasadaki Sorulardan Karma Deneme (${mapped.length} Soru)`,
      durationMin: Math.round(mapped.length * 1.5),
      questions: mapped
    }, 'real');
  }

  function renderListView(body) {
    const db = loadDB();
    const vault = loadVault();
    const vaultQCount = (vault.questions || []).length;

    body.innerHTML = `
      <div class="dm-container">
        <div class="flex-between mb-3">
          <div>
            <h2 style="font-size: 1.25rem; color: #10b981;">📚 Deneme Sınavları Kütüphanesi</h2>
            <p class="text-muted">Gazi Üniversitesi 80 soruluk (5 şıklı, 120 dk, yanlış doğruyu götürmez) gerçek sınav simülasyonları.</p>
          </div>
          <div class="flex-row">
            <button class="btn btn-emerald" id="dm-toggle-import">${dm.showImport ? '✕ Yükleme Kutusunu Kapat' : '+ Deneme Yükle (JSON)'}</button>
            <button class="btn btn-cyan" id="dm-launch-karma" ${vaultQCount === 0 ? 'disabled' : ''}>⚡ Kasadan Karma Deneme (${Math.min(80, vaultQCount)} Soru)</button>
            <button class="btn btn-sm" id="dm-backup-all" ${db.exams.length === 0 ? 'disabled' : ''}>⬇ Denemeleri Yedekle</button>
          </div>
        </div>

        ${dm.showImport ? `
          <div class="dm-import-box">
            <h3 style="font-size: 1rem; margin-bottom: 6px; color: #67e8f9;">📥 Yeni Deneme Yükle, Birleştir veya Güncelle</h3>
            <p class="text-muted mb-2" style="font-size: 0.82rem;">
              Deneme JSON metnini doğrudan yapıştırın veya .json dosyası seçin. Aynı <code>exam.id</code> değerine sahip 1. ve 2. kısımlar otomatik birleşir; <code>"overwrite": true</code> içeren yamalar ilgili soruları yerinde günceller.
            </p>
            <div class="form-group">
              <label>JSON Dosyası Seç (.json)</label>
              <input type="file" accept=".json" class="input" id="dm-file-in">
            </div>
            <div class="form-group">
              <label>veya Deneme JSON Metnini Yapıştır</label>
              <textarea class="textarea mono" id="dm-json-in" style="min-height: 150px;" placeholder='{"exam": {"id": "deneme-01", "title": "Deneme 1..."}, "questions": [...]}'></textarea>
            </div>
            <div class="flex-row">
              <button class="btn btn-solid-emerald" id="dm-do-import">Denemeyi Kaydet / Birleştir</button>
              <button class="btn" id="dm-cancel-import">Vazgeç</button>
            </div>
          </div>
        ` : ''}

        ${db.exams.length === 0 ? `
          <div class="empty-state">
            <h3>Henüz Kayıtlı Deneme Sınavı Yok</h3>
            <p style="margin-bottom: 14px;">Yukarıdan <strong>"+ Deneme Yükle (JSON)"</strong> ile deneme paketi ekleyebilir veya <strong>"Kasadan Karma Deneme"</strong> ile hemen sınav başlatabilirsiniz.</p>
          </div>
        ` : `
          <div class="dm-grid">
            ${db.exams.map(ex => {
              const qCount = (ex.questions || []).length;
              const best = (ex.history && ex.history.length > 0)
                ? Math.max(...ex.history.map(h => h.score))
                : null;
              const last = (ex.history && ex.history.length > 0) ? ex.history[0] : null;
              return `
                <div class="dm-exam-card">
                  <div>
                    <div class="flex-between mb-2">
                      <span class="badge ${qCount >= 80 ? 'badge-updated' : 'badge-amber'}">${qCount} SORU · ${ex.durationMin || 120} DK</span>
                      <span class="text-mono text-muted" style="font-size: 0.72rem;">${esc(ex.createdAt || '')}</span>
                    </div>
                    <h3 style="font-size: 1.02rem; margin-bottom: 4px;">${esc(ex.title)}</h3>
                    <p class="text-muted" style="font-size: 0.8rem;">${esc(ex.subtitle || '')}</p>
                    ${last ? `
                      <div style="margin-top: 10px; padding: 8px 10px; border-radius: 8px; background: #0b1120; border: 1px solid #263449; font-size: 0.77rem;">
                        <div>Son Çözüm (${esc(last.date)}): <strong style="color: ${last.score >= 70 ? '#10b981' : '#f59e0b'};">${last.score} Puan</strong> (${last.correct}D / ${last.wrong}Y / ${last.blank}B)</div>
                        <div class="text-muted">En Yüksek Puan: <strong>${best}</strong> · Toplam Çözüm: ${ex.history.length}</div>
                      </div>
                    ` : `<div class="text-muted mt-2" style="font-size: 0.77rem;">Henüz çözülmedi.</div>`}
                  </div>

                  <div class="flex-between" style="padding-top: 10px; border-top: 1px solid #263449;">
                    <div class="flex-row" style="gap: 6px;">
                      <button class="btn btn-sm btn-solid-emerald" data-start-real="${esc(ex.id)}">🎓 Gerçek Sınav</button>
                      <button class="btn btn-sm btn-cyan" data-start-study="${esc(ex.id)}">🎯 Çözümlü</button>
                    </div>
                    <button class="btn btn-xs btn-danger" data-del-exam="${esc(ex.id)}" title="Denemeyi Sil">Sil</button>
                  </div>
                </div>
              `;
            }).join('')}
          </div>
        `}
      </div>
    `;

    document.getElementById('dm-toggle-import').onclick = () => {
      dm.showImport = !dm.showImport;
      renderOverlay();
    };

    const karmaBtn = document.getElementById('dm-launch-karma');
    if (karmaBtn) karmaBtn.onclick = launchKarmaFromVault;

    const backupBtn = document.getElementById('dm-backup-all');
    if (backupBtn) {
      backupBtn.onclick = () => {
        const blob = new Blob([JSON.stringify(loadDB(), null, 2)], { type: 'application/json' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `mevzuat-denemeleri-yedek-${todayStr()}.json`;
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        URL.revokeObjectURL(url);
        toast('Tüm deneme arşivi yedeklendi.');
      };
    }

    if (dm.showImport) {
      const fileIn = document.getElementById('dm-file-in');
      const jsonIn = document.getElementById('dm-json-in');
      fileIn.onchange = (e) => {
        const f = e.target.files[0];
        if (!f) return;
        const r = new FileReader();
        r.onload = () => { jsonIn.value = r.result; };
        r.readAsText(f, 'utf-8');
      };
      document.getElementById('dm-cancel-import').onclick = () => {
        dm.showImport = false;
        renderOverlay();
      };
      document.getElementById('dm-do-import').onclick = () => {
        try {
          const msg = importExamPayload(jsonIn.value);
          toast(msg, 'ok');
          dm.showImport = false;
          renderOverlay();
        } catch (err) {
          toast('Hata: ' + err.message, 'err');
        }
      };
    }

    body.querySelectorAll('[data-start-real]').forEach(b => {
      b.onclick = () => {
        const ex = loadDB().exams.find(x => x.id === b.dataset.startReal);
        if (ex) startExam({ ...ex, isSavedExam: true }, 'real');
      };
    });

    body.querySelectorAll('[data-start-study]').forEach(b => {
      b.onclick = () => {
        const ex = loadDB().exams.find(x => x.id === b.dataset.startStudy);
        if (ex) startExam({ ...ex, isSavedExam: true }, 'study');
      };
    });

    body.querySelectorAll('[data-del-exam]').forEach(b => {
      b.onclick = () => {
        const cur = loadDB();
        const ex = cur.exams.find(x => x.id === b.dataset.delExam);
        if (!ex) return;
        if (!window.confirm(`"${ex.title}" denemesini silmek istiyor musunuz?`)) return;
        cur.exams = cur.exams.filter(x => x.id !== ex.id);
        saveDB(cur);
        toast('Deneme silindi.', 'warn');
        renderOverlay();
      };
    });
  }

  function renderQuizView(body) {
    const s = dm.session;
    const q = s.questions[s.index];
    const chosen = s.answers[s.index];
    const isStudy = s.mode === 'study';
    const locked = isStudy && chosen !== null;
    const answeredCount = s.answers.filter(a => a !== null).length;
    const linkedArt = findArticleByCode(q.articleCode);

    body.innerHTML = `
      <div class="dm-container" style="max-width: 920px;">
        <div class="flex-between mb-2">
          <div class="flex-row">
            <span class="badge badge-updated">${esc(s.title)}</span>
            <span class="badge badge-cat">${esc(q.section || 'Genel')}</span>
            <span class="badge badge-mono">SORU ${s.index + 1} / ${s.questions.length}</span>
          </div>
          <div class="flex-row">
            <span class="badge badge-mono" id="dm-live-timer">
              ${s.mode === 'real' ? `⏳ Kalan: ${fmtSec(s.remainingSec)}` : `⏱️ Süre: ${fmtSec(s.elapsedSec)}`}
            </span>
            <span class="badge badge-mono">CEVAPLANAN: ${answeredCount}/${s.questions.length}</span>
            <button class="btn btn-xs btn-solid-emerald" id="dm-btn-finish">✓ Sınavı Bitir</button>
            <button class="btn btn-xs btn-danger" id="dm-btn-abort">Vazgeç</button>
          </div>
        </div>

        <div class="dm-nav-grid">
          ${s.questions.map((item, idx) => {
            const a = s.answers[idx];
            let cls = idx === s.index ? 'current ' : '';
            if (a !== null) {
              if (isStudy) cls += (a === item.correctIndex ? 'correct ' : 'wrong ');
              else cls += 'answered ';
            }
            if (s.flagged[idx]) cls += 'flagged';
            return `<button type="button" class="dm-nav-btn ${cls}" data-dm-jump="${idx}">${idx + 1}</button>`;
          }).join('')}
        </div>

        <div class="quiz-question-card">
          <div class="flex-between">
            <span class="text-muted" style="font-size: 0.78rem;">
              ${isStudy ? 'Çözümlü Mod: Şık seçildiğinde doğru cevap ve dayanak hemen gösterilir.' : 'Gerçek Sınav Modu: Yanlış doğruyu götürmez; seçili şıkka tekrar tıklayarak boş bırakabilirsiniz.'}
            </span>
            <button type="button" class="btn btn-xs ${s.flagged[s.index] ? 'btn-amber' : ''}" id="dm-btn-flag">
              ${s.flagged[s.index] ? '🚩 Bayraklı' : '🏳️ Bayrakla'}
            </button>
          </div>

          <div class="quiz-q-text" style="white-space: pre-wrap;"><strong>${s.index + 1}.</strong> ${esc(q.question)}</div>

          <div class="quiz-options">
            ${q.options.map((opt, idx) => {
              let cls = '';
              if (locked) {
                if (idx === q.correctIndex) cls = 'correct';
                else if (idx === chosen) cls = 'wrong';
              } else if (!isStudy && idx === chosen) {
                cls = 'correct';
              }
              return `
                <button type="button" class="quiz-opt-btn ${cls}" data-dm-opt="${idx}" ${locked ? 'disabled' : ''}>
                  <span class="quiz-opt-letter">${LETTERS[idx] || idx + 1}</span>
                  <span>${esc(opt)}</span>
                </button>
              `;
            }).join('')}
          </div>

          ${locked ? `
            <div class="quiz-feedback">
              <div class="flex-between mb-2">
                <strong style="color: ${chosen === q.correctIndex ? '#10b981' : '#ef4444'};">
                  ${chosen === q.correctIndex ? '✓ Doğru Cevap!' : `✗ Yanlış Cevap — Doğru Şık: ${LETTERS[q.correctIndex]}`}
                </strong>
                ${linkedArt ? `
                  <button class="btn btn-xs btn-cyan" id="dm-btn-src">
                    ${s.sourceOpen[s.index] ? '▲ Dayanağı Gizle' : '📜 Dayanak Maddesini Gör'}
                  </button>
                ` : ''}
              </div>
              <p style="font-size: 0.88rem; color: #dbe6f5;">${esc(q.explanation || '')}</p>
              ${s.sourceOpen[s.index] && linkedArt ? `
                <div class="source-drawer">
                  <strong style="color: #06b6d4; font-size: 0.85rem;">${esc(linkedArt.legislation)} · ${esc(linkedArt.title)}</strong>
                  <div style="font-size: 0.84rem; line-height: 1.65; white-space: pre-wrap; margin-top: 6px;">${esc(linkedArt.text)}</div>
                  ${linkedArt.keyNote ? `<div class="keynote-box mt-2"><span>💡</span><div><strong>Püf Noktası:</strong> ${esc(linkedArt.keyNote)}</div></div>` : ''}
                </div>
              ` : ''}
            </div>
          ` : ''}

          <div class="flex-between mt-3" style="padding-top: 12px; border-top: 1px solid #263449;">
            <button class="btn btn-sm" id="dm-prev" ${s.index === 0 ? 'disabled' : ''}>← Önceki Soru</button>
            <button class="btn btn-solid-emerald" id="dm-next">
              ${s.index + 1 < s.questions.length ? 'Sonraki Soru →' : 'Sınavı Bitir & Değerlendir'}
            </button>
          </div>
        </div>
      </div>
    `;

    document.getElementById('dm-btn-abort').onclick = () => {
      if (!window.confirm('Sınavdan çıkmak istediğinize emin misiniz? İşaretlediğiniz cevaplar kaybolacaktır.')) return;
      stopTimer();
      dm.session = null;
      dm.view = 'list';
      renderOverlay();
    };

    document.getElementById('dm-btn-finish').onclick = () => finishExam(false);

    document.getElementById('dm-btn-flag').onclick = () => {
      s.flagged[s.index] = !s.flagged[s.index];
      renderOverlay();
    };

    body.querySelectorAll('[data-dm-jump]').forEach(b => {
      b.onclick = () => {
        s.index = Number(b.dataset.dmJump);
        renderOverlay();
      };
    });

    body.querySelectorAll('[data-dm-opt]').forEach(b => {
      b.onclick = () => {
        if (locked) return;
        const picked = Number(b.dataset.dmOpt);
        if (!isStudy && s.answers[s.index] === picked) {
          s.answers[s.index] = null;
        } else {
          s.answers[s.index] = picked;
        }
        renderOverlay();
      };
    });

    const srcBtn = document.getElementById('dm-btn-src');
    if (srcBtn) {
      srcBtn.onclick = () => {
        s.sourceOpen[s.index] = !s.sourceOpen[s.index];
        renderOverlay();
      };
    }

    document.getElementById('dm-prev').onclick = () => {
      if (s.index > 0) { s.index--; renderOverlay(); }
    };
    document.getElementById('dm-next').onclick = () => {
      if (s.index + 1 < s.questions.length) { s.index++; renderOverlay(); }
      else finishExam(false);
    };
  }

  function renderResultView(body) {
    const s = dm.session;
    let correct = 0, wrong = 0, blank = 0;
    const missed = [];
    const secMap = new Map();

    s.questions.forEach((q, idx) => {
      const a = s.answers[idx];
      const sec = q.section || 'Genel';
      if (!secMap.has(sec)) secMap.set(sec, { total: 0, correct: 0, wrong: 0, blank: 0 });
      const st = secMap.get(sec);
      st.total++;

      if (a === null) { blank++; st.blank++; missed.push(q); }
      else if (a === q.correctIndex) { correct++; st.correct++; }
      else { wrong++; st.wrong++; missed.push(q); }
    });

    const score = +((correct / s.questions.length) * 100).toFixed(2);
    const passed = score >= 70;
    const flaggedCount = s.flagged.filter(Boolean).length;

    const reviewList = s.questions
      .map((q, idx) => ({ q, idx, ans: s.answers[idx], flg: s.flagged[idx] }))
      .filter(it => {
        if (s.reviewFilter === 'wrong') return it.ans !== it.q.correctIndex;
        if (s.reviewFilter === 'flagged') return it.flg;
        return true;
      });

    body.innerHTML = `
      <div class="dm-container" style="max-width: 960px;">
        <div class="quiz-question-card mb-3" style="text-align: center;">
          <span class="badge ${passed ? 'badge-updated' : 'badge-amber'} mb-2">
            ${esc(s.title)} · ${passed ? 'BARAJ GEÇİLDİ (≥70)' : 'BARAJ ALTI (<70)'}
          </span>
          <h2 style="font-size: 2.4rem; font-family: ui-monospace, Consolas, monospace; color: ${passed ? '#10b981' : (score >= 50 ? '#f59e0b' : '#ef4444')}; margin: 6px 0;">
            ${score} PUAN
          </h2>
          <p class="text-muted mb-3">
            ${s.questions.length} soruda <strong style="color:#10b981;">${correct} Doğru</strong> ·
            <strong style="color:#ef4444;">${wrong} Yanlış</strong> ·
            <strong>${blank} Boş</strong> ·
            Süre: <span class="text-mono">${fmtSec(s.elapsedSec)}</span>
          </p>

          <table class="dm-sec-table">
            <thead>
              <tr>
                <th>Konu / Mevzuat Grubu</th>
                <th>Soru</th>
                <th>Doğru</th>
                <th>Yanlış</th>
                <th>Boş</th>
                <th>Başarı</th>
              </tr>
            </thead>
            <tbody>
              ${Array.from(secMap.entries()).map(([sec, st]) => {
                const pct = Math.round((st.correct / st.total) * 100);
                return `
                  <tr>
                    <td><strong>${esc(sec)}</strong></td>
                    <td>${st.total}</td>
                    <td style="color:#10b981;">${st.correct}</td>
                    <td style="color:#ef4444;">${st.wrong}</td>
                    <td>${st.blank}</td>
                    <td><strong style="color:${pct >= 70 ? '#10b981' : (pct >= 50 ? '#f59e0b' : '#ef4444')};">%${pct}</strong></td>
                  </tr>
                `;
              }).join('')}
            </tbody>
          </table>

          <div class="flex-row mt-3" style="justify-content: center;">
            ${missed.length > 0 ? `<button class="btn btn-amber" id="dm-retry-missed">🔁 Yanlış & Boşlardan Tekrar Başlat (${missed.length})</button>` : ''}
            <button class="btn btn-solid-emerald" id="dm-back-list">Deneme Kütüphanesine Dön</button>
          </div>
        </div>

        <div class="flex-between mb-3">
          <strong>📋 Soru Bazlı Karne & Dayanak İncelemesi</strong>
          <div class="sub-tabs">
            <button class="sub-tab ${s.reviewFilter === 'all' ? 'active' : ''}" data-rf="all">Tümü (${s.questions.length})</button>
            <button class="sub-tab ${s.reviewFilter === 'wrong' ? 'active' : ''}" data-rf="wrong">Yanlış & Boş (${missed.length})</button>
            <button class="sub-tab ${s.reviewFilter === 'flagged' ? 'active' : ''}" data-rf="flagged">🚩 Bayraklı (${flaggedCount})</button>
          </div>
        </div>

        ${reviewList.map(({ q, idx, ans, flg }) => {
          const isRight = ans === q.correctIndex;
          const linkedArt = findArticleByCode(q.articleCode);
          return `
            <div class="review-card ${isRight ? 'is-correct' : 'is-wrong'}">
              <div class="flex-between mb-2">
                <div class="flex-row">
                  <span class="badge badge-mono">SORU ${idx + 1}</span>
                  <span class="badge badge-cat">${esc(q.section || 'Genel')}</span>
                  <span class="badge ${isRight ? 'badge-updated' : 'badge-danger'}">${ans === null ? 'BOŞ' : (isRight ? '✓ DOĞRU' : '✗ YANLIŞ')}</span>
                  ${flg ? '<span class="badge badge-amber">🚩 Bayraklı</span>' : ''}
                </div>
                ${linkedArt ? `<button class="btn btn-xs btn-cyan" data-rsrc="${idx}">${s.sourceOpen[idx] ? '▲ Dayanağı Gizle' : '📜 Dayanak Maddesini Gör'}</button>` : ''}
              </div>
              <div style="font-weight: 700; font-size: 0.92rem; white-space: pre-wrap; margin-bottom: 8px;">${esc(q.question)}</div>
              <div style="font-size: 0.85rem; color: #dbe6f5;">
                <div><strong>Sizin Cevabınız:</strong> ${ans === null ? '<span class="text-muted">Boş bırakıldı</span>' : `${LETTERS[ans]}) ${esc(q.options[ans])}`}</div>
                ${!isRight ? `<div style="color:#10b981; margin-top:2px;"><strong>Doğru Cevap:</strong> ${LETTERS[q.correctIndex]}) ${esc(q.options[q.correctIndex])}</div>` : ''}
                <div class="text-muted" style="margin-top:5px;">${esc(q.explanation || '')}</div>
              </div>
              ${s.sourceOpen[idx] && linkedArt ? `
                <div class="source-drawer">
                  <strong style="color:#06b6d4; font-size:0.84rem;">${esc(linkedArt.legislation)} · ${esc(linkedArt.title)}</strong>
                  <div style="font-size:0.84rem; line-height:1.6; white-space:pre-wrap; margin-top:6px;">${esc(linkedArt.text)}</div>
                  ${linkedArt.keyNote ? `<div class="keynote-box mt-2"><span>💡</span><div><strong>Püf Noktası:</strong> ${esc(linkedArt.keyNote)}</div></div>` : ''}
                </div>
              ` : ''}
            </div>
          `;
        }).join('')}
      </div>
    `;

    document.getElementById('dm-back-list').onclick = () => {
      dm.session = null;
      dm.view = 'list';
      renderOverlay();
    };

    const retryBtn = document.getElementById('dm-retry-missed');
    if (retryBtn) {
      retryBtn.onclick = () => {
        startExam({
          id: null,
          isSavedExam: false,
          title: `${s.title} — Yanlış & Boş Tekrarı`,
          durationMin: Math.max(5, Math.round(missed.length * 1.5)),
          questions: missed.map((q, i) => ({ ...q, no: i + 1 }))
        }, 'study');
      };
    }

    body.querySelectorAll('[data-rf]').forEach(b => {
      b.onclick = () => { s.reviewFilter = b.dataset.rf; renderOverlay(); };
    });

    body.querySelectorAll('[data-rsrc]').forEach(b => {
      b.onclick = () => {
        const i = Number(b.dataset.rsrc);
        s.sourceOpen[i] = !s.sourceOpen[i];
        renderOverlay();
      };
    });
  }

  function renderOverlay() {
    const body = document.getElementById('dm-body');
    if (!body) return;
    if (dm.view === 'quiz' && dm.session) renderQuizView(body);
    else if (dm.view === 'result' && dm.session) renderResultView(body);
    else renderListView(body);
  }

  function openOverlay() {
    const ov = document.getElementById('dm-overlay');
    if (!ov) return;
    ov.classList.add('open');
    renderOverlay();
  }

  function closeOverlay() {
    if (dm.view === 'quiz' && dm.session) {
      if (!window.confirm('Aktif sınavınız devam ediyor. Kokpite dönmek istediğinize emin misiniz?')) return;
      stopTimer();
      dm.session = null;
      dm.view = 'list';
    }
    const ov = document.getElementById('dm-overlay');
    if (ov) ov.classList.remove('open');
  }

  function mount() {
    injectStyles();

    const headerGroup = document.querySelector('.header-status-group');
    if (headerGroup && !document.getElementById('dm-header-btn')) {
      const btn = document.createElement('button');
      btn.id = 'dm-header-btn';
      btn.className = 'btn btn-emerald btn-sm';
      btn.title = '80 Soruluk Gazi Formatı Deneme Sınavları';
      btn.onclick = openOverlay;
      headerGroup.appendChild(btn);
      updateHeaderBadge();
    }

    if (!document.getElementById('dm-overlay')) {
      const ov = document.createElement('div');
      ov.id = 'dm-overlay';
      ov.className = 'dm-overlay';
      ov.innerHTML = `
        <div class="dm-topbar">
          <div class="flex-row">
            <strong style="font-size: 1.05rem; color: #10b981; letter-spacing: 0.04em;">🎓 DENEME MERKEZİ // GAZİ ÜNİVERSİTESİ 80 SORU SİMÜLATÖRÜ</strong>
            <span class="badge badge-mono">5 ŞIKLI (A–E) · 120 DK · 100 PUAN</span>
          </div>
          <button class="btn btn-sm" id="dm-close-btn">✕ Kokpite Dön</button>
        </div>
        <div class="dm-body" id="dm-body"></div>
      `;
      document.body.appendChild(ov);
      document.getElementById('dm-close-btn').onclick = closeOverlay;
    }

    document.addEventListener('keydown', (e) => {
      const ov = document.getElementById('dm-overlay');
      if (!ov || !ov.classList.contains('open')) return;
      const tag = (e.target && e.target.tagName) || '';
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
      if (e.key === 'Escape') {
        closeOverlay();
      } else if (dm.view === 'quiz' && dm.session) {
        if (e.key === 'ArrowRight' && dm.session.index + 1 < dm.session.questions.length) {
          dm.session.index++;
          renderOverlay();
        } else if (e.key === 'ArrowLeft' && dm.session.index > 0) {
          dm.session.index--;
          renderOverlay();
        }
      }
    });
  }

  if (document.readyState === 'loading') {
    window.addEventListener('DOMContentLoaded', mount);
  } else {
    mount();
  }
})();