// Main Game Loop: Town, 4 Job Types, Economy, Shop, Scrap, Black Market & Family Storyline
const Game = (() => {
  const RENT_PER_DAY = 120;

  const WEATHERS = [
    { id: 'sunny',  label: '☀️ Güneşli' },
    { id: 'cloudy', label: '⛅ Bulutlu' },
    { id: 'rainy',  label: '🌧️ Yağmurlu' },
    { id: 'windy',  label: '🍂 Rüzgarlı' }
  ];

  let state = {
    day: 1,
    hour: 8,
    minute: 0,
    weather: 'sunny',
    money: 1100,
    rep: 60,
    family: 80, // Aile Mutluluğu (0-100)
    inv: {
      stdFuses: 3,
      rcdUnits: 1,
      bulbs: 2,
      ledKits: 1,
      extKits: 2,
      blackFuses: 0,
      blackRcds: 0,
      scrapFuses: 0
    },
    scrapPrice: 50,
    activeJobs: [],
    walkInCustomer: null,
    illegalOffer: null,       // Active secret offer from Şantiye or Fabrika
    nextIllegalDay: 2,        // Arrives every 2-3 days (Day 2, then +2 or +3)
    illegalDoneToday: null,   // If completed today, checked by TEDAŞ at day end!
    chattedNpcsToday: [],
    repairedToday: [],
    blackMarketPending: [],
    familyEventsToday: {
      wifeVisited: false,
      sonVisited: false,
      wifeBroughtMeal: null,
      gaveAllowance: null
    },
    statsToday: {
      earned: 0,
      spent: 0,
      scrapEarned: 0,
      jobsDone: 0,
      scamsSuccess: 0,
      scamsCaught: 0,
      shocks: 0
    },
    logs: []
  };

  let currentJob = null;

  function init() {
    const consumePart = (key) => {
      const map = {
        std: 'stdFuses',
        rcd: 'rcdUnits',
        black: 'blackFuses',
        blackRcd: 'blackRcds',
        bulb: 'bulbs',
        ledKit: 'ledKits'
      };
      const invKey = map[key];
      if (!invKey || state.inv[invKey] <= 0) return false;
      state.inv[invKey] -= 1;
      updateHUD();
      renderBagSummary();
      return true;
    };

    FuseBoxGame.init({
      inventoryGetter: () => state.inv,
      partConsumer: consumePart,
      scrapAdder: (qty) => {
        state.inv.scrapFuses += qty;
        toast(`+${qty} Hurda Parça çantana eklendi!`, 'good');
        updateHUD();
        renderBagSummary();
      }
    });

    RoomJobs.init({
      inventoryGetter: () => state.inv,
      partConsumer: consumePart
    });

    WorkbenchGame.init();

    TownCanvas.init({
      canvasEl: document.getElementById('town-canvas'),
      stateGetter: () => state,
      onBuildingInteract: (b) => {
        if (b.category === 'house') {
          handleHouseClick(b);
        } else {
          SFX.click();
          if (b.id === 'shop') openShop();
          else if (b.id === 'scrap') openScrapyard();
          else if (b.id === 'blackmarket') openBlackMarket();
          else if (b.id === 'familyhome') openDayEnd();
          else if (b.id === 'santiye' || b.id === 'fabrika') handleIndustrialClick(b);
          else if (b.type === 'npcshop') openNpcShopModal(b);
        }
      },
      onNpcInteract: (npc) => {
        SFX.click();
        openNpcChat(npc);
      },
      onCatInteract: (cat) => {
        toast(`🐱 ${cat.name} mırlayarak bacağına sürtündü! (${cat.mood}) ❤️`, 'good');
        if (!state.chattedNpcsToday.includes(cat.id)) {
          state.chattedNpcsToday.push(cat.id);
          state.family = Math.min(100, state.family + 1);
          updateHUD();
        }
      }
    });

    bindGlobalUI();
    bindPhoneUI();
    bindTouchControls();
    bindIllegalUI();
    startDay(1, true);
    startRealTimeClock();
  }

  function bindTouchControls() {
    const controls = document.getElementById('touch-controls');
    const toggleBtn = document.getElementById('btn-toggle-touch');
    const mobilePhoneBtn = document.getElementById('btn-toggle-phone-mobile');
    const phoneDock = document.querySelector('.phone-dock-panel');
    const fsBtn = document.getElementById('btn-fullscreen');

    // Auto-show touch controls on touch screens!
    const isTouchDevice = ('ontouchstart' in window) || (navigator.maxTouchPoints > 0);
    if (isTouchDevice && controls) {
      controls.classList.add('visible');
    }

    if (fsBtn) {
      fsBtn.addEventListener('click', () => {
        SFX.click();
        if (!document.fullscreenElement) {
          document.documentElement.requestFullscreen?.().catch(() => {});
        } else {
          document.exitFullscreen?.().catch(() => {});
        }
      });
    }

    if (toggleBtn && controls) {
      toggleBtn.addEventListener('click', () => {
        SFX.click();
        controls.classList.toggle('visible');
      });
    }

    if (mobilePhoneBtn && phoneDock) {
      mobilePhoneBtn.addEventListener('click', () => {
        SFX.click();
        phoneDock.classList.toggle('mobile-open');
      });
    }

    // Virtual Joystick pointer handling
    const joy = document.getElementById('touch-joystick');
    const knob = document.getElementById('touch-knob');
    if (joy && knob) {
      let activeId = null;
      const maxR = 38;
      const updateJoy = (e) => {
        const rect = joy.getBoundingClientRect();
        const cx = rect.left + rect.width / 2;
        const cy = rect.top + rect.height / 2;
        let dx = e.clientX - cx;
        let dy = e.clientY - cy;
        const dist = Math.hypot(dx, dy);
        if (dist > maxR) {
          dx = (dx / dist) * maxR;
          dy = (dy / dist) * maxR;
        }
        knob.style.transform = `translate(${dx}px, ${dy}px)`;
        TownCanvas.setTouchInput(dx / maxR, dy / maxR);
      };

      joy.addEventListener('pointerdown', (e) => {
        e.preventDefault();
        activeId = e.pointerId;
        joy.setPointerCapture(e.pointerId);
        updateJoy(e);
      });
      joy.addEventListener('pointermove', (e) => {
        if (e.pointerId !== activeId) return;
        e.preventDefault();
        updateJoy(e);
      });
      const resetJoy = (e) => {
        if (e.pointerId !== activeId) return;
        activeId = null;
        knob.style.transform = 'translate(0px, 0px)';
        TownCanvas.setTouchInput(0, 0);
      };
      joy.addEventListener('pointerup', resetJoy);
      joy.addEventListener('pointercancel', resetJoy);
    }

    // Interact & Sprint Touch Buttons
    const btnInteract = document.getElementById('btn-touch-interact');
    if (btnInteract) {
      btnInteract.addEventListener('click', () => TownCanvas.triggerNearestInteract());
      setInterval(() => {
        const lbl = TownCanvas.getNearestInteractLabel();
        btnInteract.textContent = lbl;
        btnInteract.classList.toggle('ready-glow', lbl !== '✋ Etkileşim');
      }, 220);
    }

    const btnSprint = document.getElementById('btn-touch-sprint');
    if (btnSprint) {
      btnSprint.addEventListener('pointerdown', (e) => { e.preventDefault(); TownCanvas.setTouchSprint(true); });
      btnSprint.addEventListener('pointerup', () => TownCanvas.setTouchSprint(false));
      btnSprint.addEventListener('pointercancel', () => TownCanvas.setTouchSprint(false));
      btnSprint.addEventListener('pointerleave', () => TownCanvas.setTouchSprint(false));
    }
  }

  function bindPhoneUI() {
    document.querySelectorAll('.app-icon-btn[data-app]').forEach(btn => {
      btn.addEventListener('click', () => {
        SFX.click();
        openPhoneApp(btn.dataset.app);
      });
    });
    document.querySelectorAll('.phone-back-btn').forEach(btn => {
      btn.addEventListener('click', () => {
        SFX.click();
        openPhoneApp('home');
      });
    });
    document.getElementById('phone-home-bar').addEventListener('click', () => {
      SFX.click();
      openPhoneApp('home');
    });
    document.getElementById('btn-bag-to-shop').addEventListener('click', () => {
      SFX.click();
      openShop();
    });
  }

  function openPhoneApp(appName) {
    const views = ['home', 'jobs', 'bag', 'gps', 'log', 'secret'];
    views.forEach(v => {
      const id = v === 'home' ? 'phone-home' : `phone-app-${v}`;
      const el = document.getElementById(id);
      if (el) el.classList.toggle('hidden', v !== appName);
    });
    if (appName === 'gps') renderGpsList();
    if (appName === 'secret') renderSecretApp();
  }

  // 1 real minute (60s) = 1 in-game hour (60 game minutes) => 1 real second = 1 game minute
  function startRealTimeClock() {
    setInterval(() => {
      // Pause clock during family visit or day-end modal
      const famOpen = !document.getElementById('modal-family').classList.contains('hidden');
      const dayEndOpen = !document.getElementById('modal-dayend').classList.contains('hidden');
      if (famOpen || dayEndOpen) return;

      if (state.hour >= 22) return;

      state.minute += 1;
      if (state.minute >= 60) {
        state.minute = 0;
        state.hour += 1;
        // Occasional natural weather change during the day!
        if ((state.hour === 12 || state.hour === 16) && Math.random() < 0.45) {
          const nextW = WEATHERS[Math.floor(Math.random() * WEATHERS.length)];
          if (nextW.id !== state.weather) {
            state.weather = nextW.id;
            toast(`Hava durumu değişti: ${nextW.label}`, 'info');
          }
        }
        if (state.hour === 18) {
          toast('🌆 Akşam çöküyor, hava kararmaya başladı!', 'warn');
        }
        if (state.hour === 20) {
          toast('🌙 Saat 20:00 oldu! Elif ve Kerem evde seni bekliyor.', 'warn');
        }
      }

      updateHUD();

      // Trigger noon family visits naturally by clock when not inside a minigame
      const anyModalOpen = Array.from(document.querySelectorAll('.modal'))
        .some(m => !m.classList.contains('hidden'));
      if (!anyModalOpen) {
        checkNoonFamilyEvents();
      }
    }, 1000);
  }

  function bindGlobalUI() {
    document.querySelectorAll('[data-close]').forEach(btn => {
      btn.addEventListener('click', () => {
        SFX.click();
        document.getElementById(btn.dataset.close).classList.add('hidden');
      });
    });

    document.getElementById('btn-sound').addEventListener('click', (e) => {
      const on = SFX.toggle();
      e.target.textContent = on ? '🔊' : '🔇';
    });

    document.getElementById('btn-open-shop-quick').addEventListener('click', () => {
      SFX.click();
      openShop();
    });

    document.getElementById('btn-end-day').addEventListener('click', () => {
      SFX.click();
      openDayEnd();
    });

    document.getElementById('btn-next-day').addEventListener('click', () => {
      SFX.click();
      document.getElementById('modal-dayend').classList.add('hidden');
      startDay(state.day + 1, false);
    });
  }

  function startDay(dayNum, isFirst) {
    state.day = dayNum;
    state.hour = 8;
    state.minute = 0;
    state.weather = WEATHERS[Math.floor(Math.random() * WEATHERS.length)].id;
    state.repairedToday = [];
    state.blackMarketPending = [];
    state.illegalDoneToday = null;
    state.chattedNpcsToday = [];
    state.illegalOffer = null;

    // Rare illegal offer every 2-3 days from Şantiye or Fabrika!
    if (dayNum >= state.nextIllegalDay) {
      const pick = ILLEGAL_OFFERS[Math.floor(Math.random() * ILLEGAL_OFFERS.length)];
      state.illegalOffer = { ...pick, resolved: false };
      state.nextIllegalDay = dayNum + 2 + Math.floor(Math.random() * 2); // +2 or +3 days
    }
    state.familyEventsToday = {
      wifeVisited: false,
      sonVisited: false,
      wifeBroughtMeal: null,
      gaveAllowance: null
    };
    state.statsToday = {
      earned: 0,
      spent: 0,
      scrapEarned: 0,
      jobsDone: 0,
      scamsSuccess: 0,
      scamsCaught: 0,
      shocks: 0
    };

    state.scrapPrice = 35 + Math.floor(Math.random() * 41);

    // Spawn an occasional walk-in customer (guaranteed on Day 1 so player can try right away)
    state.walkInCustomer = (isFirst || Math.random() < 0.65)
      ? { ...WALKIN_CUSTOMERS[Math.floor(Math.random() * WALKIN_CUSTOMERS.length)] }
      : null;

    // Generate 5 to 6 varied jobs across the 18 houses/villas
    const jobCount = Math.min(7, Math.max(5, Math.floor(4 + state.rep / 30)));
    const shuffledHouses = [...TOWN_HOUSES].sort(() => Math.random() - 0.5).slice(0, jobCount);

    // Ensure rich variety: guaranteed fuse, rcd, bulb, led on every day
    const poolTypes = ['fuse', 'rcd', 'bulb', 'led'];
    while (poolTypes.length < jobCount) {
      const r = Math.random();
      poolTypes.push(r < 0.4 ? 'fuse' : r < 0.65 ? 'rcd' : r < 0.85 ? 'bulb' : 'led');
    }

    state.activeJobs = shuffledHouses.map((h, i) => {
      const type = poolTypes[i];
      const jt = JOB_TYPES[type];
      const dialogue = jt.dialogues[Math.floor(Math.random() * jt.dialogues.length)];
      const pay = Math.round(h.basePay * jt.payMult);
      return {
        houseId: h.id,
        house: h,
        type,
        jobMeta: jt,
        dialogue,
        pay,
        solved: false
      };
    });

    if (isFirst) {
      addLog('Günaydın! Elif kahvaltıyı hazırladı, Kerem okula gitti. Dükkanı açtın!', 'good');
    } else {
      addLog(`Gün ${state.day} başladı! ${jobCount} yeni iş çağrısı var. Hurda bakır: ₺${state.scrapPrice}/adet.`, 'warn');
    }

    renderAll();
  }

  function renderAll() {
    updateHUD();
    renderWalkInBanner();
    renderJobsList();
    renderBagSummary();
    renderLogs();
    renderSecretApp();
    renderGpsList();
  }

  function renderGpsList() {
    const list = document.getElementById('gps-list');
    if (!list) return;
    list.innerHTML = '';

    const targets = [
      ...SPECIAL_LOCATIONS.map(s => ({ name: `${s.icon} ${s.name}`, x: s.x, y: s.y, sub: 'Kasaba Mekanı' })),
      ...state.activeJobs.filter(j => !j.solved).map(j => ({
        name: `${j.jobMeta.badge} ${j.house.name}`,
        x: j.house.x,
        y: j.house.y,
        sub: `${j.house.npc} • ~₺${j.pay}`
      }))
    ];

    targets.forEach(t => {
      const div = document.createElement('div');
      div.className = 'job-item';
      div.innerHTML = `
        <div class="job-item-top"><span>${t.name}</span><span style="color:#b45309;">🧭 Yön</span></div>
        <div class="job-item-sub">${t.sub}</div>
      `;
      div.addEventListener('click', () => {
        SFX.click();
        TownCanvas.setGpsTarget(t.x, t.y, t.name);
        toast(`🧭 GPS ayarlandı: ${t.name} — Haritadaki turuncu oku takip et!`, 'good');
      });
      list.appendChild(div);
    });
  }

  function renderSecretApp() {
    const body = document.getElementById('secret-app-body');
    const badge = document.getElementById('badge-secret');
    if (!body || !badge) return;

    const offer = state.illegalOffer;
    if (!offer || offer.resolved) {
      badge.classList.add('hidden');
      body.innerHTML = `
        <div style="font-size:12px; color:#94a3b8; text-align:center; padding:18px 8px; line-height:1.5;">
          🕶️ Şu an şifreli yeni bir teklif yok.<br><br>
          <span style="font-size:11px; color:#64748b;">(Şantiye ve fabrikalar 2-3 günde bir gizli kaçak hat teklifi gönderir.)</span>
        </div>
      `;
      return;
    }

    badge.classList.remove('hidden');
    body.innerHTML = `
      <div class="job-item" style="border-left-color:#a855f7; cursor:default;">
        <div class="job-item-top">
          <span>${offer.avatar} ${offer.locName}</span>
          <span style="color:#15803d;">+₺${offer.pay}</span>
        </div>
        <div class="job-item-sub" style="margin:6px 0; line-height:1.45;">
          <strong>${offer.boss}:</strong> ${offer.text}
        </div>
        <div style="font-size:11px; color:#b91c1c; font-weight:800; margin-bottom:8px;">
          ⚠️ Gizli Kalma Olasılığı: Sadece %${offer.keepSecretChance} (Yakalanırsan -₺${offer.fine} ceza!)
        </div>
        <div style="display:flex; flex-direction:column; gap:6px;">
          <button id="btn-sec-gps" class="btn btn-purple" style="width:100%;">🧭 ${offer.locName}'ne Git (Kaçak Hat)</button>
          <button id="btn-sec-reject" class="btn btn-green" style="width:100%;">✅ Teklifi Reddet (+5 İtibar)</button>
        </div>
      </div>
    `;

    body.querySelector('#btn-sec-gps').addEventListener('click', () => {
      SFX.click();
      const loc = SPECIAL_LOCATIONS.find(l => l.id === offer.locId);
      if (loc) TownCanvas.setGpsTarget(loc.x, loc.y, loc.name);
      toast(`🧭 GPS ${offer.locName}'ne ayarlandı! Oraya yürüyüp sayacı açabilirsin.`, 'warn');
    });

    body.querySelector('#btn-sec-reject').addEventListener('click', () => {
      SFX.cash();
      offer.resolved = true;
      state.rep = Math.min(100, state.rep + 5);
      toast('Kaçak elektrik teklifini reddettin! Dürüstlüğün itibarını artırdı (+5 İtibar).', 'good');
      addLog(`${offer.locName} kaçak hat teklifi reddedildi (+5 İtibar).`, 'good');
      renderAll();
    });
  }

  function renderWalkInBanner() {
    const slot = document.getElementById('walkin-slot');
    if (!state.walkInCustomer) {
      slot.innerHTML = '';
      return;
    }
    const c = state.walkInCustomer;
    slot.innerHTML = `
      <div class="walkin-banner" id="btn-serve-walkin">
        <div class="walkin-banner-top">
          <span>🛎️ Dükkanda Müşteri Var!</span>
          <span>+₺${c.pay}</span>
        </div>
        <div class="walkin-banner-sub">
          ${c.avatar} <strong>${c.name}:</strong> ${c.lengthM}m 3'lü prizli uzatma kablosu istiyor! (Tıkla &amp; Tezgahta Yap)
        </div>
      </div>
    `;
    document.getElementById('btn-serve-walkin').addEventListener('click', () => {
      SFX.click();
      openWalkInWorkbench();
    });
  }

  function openWalkInWorkbench() {
    const c = state.walkInCustomer;
    if (!c) return;
    if (state.inv.extKits <= 0) {
      toast('3\'lü Priz + Fiş + Kablo Setin kalmadı! Önce dükkandan stok al.', 'warn');
      openShop();
      return;
    }
    WorkbenchGame.start(c, () => {
      state.inv.extKits -= 1;
      state.money += c.pay;
      state.rep = Math.min(100, state.rep + 4);
      state.statsToday.earned += c.pay;
      state.statsToday.jobsDone += 1;
      SFX.cash();
      toast(`${c.name} uzatma kablosunu çok beğendi! +₺${c.pay} (+4 İtibar)`, 'good');
      addLog(`Dükkan tezgahında ${c.name} için ${c.lengthM}m 3'lü priz yapıldı (+₺${c.pay}).`, 'good');
      state.walkInCustomer = null;
      renderAll();
    }, () => {
      toast('Tezgah işi iptal edildi, müşteri dükkanda bekliyor.', 'warn');
    });
  }

  function updateHUD() {
    document.getElementById('hud-day').textContent = `Gün ${state.day}`;
    const hh = String(state.hour).padStart(2, '0');
    const mm = String(state.minute).padStart(2, '0');
    document.getElementById('hud-time').textContent = `${hh}:${mm}`;
    const wObj = WEATHERS.find(w => w.id === state.weather) || WEATHERS[0];
    const wEl = document.getElementById('hud-weather');
    if (wEl) wEl.textContent = wObj.label;
    const pClock = document.getElementById('phone-clock');
    if (pClock) pClock.textContent = `${hh}:${mm}`;
    const pSub = document.getElementById('phone-day-sub');
    if (pSub) pSub.textContent = `Gün ${state.day} • Kasaba Ağı`;
    document.getElementById('hud-money').textContent = state.money.toLocaleString('tr-TR');
    document.getElementById('hud-rep').textContent = state.rep;
    document.getElementById('hud-family').textContent = state.family;
    document.getElementById('hud-bag').textContent =
      `${state.inv.stdFuses} Sig | ${state.inv.rcdUnits} Kaçak | ${state.inv.bulbs} Amp | ${state.inv.ledKits} LED`;
  }

  function renderTownMap() {
    const map = document.getElementById('town-map');
    map.innerHTML = `
      <svg class="town-roads-svg" viewBox="0 0 100 100" preserveAspectRatio="none">
        <line x1="8" y1="24" x2="92" y2="24" stroke="#334155" stroke-width="3.2" stroke-linecap="round"/>
        <line x1="8" y1="45" x2="92" y2="45" stroke="#334155" stroke-width="3.6" stroke-linecap="round"/>
        <line x1="8" y1="68" x2="92" y2="68" stroke="#334155" stroke-width="3.2" stroke-linecap="round"/>
        <line x1="22" y1="12" x2="22" y2="88" stroke="#334155" stroke-width="2.8" stroke-linecap="round"/>
        <line x1="50" y1="12" x2="50" y2="88" stroke="#334155" stroke-width="3.6" stroke-linecap="round"/>
        <line x1="78" y1="12" x2="78" y2="88" stroke="#334155" stroke-width="2.8" stroke-linecap="round"/>
        <line x1="8" y1="45" x2="92" y2="45" stroke="#94a3b8" stroke-width="0.35" stroke-dasharray="2 2"/>
        <line x1="50" y1="12" x2="50" y2="88" stroke="#94a3b8" stroke-width="0.35" stroke-dasharray="2 2"/>
      </svg>
    `;

    TOWN_HOUSES.forEach(house => {
      const job = state.activeJobs.find(j => j.houseId === house.id && !j.solved);
      const isRepaired = state.repairedToday.includes(house.id);

      const pingIcon = job
        ? (job.type === 'bulb' ? '💡' : job.type === 'led' ? '✨' : job.type === 'rcd' ? '🛡️' : '⚡')
        : '';

      const node = document.createElement('div');
      node.className = 'map-node' + (job ? ' has-job' : '') + (isRepaired ? ' repaired' : '');
      node.style.left = `${house.x}%`;
      node.style.top = `${house.y}%`;
      node.innerHTML = `
        <div class="house-sprite ${house.kind}">
          ${house.icon}
          ${job ? `<span class="job-ping">${pingIcon}</span>` : ''}
        </div>
        <span class="node-label">${house.name}</span>
      `;
      node.addEventListener('click', () => handleHouseClick(house));
      map.appendChild(node);
    });

    SPECIAL_LOCATIONS.forEach(loc => {
      const node = document.createElement('div');
      node.className = 'map-node';
      node.style.left = `${loc.x}%`;
      node.style.top = `${loc.y}%`;
      node.innerHTML = `
        <div class="house-sprite ${loc.type}">
          ${loc.icon}
          ${loc.id === 'shop' && state.walkInCustomer ? '<span class="job-ping" style="background:#10b981;">🛎️</span>' : ''}
        </div>
        <span class="node-label">${loc.name}</span>
      `;
      node.addEventListener('click', () => {
        SFX.click();
        if (loc.id === 'shop') openShop();
        else if (loc.id === 'scrap') openScrapyard();
        else if (loc.id === 'blackmarket') openBlackMarket();
        else if (loc.id === 'familyhome') openDayEnd();
      });
      map.appendChild(node);
    });
  }

  function renderJobsList() {
    const list = document.getElementById('jobs-list');
    const pending = state.activeJobs.filter(j => !j.solved);
    document.getElementById('active-jobs-count').textContent = pending.length;
    const badgeJobs = document.getElementById('badge-jobs');
    if (badgeJobs) {
      badgeJobs.textContent = pending.length;
      badgeJobs.classList.toggle('hidden', pending.length === 0);
    }

    if (pending.length === 0) {
      list.innerHTML = `<div style="font-size:12px; color:#94a3b8; text-align:center; padding:14px;">
        Bugünkü tüm işler tamam! Hurdalarını satıp akşam ailenin yanına eve dönebilirsin. 🏡
      </div>`;
      return;
    }

    list.innerHTML = '';
    pending.forEach(job => {
      const div = document.createElement('div');
      div.className = 'job-item' + (job.house.kind === 'villa' ? ' villa-job' : '');
      div.innerHTML = `
        <div class="job-item-top">
          <span>${job.house.name}</span>
          <span style="color:#34d399;">~₺${job.pay}</span>
        </div>
        <div class="job-item-sub"><strong>${job.jobMeta.badge}</strong> • ${job.house.npc} (${job.house.traitLabel})</div>
      `;
      div.addEventListener('click', () => {
        SFX.click();
        TownCanvas.setGpsTarget(job.house.x, job.house.y, job.house.name);
        toast(`🧭 GPS ${job.house.name} yönüne ayarlandı! Yürüyerek gidebilirsin.`, 'good');
      });
      list.appendChild(div);
    });
  }

  function renderBagSummary() {
    document.getElementById('bag-summary').innerHTML = `
      <div class="bag-slot"><div class="bs-icon">🔋</div><div class="bs-val">${state.inv.stdFuses}</div><div class="bs-lbl">Sigorta</div></div>
      <div class="bag-slot"><div class="bs-icon">🛡️</div><div class="bs-val">${state.inv.rcdUnits}</div><div class="bs-lbl">Kaçak Akım</div></div>
      <div class="bag-slot"><div class="bs-icon">💡</div><div class="bs-val">${state.inv.bulbs}</div><div class="bs-lbl">LED Ampul</div></div>
      <div class="bag-slot"><div class="bs-icon">✨</div><div class="bs-val">${state.inv.ledKits}</div><div class="bs-lbl">Alçıpan LED</div></div>
      <div class="bag-slot"><div class="bs-icon">🔌</div><div class="bs-val">${state.inv.extKits}</div><div class="bs-lbl">3'lü Priz Set</div></div>
      <div class="bag-slot"><div class="bs-icon">♻️</div><div class="bs-val">${state.inv.scrapFuses}</div><div class="bs-lbl">Hurda</div></div>
    `;
  }

  function renderLogs() {
    const ul = document.getElementById('event-log');
    ul.innerHTML = state.logs.slice(0, 14).map(l =>
      `<li class="${l.type || ''}">${l.text}</li>`
    ).join('');
  }

  function addLog(text, type = '') {
    state.logs.unshift({ text: `[G${state.day}] ${text}`, type });
    renderLogs();
  }

  function toast(msg, type = 'info') {
    const c = document.getElementById('toast-container');
    const el = document.createElement('div');
    el.className = `toast ${type}`;
    el.textContent = msg;
    c.appendChild(el);
    setTimeout(() => el.remove(), 3400);
  }

  function hasRequiredStock(job) {
    if (job.type === 'fuse') return (state.inv.stdFuses + state.inv.blackFuses) > 0;
    if (job.type === 'rcd') return (state.inv.rcdUnits + state.inv.blackRcds) > 0;
    if (job.type === 'bulb') return state.inv.bulbs > 0;
    if (job.type === 'led') return state.inv.ledKits > 0;
    return false;
  }

  function requiredStockLabel(job) {
    if (job.type === 'fuse') return `Sigorta (${state.inv.stdFuses} Std / ${state.inv.blackFuses} Krb)`;
    if (job.type === 'rcd') return `Kaçak Akım (${state.inv.rcdUnits} Std / ${state.inv.blackRcds} Krb)`;
    if (job.type === 'bulb') return `LED Ampul (${state.inv.bulbs} adet)`;
    if (job.type === 'led') return `Alçıpan LED Seti (${state.inv.ledKits} set)`;
    return '';
  }

  // HOUSE INTERACTION & NPC DIALOGUE
  function handleHouseClick(house) {
    SFX.click();
    const job = state.activeJobs.find(j => j.houseId === house.id && !j.solved);

    document.getElementById('dlg-avatar').textContent = house.avatar;
    document.getElementById('dlg-house-name').textContent = `${house.icon} ${house.name}`;
    document.getElementById('dlg-npc-name').innerHTML =
      `${house.npc} • <span id="dlg-npc-trait">${house.traitLabel}</span>`;

    const info = document.getElementById('dlg-info');
    const actions = document.getElementById('dlg-actions');

    if (!job) {
      const wasFixed = state.repairedToday.includes(house.id);
      document.getElementById('dlg-text').textContent = wasFixed
        ? '"Ellerine sağlık usta, her şey pırıl pırıl çalışıyor!"'
        : '"Merhaba usta, bugün şükür bir arızamız yok. İyi çalışmalar!"';
      info.innerHTML = `<span class="info-chip">Durum: Arıza Yok</span>`;
      actions.innerHTML = `<button class="btn btn-primary" data-close-dlg="1">Tamam</button>`;
      actions.querySelector('[data-close-dlg]').addEventListener('click', () => {
        document.getElementById('modal-dialogue').classList.add('hidden');
      });
      document.getElementById('modal-dialogue').classList.remove('hidden');
      return;
    }

    currentJob = job;
    document.getElementById('dlg-text').textContent = `"${job.dialogue}"`;
    const canStart = hasRequiredStock(job);
    info.innerHTML = `
      <span class="info-chip">🔧 İş: <strong>${job.jobMeta.badge} ${job.jobMeta.name}</strong></span>
      <span class="info-chip">💰 Tahmini Ücret: <strong>₺${job.pay}</strong></span>
      <span class="info-chip">🧰 Malzeme: <strong>${requiredStockLabel(job)}</strong></span>
    `;

    actions.innerHTML = '';
    const cancelBtn = document.createElement('button');
    cancelBtn.className = 'btn btn-ghost';
    cancelBtn.textContent = 'Sonra Gel';
    cancelBtn.addEventListener('click', () => {
      document.getElementById('modal-dialogue').classList.add('hidden');
    });
    actions.appendChild(cancelBtn);

    const startBtn = document.createElement('button');
    startBtn.className = 'btn btn-green';
    startBtn.textContent = canStart ? `İşe Başla (${job.jobMeta.badge})` : 'Malzeme Yok (Dükkana Git)';
    startBtn.addEventListener('click', () => {
      document.getElementById('modal-dialogue').classList.add('hidden');
      if (!canStart) {
        toast('Bu iş için çantanda gerekli malzeme yok! Dükkandan tedarik et.', 'warn');
        openShop();
        return;
      }
      if (job.type === 'fuse' || job.type === 'rcd') {
        FuseBoxGame.start(job, onRepairCompleted, () => toast('Onarım yarıda bırakıldı.', 'warn'));
      } else {
        RoomJobs.start(job, onRepairCompleted, () => toast('İş yarıda bırakıldı.', 'warn'));
      }
    });
    actions.appendChild(startBtn);

    document.getElementById('modal-dialogue').classList.remove('hidden');
  }

  // BILLING & SCAM CHOICE
  function onRepairCompleted(result) {
    const job = currentJob;
    if (!job) return;
    const h = job.house;

    const honestPay = job.pay;
    const scamPay = Math.round(job.pay * 1.55);

    const summary = document.getElementById('billing-summary');
    summary.innerHTML = `
      <div><strong>Müşteri:</strong> ${h.npc} (${h.name} — ${h.traitLabel})</div>
      <div><strong>Yapılan İş:</strong> ${job.jobMeta.badge} ${job.jobMeta.name}</div>
      <div><strong>Parça Kalitesi:</strong> ${
        result.usedBlackMarket
          ? '<span style="color:#c084fc;">Karaborsa Parça ☠️ (Riskli!)</span>'
          : '<span style="color:#34d399;">Orijinal &amp; Güvenli 🔋</span>'
      }</div>
      ${result.shocks > 0 ? `<div style="color:#fbbf24;">⚡ İş sırasında ${result.shocks} kez elektrik çarptı (-₺${result.shocks * 15}).</div>` : ''}
      <div style="margin-top:6px; color:#94a3b8;">Müşteriye nasıl fatura kesmek istersin?</div>
    `;

    const opts = document.getElementById('billing-options');
    opts.innerHTML = '';

    const optHonest = document.createElement('button');
    optHonest.className = 'bill-opt';
    optHonest.innerHTML = `
      <div class="bill-opt-title">
        <span>✅ Dürüst Fatura Kes</span>
        <span style="color:#34d399;">+₺${honestPay}</span>
      </div>
      <div class="bill-opt-desc">
        ${result.usedBlackMarket
          ? 'Normal fiyat iste. Karaborsa parça taktığın için müşteri fark etmezse yüksek kâr edersin, ama akşam arıza riski var.'
          : 'Adil ücret al. Müşteri memnun kalır, itibarın artar (+4 İtibar).'}
      </div>
    `;
    optHonest.addEventListener('click', () => finalizeJob(job, result, false, honestPay));
    opts.appendChild(optHonest);

    const chanceMap = { saf: 85, zengin: 70, pazarlikci: 35, dikkatli: 15 };
    const successPct = chanceMap[h.trait] || 50;

    const optScam = document.createElement('button');
    optScam.className = 'bill-opt shady-opt';
    optScam.innerHTML = `
      <div class="bill-opt-title">
        <span>🕶️ Müşteriyi Yanılt (Şişirilmiş Fatura)</span>
        <span style="color:#c084fc;">+₺${scamPay} (%${successPct} şans)</span>
      </div>
      <div class="bill-opt-desc">
        "İç tesisat ve topraklama kabloları da bozuktu, ekstra işçilik gerekti" diyerek fazla ücret iste.
      </div>
    `;
    optScam.addEventListener('click', () => finalizeJob(job, result, true, scamPay, successPct));
    opts.appendChild(optScam);

    document.getElementById('modal-billing').classList.remove('hidden');
  }

  function finalizeJob(job, result, isScam, amount, successPct = 100) {
    document.getElementById('modal-billing').classList.add('hidden');
    const h = job.house;

    const shockPenalty = result.shocks * 15;
    if (shockPenalty > 0) {
      state.money = Math.max(0, state.money - shockPenalty);
      state.statsToday.spent += shockPenalty;
      state.statsToday.shocks += result.shocks;
    }

    let finalPay = amount;
    let repDelta = 0;

    if (result.usedBlackMarket && h.trait === 'dikkatli' && Math.random() < 0.45) {
      SFX.bad();
      finalPay = Math.round(job.pay * 0.4);
      repDelta = -10;
      state.statsToday.scamsCaught += 1;
      toast(`${h.npc} karaborsa parçayı hemen fark etti! Sadece ₺${finalPay} ödedi (-10 İtibar).`, 'bad');
      addLog(`${h.name}: Karaborsa parça yakalandı! (-10 İtibar)`, 'bad');
    } else if (isScam) {
      if (Math.random() * 100 < successPct) {
        SFX.cash();
        repDelta = -2;
        state.statsToday.scamsSuccess += 1;
        toast(`${h.npc} bahaneyi yuttu! ₺${finalPay} tahsil ettin.`, 'warn');
        addLog(`${h.name} şişirilmiş fatura başarılı (+₺${finalPay}).`, 'warn');
      } else {
        SFX.bad();
        finalPay = Math.round(job.pay * 0.6);
        repDelta = -12;
        state.statsToday.scamsCaught += 1;
        toast(`${h.npc} yalanını yakaladı! Sadece ₺${finalPay} alabildin (-12 İtibar).`, 'bad');
        addLog(`${h.name}: Müşteriyi yanıltırken yakalandın! (-12 İtibar)`, 'bad');
      }
    } else {
      SFX.cash();
      repDelta = result.usedBlackMarket ? 1 : 4;
      toast(`${h.name} (${job.jobMeta.name}) tamamlandı! +₺${finalPay} kazandın.`, 'good');
      addLog(`${h.name} — ${job.jobMeta.name} tamamlandı (+₺${finalPay}).`, 'good');
    }

    if (result.usedBlackMarket) {
      state.blackMarketPending.push(h);
    }

    state.money += finalPay;
    state.rep = Math.max(0, Math.min(100, state.rep + repDelta));
    state.statsToday.earned += finalPay;
    state.statsToday.jobsDone += 1;

    job.solved = true;
    state.repairedToday.push(h.id);
    currentJob = null;

    renderAll();

    // Chance for an extra walk-in customer to pop into the shop between jobs
    if (!state.walkInCustomer && Math.random() < 0.35) {
      state.walkInCustomer = { ...WALKIN_CUSTOMERS[Math.floor(Math.random() * WALKIN_CUSTOMERS.length)] };
      toast(`🛎️ Dükkana müşteri geldi! ${state.walkInCustomer.name} 3'lü uzatma kablosu istiyor.`, 'good');
      renderAll();
    }

    // Check noon family visits (12:00 - 14:00)!
    checkNoonFamilyEvents();
  }

  // ===== FAMILY STORYLINE: NOON VISITS (ELİF & KEREM) =====
  function checkNoonFamilyEvents() {
    // At 12:00 -> High school son Kerem stops by on lunch break!
    if (state.hour >= 12 && !state.familyEventsToday.sonVisited) {
      const chance = state.day === 1 ? 1.0 : 0.7;
      if (Math.random() < chance) {
        state.familyEventsToday.sonVisited = true;
        openSonVisit();
        return;
      }
    }
    // At 14:00 -> Loving wife Elif randomly brings homemade food & cake!
    if (state.hour >= 14 && !state.familyEventsToday.wifeVisited) {
      const chance = state.day === 1 ? 1.0 : 0.65;
      if (Math.random() < chance) {
        state.familyEventsToday.wifeVisited = true;
        openWifeVisit();
      }
    }
  }

  function openWifeVisit() {
    const visit = WIFE_VISITS[Math.floor(Math.random() * WIFE_VISITS.length)];
    state.familyEventsToday.wifeBroughtMeal = visit.meal;

    document.getElementById('fam-avatar').textContent = '👩🏻‍🍳';
    document.getElementById('fam-title').textContent = '❤️ Eşim Elif Dükkana Geldi!';
    document.getElementById('fam-sub').textContent = `Öğle Yemeği Sürprizi • ${visit.meal}`;
    document.getElementById('fam-text').textContent = visit.text;

    const actions = document.getElementById('fam-actions');
    actions.innerHTML = '';

    const opt1 = document.createElement('button');
    opt1.className = 'bill-opt';
    opt1.innerHTML = `
      <div class="bill-opt-title"><span>🍽️ Oturup Birlikte Ye &amp; Sohbet Et</span><span style="color:#be185d;">+10 ❤️ • ⏱️ +2 Saat</span></div>
      <div class="bill-opt-desc">Elif'le keyifli bir öğle yemeği ve sohbet! Aile mutluluğu çok artar ama saat 2 saat ileri gider.</div>
    `;
    opt1.addEventListener('click', () => {
      SFX.cash();
      state.family = Math.min(100, state.family + 10);
      state.hour = Math.min(22, state.hour + 2);
      addLog(`Elif ile oturup "${visit.meal}" yiyip sohbet ettin (+10 ❤️, +2 saat geçti).`, 'good');
      toast('Elif ile harika sohbet ettin! (+10 ❤️ Aile, saat +2 saat ilerledi)', 'good');
      document.getElementById('modal-family').classList.add('hidden');
      renderAll();
    });

    const opt2 = document.createElement('button');
    opt2.className = 'bill-opt';
    opt2.innerHTML = `
      <div class="bill-opt-title"><span>☕ Hızlıca Teşekkür Et, İşe Devam Et</span><span style="color:#15803d;">+3 ❤️ • ⏱️ 0 Saat</span></div>
      <div class="bill-opt-desc">Zaman kaybetmeden işlerine yetiş, yemeği tezgah başında atıştır.</div>
    `;
    opt2.addEventListener('click', () => {
      SFX.click();
      state.family = Math.min(100, state.family + 3);
      addLog(`Elif öğlen "${visit.meal}" bıraktı, zaman kaybetmeden işe döndün (+3 ❤️).`, 'good');
      document.getElementById('modal-family').classList.add('hidden');
      renderAll();
    });

    actions.appendChild(opt1);
    actions.appendChild(opt2);
    document.getElementById('modal-family').classList.remove('hidden');
  }

  function openSonVisit() {
    const visit = SON_VISITS[Math.floor(Math.random() * SON_VISITS.length)];

    document.getElementById('fam-avatar').textContent = '🎒';
    document.getElementById('fam-title').textContent = '🎒 Oğlun Kerem Öğle Arasında Uğradı!';
    document.getElementById('fam-sub').textContent = 'Lise Öğrencisi • Harçlık İstiyor';
    document.getElementById('fam-text').textContent = visit.text;

    const actions = document.getElementById('fam-actions');
    actions.innerHTML = '';

    const giveAllowance = (amt, famDelta, msg) => {
      if (amt > state.money) {
        toast('Kasada o kadar nakit yok!', 'bad');
        return;
      }
      state.money -= amt;
      state.statsToday.spent += amt;
      state.family = Math.max(0, Math.min(100, state.family + famDelta));
      state.familyEventsToday.gaveAllowance = amt;
      if (amt > 0) SFX.cash(); else SFX.click();
      addLog(msg, famDelta >= 0 ? 'good' : 'warn');
      toast(msg, famDelta >= 0 ? 'good' : 'warn');
      document.getElementById('modal-family').classList.add('hidden');
      renderAll();
    };

    const optBig = document.createElement('button');
    optBig.className = 'bill-opt';
    optBig.innerHTML = `
      <div class="bill-opt-title"><span>💵 Bol Harçlık Ver (₺100)</span><span style="color:#fb7185;">+10 ❤️ Aile</span></div>
      <div class="bill-opt-desc">"Al bakalım aslanım, arkadaşlarına da ısmarla, derslerine iyi çalış!"</div>
    `;
    optBig.addEventListener('click', () => giveAllowance(100, 10, 'Kerem\'e ₺100 harçlık verdin, çok sevindi! (+10 ❤️)'));

    const optMid = document.createElement('button');
    optMid.className = 'bill-opt';
    optMid.innerHTML = `
      <div class="bill-opt-title"><span>💸 Harçlık Ver (₺50)</span><span style="color:#fb7185;">+5 ❤️ Aile</span></div>
      <div class="bill-opt-desc">"Al oğlum, tostunu ayranını al, öğleden sonra derse geç kalma."</div>
    `;
    optMid.addEventListener('click', () => giveAllowance(50, 5, 'Kerem\'e ₺50 öğle harçlığı verdin (+5 ❤️).'));

    const optNo = document.createElement('button');
    optNo.className = 'bill-opt';
    optNo.innerHTML = `
      <div class="bill-opt-title"><span>😅 "Bugün Kasa Sıkışık Oğlum" (₺0)</span><span style="color:#f87171;">-6 ❤️ Aile</span></div>
      <div class="bill-opt-desc">Kerem biraz üzülerek okula geri döner.</div>
    `;
    optNo.addEventListener('click', () => giveAllowance(0, -6, 'Kerem\'e bugün harçlık veremedin (-6 ❤️).'));

    actions.appendChild(optBig);
    actions.appendChild(optMid);
    actions.appendChild(optNo);
    document.getElementById('modal-family').classList.remove('hidden');
  }

  // ELECTRICIAN SHOP (Now also shows waiting 3'lü Priz walk-in customer right inside!)
  function openShop() {
    document.getElementById('shop-money').textContent = `₺${state.money.toLocaleString('tr-TR')}`;

    const walkinArea = document.getElementById('shop-walkin-area');
    if (state.walkInCustomer) {
      const c = state.walkInCustomer;
      walkinArea.innerHTML = `
        <div class="walkin-banner" style="margin-bottom:6px; cursor:default;">
          <div class="walkin-banner-top">
            <span>🛎️ Tezgah Önünde Müşteri Bekliyor!</span>
            <span>+₺${c.pay}</span>
          </div>
          <div class="walkin-banner-sub" style="margin:6px 0 8px;">
            ${c.avatar} <strong>${c.name}:</strong> "${c.text}"
          </div>
          <button id="btn-shop-start-wb" class="btn btn-green" style="width:100%;">
            🔌 Tezgaha Geç &amp; Sıfırdan ${c.lengthM}m 3'lü Priz Yap (Stok: ${state.inv.extKits})
          </button>
        </div>
      `;
      walkinArea.querySelector('#btn-shop-start-wb').addEventListener('click', () => {
        SFX.click();
        document.getElementById('modal-shop').classList.add('hidden');
        openWalkInWorkbench();
      });
    } else {
      walkinArea.innerHTML = `
        <div class="info-chip" style="margin-bottom:6px; display:flex; justify-content:space-between; align-items:center;">
          <span>🔌 Şu an dükkanda 3'lü priz bekleyen müşteri yok. (Elindeki set: <strong>${state.inv.extKits}</strong>)</span>
          <button id="btn-shop-practice-wb" class="btn btn-amber" style="padding:5px 10px; font-size:11px;">
            Tezgahta Yap &amp; Sat (+₺240)
          </button>
        </div>
      `;
      walkinArea.querySelector('#btn-shop-practice-wb').addEventListener('click', () => {
        SFX.click();
        state.walkInCustomer = { ...WALKIN_CUSTOMERS[Math.floor(Math.random() * WALKIN_CUSTOMERS.length)] };
        document.getElementById('modal-shop').classList.add('hidden');
        openWalkInWorkbench();
      });
    }

    const grid = document.getElementById('shop-items');
    grid.innerHTML = '';

    SHOP_CATALOG.forEach(item => {
      const card = document.createElement('div');
      card.className = 'shop-item';
      card.innerHTML = `
        <div class="shop-item-head">
          <span>${item.icon} ${item.name}</span>
          <span class="shop-price">₺${item.price}</span>
        </div>
        <p class="shop-desc">${item.desc}</p>
        <button class="btn btn-primary" ${state.money < item.price ? 'disabled' : ''}>
          Satın Al (₺${item.price})
        </button>
      `;
      card.querySelector('button').addEventListener('click', () => {
        if (state.money < item.price) return;
        state.money -= item.price;
        state.inv[item.itemKey] += item.qty;
        state.statsToday.spent += item.price;
        SFX.cash();
        toast(`+${item.qty} ${item.name} alındı (-₺${item.price}).`, 'good');
        addLog(`Dükkandan ${item.name} alındı (-₺${item.price}).`);
        renderAll();
        openShop();
      });
      grid.appendChild(card);
    });

    document.getElementById('modal-shop').classList.remove('hidden');
  }

  // SCRAPYARD
  function openScrapyard() {
    const body = document.getElementById('scrap-body');
    const count = state.inv.scrapFuses;
    const unit = state.scrapPrice;
    const total = count * unit;

    document.getElementById('scrap-quote').textContent = unit >= 60
      ? `"Bugün bakır borsası uçtu usta! Yanık sigorta/röle hurdasına tanesi ₺${unit} veriyorum!"`
      : unit <= 42
        ? `"Piyasa biraz durgun usta, bugün tanesi ₺${unit}. İstersen yarına beklet."`
        : `"Getir yanık sigortaları usta, tanesini ₺${unit}'den nakit alayım!"`;

    body.innerHTML = `
      <div class="scrap-row">
        <div>
          <strong>♻️ Arızalı (Yanık) Parça Hurdası</strong>
          <div style="font-size:12px; color:#94a3b8;">Çantanda: <strong>${count} adet</strong> • Günlük Hurda Fiyatı: <strong>₺${unit}/adet</strong></div>
        </div>
        <div style="display:flex; gap:8px;">
          <button id="btn-sell-1" class="btn btn-amber" ${count < 1 ? 'disabled' : ''}>1 Sat (+₺${unit})</button>
          <button id="btn-sell-all" class="btn btn-green" ${count < 1 ? 'disabled' : ''}>Hepsini Sat (+₺${total})</button>
        </div>
      </div>
    `;

    body.querySelector('#btn-sell-1').addEventListener('click', () => sellScrap(1));
    body.querySelector('#btn-sell-all').addEventListener('click', () => sellScrap(count));

    document.getElementById('modal-scrap').classList.remove('hidden');
  }

  function sellScrap(qty) {
    if (qty <= 0 || state.inv.scrapFuses < qty) return;
    const gain = qty * state.scrapPrice;
    state.inv.scrapFuses -= qty;
    state.money += gain;
    state.statsToday.scrapEarned += gain;
    SFX.cash();
    toast(`${qty} hurda parça satıldı (+₺${gain})!`, 'good');
    addLog(`Hurdacı Osman'a ${qty} hurda satıldı (+₺${gain}).`, 'good');
    renderAll();
    openScrapyard();
  }

  // BLACK MARKET
  function openBlackMarket() {
    document.getElementById('black-money').textContent = `₺${state.money.toLocaleString('tr-TR')}`;
    const grid = document.getElementById('black-items');
    grid.innerHTML = '';

    BLACK_MARKET_CATALOG.forEach(item => {
      const card = document.createElement('div');
      card.className = 'shop-item';
      card.innerHTML = `
        <div class="shop-item-head">
          <span>${item.icon} ${item.name}</span>
          <span class="shop-price" style="color:#c084fc;">₺${item.price}</span>
        </div>
        <p class="shop-desc">${item.desc}</p>
        <button class="btn btn-purple" ${state.money < item.price ? 'disabled' : ''}>
          El Altından Al (₺${item.price})
        </button>
      `;
      card.querySelector('button').addEventListener('click', () => {
        if (state.money < item.price) return;
        state.money -= item.price;
        state.inv[item.itemKey] += item.qty;
        state.statsToday.spent += item.price;
        SFX.click();
        toast(`+${item.qty} ${item.name} alındı (-₺${item.price}).`, 'warn');
        addLog(`Arka sokaktan ${item.name} alındı (-₺${item.price}).`, 'warn');
        renderAll();
        openBlackMarket();
      });
      grid.appendChild(card);
    });

    document.getElementById('modal-blackmarket').classList.remove('hidden');
  }

  // EVENING RETURN HOME + DAY END SUMMARY
  function openDayEnd() {
    let callbackFines = 0;
    let callbackLogs = [];

    // Check black market fuses installed today for overnight failure
    state.blackMarketPending.forEach(h => {
      if (Math.random() < 0.35) {
        const fine = 150;
        callbackFines += fine;
        state.rep = Math.max(0, state.rep - 8);
        callbackLogs.push(`⚠️ ${h.name} (${h.npc}): Taktığın karaborsa parça akşam arıza yaptı! -₺${fine} tazminat, -8 İtibar.`);
      }
    });

    // Check Illegal Meter Bypass (low chance to stay secret!)
    if (state.illegalDoneToday) {
      const ill = state.illegalDoneToday;
      const stayedSecret = (Math.random() * 100) < ill.keepSecretChance;
      if (stayedSecret) {
        callbackLogs.push(`🕶️ ${ill.locName}: Kaçak hat bugünlük TEDAŞ denetimine yakalanmadı... Şimdilik şanslısın!`);
      } else {
        callbackFines += ill.fine;
        state.rep = Math.max(0, state.rep - 18);
        callbackLogs.push(`🚨 TEDAŞ DENETİMİ! ${ill.locName}'ndeki kaçak hat tespit edildi! -₺${ill.fine} ağır ceza, -18 İtibar!`);
      }
    }

    const totalExpenses = RENT_PER_DAY + callbackFines;
    state.money = Math.max(0, state.money - totalExpenses);

    const net = state.statsToday.earned + state.statsToday.scrapEarned - state.statsToday.spent - totalExpenses;

    // Build heartwarming evening family scene!
    const famLines = [];
    if (state.statsToday.shocks > 0) {
      famLines.push('👩🏻 <strong>Elif:</strong> "Ay canım, elin hafif kızarmış! Yine ana şalteri kapatmadan mı çalıştın? Lütfen kendine dikkat et!"');
    } else if (state.familyEventsToday.wifeBroughtMeal) {
      famLines.push(`👩🏻 <strong>Elif:</strong> "Hoş geldin hayatım! Öğlen getirdiğim ${state.familyEventsToday.wifeBroughtMeal.toLowerCase()} beğendin mi? Akşam çayı demlendi bile."`);
    } else {
      famLines.push('👩🏻 <strong>Elif:</strong> "Hoş geldin canım! Çok yorulmuşsundur, hemen sıcak akşam yemeğini koyuyorum."');
    }

    if (state.familyEventsToday.gaveAllowance >= 50) {
      famLines.push('🎒 <strong>Kerem:</strong> "Baba hoş geldin! Öğlen verdiğin harçlık için çok sağ ol, lisede fizik dersinden de yüksek not aldım!"');
    } else if (state.familyEventsToday.gaveAllowance === 0) {
      famLines.push('🎒 <strong>Kerem:</strong> "Hoş geldin baba... Derslerimi bitirdim, yarın işler daha iyi gider inşallah."');
    } else {
      famLines.push('🎒 <strong>Kerem:</strong> "Hoş geldin baba! Bugün lisede elektrik devresi işledik, seni anlattım arkadaşlara!"');
    }

    document.getElementById('dayend-title').textContent = `🏡 Akşam Eve Dönüş — Gün ${state.day} Sonu`;
    document.getElementById('dayend-family-scene').innerHTML = `
      <div class="fam-scene-head">❤️ Akşam Sofrası (Aile Mutluluğu: ${state.family}/100)</div>
      <div>${famLines.join('<br><br>')}</div>
    `;

    document.getElementById('dayend-body').innerHTML = `
      <div class="dayend-row"><span>Tamamlanan İş</span><strong>${state.statsToday.jobsDone} ev</strong></div>
      <div class="dayend-row"><span>İş Geliri</span><strong style="color:#34d399;">+₺${state.statsToday.earned}</strong></div>
      <div class="dayend-row"><span>Hurda Satış Geliri</span><strong style="color:#34d399;">+₺${state.statsToday.scrapEarned}</strong></div>
      <div class="dayend-row"><span>Malzeme &amp; Harçlık Harcaması</span><strong style="color:#f87171;">-₺${state.statsToday.spent}</strong></div>
      <div class="dayend-row"><span>Dükkan Kirası &amp; Ev Gideri</span><strong style="color:#f87171;">-₺${RENT_PER_DAY}</strong></div>
      ${callbackFines > 0 ? `<div class="dayend-row"><span>Karaborsa Tazminatı</span><strong style="color:#f87171;">-₺${callbackFines}</strong></div>` : ''}
      <div class="dayend-row" style="font-size:16px; border-top:1px solid #475569; margin-top:6px; padding-top:10px;">
        <span>Günlük Net Kâr</span>
        <strong style="color:${net >= 0 ? '#34d399' : '#f87171'};">${net >= 0 ? '+' : ''}₺${net}</strong>
      </div>
      ${callbackLogs.length > 0 ? `<div style="margin-top:8px; background:rgba(239,68,68,0.15); border:1px solid #ef4444; padding:10px; border-radius:8px; font-size:12px;">${callbackLogs.join('<br>')}</div>` : ''}
      <div style="margin-top:6px; font-size:12px; color:#94a3b8;">
        Mevcut Kasa: <strong>₺${state.money.toLocaleString('tr-TR')}</strong> • İtibar: <strong>${state.rep}/100</strong> • Aile: <strong>${state.family}/100</strong>
      </div>
    `;

    updateHUD();
    document.getElementById('modal-dayend').classList.remove('hidden');
  }

  // ===== NPC SHOP VISIT =====
  function openNpcShopModal(shop) {
    document.getElementById('chat-avatar').textContent = shop.icon;
    document.getElementById('chat-npc-name').textContent = `${shop.name} (${shop.owner})`;
    document.getElementById('chat-text').textContent = `"${shop.blurb}"`;

    const opts = document.getElementById('chat-options');
    opts.innerHTML = '';

    const btnGreet = document.createElement('button');
    btnGreet.className = 'bill-opt';
    btnGreet.innerHTML = `<div class="bill-opt-title"><span>☕ "Hayırlı işler komşu!"</span></div>`;
    btnGreet.addEventListener('click', () => {
      SFX.click();
      document.getElementById('chat-text').textContent =
        `"Sağ olasın usta! ${shop.owner} olarak her zaman beklerim, bir elektrik işimiz olursa ilk seni ararız."`;
    });

    const btnBye = document.createElement('button');
    btnBye.className = 'bill-opt';
    btnBye.innerHTML = `<div class="bill-opt-title"><span>👋 Dükkandan Çık</span></div>`;
    btnBye.addEventListener('click', () => {
      SFX.click();
      document.getElementById('modal-npc-chat').classList.add('hidden');
    });

    opts.appendChild(btnGreet);
    opts.appendChild(btnBye);
    document.getElementById('modal-npc-chat').classList.remove('hidden');
  }

  // ===== WANDERING NPC CHAT =====
  function openNpcChat(npc) {
    document.getElementById('chat-avatar').textContent = npc.avatar;
    document.getElementById('chat-npc-name').textContent = npc.name;
    document.getElementById('chat-text').textContent = npc.greet;

    const opts = document.getElementById('chat-options');
    opts.innerHTML = '';

    const btnWork = document.createElement('button');
    btnWork.className = 'bill-opt';
    btnWork.innerHTML = `<div class="bill-opt-title"><span>💼 "İşler nasıl gidiyor, kasabada neler var?"</span></div>`;
    btnWork.addEventListener('click', () => {
      SFX.click();
      document.getElementById('chat-text').textContent = npc.workTalk;
    });

    const btnLife = document.createElement('button');
    btnLife.className = 'bill-opt';
    btnLife.innerHTML = `<div class="bill-opt-title"><span>☀️ "Gündelik hayattan sohbet et"</span></div>`;
    btnLife.addEventListener('click', () => {
      SFX.click();
      document.getElementById('chat-text').textContent = npc.lifeTalk;
      if (!state.chattedNpcsToday.includes(npc.id)) {
        state.chattedNpcsToday.push(npc.id);
        state.rep = Math.min(100, state.rep + 1);
        toast(`${npc.name} ile keyifli sohbet! (+1 İtibar)`, 'good');
        updateHUD();
      }
    });

    const btnBye = document.createElement('button');
    btnBye.className = 'bill-opt';
    btnBye.innerHTML = `<div class="bill-opt-title"><span>👋 "Kolay gelsin, görüşürüz!"</span></div>`;
    btnBye.addEventListener('click', () => {
      SFX.click();
      document.getElementById('modal-npc-chat').classList.add('hidden');
    });

    opts.appendChild(btnWork);
    opts.appendChild(btnLife);
    opts.appendChild(btnBye);
    document.getElementById('modal-npc-chat').classList.remove('hidden');
  }

  // ===== INDUSTRIAL SITES & ILLEGAL METER BYPASS MINIGAME =====
  let illState = null;

  function bindIllegalUI() {
    document.getElementById('btn-abort-ill').addEventListener('click', () => {
      illState = null;
      document.getElementById('modal-illegal').classList.add('hidden');
      toast('Kaçak hattan vazgeçtin — dürüstlük en iyisidir.', 'good');
    });

    document.getElementById('btn-finish-ill').addEventListener('click', () => {
      if (!illState || !illState.coverClosed) return;
      const offer = illState.offer;
      offer.resolved = true;
      state.illegalDoneToday = offer;
      state.money += offer.pay;
      state.statsToday.earned += offer.pay;
      state.statsToday.jobsDone += 1;
      SFX.cash();
      document.getElementById('modal-illegal').classList.add('hidden');
      illState = null;
      toast(`🕶️ Kaçak hat bağlandı! Elden +₺${offer.pay} aldın (Akşam TEDAŞ denetimi riski var!).`, 'warn');
      addLog(`${offer.locName}: Kaçak elektrik hattı çekildi (+₺${offer.pay}, yüksek risk!).`, 'warn');
      renderAll();
    });
  }

  function handleIndustrialClick(b) {
    const offer = state.illegalOffer;
    if (!offer || offer.resolved || offer.locId !== b.id) {
      toast(`${b.name}: Şu an burada aktif bir elektrik işi yok.`, 'info');
      return;
    }
    openIllegalBypass(offer);
  }

  function openIllegalBypass(offer) {
    illState = {
      offer,
      tool: 'pliers',
      sealCut: false,
      bridged: false,
      coverClosed: false
    };
    document.getElementById('ill-title').textContent = `🕶️ Kaçak Hat (Sayaç Bypass) — ${offer.locName}`;
    document.getElementById('ill-subtitle').textContent =
      `${offer.boss}: Teklif ₺${offer.pay} • Gizli kalma şansı: %${offer.keepSecretChance}`;
    document.getElementById('ill-alert').classList.add('hidden');
    renderIllegal();
    document.getElementById('modal-illegal').classList.remove('hidden');
  }

  function renderIllegal() {
    if (!illState) return;
    const ws = document.getElementById('ill-workspace');
    const alertEl = document.getElementById('ill-alert');
    const showIllAlert = (m) => { alertEl.textContent = m; alertEl.classList.remove('hidden'); };

    ws.innerHTML = `
      <div class="meter-box">
        <div style="font-size:12px; color:#94a3b8; font-weight:800;">TRİFAZE SANAYİ ELEKTRİK SAYACI</div>
        <div class="meter-lcd">${illState.bridged ? '00.00 kW (BYPASS!)' : '48.65 kW (AKTİF)'}</div>
        <div id="ill-seal-btn" class="meter-seal ${illState.sealCut ? 'cut' : ''}">
          ${illState.sealCut ? '✂️ TEDAŞ Mührü Kesildi' : '🔒 TEDAŞ Güvenlik Mührü (Pense ile Kes)'}
        </div>
        <div class="meter-terminals">
          <button id="ill-bridge-btn" class="meter-term-btn ${illState.bridged ? 'bridged' : ''}">
            ${illState.bridged ? '⚡ Giriş ↔ Çıkış Köprülendi (Sayaç Devre Dışı)' : '🔌 Giriş Fazını Çıkışa Köprüle (Köprü Kablosu)'}
          </button>
        </div>
        <button id="ill-cover-btn" class="btn ${illState.coverClosed ? 'btn-green' : 'btn-amber'}">
          ${illState.coverClosed ? '✅ Sayaç Kapağı Vidalandı' : '🪛 Sayaç Kapağını Kapat & Vidala'}
        </button>
      </div>
    `;

    ws.querySelector('#ill-seal-btn').addEventListener('click', () => {
      if (illState.sealCut) return;
      if (illState.tool !== 'pliers') { showIllAlert('Mührü kesmek için Pense (✂️) seç!'); return; }
      illState.sealCut = true;
      SFX.screw();
      alertEl.classList.add('hidden');
      renderIllegal();
    });

    ws.querySelector('#ill-bridge-btn').addEventListener('click', () => {
      if (illState.bridged) return;
      if (!illState.sealCut) { showIllAlert('Önce Pense (✂️) ile TEDAŞ mührünü kesmelisin.'); return; }
      if (illState.tool !== 'jumper') { showIllAlert('Sayacı devre dışı bırakmak için Köprü Kablosu (⚡) seç!'); return; }
      illState.bridged = true;
      SFX.wire();
      alertEl.classList.add('hidden');
      renderIllegal();
    });

    ws.querySelector('#ill-cover-btn').addEventListener('click', () => {
      if (illState.coverClosed) return;
      if (!illState.bridged) { showIllAlert('Önce köprü kablosunu bağla!'); return; }
      if (illState.tool !== 'screwdriver') { showIllAlert('Kapağı kapatmak için Tornavida (🪛) seç!'); return; }
      illState.coverClosed = true;
      SFX.install();
      alertEl.classList.add('hidden');
      renderIllegal();
    });

    const dock = document.getElementById('ill-dock');
    dock.innerHTML = '';
    [
      { id: 'pliers',      icon: '✂️', name: 'Pense',        desc: 'TEDAŞ mührünü kes' },
      { id: 'jumper',      icon: '⚡', name: 'Köprü Kablosu', desc: 'Sayacı bypass et' },
      { id: 'screwdriver', icon: '🪛', name: 'Tornavida',     desc: 'Kapağı vidala' }
    ].forEach(t => {
      const btn = document.createElement('button');
      btn.className = 'tool-btn' + (illState.tool === t.id ? ' active' : '');
      btn.innerHTML = `<span class="tool-icon">${t.icon}</span><span class="tool-name">${t.name}</span><span class="tool-desc">${t.desc}</span>`;
      btn.addEventListener('click', () => {
        illState.tool = t.id;
        SFX.click();
        renderIllegal();
      });
      dock.appendChild(btn);
    });

    document.getElementById('btn-finish-ill').disabled = !illState.coverClosed;
  }

  return { init };
})();

window.addEventListener('DOMContentLoaded', () => Game.init());
