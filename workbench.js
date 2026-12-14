// Shop Workbench Minigame: Assemble a 3-Outlet Grounded Power Strip & Extension Cord from scratch!
// Features:
// - Hold-to-Unscrew / Hold-to-Tighten spinning brass screws with progress ring & sound
// - Pliers (Pense) cable stripping exposing Brown (L), Yellow-Green (PE), Blue (N) shiny copper ends
// - Live Mouse-Drag Color-to-Color SVG wire pulling animation into matching terminals
// - Multimeter continuity & grounding test
const WorkbenchGame = (() => {
  let state = null;
  let onCompleteCb = null;
  let onAbortCb = null;

  // Active hold-screw animation state
  let screwHold = null;
  // Active drag-wire state
  let wireDrag = null;

  const WIRE_COLORS = {
    L:  { label: 'Faz (L)',  colorName: 'Kahverengi', stroke: '#92400e', cls: 'c-brown', dot: 'brown' },
    PE: { label: '⏚ Toprak', colorName: 'Sarı-Yeşil', stroke: '#eab308', cls: 'c-earth', dot: 'earth' },
    N:  { label: 'Nötr (N)', colorName: 'Mavi',       stroke: '#2563eb', cls: 'c-blue',  dot: 'blue' }
  };

  function init() {
    document.getElementById('btn-abort-wb').addEventListener('click', () => {
      stopScrewHold();
      wireDrag = null;
      if (onAbortCb) onAbortCb();
      close();
    });

    document.getElementById('btn-finish-wb').addEventListener('click', () => {
      if (!state || !isDone()) return;
      const cb = onCompleteCb;
      close();
      if (cb) cb();
    });

    window.addEventListener('pointermove', onGlobalPointerMove);
    window.addEventListener('pointerup', onGlobalPointerUp);
  }

  function start(customer, onComplete, onAbort) {
    onCompleteCb = onComplete;
    onAbortCb = onAbort;
    stopScrewHold();
    wireDrag = null;

    state = {
      customer,
      tool: 'screwdriver',
      stripOpen: false,
      stripClosedAfter: false,
      plugOpen: false,
      plugClosedAfter: false,
      leftStripped: false,
      rightStripped: false,
      stripWired: { L: false, PE: false, N: false },
      plugWired: { L: false, PE: false, N: false },
      tested: false
    };

    document.getElementById('wb-title').textContent =
      `🔌 Dükkan Tezgahı — ${customer.lengthM}m Topraklı 3'lü Prizli Uzatma Kablosu`;
    document.getElementById('wb-subtitle').textContent =
      `${customer.name}: "${customer.text}" (Ücret: ₺${customer.pay})`;

    hideAlert();
    render();
    document.getElementById('modal-workbench').classList.remove('hidden');
  }

  function close() {
    stopScrewHold();
    wireDrag = null;
    document.getElementById('modal-workbench').classList.add('hidden');
    state = null;
  }

  function showAlert(msg) {
    const el = document.getElementById('wb-alert');
    el.textContent = msg;
    el.classList.remove('hidden');
  }

  function hideAlert() {
    document.getElementById('wb-alert').classList.add('hidden');
  }

  function allStripWired() {
    return state.stripWired.L && state.stripWired.PE && state.stripWired.N;
  }

  function allPlugWired() {
    return state.plugWired.L && state.plugWired.PE && state.plugWired.N;
  }

  function isDone() {
    return state && state.stripClosedAfter && state.plugClosedAfter && state.tested;
  }

  function updateCoach() {
    const t = document.getElementById('wb-edu-title');
    const d = document.getElementById('wb-edu-desc');

    if (!state.stripOpen || !state.plugOpen) {
      t.textContent = 'Adım 1 — Vidaları Basılı Tutarak Sök (Tornavida):';
      d.textContent = 'Tornavida (🪛) seçiliyken 3\'lü priz ve erkek fiş üzerindeki sarı vidaya BASILI TUT; vida dönerek gevşesin ve kapaklar açılsın!';
    } else if (!state.leftStripped || !state.rightStripped) {
      t.textContent = 'Adım 2 — 3x1.5 NYM Kablo Uçlarını Soy (Pense):';
      d.textContent = 'Pense (✂️) seçip ortadaki kablonun SOL ve SAĞ uçlarına tıkla; Kahverengi (Faz), Sarı-Yeşil (Toprak) ve Mavi (Nötr) parlak bakır uçlar açılsın.';
    } else if (!allStripWired() || !allPlugWired()) {
      t.textContent = 'Adım 3 — Kabloları Rengi Rengine Sürükleyip Bağla (El):';
      d.textContent = 'El (✋) aracını seç; her renkli bakır kablo ucunu MOUSE İLE ÇEKİP aynı renkteki klemense bırak (Kahverengi → L, Sarı-Yeşil → ⏚ Toprak, Mavi → N)!';
    } else if (!state.stripClosedAfter || !state.plugClosedAfter) {
      t.textContent = 'Adım 4 — Vidaları Basılı Tutarak Sık & Kapat (Tornavida):';
      d.textContent = 'Tüm renkler doğru bağlandı! Tornavida (🪛) seçip 3\'lü priz ve fiş vidalarına BASILI TUTARAK kapakları sıkıca vidala.';
    } else if (!state.tested) {
      t.textContent = 'Adım 5 — Multimetre ile Süreklilik & Topraklama Testi:';
      d.textContent = 'Multimetre (📟) seçip 3\'lü prize tıkla; kısa devre olmadığını ve topraklamanın sağlam olduğunu doğrula!';
    } else {
      t.textContent = 'Usta İşi Uzatma Kablosu Hazır! 🔌✅';
      d.textContent = 'Vidalar sıkıldı, renkler eksiksiz bağlandı ve testten geçti. Müşteriye teslim edebilirsin!';
    }
  }

  // ===== HOLD-TO-UNSCREW / HOLD-TO-TIGHTEN ANIMATION =====
  function stopScrewHold() {
    if (screwHold && screwHold.raf) cancelAnimationFrame(screwHold.raf);
    screwHold = null;
  }

  function startScrewHold(target, screwEl, ringEl, direction, onFinish) {
    if (state.tool !== 'screwdriver') {
      showAlert('Vidayı sökmek veya sıkmak için Tornavida (🪛) aracını seçip vidaya BASILI TUT!');
      return;
    }
    hideAlert();
    stopScrewHold();

    const duration = 850; // ms
    const startTime = performance.now();
    let lastSound = 0;

    screwHold = { target, raf: null };

    const step = (now) => {
      if (!screwHold) return;
      const elapsed = now - startTime;
      const pct = Math.min(1, elapsed / duration);
      const deg = (direction === 'loosen' ? -1 : 1) * pct * 540;
      const scale = direction === 'loosen' ? (1 + pct * 0.22) : (1.22 - pct * 0.22);

      screwEl.style.transform = `rotate(${deg}deg) scale(${scale})`;
      const circumference = 2 * Math.PI * 16;
      ringEl.style.strokeDashoffset = `${circumference * (1 - pct)}`;

      if (now - lastSound > 170) {
        SFX.screw();
        lastSound = now;
      }

      if (pct >= 1) {
        stopScrewHold();
        onFinish();
      } else {
        screwHold.raf = requestAnimationFrame(step);
      }
    };

    screwHold.raf = requestAnimationFrame(step);
  }

  function createHoldScrewWidget(id, labelText, direction, onDone) {
    const wrap = document.createElement('div');
    wrap.className = 'hold-screw-wrap';
    wrap.innerHTML = `
      <div class="hold-screw-box" title="Tornavida ile basılı tut">
        <svg class="screw-ring-svg" width="42" height="42" viewBox="0 0 42 42">
          <circle class="screw-ring-bg" cx="21" cy="21" r="16"></circle>
          <circle class="screw-ring-fg" cx="21" cy="21" r="16"></circle>
        </svg>
        <div class="hold-screw-head"></div>
      </div>
      <span class="hold-screw-lbl">${labelText}</span>
    `;
    const box = wrap.querySelector('.hold-screw-box');
    const head = wrap.querySelector('.hold-screw-head');
    const ring = wrap.querySelector('.screw-ring-fg');

    box.addEventListener('pointerdown', (e) => {
      e.stopPropagation();
      e.preventDefault();
      startScrewHold(id, head, ring, direction, onDone);
    });
    box.addEventListener('pointerup', () => {
      if (screwHold && screwHold.target === id) {
        stopScrewHold();
        head.style.transform = '';
        ring.style.strokeDashoffset = `${2 * Math.PI * 16}`;
      }
    });
    box.addEventListener('pointerleave', () => {
      if (screwHold && screwHold.target === id) {
        stopScrewHold();
        head.style.transform = '';
        ring.style.strokeDashoffset = `${2 * Math.PI * 16}`;
      }
    });

    return wrap;
  }

  // ===== LIVE MOUSE-DRAG COLOR-TO-COLOR WIRE PULLING =====
  function onGlobalPointerMove(e) {
    if (!wireDrag || !state) return;
    const svg = document.getElementById('wb-wire-svg');
    if (!svg) return;
    const rect = svg.getBoundingClientRect();
    wireDrag.curX = e.clientX - rect.left;
    wireDrag.curY = e.clientY - rect.top;
    drawSvgWires();
  }

  function onGlobalPointerUp(e) {
    if (screwHold) {
      stopScrewHold();
      render();
    }
    if (!wireDrag || !state) return;

    const drag = wireDrag;
    wireDrag = null;

    // Check if dropped on a terminal post
    const el = document.elementFromPoint(e.clientX, e.clientY);
    const termEl = el ? el.closest('.term-post') : null;

    if (termEl) {
      const targetSide = termEl.dataset.side; // 'left' (strip) or 'right' (plug)
      const targetKey = termEl.dataset.key;   // 'L' | 'PE' | 'N'

      if (targetSide !== drag.side) {
        showAlert('Bu taraftaki kabloyu kendi tarafındaki gövdeye bağlamalısın!');
        SFX.bad();
      } else if (targetKey !== drag.wireKey) {
        const w = WIRE_COLORS[drag.wireKey];
        const t = WIRE_COLORS[targetKey];
        showAlert(`⚠️ Renkler uyuşmuyor! ${w.colorName} (${w.label}) kablosunu ${t.colorName} (${t.label}) klemensine bağlayamazsın!`);
        SFX.bad();
      } else {
        if (targetSide === 'left') state.stripWired[targetKey] = true;
        else state.plugWired[targetKey] = true;
        SFX.wire();
        hideAlert();
      }
    }

    render();
  }

  function drawSvgWires() {
    const svg = document.getElementById('wb-wire-svg');
    if (!svg || !state) return;
    const rect = svg.getBoundingClientRect();
    svg.innerHTML = '';

    const drawCurve = (x1, y1, x2, y2, color, isEarth) => {
      const cx = (x1 + x2) / 2;
      const d = `M ${x1} ${y1} C ${cx} ${y1}, ${cx} ${y2}, ${x2} ${y2}`;

      const path = document.createElementNS('http://www.w3.org/2000/svg', 'path');
      path.setAttribute('d', d);
      path.setAttribute('fill', 'none');
      path.setAttribute('stroke', color);
      path.setAttribute('stroke-width', '5');
      path.setAttribute('stroke-linecap', 'round');
      svg.appendChild(path);

      if (isEarth) {
        const stripe = document.createElementNS('http://www.w3.org/2000/svg', 'path');
        stripe.setAttribute('d', d);
        stripe.setAttribute('fill', 'none');
        stripe.setAttribute('stroke', '#16a34a');
        stripe.setAttribute('stroke-width', '5');
        stripe.setAttribute('stroke-dasharray', '6 6');
        stripe.setAttribute('stroke-linecap', 'round');
        svg.appendChild(stripe);
      }

      // Shiny copper tip dot at end
      const tip = document.createElementNS('http://www.w3.org/2000/svg', 'circle');
      tip.setAttribute('cx', x2);
      tip.setAttribute('cy', y2);
      tip.setAttribute('r', '4');
      tip.setAttribute('fill', '#fbbf24');
      tip.setAttribute('stroke', '#fef08a');
      tip.setAttribute('stroke-width', '1.5');
      svg.appendChild(tip);
    };

    // Draw already connected wires while covers are open
    ['left', 'right'].forEach(side => {
      const isOpen = side === 'left' ? (state.stripOpen && !state.stripClosedAfter) : (state.plugOpen && !state.plugClosedAfter);
      if (!isOpen) return;
      const wiredMap = side === 'left' ? state.stripWired : state.plugWired;
      ['L', 'PE', 'N'].forEach(key => {
        if (!wiredMap[key]) return;
        const srcEl = document.querySelector(`.drag-wire-handle[data-side="${side}"][data-key="${key}"]`);
        const dstEl = document.querySelector(`.term-post[data-side="${side}"][data-key="${key}"] .term-dot`);
        if (!srcEl || !dstEl) return;
        const r1 = srcEl.getBoundingClientRect();
        const r2 = dstEl.getBoundingClientRect();
        drawCurve(
          r1.left + r1.width / 2 - rect.left,
          r1.top + r1.height / 2 - rect.top,
          r2.left + r2.width / 2 - rect.left,
          r2.top + r2.height / 2 - rect.top,
          WIRE_COLORS[key].stroke,
          key === 'PE'
        );
      });
    });

    // Draw currently dragged wire following mouse cursor!
    if (wireDrag) {
      drawCurve(
        wireDrag.startX,
        wireDrag.startY,
        wireDrag.curX,
        wireDrag.curY,
        WIRE_COLORS[wireDrag.wireKey].stroke,
        wireDrag.wireKey === 'PE'
      );
    }
  }

  function renderDock() {
    const dock = document.getElementById('wb-dock');
    dock.innerHTML = '';
    const tools = [
      { id: 'screwdriver', icon: '🪛', name: 'Tornavida',  desc: 'Vidaya basılı tut' },
      { id: 'pliers',      icon: '✂️', name: 'Pense',      desc: '3x1.5 kablo ucunu soy' },
      { id: 'hand',        icon: '✋', name: 'El',         desc: 'Kabloyu rengine sürükle' },
      { id: 'multimeter',  icon: '📟', name: 'Multimetre', desc: 'Kısa devre & toprak testi' }
    ];
    tools.forEach(t => {
      const btn = document.createElement('button');
      btn.className = 'tool-btn' + (state.tool === t.id ? ' active' : '');
      btn.innerHTML = `
        <span class="tool-icon">${t.icon}</span>
        <span class="tool-name">${t.name}</span>
        <span class="tool-desc">${t.desc}</span>
      `;
      btn.addEventListener('click', () => {
        state.tool = t.id;
        SFX.click();
        render();
      });
      dock.appendChild(btn);
    });
  }

  function renderTerminals(targetObj, side) {
    const block = document.createElement('div');
    block.className = 'terminal-block';
    ['L', 'PE', 'N'].forEach(key => {
      const w = WIRE_COLORS[key];
      const wired = targetObj[key];
      const post = document.createElement('div');
      post.className = 'term-post' + (wired ? ' wired' : '');
      post.dataset.side = side;
      post.dataset.key = key;
      post.innerHTML = `
        <div class="term-dot ${w.dot}"></div>
        <span>${w.label}</span>
        <span style="font-size:9px; color:${wired ? '#34d399' : '#94a3b8'};">${wired ? 'Bağlı ✓' : w.colorName}</span>
      `;
      block.appendChild(post);
    });
    return block;
  }

  function renderCableEnd(side) {
    const isLeft = side === 'left';
    const stripped = isLeft ? state.leftStripped : state.rightStripped;
    const wiredMap = isLeft ? state.stripWired : state.plugWired;
    const allWired = isLeft ? allStripWired() : allPlugWired();

    const end = document.createElement('div');
    end.className = 'nym-end' + (stripped ? ' stripped' : '') + (allWired ? ' connected' : '');

    if (!stripped) {
      end.innerHTML = `<div style="font-size:9px; font-weight:800; color:#fdba74; text-align:center;">${isLeft ? 'SOL UÇ' : 'SAĞ UÇ'}<br>Pense (✂️) ile soy</div>`;
      end.addEventListener('click', () => {
        if (state.tool !== 'pliers') {
          showAlert('Kablo ucunu soyup renkli bakır telleri çıkarmak için Pense (✂️) seç!');
          return;
        }
        if (isLeft) state.leftStripped = true;
        else state.rightStripped = true;
        SFX.screw();
        hideAlert();
        render();
      });
    } else {
      ['L', 'PE', 'N'].forEach(key => {
        const w = WIRE_COLORS[key];
        const isWired = wiredMap[key];
        const row = document.createElement('div');
        row.className = 'nym-core-row drag-wire-handle' + (isWired ? ' is-wired' : '');
        row.dataset.side = side;
        row.dataset.key = key;
        row.title = isWired
          ? `${w.colorName} bağlı ✓`
          : `El (✋) ile tutup ${w.colorName} (${w.label}) klemensine sürükle!`;

        row.innerHTML = isLeft
          ? `<div class="core-copper"></div><div class="core-insul ${w.cls}"></div>`
          : `<div class="core-insul ${w.cls}"></div><div class="core-copper"></div>`;

        row.addEventListener('pointerdown', (e) => {
          if (isWired) return;
          e.stopPropagation();
          e.preventDefault();
          const targetOpen = isLeft ? (state.stripOpen && !state.stripClosedAfter) : (state.plugOpen && !state.plugClosedAfter);
          if (!targetOpen) {
            showAlert('Önce tornavidayı basılı tutarak gövdenin kapağını aç!');
            return;
          }
          if (state.tool !== 'hand') {
            showAlert('Kabloyu tutup rengi rengine çekmek için El (✋) aracını seç!');
            return;
          }
          hideAlert();
          const svg = document.getElementById('wb-wire-svg');
          const rect = svg.getBoundingClientRect();
          const r = row.getBoundingClientRect();
          wireDrag = {
            side,
            wireKey: key,
            startX: r.left + r.width / 2 - rect.left,
            startY: r.top + r.height / 2 - rect.top,
            curX: e.clientX - rect.left,
            curY: e.clientY - rect.top
          };
          SFX.click();
          drawSvgWires();
        });

        end.appendChild(row);
      });
    }

    return end;
  }

  function render() {
    if (!state) return;
    const ws = document.getElementById('wb-workspace');
    ws.innerHTML = '';

    const stage = document.createElement('div');
    stage.className = 'workbench-stage';
    stage.style.position = 'relative';

    // SVG Overlay for live dragged & connected colored wires
    const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    svg.id = 'wb-wire-svg';
    svg.classList.add('wire-drag-svg');
    stage.appendChild(svg);

    // LEFT: 3'LÜ PRİZ
    const leftCard = document.createElement('div');
    leftCard.className = 'wb-part-card';
    leftCard.innerHTML = `<div class="wb-part-title">1. Topraklı 3'lü Priz Gövdesi</div>`;

    const stripShell = document.createElement('div');
    stripShell.className = 'powerstrip-shell' + (state.stripOpen && !state.stripClosedAfter ? ' opened' : '');

    if (!state.stripOpen) {
      stripShell.innerHTML = `
        <div class="outlet-row">
          <div class="outlet-hole"><span class="outlet-pin"></span><span class="outlet-pin"></span></div>
          <div class="outlet-hole"><span class="outlet-pin"></span><span class="outlet-pin"></span></div>
          <div class="outlet-hole"><span class="outlet-pin"></span><span class="outlet-pin"></span></div>
        </div>
      `;
      stripShell.appendChild(createHoldScrewWidget('strip-open', 'Basılı Tut & Sök (🪛)', 'loosen', () => {
        state.stripOpen = true;
        SFX.lidOpen();
        render();
      }));
    } else if (!state.stripClosedAfter) {
      stripShell.innerHTML = `<div style="font-size:10px; font-weight:800; color:#93c5fd;">3'LÜ PRİZ İÇ KLEMENSİ</div>`;
      stripShell.appendChild(renderTerminals(state.stripWired, 'left'));
      if (allStripWired()) {
        stripShell.appendChild(createHoldScrewWidget('strip-close', 'Basılı Tut & Sık (🪛)', 'tighten', () => {
          state.stripClosedAfter = true;
          SFX.install();
          render();
        }));
      }
    } else {
      stripShell.innerHTML = `
        <div class="outlet-row">
          <div class="outlet-hole"><span class="outlet-pin"></span><span class="outlet-pin"></span></div>
          <div class="outlet-hole"><span class="outlet-pin"></span><span class="outlet-pin"></span></div>
          <div class="outlet-hole"><span class="outlet-pin"></span><span class="outlet-pin"></span></div>
        </div>
        <div style="font-size:10px; font-weight:800; color:${state.tested ? '#059669' : '#0284c7'};">
          ${state.tested ? '✅ 220V & TOPRAKLAMA OK' : 'Vidalandı — Multimetre (📟) ile Test Et'}
        </div>
      `;
      stripShell.addEventListener('click', () => {
        if (state.tool === 'multimeter') {
          if (!state.plugClosedAfter) {
            showAlert('Testten önce sağdaki fişin de kapağını vidalayıp kapat!');
            return;
          }
          state.tested = true;
          SFX.beepOk();
          hideAlert();
          render();
        }
      });
    }

    leftCard.appendChild(stripShell);
    stage.appendChild(leftCard);

    // CENTER: 3x1.5 NYM CABLE
    const mid = document.createElement('div');
    mid.className = 'nym-cable-center';
    mid.innerHTML = `<div class="wb-part-title">2. 3x1.5 NYM Kablo (${state.customer.lengthM}m)</div>`;

    const cableVis = document.createElement('div');
    cableVis.className = 'nym-cable-visual';
    cableVis.appendChild(renderCableEnd('left'));
    const jacket = document.createElement('div');
    jacket.className = 'nym-main-jacket';
    jacket.textContent = '3x1.5 NYM';
    cableVis.appendChild(jacket);
    cableVis.appendChild(renderCableEnd('right'));
    mid.appendChild(cableVis);

    const legend = document.createElement('div');
    legend.style.cssText = 'font-size:10px; color:#cbd5e1; text-align:center;';
    legend.innerHTML = '🟤 Kahve → L &nbsp;|&nbsp; 🟡🟢 Sarı-Yeşil → ⏚ &nbsp;|&nbsp; 🔵 Mavi → N';
    mid.appendChild(legend);
    stage.appendChild(mid);

    // RIGHT: SCHUKO PLUG
    const rightCard = document.createElement('div');
    rightCard.className = 'wb-part-card';
    rightCard.innerHTML = `<div class="wb-part-title">3. Topraklı Erkek Fiş</div>`;

    const plugShell = document.createElement('div');
    plugShell.className = 'plug-shell' + (state.plugOpen && !state.plugClosedAfter ? ' opened' : '');

    if (!state.plugOpen) {
      plugShell.innerHTML = `<div class="plug-prongs"><div class="plug-prong"></div><div class="plug-prong"></div></div>`;
      plugShell.appendChild(createHoldScrewWidget('plug-open', 'Basılı Tut & Sök (🪛)', 'loosen', () => {
        state.plugOpen = true;
        SFX.lidOpen();
        render();
      }));
    } else if (!state.plugClosedAfter) {
      plugShell.innerHTML = `<div style="font-size:10px; font-weight:800; color:#93c5fd;">FİŞ İÇ KLEMENSİ</div>`;
      plugShell.appendChild(renderTerminals(state.plugWired, 'right'));
      if (allPlugWired()) {
        plugShell.appendChild(createHoldScrewWidget('plug-close', 'Basılı Tut & Sık (🪛)', 'tighten', () => {
          state.plugClosedAfter = true;
          SFX.install();
          render();
        }));
      }
    } else {
      plugShell.innerHTML = `
        <div class="plug-prongs"><div class="plug-prong"></div><div class="plug-prong"></div></div>
        <div style="font-size:10px; font-weight:800; color:${state.tested ? '#059669' : '#0284c7'};">
          ${state.tested ? '✅ Fiş Test Edildi' : 'Vidalandı ✓'}
        </div>
      `;
    }

    rightCard.appendChild(plugShell);
    stage.appendChild(rightCard);

    ws.appendChild(stage);
    renderDock();
    updateCoach();
    document.getElementById('btn-finish-wb').disabled = !isDone();

    requestAnimationFrame(drawSvgWires);
  }

  return { init, start, close };
})();
