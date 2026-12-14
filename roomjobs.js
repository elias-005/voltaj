// Extra Home Repair Minigames:
// 1. Bulb Replacement (Ampul Değiştirme) — Realistic E27 LED bulb
// 2. Drywall Cove LED Strip Installation (Alçıpan İçine LED Döşeme) —
//    Realistic Mouse-Drag LED Strip Unrolling + SMPS 12V Trafo +
//    Pliers Stripping + Live Mouse-Drag Color-to-Color Wire Pulling!
const RoomJobs = (() => {
  let state = null;
  let onCompleteCb = null;
  let onAbortCb = null;
  let getInventory = null;
  let consumePart = null;

  let ledWireDrag = null;

  const LED_WIRES = {
    acL:   { side: 'left',  label: '220V L', colorName: 'Kırmızı (Faz)', stroke: '#ef4444', dot: 'red' },
    acN:   { side: 'left',  label: '220V N', colorName: 'Mavi (Nötr)',   stroke: '#3b82f6', dot: 'blue' },
    dcPos: { side: 'right', label: '+12V',   colorName: 'Kırmızı (+)',   stroke: '#ef4444', dot: 'red' },
    dcNeg: { side: 'right', label: '-12V',   colorName: 'Siyah (-)',     stroke: '#1e293b', dot: 'black' }
  };

  function init({ inventoryGetter, partConsumer }) {
    getInventory = inventoryGetter;
    consumePart = partConsumer;

    document.getElementById('btn-abort-roomjob').addEventListener('click', () => {
      ledWireDrag = null;
      if (onAbortCb) onAbortCb();
      close();
    });

    document.getElementById('btn-finish-roomjob').addEventListener('click', () => {
      if (!state || !isDone()) return;
      const res = { usedBlackMarket: false, shocks: state.shocks };
      const cb = onCompleteCb;
      close();
      if (cb) cb(res);
    });

    window.addEventListener('pointermove', onLedWireMove);
    window.addEventListener('pointerup', onLedWireUp);
  }

  function start(job, onComplete, onAbort) {
    onCompleteCb = onComplete;
    onAbortCb = onAbort;
    ledWireDrag = null;

    if (job.type === 'bulb') {
      state = {
        type: 'bulb',
        job,
        tool: 'hand',
        switchOn: true,
        bulbState: 'burnt',
        shocks: 0
      };
      document.getElementById('roomjob-title').textContent = `💡 Ampul Değiştirme — ${job.house.name}`;
    } else {
      state = {
        type: 'led',
        job,
        tool: 'ledkit',
        switchOn: false,
        trafoMounted: false,
        leftStripped: false,
        rightStripped: false,
        wired: { acL: false, acN: false, dcPos: false, dcNeg: false },
        coves: { top: 0, right: 0, bottom: 0, left: 0 },
        draggingKey: null,
        shocks: 0
      };
      document.getElementById('roomjob-title').textContent = `✨ Alçıpan İçine LED Döşeme — ${job.house.name}`;
    }

    document.getElementById('roomjob-subtitle').textContent = `${job.house.npc}: "${job.dialogue}"`;
    hideAlert();
    render();
    document.getElementById('modal-roomjob').classList.remove('hidden');
  }

  function close() {
    ledWireDrag = null;
    document.getElementById('modal-roomjob').classList.add('hidden');
    state = null;
  }

  function showAlert(msg) {
    const el = document.getElementById('roomjob-alert');
    el.textContent = msg;
    el.classList.remove('hidden');
  }

  function hideAlert() {
    document.getElementById('roomjob-alert').classList.add('hidden');
  }

  function shock(msg) {
    state.shocks += 1;
    SFX.shock();
    showAlert(msg);
  }

  function allCovesDone() {
    return Object.values(state.coves).every(v => v >= 100);
  }

  function allLedWired() {
    return state.wired.acL && state.wired.acN && state.wired.dcPos && state.wired.dcNeg;
  }

  function isDone() {
    if (!state) return false;
    if (state.type === 'bulb') {
      return state.bulbState === 'new' && state.switchOn;
    }
    if (state.type === 'led') {
      return state.trafoMounted && allLedWired() && allCovesDone() && state.switchOn;
    }
    return false;
  }

  function updateCoach() {
    const t = document.getElementById('roomjob-edu-title');
    const d = document.getElementById('roomjob-edu-desc');

    if (state.type === 'bulb') {
      if (state.bulbState === 'burnt' && state.switchOn) {
        t.textContent = 'Adım 1 — Güvenlik:';
        d.textContent = 'Ampul değiştirirken duy içinde 220V faz olabilir! Önce El (✋) ile duvar anahtarını KAPALI (O) konuma getir.';
      } else if (state.bulbState === 'burnt') {
        t.textContent = 'Adım 2 — Patlak Ampulü Çıkar:';
        d.textContent = 'Anahtar kapalı, artık güvendesin. El (✋) ile patlak ampule tıklayıp saat yönünün tersine çevirerek sök.';
      } else if (state.bulbState === 'empty') {
        t.textContent = 'Adım 3 — Yeni E27 LED Ampul Tak:';
        d.textContent = 'Alttan "E27 LED Ampul 12W (💡)" seçip boş E27 duya tıkla.';
      } else if (!state.switchOn) {
        t.textContent = 'Adım 4 — Test Et:';
        d.textContent = 'El (✋) aracını seçip duvar anahtarını AÇIK (I) yap ve aydınlatmayı kontrol et.';
      } else {
        t.textContent = 'Harika! 💡';
        d.textContent = 'Oda pırıl pırıl aydınlandı. İşi tamamlayıp faturanı kesebilirsin!';
      }
      return;
    }

    if (!state.trafoMounted) {
      t.textContent = 'Adım 1 — 12V DC Metal SMPS Trafoyu Yerleştir:';
      d.textContent = 'Şerit LED\'ler 12V DC ile çalışır! Alttan "LED + 12V Trafo Seti (✨)" seçip ortadaki trafo yuvasına tıkla.';
    } else if (!state.leftStripped || !state.rightStripped) {
      t.textContent = 'Adım 2 — Kablo Uçlarını Soy (Pense):';
      d.textContent = 'Pense (✂️) aracını seçip soldaki 220V ve sağdaki 12V kablolarına tıkla; renkli bakır uçlar açılsın!';
    } else if (!allLedWired()) {
      t.textContent = 'Adım 3 — Kabloları Rengi Rengine Trafoya Çek (El):';
      d.textContent = 'El (✋) aracını seç; her renkli bakır ucu MOUSE İLE ÇEKİP trafodaki aynı renkli klemense bırak (🔴 220V L → L, 🔵 N → N, 🔴 +12V → +12V, ⚫ -12V → -12V)!';
    } else if (!allCovesDone()) {
      t.textContent = 'Adım 4 — Şerit LED\'i Mouse ile Baştan Sona Çekerek Döşe:';
      d.textContent = 'Alttan "Şerit LED Rulosu (✨)" aracını seç; 4 alçıpan kanalının üzerinde MOUSE\'U BASILI TUTUP BAŞTAN SONA SÜRÜKLE!';
    } else if (!state.switchOn) {
      t.textContent = 'Adım 5 — Gizli Tavan Işığını Yak:';
      d.textContent = 'Tüm kanallar döşendi! El (✋) ile duvar anahtarını AÇIK (I) yap ve 12V gizli ışığı test et.';
    } else {
      t.textContent = 'Muhteşem Alçıpan LED Aydınlatma! ✨';
      d.textContent = 'Gizli LED tavan baştan sona kusursuz yanıyor! Faturanı kesebilirsin.';
    }
  }

  // ===== LIVE SVG COLOR-TO-COLOR WIRE DRAG FOR 12V SMPS TRAFO =====
  function onLedWireMove(e) {
    if (!ledWireDrag || !state || state.type !== 'led') return;
    const svg = document.getElementById('led-wire-svg');
    if (!svg) return;
    const rect = svg.getBoundingClientRect();
    ledWireDrag.curX = e.clientX - rect.left;
    ledWireDrag.curY = e.clientY - rect.top;
    drawLedSvgWires();
  }

  function onLedWireUp(e) {
    if (!ledWireDrag || !state || state.type !== 'led') return;
    const drag = ledWireDrag;
    ledWireDrag = null;

    const el = document.elementFromPoint(e.clientX, e.clientY);
    const term = el ? el.closest('.smps-term-target') : null;

    if (term) {
      const targetKey = term.dataset.key;
      if (targetKey !== drag.wireKey) {
        const w = LED_WIRES[drag.wireKey];
        const t = LED_WIRES[targetKey];
        showAlert(`⚠️ Yanlış klemens! ${w.colorName} (${w.label}) kablosunu ${t.colorName} (${t.label}) ucuna bağlayamazsın — renkler ve kutuplar eşleşmeli!`);
        SFX.bad();
      } else {
        state.wired[targetKey] = true;
        SFX.wire();
        hideAlert();
      }
    }
    render();
  }

  function drawLedSvgWires() {
    const svg = document.getElementById('led-wire-svg');
    if (!svg || !state || state.type !== 'led') return;
    const rect = svg.getBoundingClientRect();
    svg.innerHTML = '';

    const drawCurve = (x1, y1, x2, y2, stroke) => {
      const cx = (x1 + x2) / 2;
      const d = `M ${x1} ${y1} C ${cx} ${y1}, ${cx} ${y2}, ${x2} ${y2}`;
      const path = document.createElementNS('http://www.w3.org/2000/svg', 'path');
      path.setAttribute('d', d);
      path.setAttribute('fill', 'none');
      path.setAttribute('stroke', stroke);
      path.setAttribute('stroke-width', '4.5');
      path.setAttribute('stroke-linecap', 'round');
      svg.appendChild(path);

      const tip = document.createElementNS('http://www.w3.org/2000/svg', 'circle');
      tip.setAttribute('cx', x2);
      tip.setAttribute('cy', y2);
      tip.setAttribute('r', '3.5');
      tip.setAttribute('fill', '#fbbf24');
      tip.setAttribute('stroke', '#fef08a');
      tip.setAttribute('stroke-width', '1.2');
      svg.appendChild(tip);
    };

    Object.keys(LED_WIRES).forEach(key => {
      if (!state.wired[key]) return;
      const src = document.querySelector(`.led-drag-src[data-key="${key}"]`);
      const dst = document.querySelector(`.smps-term-target[data-key="${key}"]`);
      if (!src || !dst) return;
      const r1 = src.getBoundingClientRect();
      const r2 = dst.getBoundingClientRect();
      drawCurve(
        r1.left + r1.width / 2 - rect.left,
        r1.top + r1.height / 2 - rect.top,
        r2.left + r2.width / 2 - rect.left,
        r2.top + r2.height / 2 - rect.top,
        LED_WIRES[key].stroke
      );
    });

    if (ledWireDrag) {
      drawCurve(
        ledWireDrag.startX,
        ledWireDrag.startY,
        ledWireDrag.curX,
        ledWireDrag.curY,
        LED_WIRES[ledWireDrag.wireKey].stroke
      );
    }
  }

  function renderDock() {
    const dock = document.getElementById('roomjob-dock');
    const inv = getInventory();
    dock.innerHTML = '';

    const tools = state.type === 'bulb'
      ? [
          { id: 'hand', icon: '✋', name: 'El', desc: 'Anahtar & ampul sök' },
          { id: 'bulb', icon: '💡', name: 'E27 LED Ampul 12W', desc: `Stok: ${inv.bulbs}` }
        ]
      : [
          { id: 'hand',   icon: '✋', name: 'El', desc: 'Kabloyu rengine sürükle' },
          { id: 'pliers', icon: '✂️', name: 'Pense', desc: 'Kablo ucunu soy' },
          { id: 'ledkit', icon: '✨', name: state.trafoMounted ? 'Şerit LED Rulosu' : 'LED + 12V Trafo Seti', desc: state.trafoMounted ? 'Kanalda sürükle' : `Stok: ${inv.ledKits}` }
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

  function renderBulbScene(ws) {
    const isLit = state.bulbState === 'new' && state.switchOn;
    const scene = document.createElement('div');
    scene.className = 'bulb-room-scene' + (isLit ? ' lit' : '');

    const swBox = document.createElement('div');
    swBox.className = 'wall-switch-box';
    swBox.innerHTML = `
      <div style="font-size:11px; font-weight:800;">DUVAR ANAHTARI</div>
      <div class="wall-switch-rocker ${state.switchOn ? 'on' : 'off'}">${state.switchOn ? 'I (AÇIK)' : 'O (KAPALI)'}</div>
    `;
    swBox.addEventListener('click', () => {
      if (state.tool !== 'hand') {
        showAlert('Anahtarı açıp kapatmak için El (✋) aracını seç.');
        return;
      }
      state.switchOn = !state.switchOn;
      SFX.switchFlip(state.switchOn);
      hideAlert();
      render();
    });
    scene.appendChild(swBox);

    const fix = document.createElement('div');
    fix.className = 'ceiling-fixture';
    fix.innerHTML = `
      <div class="fixture-cord"></div>
      <div class="fixture-socket">E27 DUY</div>
      ${state.bulbState !== 'empty' ? '<div class="e27-base"></div>' : ''}
    `;

    const bulb = document.createElement('div');
    if (state.bulbState === 'burnt') {
      bulb.className = 'bulb-glass burnt';
      bulb.innerHTML = `<span>💀</span><span style="font-size:10px; color:#fca5a5;">PATLAK AMPUL</span>`;
    } else if (state.bulbState === 'empty') {
      bulb.className = 'bulb-glass empty';
      bulb.innerHTML = `BOŞ E27 DUY<br>12W LED Ampul Tak`;
    } else {
      bulb.className = 'bulb-glass ' + (state.switchOn ? 'new-on' : 'new-off');
      bulb.innerHTML = `<span>💡</span><span style="font-size:10px; color:${state.switchOn ? '#78350f' : '#334155'}; font-weight:800;">12W LED</span>`;
    }

    bulb.addEventListener('click', () => {
      if (state.bulbState === 'burnt') {
        if (state.switchOn) {
          shock('⚡ ÇARPILDIN! Duvar anahtarını kapatmadan patlak ampule dokunma!');
          return;
        }
        if (state.tool !== 'hand') {
          showAlert('Patlak ampulü çevirip çıkarmak için El (✋) aracını seç.');
          return;
        }
        state.bulbState = 'empty';
        SFX.screw();
        hideAlert();
        render();
      } else if (state.bulbState === 'empty') {
        if (state.switchOn) {
          shock('⚡ ÇARPILDIN! Yeni ampulü takmadan önce duvar anahtarını kapat!');
          return;
        }
        if (state.tool !== 'bulb') {
          showAlert('Alttan "E27 LED Ampul 12W (💡)" aracını seçip boş duya tıkla.');
          return;
        }
        if (!consumePart('bulb')) {
          showAlert('Çantanda LED Ampul kalmadı! Dükkandan satın alabilirsin.');
          SFX.bad();
          return;
        }
        state.bulbState = 'new';
        SFX.install();
        hideAlert();
        render();
      }
    });

    fix.appendChild(bulb);
    scene.appendChild(fix);
    ws.appendChild(scene);
  }

  function renderLedCableBundle(side) {
    const isLeft = side === 'left';
    const stripped = isLeft ? state.leftStripped : state.rightStripped;
    const keys = isLeft ? ['acL', 'acN'] : ['dcPos', 'dcNeg'];

    const box = document.createElement('div');
    box.className = 'nym-end' + (stripped ? ' stripped' : '');

    if (!stripped) {
      box.innerHTML = `<div style="font-size:10px; font-weight:800; color:#fdba74; text-align:center;">
        ${isLeft ? '220V Besleme' : '12V LED Kablosu'}<br>Pense (✂️) ile soy
      </div>`;
      box.addEventListener('click', () => {
        if (!state.trafoMounted) {
          showAlert('Önce 12V SMPS Trafoyu ortadaki yuvaya yerleştir.');
          return;
        }
        if (state.switchOn) {
          shock('⚡ ÇARPILDIN! Önce duvar anahtarını kapat!');
          return;
        }
        if (state.tool !== 'pliers') {
          showAlert('Kablo uçlarını soymak için Pense (✂️) aracını seç!');
          return;
        }
        if (isLeft) state.leftStripped = true;
        else state.rightStripped = true;
        SFX.screw();
        hideAlert();
        render();
      });
    } else {
      keys.forEach(key => {
        const w = LED_WIRES[key];
        const isWired = state.wired[key];
        const row = document.createElement('div');
        row.className = 'nym-core-row led-drag-src' + (isWired ? ' is-wired' : '');
        row.dataset.key = key;
        row.title = isWired ? `${w.label} bağlı ✓` : `El (✋) ile tutup ${w.label} klemensine sürükle!`;

        const insulStyle = `background:${w.stroke}; border:1px solid rgba(255,255,255,0.35);`;
        row.innerHTML = isLeft
          ? `<div class="core-insul" style="${insulStyle} width:28px;"></div><div class="core-copper"></div><span style="font-size:9px; margin-left:4px; color:#e2e8f0; font-weight:800;">${w.label}</span>`
          : `<span style="font-size:9px; margin-right:4px; color:#e2e8f0; font-weight:800;">${w.label}</span><div class="core-copper"></div><div class="core-insul" style="${insulStyle} width:28px;"></div>`;

        row.addEventListener('pointerdown', (e) => {
          if (isWired) return;
          e.stopPropagation();
          e.preventDefault();
          if (state.switchOn) {
            shock('⚡ ÇARPILDIN! Anahtar açıkken kablo bağlama!');
            return;
          }
          if (state.tool !== 'hand') {
            showAlert('Kabloyu rengi rengine sürüklemek için El (✋) aracını seç!');
            return;
          }
          hideAlert();
          const svg = document.getElementById('led-wire-svg');
          const rect = svg.getBoundingClientRect();
          const r = row.getBoundingClientRect();
          ledWireDrag = {
            wireKey: key,
            startX: r.left + r.width / 2 - rect.left,
            startY: r.top + r.height / 2 - rect.top,
            curX: e.clientX - rect.left,
            curY: e.clientY - rect.top
          };
          SFX.click();
          drawLedSvgWires();
        });
        box.appendChild(row);
      });
    }

    return box;
  }

  function renderLedScene(ws) {
    const isGlowing = state.trafoMounted && allLedWired() && allCovesDone() && state.switchOn;

    const stage = document.createElement('div');
    stage.className = 'cove-stage';

    const ceiling = document.createElement('div');
    ceiling.className = 'drywall-ceiling' + (isGlowing ? ' glowing' : '');

    // SVG Overlay for dragging colored wires to SMPS Trafo
    const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    svg.id = 'led-wire-svg';
    svg.classList.add('wire-drag-svg');
    ceiling.appendChild(svg);

    const coveDefs = [
      { key: 'top',    cls: 'cove-top horizontal',    orient: 'h', label: 'ÜST ALÇIPAN KANALI — Mouse ile sağa sürükle →' },
      { key: 'bottom', cls: 'cove-bottom horizontal', orient: 'h', label: 'ALT ALÇIPAN KANALI — Mouse ile sağa sürükle →' },
      { key: 'left',   cls: 'cove-left vertical',     orient: 'v', label: 'SOL KANAL ↓' },
      { key: 'right',  cls: 'cove-right vertical',    orient: 'v', label: 'SAĞ KANAL ↓' }
    ];

    coveDefs.forEach(c => {
      const pct = state.coves[c.key];
      const track = document.createElement('div');
      track.className = `cove-track ${c.cls}` + (pct >= 100 ? ' done' : '');

      const fill = document.createElement('div');
      fill.className = 'led-strip-fill';
      if (c.orient === 'h') fill.style.width = `${pct}%`;
      else fill.style.height = `${pct}%`;

      const lbl = document.createElement('div');
      lbl.className = 'cove-track-label';
      lbl.textContent = pct >= 100
        ? (isGlowing ? '' : '✓ %100 DÖŞENDİ')
        : (pct > 0 ? `%${Math.round(pct)}` : c.label);

      track.appendChild(fill);
      track.appendChild(lbl);

      const updateDrag = (e) => {
        const rect = track.getBoundingClientRect();
        let ratio = c.orient === 'h'
          ? (e.clientX - rect.left) / rect.width
          : (e.clientY - rect.top) / rect.height;
        ratio = Math.max(0, Math.min(1, ratio));
        const newPct = Math.round(ratio * 100);
        const finalPct = newPct >= 88 ? 100 : Math.max(state.coves[c.key], newPct);
        if (finalPct > state.coves[c.key]) {
          state.coves[c.key] = finalPct;
          if (c.orient === 'h') fill.style.width = `${finalPct}%`;
          else fill.style.height = `${finalPct}%`;
          lbl.textContent = finalPct >= 100 ? '✓ %100 DÖŞENDİ' : `%${finalPct}`;
          if (finalPct >= 100) {
            track.classList.add('done');
            SFX.install();
            updateCoach();
            document.getElementById('btn-finish-roomjob').disabled = !isDone();
          }
        }
      };

      track.addEventListener('pointerdown', (e) => {
        if (state.coves[c.key] >= 100) return;
        if (!state.trafoMounted) {
          showAlert('Önce 12V Metal SMPS Trafoyu ortadaki yuvaya yerleştir.');
          return;
        }
        if (state.tool !== 'ledkit') {
          showAlert('Şerit LED döşemek için alttan "Şerit LED Rulosu (✨)" aracını seç ve kanalda sürükle!');
          return;
        }
        hideAlert();
        state.draggingKey = c.key;
        track.setPointerCapture(e.pointerId);
        SFX.click();
        updateDrag(e);
      });

      track.addEventListener('pointermove', (e) => {
        if (state.draggingKey !== c.key) return;
        updateDrag(e);
      });

      track.addEventListener('pointerup', () => {
        if (state.draggingKey === c.key) {
          state.draggingKey = null;
          render();
        }
      });

      ceiling.appendChild(track);
    });

    // Center SMPS 12V Trafo + Color-to-Color Draggable Wire Bundles
    const trafoPanel = document.createElement('div');
    trafoPanel.className = 'trafo-panel';
    trafoPanel.style.zIndex = '5';

    trafoPanel.appendChild(renderLedCableBundle('left'));

    const trafo = document.createElement('div');
    trafo.className = 'smps-trafo' + (state.trafoMounted ? '' : ' empty');
    if (state.trafoMounted) {
      trafo.innerHTML = `
        <div style="font-size:11px; font-weight:900;">12V 10A SMPS TRAFO</div>
        <div class="smps-vents"></div>
        <div class="smps-term-grid">
          <div class="smps-term-col">
            <div class="smps-term-target ${state.wired.acL ? 'wired' : ''}" data-key="acL" style="border-color:#ef4444;">🔴 L</div>
            <div class="smps-term-target ${state.wired.acN ? 'wired' : ''}" data-key="acN" style="border-color:#3b82f6;">🔵 N</div>
          </div>
          <div class="smps-term-col">
            <div class="smps-term-target ${state.wired.dcPos ? 'wired' : ''}" data-key="dcPos" style="border-color:#ef4444;">🔴 +12V</div>
            <div class="smps-term-target ${state.wired.dcNeg ? 'wired' : ''}" data-key="dcNeg" style="border-color:#64748b;">⚫ -12V</div>
          </div>
        </div>
      `;
    } else {
      trafo.innerHTML = `
        <div style="font-size:11px; font-weight:800;">BOŞ TRAFO YUVASI</div>
        <div style="font-size:10px; color:#94a3b8; margin-top:4px;">12V SMPS Trafo + LED Seti Tak</div>
      `;
      trafo.addEventListener('click', () => {
        if (state.switchOn) {
          shock('⚡ Önce duvar anahtarını kapat!');
          return;
        }
        if (state.tool !== 'ledkit') {
          showAlert('Alttan "LED + 12V Trafo Seti (✨)" seçip trafo yuvasına tıkla.');
          return;
        }
        if (!consumePart('ledKit')) {
          showAlert('Çantanda Alçıpan LED Seti yok! Dükkandan satın alabilirsin.');
          SFX.bad();
          return;
        }
        state.trafoMounted = true;
        SFX.install();
        hideAlert();
        render();
      });
    }
    trafoPanel.appendChild(trafo);

    trafoPanel.appendChild(renderLedCableBundle('right'));
    ceiling.appendChild(trafoPanel);

    const swBtn = document.createElement('button');
    swBtn.className = 'btn ' + (state.switchOn ? 'btn-green' : 'btn-amber');
    swBtn.textContent = state.switchOn ? '💡 Duvar Anahtarı: AÇIK (I)' : '🔌 Duvar Anahtarı: KAPALI (O)';
    swBtn.addEventListener('click', () => {
      if (state.tool !== 'hand') {
        showAlert('Anahtarı açıp kapatmak için El (✋) aracını seç.');
        return;
      }
      state.switchOn = !state.switchOn;
      SFX.switchFlip(state.switchOn);
      hideAlert();
      render();
    });

    stage.appendChild(ceiling);
    stage.appendChild(swBtn);
    ws.appendChild(stage);

    requestAnimationFrame(drawLedSvgWires);
  }

  function render() {
    if (!state) return;
    const ws = document.getElementById('roomjob-workspace');
    ws.innerHTML = '';

    if (state.type === 'bulb') renderBulbScene(ws);
    else renderLedScene(ws);

    renderDock();
    updateCoach();
    document.getElementById('btn-finish-roomjob').disabled = !isDone();
  }

  return { init, start, close };
})();
