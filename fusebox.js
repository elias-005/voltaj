// Interactive Fuse Box & RCD Diagnosis/Repair Minigame
// Includes: Visibly burnt fuses, Multimeter probing, RCD 30mA TEST button,
// Screwdriver loosening/tightening, Pliers (Pense) wire-tip stripping, and Live Educational Coach.
const FuseBoxGame = (() => {
  let state = null;
  let onCompleteCallback = null;
  let onAbortCallback = null;
  let getInventory = null;
  let consumePart = null;
  let addScrap = null;

  const container = () => document.getElementById('fusebox-container');

  function init({ inventoryGetter, partConsumer, scrapAdder }) {
    getInventory = inventoryGetter;
    consumePart = partConsumer;
    addScrap = scrapAdder;

    document.querySelectorAll('#modal-repair .tool-btn').forEach(btn => {
      btn.addEventListener('click', () => {
        if (!state) return;
        setTool(btn.dataset.tool);
        SFX.click();
      });
    });

    document.getElementById('btn-abort-repair').addEventListener('click', () => {
      if (onAbortCallback) onAbortCallback();
      close();
    });

    document.getElementById('btn-finish-repair').addEventListener('click', () => {
      if (!state || !isRepairComplete()) return;
      const allParts = [state.rcd, ...state.fuses];
      const result = {
        usedBlackMarket: allParts.some(p => p.installedType === 'black'),
        shocks: state.shocks,
        strippedCount: state.strippedCount
      };
      const cb = onCompleteCallback;
      close();
      if (cb) cb(result);
    });
  }

  function start(job, onComplete, onAbort) {
    onCompleteCallback = onComplete;
    onAbortCallback = onAbort;

    const isRcdJob = job.type === 'rcd';
    const fuseCount = job.house.kind === 'villa' ? 4 : 3;
    const shuffled = [...CIRCUIT_TEMPLATES].sort(() => Math.random() - 0.5).slice(0, fuseCount);
    const faultIndex = isRcdJob ? -1 : Math.floor(Math.random() * fuseCount);

    const makeModule = ({ id, label, amp, isRcd, isFaulty }) => {
      const visiblyBurnt = isFaulty && Math.random() < 0.58;
      // Faulty parts have at least one oxidized/burnt wire end that must be stripped with Pliers
      const topOxidized = isFaulty;
      const bottomOxidized = isFaulty && Math.random() < 0.6;
      return {
        id,
        label,
        amp,
        isRcd,
        isFaulty,
        visiblyBurnt,
        diagnosed: visiblyBurnt, // visibly burnt is already spotted, still good to verify
        switchOn: true,
        topScrewLoose: false,
        bottomScrewLoose: false,
        topWireDetached: false,
        bottomWireDetached: false,
        topWireOxidized: topOxidized,
        bottomWireOxidized: bottomOxidized,
        topWireStripped: false,
        bottomWireStripped: false,
        removed: false,
        installedType: null // 'std' | 'rcd' | 'black'
      };
    };

    state = {
      job,
      isRcdJob,
      coverOpen: false,
      mainOn: true,
      tool: 'hand',
      shocks: 0,
      strippedCount: 0,
      foundFault: false,
      rcd: makeModule({
        id: 'rcd',
        label: 'KAÇAK AKIM',
        amp: '30mA',
        isRcd: true,
        isFaulty: isRcdJob
      }),
      fuses: shuffled.map((tpl, idx) => makeModule({
        id: `f${idx}`,
        label: tpl.label,
        amp: tpl.amp,
        isRcd: false,
        isFaulty: idx === faultIndex
      }))
    };

    document.getElementById('repair-title').textContent = isRcdJob
      ? `🛡️ Kaçak Akım Rölesi Değişimi — ${job.house.name}`
      : `⚡ Sigorta Kutusu Onarımı — ${job.house.name}`;
    document.getElementById('repair-subtitle').textContent =
      `${job.house.npc}: "${job.dialogue}"`;

    resetMultimeter();
    hideAlert();
    setTool('hand');
    updateDockCounts();
    render();
    document.getElementById('modal-repair').classList.remove('hidden');
  }

  function close() {
    document.getElementById('modal-repair').classList.add('hidden');
    state = null;
  }

  function setTool(tool) {
    if (!state) return;
    state.tool = tool;
    document.querySelectorAll('#modal-repair .tool-btn').forEach(b => {
      b.classList.toggle('active', b.dataset.tool === tool);
    });
  }

  function updateDockCounts() {
    const inv = getInventory();
    document.getElementById('dock-std-count').textContent = `Stok: ${inv.stdFuses}`;
    document.getElementById('dock-rcd-count').textContent = `Stok: ${inv.rcdUnits}`;
    document.getElementById('dock-black-count').textContent =
      `Sig:${inv.blackFuses} / Kçk:${inv.blackRcds}`;
  }

  function resetMultimeter() {
    document.getElementById('mm-value').textContent = '---.- V';
    document.getElementById('mm-status').textContent = 'Prob dokundurun';
    document.getElementById('mm-led-ok').className = 'mm-led';
    document.getElementById('mm-led-fault').className = 'mm-led';
  }

  function setMultimeterReading(volts, statusText, mode) {
    document.getElementById('mm-value').textContent = volts;
    document.getElementById('mm-status').textContent = statusText;
    document.getElementById('mm-led-ok').className = 'mm-led' + (mode === 'ok' ? ' lit-ok' : '');
    document.getElementById('mm-led-fault').className = 'mm-led' + (mode === 'fault' ? ' lit-fault' : '');
  }

  function showAlert(msg) {
    const el = document.getElementById('repair-alert');
    el.textContent = msg;
    el.classList.remove('hidden');
  }

  function hideAlert() {
    document.getElementById('repair-alert').classList.add('hidden');
  }

  function triggerShock() {
    state.shocks += 1;
    SFX.shock();
    showAlert('⚡ ÇARPILDIN! 220V canlı hatta çalışmak ölümcül risk taşır. Önce El (✋) aracıyla ANA ŞALTERİ kapat!');
    const stage = document.querySelector('.fusebox-stage');
    stage.classList.remove('shock-flash');
    void stage.offsetWidth;
    stage.classList.add('shock-flash');
  }

  function allModules() {
    return [state.rcd, ...state.fuses];
  }

  function isRepairComplete() {
    if (!state || !state.coverOpen || !state.mainOn) return false;
    return allModules().every(m =>
      !m.isFaulty &&
      !m.removed &&
      !m.topScrewLoose &&
      !m.bottomScrewLoose &&
      !m.topWireDetached &&
      !m.bottomWireDetached &&
      !m.topWireOxidized &&
      !m.bottomWireOxidized &&
      m.switchOn
    );
  }

  function updateEducationalCoach() {
    const titleEl = document.getElementById('repair-edu-title');
    const descEl = document.getElementById('repair-edu-desc');
    const mods = allModules();
    const faultyMod = mods.find(m => m.isFaulty && !m.removed);
    const emptyMod = mods.find(m => m.removed);
    const oxidizedMod = mods.find(m => (m.topWireOxidized || m.bottomWireOxidized) && (m.topWireDetached || m.bottomWireDetached || m.removed));
    const looseOrDetached = mods.find(m => !m.removed && (m.topWireDetached || m.bottomWireDetached || m.topScrewLoose || m.bottomScrewLoose));

    if (!state.coverOpen) {
      titleEl.textContent = 'Adım 1 — Panoyu Aç:';
      descEl.textContent = 'Sigorta kutusunun kapağına tıkla. Bazı yanık sigortalar dışından isli görünür, bazıları ise sadece ölçümle anlaşılır.';
    } else if (!state.foundFault && faultyMod) {
      titleEl.textContent = state.isRcdJob ? 'Adım 2 — Kaçak Akım Testi:' : 'Adım 2 — Multimetre ile Arıza Tespiti:';
      descEl.textContent = state.isRcdJob
        ? 'El (✋) ile Kaçak Akım Rölesindeki sarı "TEST" butonuna bas veya Multimetre (📟) ile ölç. Sağlam röle TEST tuşunda hemen atar!'
        : (faultyMod.visiblyBurnt
          ? 'Dikkat! İsli/yanık bir sigorta görünüyor. Yine de Multimetre (📟) seçip voltajı ölçerek arızayı doğrula (220V yerine düşük/0V okunur).'
          : 'Dıştan yanık izi yok! Multimetre (📟) aracını seçip her sigortaya dokundur; sağlam hat ~220V, arızalı sigorta 0V/düşük voltaj verir.');
    } else if (faultyMod && state.mainOn) {
      titleEl.textContent = 'Adım 3 — İş Güvenliği (Önemli!):';
      descEl.textContent = 'Arızalı parçayı buldun! Tornavida veya penseye geçmeden önce El (✋) ile sarı ANA ŞALTERİ "O" konumuna indirip elektriği kes.';
    } else if (faultyMod && !state.mainOn) {
      titleEl.textContent = 'Adım 4 — Arızalı Parçayı Sök:';
      descEl.textContent = 'Tornavida (🪛) ile arızalı parçanın üst & alt cıvatalarını gevşet, sonra El (✋) ile iki kabloyu ayırıp parçayı yuvadan çıkar.';
    } else if (oxidizedMod) {
      titleEl.textContent = 'Adım 5 — Kablo Uçlarını Soyup Yenile (Pense):';
      descEl.textContent = 'Yanık parçadan çıkan kablo ucu oksitlenmiş (🔥)! Pense (✂️) aracını seçip kararmış kablolara tıkla; taze parlak bakır açığa çıksın ki yeni bağlantıda ark yapmasın.';
    } else if (emptyMod) {
      titleEl.textContent = 'Adım 6 — Yeni Parçayı Tak:';
      descEl.textContent = emptyMod.isRcd
        ? 'Alttan "Kaçak Akım (🛡️)" veya "Karaborsa (☠️)" seçip boş yuvaya tıkla.'
        : 'Alttan "Orijinal Sigorta (🔋)" veya "Karaborsa (☠️)" seçip boş yuvaya tıkla.';
    } else if (looseOrDetached) {
      titleEl.textContent = 'Adım 7 — Kabloları Bağla & Cıvataları Sık:';
      descEl.textContent = 'El (✋) ile ayrık kabloları yeni yuvaya tak, ardından Tornavida (🪛) ile üst ve alt cıvataları iyice sık (gevşek klemens yangın çıkarır!).';
    } else if (!state.mainOn || mods.some(m => !m.switchOn)) {
      titleEl.textContent = 'Adım 8 — Enerjiyi Ver:';
      descEl.textContent = 'Bağlantılar kusursuz! El (✋) aracıyla tüm sigortaları ve Ana Şalteri "I" (AÇIK) konumuna getirip eve enerjiyi ver.';
    } else {
      titleEl.textContent = 'Harika İş Usta! ✅';
      descEl.textContent = 'Tüm bağlantılar sıkı, kablo uçları yenilendi ve hatta 220V enerji güvenli şekilde verildi. Artık faturanı kesebilirsin!';
    }
  }

  function updateChecklist() {
    const mods = allModules();
    const anyRemovedOrReplaced = mods.some(m => m.removed || m.installedType !== null);
    const anyOxidizedLeft = mods.some(m => m.topWireOxidized || m.bottomWireOxidized);
    const allInstalledAndTight = mods.every(m =>
      !m.isFaulty && !m.removed && !m.topScrewLoose && !m.bottomScrewLoose &&
      !m.topWireDetached && !m.bottomWireDetached && !m.topWireOxidized && !m.bottomWireOxidized
    );

    const setDone = (id, done) => document.getElementById(id).classList.toggle('done', !!done);
    setDone('step-lid', state.coverOpen);
    setDone('step-measure', state.foundFault);
    setDone('step-poweroff', !state.mainOn || allInstalledAndTight);
    setDone('step-remove', anyRemovedOrReplaced);
    setDone('step-strip', !anyOxidizedLeft && anyRemovedOrReplaced);
    setDone('step-install', allInstalledAndTight);
    setDone('step-poweron', isRepairComplete());

    document.getElementById('btn-finish-repair').disabled = !isRepairComplete();
    updateEducationalCoach();
  }

  function handleOpenCover() {
    if (!state || state.coverOpen) return;
    state.coverOpen = true;
    SFX.lidOpen();
    hideAlert();
    render();
  }

  function handleToggleMain() {
    if (!state || !state.coverOpen) return;
    if (state.tool !== 'hand') {
      showAlert('Ana şalteri açıp kapatmak için El (✋) aracını seç.');
      return;
    }
    state.mainOn = !state.mainOn;
    SFX.switchFlip(state.mainOn);
    hideAlert();
    render();
  }

  function handleRcdTest(mod) {
    if (!state.mainOn) {
      SFX.click();
      showAlert('Kaçak Akım TEST butonu sadece Ana Şalter AÇIK iken çalışır.');
      return;
    }
    if (!mod.switchOn) {
      showAlert('TEST yapmak için önce Kaçak Akım şalterini AÇIK (I) yap.');
      return;
    }
    hideAlert();
    if (mod.isFaulty) {
      mod.diagnosed = true;
      state.foundFault = true;
      SFX.beepFault();
      setMultimeterReading('FAIL', 'RCD TEST: Röle ATMADI! (ARIZALI)', 'fault');
      showAlert('⚠️ TEST tuşuna basılmasına rağmen Kaçak Akım Rölesi atmadı! Bu röle bozulmuş, mutlaka değiştirilmeli.');
    } else {
      mod.switchOn = false;
      SFX.switchFlip(false);
      setMultimeterReading('30mA OK', 'RCD sağlam! TEST ile attı.', 'ok');
    }
    render();
  }

  function handleToggleSwitch(mod) {
    if (state.tool === 'multimeter') {
      handleProbe(mod);
      return;
    }
    if (state.tool !== 'hand') {
      showAlert('Şalteri çevirmek için El (✋) aracını kullan.');
      return;
    }
    mod.switchOn = !mod.switchOn;
    SFX.switchFlip(mod.switchOn);
    hideAlert();
    render();
  }

  function handleProbe(mod) {
    if (mod.removed) {
      setMultimeterReading('0.0 V', 'Yuva boş', 'none');
      return;
    }
    if (!state.mainOn) {
      SFX.click();
      setMultimeterReading('0.0 V', 'Ana şalter KAPALI!', 'none');
      showAlert('Voltaj ölçmek için Ana Şalterin AÇIK olması gerekir.');
      return;
    }
    hideAlert();
    if (!mod.switchOn) {
      SFX.click();
      setMultimeterReading('0.0 V', `${mod.label} şalteri kapalı`, 'none');
      return;
    }
    if (mod.isFaulty) {
      mod.diagnosed = true;
      state.foundFault = true;
      SFX.beepFault();
      const erratic = (Math.random() * 8).toFixed(1);
      setMultimeterReading(`${erratic} V`, `ARIZA: ${mod.label} bozuk!`, 'fault');
    } else {
      SFX.beepOk();
      const v = (219.5 + Math.random() * 2.4).toFixed(1);
      setMultimeterReading(`${v} V`, `${mod.label} normal (220V)`, 'ok');
    }
    render();
  }

  function handleScrewClick(mod, pos) {
    if (state.tool === 'multimeter') {
      handleProbe(mod);
      return;
    }
    if (state.tool !== 'screwdriver') {
      showAlert('Cıvataları gevşetmek veya sıkmak için Tornavida (🪛) seç.');
      return;
    }
    if (state.mainOn) {
      triggerShock();
      return;
    }
    hideAlert();
    if (pos === 'top') {
      if (mod.topWireDetached && mod.topScrewLoose) {
        showAlert('Önce üst kabloyu elinle yerine tak, sonra cıvatayı sık.');
        return;
      }
      mod.topScrewLoose = !mod.topScrewLoose;
    } else {
      if (mod.bottomWireDetached && mod.bottomScrewLoose) {
        showAlert('Önce alt kabloyu elinle yerine tak, sonra cıvatayı sık.');
        return;
      }
      mod.bottomScrewLoose = !mod.bottomScrewLoose;
    }
    SFX.screw();
    render();
  }

  function handleWireClick(mod, pos) {
    if (state.tool === 'multimeter') {
      handleProbe(mod);
      return;
    }
    if (state.mainOn) {
      triggerShock();
      return;
    }

    const isTop = pos === 'top';
    const isDetached = isTop ? mod.topWireDetached : mod.bottomWireDetached;
    const isOxidized = isTop ? mod.topWireOxidized : mod.bottomWireOxidized;
    const isScrewLoose = isTop ? mod.topScrewLoose : mod.bottomScrewLoose;

    // PLIERS (PENSE) -> Strip oxidized/burnt wire end!
    if (state.tool === 'pliers') {
      if (!isDetached && !mod.removed) {
        showAlert('Kablo ucunu soymak için önce cıvatayı gevşetip kabloyu El (✋) ile ayırmalısın.');
        return;
      }
      if (!isOxidized) {
        showAlert('Bu kablonun bakır ucu zaten temiz ve sağlam.');
        return;
      }
      if (isTop) {
        mod.topWireOxidized = false;
        mod.topWireStripped = true;
      } else {
        mod.bottomWireOxidized = false;
        mod.bottomWireStripped = true;
      }
      state.strippedCount += 1;
      SFX.screw();
      hideAlert();
      render();
      return;
    }

    if (state.tool !== 'hand') {
      showAlert('Kabloyu çıkarıp takmak için El (✋), ucunu soymak için Pense (✂️) kullan.');
      return;
    }
    if (mod.removed) {
      showAlert('Önce boş yuvaya yeni parçayı tak, sonra kabloyu bağla.');
      return;
    }
    if (!isScrewLoose) {
      showAlert('Kabloyu çıkarmak/takmak için önce tornavidayla ilgili cıvatayı gevşet.');
      return;
    }
    if (isDetached && isOxidized) {
      showAlert('🔥 Bu kablo ucu yanık/oksitli! Bağlamadan önce Pense (✂️) ile ucunu soyup taze bakırı açığa çıkar.');
      SFX.bad();
      return;
    }

    hideAlert();
    if (isTop) mod.topWireDetached = !mod.topWireDetached;
    else mod.bottomWireDetached = !mod.bottomWireDetached;
    SFX.wire();
    render();
  }

  function handleBodyClick(mod) {
    if (state.tool === 'multimeter') {
      handleProbe(mod);
      return;
    }

    // Installing into empty slot
    if (mod.removed) {
      if (state.mainOn) {
        triggerShock();
        return;
      }
      if (mod.isRcd) {
        if (state.tool !== 'install-rcd' && state.tool !== 'install-black') {
          showAlert('Bu yuvaya Kaçak Akım Rölesi (🛡️) veya Karaborsa (☠️) takmalısın.');
          return;
        }
        const key = state.tool === 'install-rcd' ? 'rcd' : 'blackRcd';
        if (!consumePart(key)) {
          showAlert(key === 'rcd'
            ? 'Çantanda Orijinal Kaçak Akım Rölesi yok! Dükkandan alabilirsin.'
            : 'Çantanda Karaborsa Kaçak Akım yok! Arka Sokaktan alabilirsin.');
          SFX.bad();
          return;
        }
        mod.installedType = key === 'rcd' ? 'rcd' : 'black';
      } else {
        if (state.tool !== 'install-std' && state.tool !== 'install-black') {
          showAlert('Bu yuvaya Orijinal Sigorta (🔋) veya Karaborsa (☠️) takmalısın.');
          return;
        }
        const key = state.tool === 'install-std' ? 'std' : 'black';
        if (!consumePart(key)) {
          showAlert(key === 'std'
            ? 'Çantanda Orijinal Sigorta kalmadı! Dükkandan alabilirsin.'
            : 'Çantanda Karaborsa Sigorta yok! Arka Sokaktan alabilirsin.');
          SFX.bad();
          return;
        }
        mod.installedType = key;
      }

      mod.removed = false;
      mod.isFaulty = false;
      mod.visiblyBurnt = false;
      mod.diagnosed = false;
      mod.topScrewLoose = true;
      mod.bottomScrewLoose = true;
      mod.topWireDetached = true;
      mod.bottomWireDetached = true;
      mod.switchOn = true;
      SFX.install();
      hideAlert();
      updateDockCounts();
      render();
      return;
    }

    // Removing module with Hand
    if (state.tool === 'hand') {
      if (state.mainOn) {
        triggerShock();
        return;
      }
      if (!mod.topWireDetached || !mod.bottomWireDetached) {
        showAlert('Parçayı çıkarmak için önce üst ve alt cıvataları gevşetip iki kabloyu da ayır.');
        return;
      }
      if (mod.isFaulty) {
        addScrap(mod.isRcd ? 2 : 1);
      }
      mod.removed = true;
      SFX.wire();
      hideAlert();
      render();
    }
  }

  function renderModuleSlot(mod) {
    const slot = document.createElement('div');
    slot.className = 'breaker-slot' + (mod.isRcd ? ' rcd-slot' : '');

    // Top wire
    const topWire = document.createElement('div');
    topWire.className = 'wire wire-top'
      + (mod.topWireDetached ? ' detached' : '')
      + (mod.topWireOxidized ? ' oxidized' : '')
      + (mod.topWireStripped ? ' stripped' : '');
    topWire.title = mod.topWireOxidized
      ? 'Yanık/oksitli kablo ucu! Ayırıp Pense (✂️) ile soy'
      : (mod.topWireDetached ? 'Üst kabloyu bağla (El)' : 'Üst kabloyu çıkar (El)');
    topWire.addEventListener('click', () => handleWireClick(mod, 'top'));
    slot.appendChild(topWire);

    // Body
    const body = document.createElement('div');
    if (mod.removed) {
      body.className = 'breaker-body empty-slot' + (mod.isRcd ? ' rcd-body' : '');
      body.innerHTML = `<div>BOŞ YUVA<br><br>${mod.isRcd ? 'Yeni Kaçak Akım Tak' : 'Yeni Sigorta Tak'}</div>`;
      body.addEventListener('click', () => handleBodyClick(mod));
    } else {
      let cls = 'breaker-body';
      if (mod.isRcd) cls += ' rcd-body';
      if (mod.visiblyBurnt) cls += ' burnt-visible';
      if (mod.diagnosed && mod.isFaulty) cls += ' fault-known';
      if (mod.installedType === 'black') cls += ' black-installed';
      if (mod.topWireDetached && mod.bottomWireDetached) cls += ' removable';
      body.className = cls;

      if (mod.visiblyBurnt) {
        const badge = document.createElement('span');
        badge.className = 'burn-badge';
        badge.textContent = '🔥 YANIK';
        body.appendChild(badge);
      }

      const topScrew = document.createElement('div');
      topScrew.className = 'screw' + (mod.topScrewLoose ? ' loose' : '');
      topScrew.title = mod.topScrewLoose ? 'Üst cıvatayı sık (Tornavida)' : 'Üst cıvatayı gevşet (Tornavida)';
      topScrew.addEventListener('click', (e) => { e.stopPropagation(); handleScrewClick(mod, 'top'); });
      body.appendChild(topScrew);

      const lbl = document.createElement('div');
      lbl.className = 'breaker-label';
      lbl.textContent = mod.label;
      body.appendChild(lbl);

      const amp = document.createElement('div');
      amp.className = 'breaker-amp';
      amp.textContent = mod.installedType === 'black' ? `${mod.amp} ☠️` : mod.amp;
      body.appendChild(amp);

      if (mod.isRcd) {
        const testBtn = document.createElement('button');
        testBtn.className = 'rcd-test-btn';
        testBtn.textContent = 'TEST (T)';
        testBtn.title = '30mA Kaçak Akım Test Butonu';
        testBtn.addEventListener('click', (e) => { e.stopPropagation(); handleRcdTest(mod); });
        body.appendChild(testBtn);
      }

      const sw = document.createElement('div');
      sw.className = 'breaker-switch';
      sw.innerHTML = `<div class="switch-toggle ${mod.switchOn ? 'on' : 'off'}">${mod.switchOn ? 'I' : 'O'}</div>`;
      sw.addEventListener('click', (e) => { e.stopPropagation(); handleToggleSwitch(mod); });
      body.appendChild(sw);

      const botScrew = document.createElement('div');
      botScrew.className = 'screw' + (mod.bottomScrewLoose ? ' loose' : '');
      botScrew.title = mod.bottomScrewLoose ? 'Alt cıvatayı sık (Tornavida)' : 'Alt cıvatayı gevşet (Tornavida)';
      botScrew.addEventListener('click', (e) => { e.stopPropagation(); handleScrewClick(mod, 'bottom'); });
      body.appendChild(botScrew);

      body.addEventListener('click', () => handleBodyClick(mod));
    }
    slot.appendChild(body);

    // Bottom wire
    const botWire = document.createElement('div');
    botWire.className = 'wire wire-bottom'
      + (mod.bottomWireDetached ? ' detached' : '')
      + (mod.bottomWireOxidized ? ' oxidized' : '')
      + (mod.bottomWireStripped ? ' stripped' : '');
    botWire.title = mod.bottomWireOxidized
      ? 'Yanık/oksitli kablo ucu! Ayırıp Pense (✂️) ile soy'
      : (mod.bottomWireDetached ? 'Alt kabloyu bağla (El)' : 'Alt kabloyu çıkar (El)');
    botWire.addEventListener('click', () => handleWireClick(mod, 'bottom'));
    slot.appendChild(botWire);

    return slot;
  }

  function render() {
    if (!state) return;
    const root = container();
    root.innerHTML = '';

    const shell = document.createElement('div');
    shell.className = 'fusebox-shell';

    const cover = document.createElement('div');
    cover.className = 'fusebox-cover' + (state.coverOpen ? ' open' : '');
    cover.innerHTML = `
      <div class="cover-warning">⚡</div>
      <div class="cover-label">DİKKAT: 220V SİGORTA PANOSU</div>
      <div class="cover-hint">Kapağı açmak için tıkla</div>
    `;
    cover.addEventListener('click', handleOpenCover);
    shell.appendChild(cover);

    const topbar = document.createElement('div');
    topbar.className = 'fusebox-topbar';
    topbar.innerHTML = `
      <div class="power-indicator">
        <span class="power-led ${state.mainOn ? 'on' : 'safe'}"></span>
        <span>${state.mainOn ? 'HAT ENERJİLİ (220V)' : 'ENERJİ KESİK (GÜVENLİ)'}</span>
      </div>
      <div style="font-size:11px; color:#94a3b8;">DIN-35 Rayı • 30mA RCD + Sigortalar</div>
    `;
    shell.appendChild(topbar);

    const rail = document.createElement('div');
    rail.className = 'din-rail';

    // Main Breaker
    const mainSlot = document.createElement('div');
    mainSlot.className = 'breaker-slot';
    mainSlot.innerHTML = `
      <div class="wire wire-top" style="pointer-events:none;"></div>
      <div class="breaker-body main-breaker">
        <div class="breaker-label">ANA<br>ŞALTER</div>
        <div class="breaker-amp">40A</div>
        <div class="breaker-switch" id="main-breaker-sw">
          <div class="switch-toggle ${state.mainOn ? 'on' : 'off'}">${state.mainOn ? 'I' : 'O'}</div>
        </div>
        <div class="probe-zone">GİRİŞ</div>
      </div>
      <div class="wire wire-bottom" style="pointer-events:none;"></div>
    `;
    mainSlot.querySelector('#main-breaker-sw').addEventListener('click', handleToggleMain);
    rail.appendChild(mainSlot);

    // RCD 30mA Module
    rail.appendChild(renderModuleSlot(state.rcd));

    // Circuit Fuses
    state.fuses.forEach(f => rail.appendChild(renderModuleSlot(f)));

    shell.appendChild(rail);
    root.appendChild(shell);
    updateChecklist();
  }

  return { init, start, close, updateDockCounts };
})();
