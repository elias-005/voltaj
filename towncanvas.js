// 2D Stardew Valley-Style LARGE Scrollable Village Engine (2400x1700 World)
// Features:
// - Concrete roads (Beton Yol) + raised stone sidewalks (Kaldırım) on both sides
// - Kasaba Parkı (benches, playground slide & swings, pond, fences with open entrances)
// - 5 NPC Shops + 18 Houses/Villas + Electrician Shop + Family Home + Scrapyard + Black Market + Şantiye + Fabrika
// - Solid AABB Collision Detection (buildings, fences, barriers, pond, tree trunks)
// - Player Sprint (Shift = çok hızlı yürüme) with dust puffs
// - Sidewalk-Only Routine Pathfinding (BFS graph) with individual NPC tempos & spontaneous detours
// - 3 Interactive Cats (Pamuk, Tekir, Sarman) with meow & heart particles!
const TownCanvas = (() => {
  const WORLD_W = 2400;
  const WORLD_H = 1700;

  let canvas = null;
  let ctx = null;
  let viewW = 900;
  let viewH = 600;

  const cam = { x: 0, y: 0 };

  let getStateFn = null;
  let onInteractBuilding = null;
  let onInteractNpc = null;
  let onInteractCat = null;

  // Player starts on the sidewalk right in front of the Electrician Shop!
  const player = {
    x: WORLD_W * 0.50,
    y: WORLD_H * 0.45,
    radius: 13,
    targetX: null,
    targetY: null,
    pendingBuilding: null,
    pendingNpc: null,
    pendingCat: null,
    facing: 'down',
    walkPhase: 0,
    moving: false,
    sprinting: false
  };

  let gpsTarget = null;
  const keys = {};
  const touchInput = { x: 0, y: 0, sprint: false };
  let hoveredEntity = null;
  let tick = 0;

  let npcs = [];
  let cats = [];
  let particles = []; // dust puffs & cat hearts
  let colliders = []; // solid AABB obstacles { x, y, w, h }

  // ===== SIDEWALK WAYPOINT GRAPH (normalized 0..100 coordinates) =====
  // Every edge lies strictly on a sidewalk or inside the park walkway!
  const SIDEWALK_NODES = {
    // North Avenue upper sidewalk (y = 20)
    kuzey_bati:  { x: 20, y: 20, links: ['kuzey_orta', 'bati_orta'] },
    kuzey_orta:  { x: 47, y: 20, links: ['kuzey_bati', 'kuzey_dogu', 'meydan'] },
    kuzey_dogu:  { x: 75, y: 20, links: ['kuzey_orta', 'dogu_orta'] },

    // Main Avenue upper sidewalk (y = 44.5) — lined with NPC Shops!
    bati_orta:   { x: 20, y: 44.5, links: ['kuzey_bati', 'manav', 'guney_bati'] },
    manav:       { x: 29, y: 44.5, links: ['bati_orta', 'kahve'] },
    kahve:       { x: 38, y: 44.5, links: ['manav', 'meydan', 'park_giris'] },
    meydan:      { x: 47, y: 44.5, links: ['kuzey_orta', 'kahve', 'berber', 'ev'] },
    berber:      { x: 61, y: 44.5, links: ['meydan', 'firin', 'postane'] },
    firin:       { x: 70, y: 44.5, links: ['berber', 'dogu_orta'] },
    dogu_orta:   { x: 75, y: 44.5, links: ['kuzey_dogu', 'firin', 'guney_dogu'] },

    // Mid-South (Family Home, Post Office & Kasaba Parkı!)
    ev:          { x: 47, y: 61, links: ['meydan', 'guney_orta', 'postane', 'park_ic'] },
    postane:     { x: 61, y: 61, links: ['berber', 'ev'] },

    // Kasaba Parkı walkways (x: 27..43, y: 55..66)
    park_giris:  { x: 38, y: 51, links: ['kahve', 'park_ic'] },
    park_ic:     { x: 38, y: 60, links: ['park_giris', 'park_bank', 'park_oyun', 'ev'] },
    park_bank:   { x: 32, y: 58, links: ['park_ic', 'park_oyun'] },
    park_oyun:   { x: 31, y: 64, links: ['park_ic', 'park_bank'] },

    // South Avenue sidewalk (y = 68)
    guney_bati:  { x: 20, y: 68, links: ['bati_orta', 'guney_orta'] },
    guney_orta:  { x: 47, y: 68, links: ['ev', 'guney_bati', 'guney_dogu'] },
    guney_dogu:  { x: 75, y: 68, links: ['dogu_orta', 'guney_orta'] }
  };

  function findSidewalkPath(startKey, goalKey) {
    if (startKey === goalKey) return [goalKey];
    const queue = [[startKey]];
    const visited = new Set([startKey]);
    while (queue.length > 0) {
      const path = queue.shift();
      const last = path[path.length - 1];
      const node = SIDEWALK_NODES[last];
      if (!node) continue;
      for (const nxt of node.links) {
        if (nxt === goalKey) return [...path, nxt];
        if (!visited.has(nxt)) {
          visited.add(nxt);
          queue.push([...path, nxt]);
        }
      }
    }
    return [goalKey];
  }

  const TREES = [
    { x: 4, y: 7, s: 1.25 }, { x: 20, y: 6, s: 1.1 }, { x: 38, y: 6, s: 1.15 },
    { x: 56, y: 6, s: 1.2 }, { x: 74, y: 6, s: 1.15 }, { x: 94, y: 8, s: 1.3 },
    { x: 4, y: 26, s: 1.15 }, { x: 95, y: 26, s: 1.2 },
    { x: 4, y: 46, s: 1.2 }, { x: 95, y: 47, s: 1.25 },
    { x: 5, y: 64, s: 1.15 }, { x: 95, y: 63, s: 1.15 },
    { x: 4, y: 93, s: 1.25 }, { x: 24, y: 94, s: 1.1 }, { x: 52, y: 94, s: 1.2 },
    { x: 82, y: 95, s: 1.15 }, { x: 95, y: 93, s: 1.3 },
    // Park ornamental trees
    { x: 27, y: 54, s: 0.95 }, { x: 42, y: 54, s: 0.95 }, { x: 27, y: 66, s: 0.95 }
  ];

  const FLOWERS = [];
  for (let i = 0; i < 130; i++) {
    FLOWERS.push({
      x: 3 + ((i * 37) % 94),
      y: 5 + ((i * 53) % 90),
      color: ['#fef08a', '#f472b6', '#ffffff', '#fb923c', '#93c5fd'][i % 5]
    });
  }

  function wx(nx) { return (nx / 100) * WORLD_W; }
  function wy(ny) { return (ny / 100) * WORLD_H; }

  function buildColliders() {
    colliders = [];

    // 1. All Buildings (solid wall footprints!)
    allBuildings().forEach(b => {
      const cx = wx(b.x);
      const cy = wy(b.y);
      const isLarge = b.id === 'santiye' || b.id === 'fabrika';
      const isMed = b.kind === 'villa' || b.type === 'shop' || b.type === 'familyhome' || b.type === 'scrap' || b.type === 'npcshop';
      const bw = isLarge ? 124 : (isMed ? 104 : 88);
      const bh = isLarge ? 60 : (isMed ? 54 : 48);
      colliders.push({ x: cx - bw / 2, y: cy - bh / 2 + 8, w: bw, h: bh - 6, kind: 'building' });
    });

    // 2. Tree trunks
    TREES.forEach(t => {
      const cx = wx(t.x);
      const cy = wy(t.y);
      colliders.push({ x: cx - 10, y: cy - 4, w: 20, h: 20, kind: 'tree' });
    });

    // 3. Park Wooden Perimeter Fences (with open north & east walkway entrances!)
    const px1 = wx(25.5), px2 = wx(43.5), py1 = wy(52.5), py2 = wy(66.5);
    // Top fence left of entrance (x=25.5..35.5) and right of entrance (x=40.5..43.5)
    colliders.push({ x: px1, y: py1, w: wx(35.5) - px1, h: 12, kind: 'fence' });
    colliders.push({ x: wx(40.5), y: py1, w: px2 - wx(40.5), h: 12, kind: 'fence' });
    // Bottom fence
    colliders.push({ x: px1, y: py2 - 12, w: px2 - px1, h: 12, kind: 'fence' });
    // Left fence
    colliders.push({ x: px1, y: py1, w: 12, h: py2 - py1, kind: 'fence' });
    // Right fence (leave opening around y=58.5..62 for path to Evimiz!)
    colliders.push({ x: px2 - 12, y: py1, w: 12, h: wy(58) - py1, kind: 'fence' });
    colliders.push({ x: px2 - 12, y: wy(62.5), w: 12, h: py2 - wy(62.5), kind: 'fence' });

    // 4. Park Pond water collider
    colliders.push({ x: wx(34.5), y: wy(62), w: 86, h: 48, kind: 'water' });

    // 5. Construction Site Concrete Road Barriers
    colliders.push({ x: wx(16.5), y: wy(73), w: 16, h: 64, kind: 'barrier' });
  }

  function hitsCollider(cx, cy, r) {
    for (const c of colliders) {
      const nearX = Math.max(c.x, Math.min(cx, c.x + c.w));
      const nearY = Math.max(c.y, Math.min(cy, c.y + c.h));
      const dx = cx - nearX;
      const dy = cy - nearY;
      if (dx * dx + dy * dy < r * r) return true;
    }
    return false;
  }

  function init({ canvasEl, stateGetter, onBuildingInteract, onNpcInteract, onCatInteract }) {
    canvas = canvasEl;
    ctx = canvas.getContext('2d');
    getStateFn = stateGetter;
    onInteractBuilding = onBuildingInteract;
    onInteractNpc = onNpcInteract;
    onInteractCat = onCatInteract;

    buildColliders();

    // Initialize Sidewalk-Routine NPCs
    npcs = TOWN_NPCS.map((n, idx) => {
      const startNode = SIDEWALK_NODES[n.route[0]] || SIDEWALK_NODES.meydan;
      return {
        ...n,
        x: wx(startNode.x) + ((idx % 3) - 1) * 10,
        y: wy(startNode.y),
        currentNode: n.route[0],
        routeIdx: 0,
        pathQueue: [],
        waitTimer: 20 + idx * 25,
        walkPhase: 0,
        moving: false,
        facing: 'down'
      };
    });

    // Initialize 3 Cats
    cats = TOWN_CATS.map((c, idx) => ({
      ...c,
      x: wx(c.homeX),
      y: wy(c.homeY),
      homeWx: wx(c.homeX),
      homeWy: wy(c.homeY),
      vx: 0,
      vy: 0,
      waitTimer: 50 + idx * 40,
      walkPhase: 0,
      hop: 0
    }));

    resize();
    centerCameraInstant();
    window.addEventListener('resize', resize);

    window.addEventListener('keydown', (e) => {
      if (isModalOpen()) return;
      const k = e.key.toLowerCase();
      keys[k] = true;
      if (e.shiftKey) keys['shift'] = true;

      if (k === 'e' || k === ' ' || k === 'enter') {
        const nearCat = findNearestCat(player.x, player.y, 65);
        if (nearCat) {
          e.preventDefault();
          petCat(nearCat);
          return;
        }
        const nearNpc = findNearestNpc(player.x, player.y, 72);
        if (nearNpc && onInteractNpc) {
          e.preventDefault();
          onInteractNpc(nearNpc);
          return;
        }
        const nearB = findNearestBuilding(player.x, player.y, 125);
        if (nearB && onInteractBuilding) {
          e.preventDefault();
          onInteractBuilding(nearB);
        }
      }
    });

    window.addEventListener('keyup', (e) => {
      keys[e.key.toLowerCase()] = false;
      if (!e.shiftKey) keys['shift'] = false;
    });

    canvas.addEventListener('mousemove', (e) => {
      const pt = screenToWorld(e);
      const cat = findNearestCat(pt.x, pt.y, 32);
      const npc = cat ? null : findNearestNpc(pt.x, pt.y, 38);
      const b = (cat || npc) ? null : findNearestBuilding(pt.x, pt.y, 80);
      hoveredEntity = cat ? { kind: 'cat', data: cat }
        : npc ? { kind: 'npc', data: npc }
        : b ? { kind: 'building', data: b } : null;
      canvas.style.cursor = hoveredEntity ? 'pointer' : 'default';
    });

    canvas.addEventListener('click', (e) => {
      if (isModalOpen()) return;
      const pt = screenToWorld(e);

      const cat = findNearestCat(pt.x, pt.y, 36);
      if (cat) {
        if (Math.hypot(player.x - cat.x, player.y - cat.y) < 110) {
          petCat(cat);
        } else {
          player.targetX = cat.x;
          player.targetY = cat.y + 24;
          player.pendingCat = cat;
          player.pendingNpc = null;
          player.pendingBuilding = null;
        }
        return;
      }

      const npc = findNearestNpc(pt.x, pt.y, 40);
      if (npc) {
        if (Math.hypot(player.x - npc.x, player.y - npc.y) < 115) {
          if (onInteractNpc) onInteractNpc(npc);
        } else {
          player.targetX = npc.x;
          player.targetY = npc.y + 28;
          player.pendingNpc = npc;
          player.pendingBuilding = null;
          player.pendingCat = null;
        }
        return;
      }

      const b = findNearestBuilding(pt.x, pt.y, 85);
      if (b) {
        const bx = wx(b.x);
        const by = wy(b.y) + 64;
        if (Math.hypot(player.x - bx, player.y - by) < 150) {
          if (onInteractBuilding) onInteractBuilding(b);
        } else {
          player.targetX = bx;
          player.targetY = by;
          player.pendingBuilding = b;
          player.pendingNpc = null;
          player.pendingCat = null;
        }
        return;
      }

      player.targetX = pt.x;
      player.targetY = pt.y;
      player.pendingBuilding = null;
      player.pendingNpc = null;
      player.pendingCat = null;
    });

    requestAnimationFrame(loop);
  }

  function petCat(cat) {
    SFX.meow();
    cat.hop = 14;
    for (let i = 0; i < 5; i++) {
      particles.push({
        kind: 'heart',
        x: cat.x + (Math.random() - 0.5) * 26,
        y: cat.y - 14,
        vy: -0.9 - Math.random() * 0.6,
        life: 55
      });
    }
    if (onInteractCat) onInteractCat(cat);
  }

  function setGpsTarget(nx, ny, label) { gpsTarget = { x: wx(nx), y: wy(ny), label }; }
  function clearGpsTarget() { gpsTarget = null; }
  function getPlayerNormPos() { return { nx: (player.x / WORLD_W) * 100, ny: (player.y / WORLD_H) * 100 }; }
  function isModalOpen() { return Array.from(document.querySelectorAll('.modal')).some(m => !m.classList.contains('hidden')); }

  function resize() {
    if (!canvas) return;
    const rect = canvas.parentElement.getBoundingClientRect();
    viewW = Math.max(480, Math.floor(rect.width));
    viewH = Math.max(360, Math.floor(rect.height));
    canvas.width = viewW;
    canvas.height = viewH;
  }

  function centerCameraInstant() {
    cam.x = clamp(player.x - viewW / 2, 0, Math.max(0, WORLD_W - viewW));
    cam.y = clamp(player.y - viewH / 2, 0, Math.max(0, WORLD_H - viewH));
  }

  function clamp(v, min, max) { return Math.max(min, Math.min(max, v)); }

  function screenToWorld(e) {
    const rect = canvas.getBoundingClientRect();
    const sx = (e.clientX - rect.left) * (viewW / rect.width);
    const sy = (e.clientY - rect.top) * (viewH / rect.height);
    return { x: sx + cam.x, y: sy + cam.y };
  }

  function allBuildings() {
    return [
      ...TOWN_HOUSES.map(h => ({ ...h, category: 'house' })),
      ...SPECIAL_LOCATIONS.map(s => ({ ...s, category: 'special' }))
    ];
  }

  function findNearestBuilding(x, y, maxDist) {
    let best = null, bestD = maxDist;
    for (const b of allBuildings()) {
      const d = Math.hypot(x - wx(b.x), y - wy(b.y));
      if (d < bestD) { bestD = d; best = b; }
    }
    return best;
  }

  function findNearestNpc(x, y, maxDist) {
    let best = null, bestD = maxDist;
    for (const n of npcs) {
      const d = Math.hypot(x - n.x, y - n.y);
      if (d < bestD) { bestD = d; best = n; }
    }
    return best;
  }

  function findNearestCat(x, y, maxDist) {
    let best = null, bestD = maxDist;
    for (const c of cats) {
      const d = Math.hypot(x - c.x, y - c.y);
      if (d < bestD) { bestD = d; best = c; }
    }
    return best;
  }

  // ===== PLAYER MOVEMENT WITH SOLID COLLISION & SPRINT =====
  function updatePlayerAndCamera() {
    if (isModalOpen()) {
      player.moving = false;
      return;
    }

    player.sprinting = !!keys['shift'] || touchInput.sprint;
    const baseSpeed = player.sprinting ? 2.6 : 1.55; // Gentle, calm stroll (Shift / Touch for light jog)

    let dx = 0, dy = 0;
    if (keys['w'] || keys['arrowup']) dy -= 1;
    if (keys['s'] || keys['arrowdown']) dy += 1;
    if (keys['a'] || keys['arrowleft']) dx -= 1;
    if (keys['d'] || keys['arrowright']) dx += 1;

    if (dx === 0 && dy === 0 && (Math.abs(touchInput.x) > 0.08 || Math.abs(touchInput.y) > 0.08)) {
      dx = touchInput.x;
      dy = touchInput.y;
    }

    if (dx !== 0 || dy !== 0) {
      player.targetX = null;
      player.targetY = null;
      player.pendingBuilding = null;
      player.pendingNpc = null;
      player.pendingCat = null;
      const len = Math.hypot(dx, dy);
      dx = (dx / len) * baseSpeed;
      dy = (dy / len) * baseSpeed;
    } else if (player.targetX !== null && player.targetY !== null) {
      const tx = player.targetX - player.x;
      const ty = player.targetY - player.y;
      const dist = Math.hypot(tx, ty);
      if (dist < 14) {
        player.targetX = null;
        player.targetY = null;
        if (player.pendingCat) { const c = player.pendingCat; player.pendingCat = null; petCat(c); }
        else if (player.pendingNpc && onInteractNpc) { const n = player.pendingNpc; player.pendingNpc = null; onInteractNpc(n); }
        else if (player.pendingBuilding && onInteractBuilding) { const b = player.pendingBuilding; player.pendingBuilding = null; onInteractBuilding(b); }
      } else {
        const autoSpeed = player.sprinting ? 2.6 : 1.7;
        dx = (tx / dist) * autoSpeed;
        dy = (ty / dist) * autoSpeed;
      }
    }

    if (dx !== 0 || dy !== 0) {
      // Axis-separated solid collision sliding!
      const nextX = clamp(player.x + dx, 45, WORLD_W - 45);
      const nextY = clamp(player.y + dy, 65, WORLD_H - 45);
      let moved = false;

      if (!hitsCollider(nextX, player.y, player.radius)) {
        player.x = nextX;
        moved = true;
      }
      if (!hitsCollider(player.x, nextY, player.radius)) {
        player.y = nextY;
        moved = true;
      }

      // If auto-walking and blocked by a wall, cancel click-walk so player doesn't vibrate
      if (!moved && player.targetX !== null) {
        if (player.pendingBuilding && Math.hypot(player.x - wx(player.pendingBuilding.x), player.y - wy(player.pendingBuilding.y)) < 145) {
          const b = player.pendingBuilding;
          player.pendingBuilding = null;
          player.targetX = null;
          player.targetY = null;
          if (onInteractBuilding) onInteractBuilding(b);
        } else {
          player.targetX = null;
          player.targetY = null;
        }
      }

      player.moving = moved;
      player.walkPhase += player.sprinting ? 0.16 : 0.10;
      if (Math.abs(dx) > Math.abs(dy)) player.facing = dx > 0 ? 'right' : 'left';
      else player.facing = dy > 0 ? 'down' : 'up';

      // Dust puff particles when sprinting!
      if (moved && player.sprinting && tick % 5 === 0) {
        particles.push({
          kind: 'dust',
          x: player.x + (Math.random() - 0.5) * 10,
          y: player.y + 14,
          vy: -0.35,
          life: 22
        });
      }

      if (gpsTarget && Math.hypot(player.x - gpsTarget.x, player.y - gpsTarget.y) < 130) {
        gpsTarget = null;
      }
    } else {
      player.moving = false;
    }

    const targetCamX = clamp(player.x - viewW / 2, 0, Math.max(0, WORLD_W - viewW));
    const targetCamY = clamp(player.y - viewH / 2, 0, Math.max(0, WORLD_H - viewH));
    cam.x += (targetCamX - cam.x) * 0.13;
    cam.y += (targetCamY - cam.y) * 0.13;
  }

  // ===== SIDEWALK-ONLY NPC ROUTINES WITH INDIVIDUAL TEMPOS =====
  function updateNpcs() {
    if (isModalOpen()) return;
    const allNodeKeys = Object.keys(SIDEWALK_NODES);

    for (const n of npcs) {
      if (n.waitTimer > 0) {
        n.waitTimer -= 1;
        n.moving = false;
        continue;
      }

      if (n.pathQueue.length === 0) {
        // Pick next destination in routine — with 22% chance of spontaneous variation!
        let nextDest;
        if (Math.random() < 0.22) {
          nextDest = allNodeKeys[Math.floor(Math.random() * allNodeKeys.length)];
        } else {
          n.routeIdx = (n.routeIdx + 1) % n.route.length;
          nextDest = n.route[n.routeIdx];
        }
        const path = findSidewalkPath(n.currentNode, nextDest);
        n.pathQueue = path.slice(1);
        if (n.pathQueue.length === 0) {
          n.waitTimer = 60;
          continue;
        }
      }

      const targetKey = n.pathQueue[0];
      const targetNode = SIDEWALK_NODES[targetKey];
      const tx = wx(targetNode.x);
      const ty = wy(targetNode.y);
      const dx = tx - n.x;
      const dy = ty - n.y;
      const dist = Math.hypot(dx, dy);

      if (dist < 6) {
        n.currentNode = targetKey;
        n.pathQueue.shift();
        if (n.pathQueue.length === 0) {
          // Pause at shop/park bench before heading to next routine stop!
          n.waitTimer = n.isKid ? (40 + Math.random() * 60) : (90 + Math.random() * 140);
          n.moving = false;
        }
      } else {
        n.x += (dx / dist) * n.speed;
        n.y += (dy / dist) * n.speed;
        n.moving = true;
        n.walkPhase += 0.14 * n.speed;
        if (Math.abs(dx) > Math.abs(dy)) n.facing = dx > 0 ? 'right' : 'left';
        else n.facing = dy > 0 ? 'down' : 'up';
      }
    }
  }

  function updateCats() {
    if (isModalOpen()) return;
    for (const c of cats) {
      if (c.hop > 0) c.hop = Math.max(0, c.hop - 1.2);
      c.waitTimer -= 1;
      if (c.waitTimer <= 0) {
        if (c.vx !== 0 || c.vy !== 0) {
          c.vx = 0; c.vy = 0;
          c.waitTimer = 100 + Math.random() * 140;
        } else {
          const a = Math.random() * Math.PI * 2;
          c.vx = Math.cos(a) * 0.4;
          c.vy = Math.sin(a) * 0.4;
          c.waitTimer = 50 + Math.random() * 70;
        }
      }
      if (c.vx !== 0 || c.vy !== 0) {
        const nx = c.x + c.vx;
        const ny = c.y + c.vy;
        if (Math.hypot(nx - c.homeWx, ny - c.homeWy) < 95 && !hitsCollider(nx, ny, 10)) {
          c.x = nx; c.y = ny;
          c.walkPhase += 0.18;
        } else {
          c.vx *= -1; c.vy *= -1;
        }
      }
    }
  }

  function updateParticles() {
    for (let i = particles.length - 1; i >= 0; i--) {
      const p = particles[i];
      p.y += p.vy;
      p.life -= 1;
      if (p.life <= 0) particles.splice(i, 1);
    }
  }

  // ===== RENDERING: GOLDEN-HOUR 2.5D COZY AUTUMN VILLAGE =====
  function drawBackground() {
    // Warm sunlit golden-ochre meadow/earth base (inspired by Coral Island autumn aesthetic)
    ctx.fillStyle = '#b48754';
    ctx.fillRect(cam.x, cam.y, viewW, viewH);

    // Subtle soft sunlit ground tiles
    const tile = 56;
    const startX = Math.floor(cam.x / tile) * tile;
    const startY = Math.floor(cam.y / tile) * tile;
    ctx.fillStyle = 'rgba(255, 232, 186, 0.06)';
    for (let y = startY; y < cam.y + viewH + tile; y += tile) {
      for (let x = startX; x < cam.x + viewW + tile; x += tile) {
        if (((x / tile) + (y / tile)) % 2 === 0) ctx.fillRect(x, y, tile, tile);
      }
    }

    // Lush warm-green garden lawn patches around houses & villas
    TOWN_HOUSES.forEach(h => {
      const hx = wx(h.x), hy = wy(h.y);
      if (hx < cam.x - 160 || hx > cam.x + viewW + 160 || hy < cam.y - 160 || hy > cam.y + viewH + 160) return;
      ctx.fillStyle = '#7ea347';
      roundRect(ctx, hx - 74, hy - 54, 148, 108, 18);
      ctx.fill();
      ctx.strokeStyle = '#9c6e3b';
      ctx.lineWidth = 2;
      ctx.stroke();
    });

    // Sunflowers & Red Roses (cozy autumn garden detail!)
    for (let i = 0; i < FLOWERS.length; i++) {
      const f = FLOWERS[i];
      const fx = wx(f.x), fy = wy(f.y);
      if (fx < cam.x - 24 || fx > cam.x + viewW + 24 || fy < cam.y - 24 || fy > cam.y + viewH + 24) continue;
      // Soft shadow
      ctx.fillStyle = 'rgba(62, 36, 14, 0.25)';
      ctx.beginPath(); ctx.ellipse(fx - 3, fy + 6, 5, 2.5, 0, 0, Math.PI * 2); ctx.fill();
      // Leaves
      ctx.fillStyle = '#3b7a2a';
      ctx.beginPath(); ctx.arc(fx, fy + 3, 4.5, 0, Math.PI * 2); ctx.fill();
      if (i % 3 === 0) {
        // Sunflower!
        ctx.fillStyle = '#facc15';
        ctx.beginPath(); ctx.arc(fx, fy - 1, 5.5, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#713f12';
        ctx.beginPath(); ctx.arc(fx, fy - 1, 2.5, 0, Math.PI * 2); ctx.fill();
      } else if (i % 3 === 1) {
        // Red rose!
        ctx.fillStyle = '#dc2626';
        ctx.beginPath(); ctx.arc(fx, fy - 1, 4.5, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#fca5a5';
        ctx.beginPath(); ctx.arc(fx - 1, fy - 2, 1.8, 0, Math.PI * 2); ctx.fill();
      } else {
        // Golden pumpkin / marigold!
        ctx.fillStyle = '#f59e0b';
        ctx.beginPath(); ctx.ellipse(fx, fy, 5, 4, 0, 0, Math.PI * 2); ctx.fill();
      }
    }

    // ===== CONCRETE ROADS (BETON YOL) + STONE SIDEWALKS (KALDIRIM) =====
    drawConcreteRoad(wx(7), wy(23), wx(93), wy(23), 46);
    drawConcreteRoad(wx(7), wy(48), wx(93), wy(48), 52);
    drawConcreteRoad(wx(7), wy(71), wx(93), wy(71), 46);

    drawConcreteRoad(wx(22), wy(11), wx(22), wy(89), 44);
    drawConcreteRoad(wx(50), wy(11), wx(50), wy(89), 50);
    drawConcreteRoad(wx(78), wy(11), wx(78), wy(89), 44);

    // ===== KASABA PARKI + ANIMATED WINDMILL =====
    drawPark();

    // Construction site striped road barrier
    const bx = wx(16.5), by = wy(73);
    ctx.fillStyle = 'rgba(45, 25, 10, 0.35)';
    ctx.fillRect(bx - 6, by + 4, 16, 64);
    ctx.fillStyle = '#f59e0b';
    ctx.fillRect(bx, by, 16, 64);
    ctx.fillStyle = '#1e293b';
    for (let i = 0; i < 4; i++) ctx.fillRect(bx, by + i * 16, 16, 8);
  }

  function drawConcreteRoad(x1, y1, x2, y2, w) {
    ctx.save();
    ctx.lineCap = 'square';

    // Warm stone sidewalk (Kaldırım) on BOTH sides with soft sunlit tint
    ctx.strokeStyle = '#927960';
    ctx.lineWidth = w + 40;
    ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke();

    ctx.strokeStyle = '#dfd0b8';
    ctx.lineWidth = w + 34;
    ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke();

    // Concrete road surface (Beton Yol)
    ctx.strokeStyle = '#57534e';
    ctx.lineWidth = w + 4;
    ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke();

    ctx.strokeStyle = '#78716c';
    ctx.lineWidth = w;
    ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke();

    // Warm sunlit lane dashes
    ctx.strokeStyle = 'rgba(254, 243, 199, 0.72)';
    ctx.lineWidth = 3;
    ctx.setLineDash([14, 18]);
    ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke();
    ctx.restore();
  }

  function drawPark() {
    const x1 = wx(25.5), y1 = wy(52.5), pw = wx(43.5) - x1, ph = wy(66.5) - y1;

    ctx.save();
    // Lush park lawn with golden sunlight warmth
    ctx.fillStyle = '#6ba342';
    ctx.fillRect(x1, y1, pw, ph);

    // Park warm wood-plank & cobblestone paths
    ctx.fillStyle = '#d6be9c';
    ctx.fillRect(wx(37.2), y1, 34, ph - 16);
    ctx.fillRect(wx(30), wy(59), wx(43.5) - wx(30), 28);

    // Park Pond
    const pondX = wx(36.3), pondY = wy(63.4);
    ctx.fillStyle = '#b49a78';
    ctx.beginPath(); ctx.ellipse(pondX, pondY, 46, 26, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#38bdf8';
    ctx.beginPath(); ctx.ellipse(pondX, pondY, 40, 21, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.6)';
    const wv = Math.sin(tick * 0.06) * 4;
    ctx.fillRect(pondX - 18 + wv, pondY - 5, 14, 3);

    // Wooden Park Benches with cast shadow
    [
      { x: wx(31.5), y: wy(56.5) },
      { x: wx(35.0), y: wy(56.5) },
      { x: wx(40.5), y: wy(62.5) }
    ].forEach(bn => {
      ctx.fillStyle = 'rgba(50, 28, 12, 0.32)';
      ctx.fillRect(bn.x - 5, bn.y + 5, 42, 13);
      ctx.fillStyle = '#7c4a26';
      ctx.fillRect(bn.x, bn.y, 42, 12);
      ctx.fillStyle = '#b57b4c';
      ctx.fillRect(bn.x + 2, bn.y + 2, 38, 4);
    });

    // Playground: Slide & Swing Set
    const pgX = wx(29.2), pgY = wy(62.2);
    ctx.strokeStyle = '#dc2626';
    ctx.lineWidth = 4;
    ctx.strokeRect(pgX, pgY, 46, 26);
    ctx.fillStyle = '#fbbf24';
    const swingOff = Math.sin(tick * 0.07) * 3;
    ctx.fillRect(pgX + 10 + swingOff, pgY + 14, 10, 5);
    ctx.fillRect(pgX + 26 - swingOff, pgY + 14, 10, 5);
    ctx.fillStyle = '#2563eb';
    ctx.fillRect(pgX + 56, pgY + 4, 16, 28);
    ctx.fillStyle = '#facc15';
    ctx.fillRect(pgX + 58, pgY + 10, 12, 20);

    // Charming Wooden Windmill Landmark in Park corner (nod to reference image!)
    const wmX = wx(28.5), wmY = wy(56.8);
    ctx.fillStyle = 'rgba(55, 30, 12, 0.34)';
    ctx.beginPath(); ctx.ellipse(wmX - 12, wmY + 18, 28, 12, 0, 0, Math.PI * 2); ctx.fill();
    // Stone base
    ctx.fillStyle = '#d6d3d1';
    ctx.fillRect(wmX - 16, wmY + 2, 32, 18);
    ctx.strokeStyle = '#5c3a21'; ctx.lineWidth = 2; ctx.strokeRect(wmX - 16, wmY + 2, 32, 18);
    // Tapered cedar wooden tower
    ctx.fillStyle = '#8b5a3c';
    ctx.beginPath();
    ctx.moveTo(wmX - 14, wmY + 2);
    ctx.lineTo(wmX - 9, wmY - 34);
    ctx.lineTo(wmX + 9, wmY - 34);
    ctx.lineTo(wmX + 14, wmY + 2);
    ctx.closePath(); ctx.fill(); ctx.stroke();
    // Rotating wooden sails!
    ctx.save();
    ctx.translate(wmX, wmY - 26);
    ctx.rotate(tick * 0.015);
    for (let i = 0; i < 4; i++) {
      ctx.rotate(Math.PI / 2);
      ctx.fillStyle = '#5c3a21';
      ctx.fillRect(-2, 0, 4, 26);
      ctx.fillStyle = '#fef3c7';
      ctx.fillRect(2, 6, 7, 18);
      ctx.strokeStyle = '#7c4f2b'; ctx.lineWidth = 1;
      ctx.strokeRect(2, 6, 7, 18);
    }
    ctx.restore();

    // Lush 3D Boxwood Hedge Perimeter around the Park (just like the reference image!)
    colliders.filter(c => c.kind === 'fence').forEach(f => {
      // Soft angled hedge shadow
      ctx.fillStyle = 'rgba(42, 24, 10, 0.34)';
      ctx.fillRect(f.x - 5, f.y + 5, f.w, f.h);
      // Deep hedge body
      ctx.fillStyle = '#2f6e24';
      roundRect(ctx, f.x, f.y, f.w, f.h, 5);
      ctx.fill();
      // Sunlit bright green 3D top ridge
      ctx.fillStyle = '#4da638';
      roundRect(ctx, f.x + 2, f.y + 1, Math.max(4, f.w - 4), Math.max(4, f.h - 5), 4);
      ctx.fill();
    });

    // Park Wooden Sign
    ctx.font = 'bold 12px "Segoe UI", sans-serif';
    ctx.fillStyle = '#5c3a21';
    roundRect(ctx, wx(33.2), y1 - 18, 120, 20, 5);
    ctx.fill();
    ctx.fillStyle = '#fef3c7';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('🌳 Kasaba Parkı', wx(33.2) + 60, y1 - 8);
    ctx.restore();
  }

  // Fluffy Autumn Amber & Golden-Orange 2.5D Trees (inspired by reference image!)
  function drawTree(nx, ny, s) {
    const x = wx(nx), y = wy(ny);
    if (x < cam.x - 90 || x > cam.x + viewW + 90 || y < cam.y - 90 || y > cam.y + viewH + 90) return;

    const sway = Math.sin(tick * 0.025 + nx) * 2;
    const isGreenAccent = (Math.round(nx + ny) % 5 === 0);

    // Soft angled sunlight cast shadow to bottom-left
    ctx.fillStyle = 'rgba(54, 30, 12, 0.32)';
    ctx.beginPath();
    ctx.ellipse(x - 12 * s, y + 18 * s, 28 * s, 13 * s, -0.2, 0, Math.PI * 2);
    ctx.fill();

    // Rich shaded wooden trunk
    ctx.fillStyle = '#6b4226';
    ctx.fillRect(x - 7 * s, y - 8 * s, 14 * s, 28 * s);
    ctx.fillStyle = '#8c5a36';
    ctx.fillRect(x - 5 * s, y - 8 * s, 5 * s, 26 * s);

    // 3-layer fluffy 2.5D autumn canopy
    const cDark  = isGreenAccent ? '#2d6a2e' : '#b45309';
    const cMid   = isGreenAccent ? '#48993b' : '#d97706';
    const cLight = isGreenAccent ? '#74c356' : '#f59e0b';
    const cTop   = isGreenAccent ? '#a3e675' : '#fbbf24';

    ctx.fillStyle = cDark;
    ctx.beginPath(); ctx.arc(x + sway, y - 16 * s, 28 * s, 0, Math.PI * 2); ctx.fill();

    ctx.fillStyle = cMid;
    ctx.beginPath();
    ctx.arc(x - 11 * s + sway, y - 22 * s, 20 * s, 0, Math.PI * 2);
    ctx.arc(x + 11 * s + sway, y - 20 * s, 19 * s, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = cLight;
    ctx.beginPath();
    ctx.arc(x - 4 * s + sway, y - 28 * s, 16 * s, 0, Math.PI * 2);
    ctx.arc(x + 6 * s + sway, y - 26 * s, 12 * s, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = cTop;
    ctx.beginPath();
    ctx.arc(x - 6 * s + sway, y - 32 * s, 9 * s, 0, Math.PI * 2);
    ctx.fill();
  }

  // 2.5D Cozy Timber-Framed & Shingled Roof Buildings (inspired by reference image!)
  function drawBuilding(b, st) {
    const x = wx(b.x), y = wy(b.y);
    if (x < cam.x - 170 || x > cam.x + viewW + 170 || y < cam.y - 170 || y > cam.y + viewH + 170) return;

    const isHovered = hoveredEntity && hoveredEntity.kind === 'building' && hoveredEntity.data.id === b.id;
    const isEvening = st.hour >= 17;

    let job = null, isRepaired = false;
    if (b.category === 'house') {
      job = st.activeJobs.find(j => j.houseId === b.id && !j.solved);
      isRepaired = st.repairedToday.includes(b.id);
    }
    const isIllegalHere = st.illegalOffer && !st.illegalOffer.resolved && st.illegalOffer.locId === b.id;

    const isVilla = b.kind === 'villa';
    const isShop = b.id === 'shop';
    const isHome = b.id === 'familyhome';
    const isScrap = b.id === 'scrap';
    const isBlack = b.id === 'blackmarket';
    const isSantiye = b.id === 'santiye';
    const isFabrika = b.id === 'fabrika';
    const isNpcShop = b.type === 'npcshop';

    const bw = (isFabrika || isSantiye) ? 128 : (isShop || isHome || isScrap || isNpcShop ? 108 : (isVilla ? 108 : 92));
    const bh = (isFabrika || isSantiye) ? 68 : (isVilla || isShop || isHome || isNpcShop ? 62 : 56);

    ctx.save();
    if (isHovered) {
      ctx.fillStyle = 'rgba(254, 240, 138, 0.38)';
      ctx.beginPath(); ctx.ellipse(x, y + 20, bw * 0.72, 34, 0, 0, Math.PI * 2); ctx.fill();
    }

    // Soft angled sunlight cast shadow to bottom-left!
    ctx.fillStyle = 'rgba(54, 30, 12, 0.34)';
    ctx.beginPath();
    ctx.moveTo(x - bw / 2, y - bh / 2 + 16);
    ctx.lineTo(x - bw / 2 - 18, y + bh / 2 + 12);
    ctx.lineTo(x + bw / 2 - 10, y + bh / 2 + 16);
    ctx.lineTo(x + bw / 2, y + bh / 2 + 4);
    ctx.closePath();
    ctx.fill();

    if (isVilla) {
      ctx.fillStyle = '#e7e5e4'; ctx.fillRect(x + bw / 2 - 2, y + 2, 34, 24);
      ctx.fillStyle = '#38bdf8'; ctx.fillRect(x + bw / 2 + 2, y + 6, 26, 16);
    }

    if (isSantiye) {
      ctx.fillStyle = '#a8a29e'; ctx.fillRect(x - bw / 2, y - bh / 2 + 10, bw, bh - 6);
      ctx.strokeStyle = '#44403c'; ctx.lineWidth = 3; ctx.strokeRect(x - bw / 2, y - bh / 2 + 10, bw, bh - 6);
      ctx.fillStyle = '#f59e0b';
      ctx.fillRect(x - bw / 2 + 10, y - bh / 2 - 48, 12, 60);
      ctx.fillRect(x - bw / 2 - 8, y - bh / 2 - 48, 95, 10);
    } else if (isFabrika) {
      ctx.fillStyle = '#d6d3d1'; ctx.fillRect(x - bw / 2, y - bh / 2 + 10, bw, bh - 6);
      ctx.strokeStyle = '#44403c'; ctx.lineWidth = 3; ctx.strokeRect(x - bw / 2, y - bh / 2 + 10, bw, bh - 6);
      ctx.fillStyle = '#78716c';
      for (let i = 0; i < 3; i++) {
        const sx = x - bw / 2 + i * (bw / 3);
        ctx.beginPath(); ctx.moveTo(sx, y - bh / 2 + 10); ctx.lineTo(sx + bw / 6, y - bh / 2 - 14); ctx.lineTo(sx + bw / 3, y - bh / 2 + 10); ctx.closePath(); ctx.fill();
      }
      ctx.fillStyle = '#57534e'; ctx.fillRect(x + bw / 2 - 22, y - bh / 2 - 36, 14, 46);
    } else {
      let wallColor = '#f7ebd9', roofDark = '#8b4528', roofLight = '#b55d38';
      if (isVilla) { wallColor = '#fff6e3'; roofDark = '#9a4a24'; roofLight = '#c86a3a'; }
      else if (isShop) { wallColor = '#eef4fb'; roofDark = '#1e40af'; roofLight = '#3b82f6'; }
      else if (isHome) { wallColor = '#fdf0f3'; roofDark = '#9d174d'; roofLight = '#db2777'; }
      else if (isScrap) { wallColor = '#e2d4c2'; roofDark = '#9a3412'; roofLight = '#ea580c'; }
      else if (isBlack) { wallColor = '#584b6b'; roofDark = '#4c1d95'; roofLight = '#7c3aed'; }
      else if (isNpcShop) {
        const map = {
          npcshop_kahve:   ['#f5e8d3', '#6b3a1e', '#9c5930'],
          npcshop_manav:   ['#f0f7eb', '#2f6e24', '#4ca63d'],
          npcshop_berber:  ['#eef4fb', '#1d4ed8', '#60a5fa'],
          npcshop_firin:   ['#fff7e6', '#92400e', '#d97706'],
          npcshop_postane: ['#fefce8', '#a16207', '#eab308']
        };
        [wallColor, roofDark, roofLight] = map[b.id] || ['#f5e8d3', '#6b3a1e', '#9c5930'];
      } else {
        const palette = [
          ['#f7ebd9', '#8c4328', '#b55c3c'],
          ['#f2efe2', '#4a6b3b', '#6c9656'],
          ['#f5e4d0', '#734d34', '#9c6b49'],
          ['#eef1f5', '#3d5a78', '#5a7ea3']
        ];
        const idx = parseInt(b.id.replace('h', ''), 10) % palette.length;
        [wallColor, roofDark, roofLight] = palette[idx];
      }

      // Stone foundation plinth
      ctx.fillStyle = '#a8a29e';
      ctx.fillRect(x - bw / 2 - 2, y + bh / 2 - 6, bw + 4, 10);
      ctx.strokeStyle = '#57534e'; ctx.lineWidth = 1.5;
      ctx.strokeRect(x - bw / 2 - 2, y + bh / 2 - 6, bw + 4, 10);

      // Half-timbered Plaster Wall
      ctx.fillStyle = wallColor;
      ctx.fillRect(x - bw / 2, y - bh / 2 + 12, bw, bh - 16);
      // Dark oak vertical corner & mid timber beams
      ctx.fillStyle = '#6b4226';
      ctx.fillRect(x - bw / 2, y - bh / 2 + 12, 5, bh - 16);
      ctx.fillRect(x + bw / 2 - 5, y - bh / 2 + 12, 5, bh - 16);
      ctx.strokeStyle = '#4a2e19'; ctx.lineWidth = 2;
      ctx.strokeRect(x - bw / 2, y - bh / 2 + 12, bw, bh - 16);

      // 2.5D Layered Shingled Roof (warm sunlit left slope, shaded right slope!)
      ctx.fillStyle = roofDark;
      ctx.beginPath();
      ctx.moveTo(x - bw / 2 - 12, y - bh / 2 + 16);
      ctx.lineTo(x, y - bh / 2 - 24);
      ctx.lineTo(x + bw / 2 + 12, y - bh / 2 + 16);
      ctx.closePath();
      ctx.fill();

      // Sunlit left roof slope
      ctx.fillStyle = roofLight;
      ctx.beginPath();
      ctx.moveTo(x - bw / 2 - 10, y - bh / 2 + 15);
      ctx.lineTo(x, y - bh / 2 - 22);
      ctx.lineTo(x + 2, y - bh / 2 + 15);
      ctx.closePath();
      ctx.fill();

      // Shingle texture lines
      ctx.strokeStyle = 'rgba(59, 32, 16, 0.35)';
      ctx.lineWidth = 1.5;
      for (let r = 1; r <= 3; r++) {
        const ry = y - bh / 2 - 16 + r * 9;
        const spread = (bw / 2 + 10) * (r / 3.6);
        ctx.beginPath(); ctx.moveTo(x - spread, ry); ctx.lineTo(x + spread, ry); ctx.stroke();
      }
      ctx.strokeStyle = '#3b2313'; ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.moveTo(x - bw / 2 - 12, y - bh / 2 + 16);
      ctx.lineTo(x, y - bh / 2 - 24);
      ctx.lineTo(x + bw / 2 + 12, y - bh / 2 + 16);
      ctx.closePath();
      ctx.stroke();

      // Cozy Wooden Door + Porch Step
      ctx.fillStyle = '#d6be9c';
      ctx.fillRect(x - 14, y + bh / 2 - 2, 28, 7);
      ctx.fillStyle = '#7c4a26';
      ctx.fillRect(x - 10, y + 6, 20, 24);
      ctx.fillStyle = '#fbbf24';
      ctx.fillRect(x + 4, y + 18, 3.5, 3.5);

      // Glowing Windows + Flower Boxes!
      const winLit = !job && (isEvening || isShop || isHome || isNpcShop);
      const wx1 = x - bw / 2 + 11, wx2 = x + bw / 2 - 27;
      [wx1, wx2].forEach(wxp => {
        ctx.fillStyle = winLit ? '#fef08a' : '#475569';
        ctx.fillRect(wxp, y + 2, 16, 15);
        ctx.strokeStyle = '#5c3a21'; ctx.lineWidth = 2;
        ctx.strokeRect(wxp, y + 2, 16, 15);
        // Flower box under window
        ctx.fillStyle = '#7c4a26';
        ctx.fillRect(wxp - 1, y + 17, 18, 4);
        ctx.fillStyle = '#ef4444';
        ctx.fillRect(wxp + 2, y + 15, 4, 3);
        ctx.fillStyle = '#facc15';
        ctx.fillRect(wxp + 9, y + 15, 4, 3);
      });

      if (isShop || isNpcShop) {
        for (let i = 0; i < 6; i++) {
          ctx.fillStyle = i % 2 === 0 ? roofLight : '#fff8eb';
          ctx.fillRect(x - bw / 2 + i * (bw / 6), y - bh / 2 + 13, bw / 6, 9);
        }
      }
    }

    const bob = Math.sin(tick * 0.08) * 3.5;
    if (job) {
      const icon = job.type === 'bulb' ? '💡' : job.type === 'led' ? '✨' : job.type === 'rcd' ? '🛡️' : '⚡';
      drawSpeechBadge(x, y - bh / 2 - 34 + bob, icon, '#ef4444', 18);
    } else if (isIllegalHere) {
      drawSpeechBadge(x, y - bh / 2 - 44 + bob, '🕶️', '#7e22ce', 19);
    } else if (isShop && st.walkInCustomer) {
      drawSpeechBadge(x, y - bh / 2 - 36 + bob, '🛎️', '#10b981', 18);
    } else if (isHome && st.hour >= 17) {
      drawSpeechBadge(x, y - bh / 2 - 34 + bob, '❤️', '#ec4899', 18);
    } else if (isRepaired) {
      drawSpeechBadge(x + bw / 2 - 6, y - bh / 2 - 8, '✓', '#10b981', 12);
    }

    ctx.font = 'bold 11px "Segoe UI", sans-serif';
    const textW = ctx.measureText(b.name).width + 14;
    ctx.fillStyle = isHovered ? '#5c3a21' : 'rgba(59, 36, 20, 0.9)';
    roundRect(ctx, x - textW / 2, y + 36, textW, 19, 5);
    ctx.fill();
    ctx.strokeStyle = isHovered ? '#fbbf24' : '#a47e4f';
    ctx.lineWidth = 1.5; ctx.stroke();
    ctx.fillStyle = '#fef3c7';
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText(b.name, x, y + 45.5);

    // Clear Roof / Storefront Sign Badge so every building type is instantly recognizable!
    let signText = '';
    if (isShop) signText = '⚡ ELEKTRİKÇİ';
    else if (isHome) signText = '❤️ EVİMİZ';
    else if (isScrap) signText = '♻️ HURDACI';
    else if (isBlack) signText = '🕶️ KARABORSA';
    else if (isSantiye) signText = '🏗️ ŞANTİYE';
    else if (isFabrika) signText = '🏭 FABRİKA';
    else if (isNpcShop) signText = `${b.icon} ${b.id.replace('npcshop_', '').toUpperCase()}`;
    else if (isVilla) signText = '🏡 VİLLA';

    if (signText) {
      ctx.font = 'bold 9.5px "Segoe UI", sans-serif';
      const sw = ctx.measureText(signText).width + 10;
      ctx.fillStyle = '#fffbeb';
      roundRect(ctx, x - sw / 2, y - bh / 2 - 4, sw, 15, 4);
      ctx.fill();
      ctx.strokeStyle = '#5c3a21';
      ctx.lineWidth = 1.5;
      ctx.stroke();
      ctx.fillStyle = '#3b2414';
      ctx.fillText(signText, x, y - bh / 2 + 3.5);
    }

    ctx.restore();
  }

  function drawNpc(n) {
    if (n.x < cam.x - 60 || n.x > cam.x + viewW + 60 || n.y < cam.y - 60 || n.y > cam.y + viewH + 60) return;
    const sc = n.isKid ? 0.78 : 1.0;
    const leg = n.moving ? Math.sin(n.walkPhase) * 3.5 : 0;
    const nearPlayer = Math.hypot(player.x - n.x, player.y - n.y) < 75;

    ctx.save();
    ctx.translate(n.x, n.y);
    ctx.scale(sc, sc);
    ctx.fillStyle = 'rgba(0,0,0,0.28)';
    ctx.beginPath(); ctx.ellipse(0, 16, 11, 5, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#334155';
    ctx.fillRect(-6, 6 + leg, 5, 10);
    ctx.fillRect(1, 6 - leg, 5, 10);
    ctx.fillStyle = n.shirt;
    ctx.fillRect(-8, -8, 16, 15);
    ctx.fillStyle = '#fde0c2';
    ctx.beginPath(); ctx.arc(0, -15, 8.5, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#1e293b';
    ctx.fillRect(-4, -16, 2.5, 2.5);
    ctx.fillRect(1.5, -16, 2.5, 2.5);
    ctx.restore();

    const label = nearPlayer ? `[E] 💬 ${n.name}` : n.name;
    ctx.save();
    ctx.font = 'bold 10px "Segoe UI", sans-serif';
    const pw = ctx.measureText(label).width + 12;
    ctx.fillStyle = nearPlayer ? '#fef3c7' : 'rgba(59,36,20,0.78)';
    roundRect(ctx, n.x - pw / 2, n.y - 40 * sc, pw, 16, 4);
    ctx.fill();
    ctx.fillStyle = nearPlayer ? '#3b2414' : '#fef3c7';
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText(label, n.x, n.y - 40 * sc + 8);
    ctx.restore();
  }

  function drawCat(c) {
    if (c.x < cam.x - 40 || c.x > cam.x + viewW + 40 || c.y < cam.y - 40 || c.y > cam.y + viewH + 40) return;
    const near = Math.hypot(player.x - c.x, player.y - c.y) < 68;
    const tailWag = Math.sin(tick * 0.14 + c.homeX) * 4;

    ctx.save();
    ctx.translate(c.x, c.y - c.hop);
    // Shadow
    ctx.fillStyle = 'rgba(0,0,0,0.25)';
    ctx.beginPath(); ctx.ellipse(0, 8 + c.hop, 10, 4, 0, 0, Math.PI * 2); ctx.fill();
    // Tail
    ctx.strokeStyle = c.coat;
    ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(-8, 2); ctx.quadraticCurveTo(-14, -4 + tailWag, -11, -10 + tailWag); ctx.stroke();
    // Body
    ctx.fillStyle = c.coat;
    ctx.beginPath(); ctx.ellipse(0, 2, 10, 6.5, 0, 0, Math.PI * 2); ctx.fill();
    // Head
    ctx.beginPath(); ctx.arc(8, -3, 6.5, 0, Math.PI * 2); ctx.fill();
    // Ears
    ctx.fillStyle = c.ear;
    ctx.beginPath(); ctx.moveTo(4, -7); ctx.lineTo(6, -13); ctx.lineTo(9, -8); ctx.fill();
    ctx.beginPath(); ctx.moveTo(9, -8); ctx.lineTo(12, -13); ctx.lineTo(14, -7); ctx.fill();
    // Eyes
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(6, -4, 2, 2);
    ctx.fillRect(10, -4, 2, 2);
    ctx.restore();

    if (near) {
      const lbl = `[E] 🐾 ${c.name}'ı Sev`;
      ctx.save();
      ctx.font = 'bold 10px "Segoe UI", sans-serif';
      const pw = ctx.measureText(lbl).width + 12;
      ctx.fillStyle = '#fce7f3';
      roundRect(ctx, c.x - pw / 2, c.y - 30, pw, 16, 4);
      ctx.fill();
      ctx.fillStyle = '#9d174d';
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillText(lbl, c.x, c.y - 22);
      ctx.restore();
    }
  }

  function drawPlayer() {
    const x = player.x, y = player.y;
    const legSwing = player.moving ? Math.sin(player.walkPhase) * (player.sprinting ? 6 : 4) : 0;

    ctx.save();
    ctx.fillStyle = 'rgba(0,0,0,0.32)';
    ctx.beginPath(); ctx.ellipse(x, y + 17, 13, 6, 0, 0, Math.PI * 2); ctx.fill();

    ctx.fillStyle = '#3b2414';
    ctx.fillRect(x - 7, y + 6 + legSwing, 6, 11);
    ctx.fillRect(x + 1, y + 6 - legSwing, 6, 11);

    ctx.fillStyle = '#2563eb';
    ctx.fillRect(x - 9, y - 9, 18, 16);
    ctx.fillStyle = '#92400e';
    ctx.fillRect(x - 9, y + 1, 18, 4);
    ctx.fillStyle = '#fbbf24';
    ctx.fillRect(x - 2, y + 1, 4, 4);

    ctx.fillStyle = '#fde0c2';
    ctx.beginPath(); ctx.arc(x, y - 16, 9, 0, Math.PI * 2); ctx.fill();

    ctx.fillStyle = '#1e293b';
    if (player.facing !== 'up') {
      const ex = player.facing === 'left' ? -2.5 : player.facing === 'right' ? 2.5 : 0;
      ctx.fillRect(x - 4 + ex, y - 17, 2.5, 2.5);
      ctx.fillRect(x + 1.5 + ex, y - 17, 2.5, 2.5);
    }

    ctx.fillStyle = '#f59e0b';
    ctx.beginPath(); ctx.arc(x, y - 19, 9.5, Math.PI, 0); ctx.fill();
    ctx.fillRect(x - 11, y - 20, 22, 4);

    if (!findNearestCat(player.x, player.y, 65) && !findNearestNpc(player.x, player.y, 72)) {
      const nearB = findNearestBuilding(player.x, player.y, 125);
      if (nearB) {
        const prompt = `[E] ${nearB.name}`;
        ctx.font = 'bold 11px "Segoe UI", sans-serif';
        const pw = ctx.measureText(prompt).width + 14;
        ctx.fillStyle = '#fef3c7';
        roundRect(ctx, x - pw / 2, y - 48, pw, 18, 5);
        ctx.fill();
        ctx.strokeStyle = '#7c4f2b'; ctx.lineWidth = 1.5; ctx.stroke();
        ctx.fillStyle = '#3b2414';
        ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        ctx.fillText(prompt, x, y - 39);
      }
    }
    ctx.restore();
  }

  function drawParticles() {
    for (const p of particles) {
      ctx.save();
      ctx.globalAlpha = Math.min(1, p.life / 25);
      if (p.kind === 'dust') {
        ctx.fillStyle = '#e7e5e4';
        ctx.beginPath(); ctx.arc(p.x, p.y, 4, 0, Math.PI * 2); ctx.fill();
      } else if (p.kind === 'heart') {
        ctx.font = '14px "Segoe UI Emoji", sans-serif';
        ctx.fillText('❤️', p.x, p.y);
      }
      ctx.restore();
    }
  }

  function drawSpeechBadge(x, y, emoji, bg, r = 16) {
    ctx.save();
    ctx.fillStyle = bg;
    ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 2.5; ctx.stroke();
    ctx.font = `${Math.round(r * 1.05)}px "Segoe UI Emoji", sans-serif`;
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillStyle = '#fff';
    ctx.fillText(emoji, x, y + 1);
    ctx.restore();
  }

  function drawScreenCompass(st) {
    let target = gpsTarget;
    if (!target) {
      const pending = st.activeJobs.find(j => !j.solved);
      if (pending) target = { x: wx(pending.house.x), y: wy(pending.house.y), label: pending.house.name };
    }
    if (!target) return;

    const sx = target.x - cam.x, sy = target.y - cam.y;
    if (sx > 30 && sx < viewW - 30 && sy > 30 && sy < viewH - 30) return;

    const angle = Math.atan2(sy - viewH / 2, sx - viewW / 2);
    const pad = 42;
    const ax = clamp(viewW / 2 + Math.cos(angle) * (viewW / 2 - pad), pad, viewW - pad);
    const ay = clamp(viewH / 2 + Math.sin(angle) * (viewH / 2 - pad), pad, viewH - pad);

    ctx.save();
    ctx.translate(ax, ay);
    ctx.fillStyle = 'rgba(180, 83, 9, 0.92)';
    ctx.beginPath(); ctx.arc(0, 0, 18, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#fef3c7'; ctx.lineWidth = 2.5; ctx.stroke();
    ctx.rotate(angle);
    ctx.fillStyle = '#fef08a';
    ctx.beginPath(); ctx.moveTo(10, 0); ctx.lineTo(-6, -7); ctx.lineTo(-3, 0); ctx.lineTo(-6, 7); ctx.closePath(); ctx.fill();
    ctx.restore();

    ctx.save();
    ctx.font = 'bold 10px "Segoe UI", sans-serif';
    const tw = ctx.measureText(target.label).width + 10;
    ctx.fillStyle = 'rgba(59, 36, 20, 0.9)';
    roundRect(ctx, clamp(ax - tw / 2, 6, viewW - tw - 6), ay + 20, tw, 16, 4);
    ctx.fill();
    ctx.fillStyle = '#fef3c7';
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText(target.label, clamp(ax, tw / 2 + 6, viewW - tw / 2 - 6), ay + 28);
    ctx.restore();
  }

  // ===== DYNAMIC WEATHER & PROGRESSIVE DUSK / NIGHTFALL =====
  function drawWeather(weather) {
    if (weather === 'rainy') {
      // Cool overcast rainy tint + animated falling rain streaks
      ctx.save();
      ctx.fillStyle = 'rgba(30, 58, 95, 0.18)';
      ctx.fillRect(0, 0, viewW, viewH);
      ctx.strokeStyle = 'rgba(186, 230, 253, 0.55)';
      ctx.lineWidth = 1.5;
      for (let i = 0; i < 95; i++) {
        const rx = ((i * 83 + tick * 4) % (viewW + 80)) - 40;
        const ry = ((i * 67 + tick * 11) % (viewH + 60)) - 30;
        ctx.beginPath();
        ctx.moveTo(rx, ry);
        ctx.lineTo(rx - 5, ry + 14);
        ctx.stroke();
      }
      ctx.restore();
    } else if (weather === 'cloudy') {
      // Soft drifting cloud shadows across the town
      ctx.save();
      ctx.fillStyle = 'rgba(30, 41, 59, 0.14)';
      for (let i = 0; i < 4; i++) {
        const cx = ((i * 340 + tick * 0.6) % (viewW + 420)) - 210;
        const cy = 90 + i * 140;
        ctx.beginPath();
        ctx.ellipse(cx, cy, 170, 55, 0, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    } else if (weather === 'windy') {
      // Drifting autumn golden/orange leaves in the breeze!
      ctx.save();
      const leafColors = ['#f59e0b', '#ea580c', '#dc2626', '#fbbf24'];
      for (let i = 0; i < 28; i++) {
        const lx = ((i * 107 + tick * 2.4) % (viewW + 40)) - 20;
        const ly = ((i * 73 + tick * 0.9 + Math.sin(tick * 0.05 + i) * 18) % (viewH + 40)) - 20;
        ctx.fillStyle = leafColors[i % leafColors.length];
        ctx.save();
        ctx.translate(lx, ly);
        ctx.rotate(tick * 0.06 + i);
        ctx.beginPath();
        ctx.ellipse(0, 0, 5, 2.8, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
      ctx.restore();
    }
  }

  function drawTimeOfDayTint(st) {
    const t = st.hour + (st.minute || 0) / 60; // Continuous fractional hour (8.0 -> 22.0)

    if (t < 14.5) {
      // Bright warm morning/noon golden sunlight
      ctx.fillStyle = 'rgba(255, 198, 110, 0.07)';
      ctx.fillRect(0, 0, viewW, viewH);
    } else if (t < 17.5) {
      // Smoothly warming afternoon golden sunset
      const p = (t - 14.5) / 3.0; // 0 -> 1
      ctx.fillStyle = `rgba(234, 120, 35, ${(0.07 + p * 0.19).toFixed(3)})`;
      ctx.fillRect(0, 0, viewW, viewH);
    } else {
      // Smoothly darkening dusk into deep night (17:30 -> 22:00)!
      const p = Math.min(1, (t - 17.5) / 4.5); // 0 -> 1
      const nightAlpha = 0.22 + p * 0.44;      // 0.22 -> 0.66
      ctx.fillStyle = `rgba(12, 18, 48, ${nightAlpha.toFixed(3)})`;
      ctx.fillRect(0, 0, viewW, viewH);

      // Warm glowing light halo around player's lantern/flashlight at night!
      if (p > 0.2) {
        const px = player.x - cam.x;
        const py = player.y - cam.y;
        const g = ctx.createRadialGradient(px, py, 12, px, py, 130);
        g.addColorStop(0, `rgba(254, 240, 138, ${(p * 0.26).toFixed(3)})`);
        g.addColorStop(1, 'rgba(254, 240, 138, 0)');
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(px, py, 130, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }

  function roundRect(c, x, y, w, h, r) {
    c.beginPath();
    c.moveTo(x + r, y); c.lineTo(x + w - r, y);
    c.quadraticCurveTo(x + w, y, x + w, y + r);
    c.lineTo(x + w, y + h - r);
    c.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
    c.lineTo(x + r, y + h);
    c.quadraticCurveTo(x, y + h, x, y + h - r);
    c.lineTo(x, y + r);
    c.quadraticCurveTo(x, y, x + r, y);
    c.closePath();
  }

  function loop() {
    tick += 1;
    updatePlayerAndCamera();
    updateNpcs();
    updateCats();
    updateParticles();

    const st = getStateFn ? getStateFn() : null;
    if (ctx && st) {
      ctx.save();
      ctx.translate(-cam.x, -cam.y);

      drawBackground();

      const renderables = [];
      TREES.forEach(t => renderables.push({ y: wy(t.y), draw: () => drawTree(t.x, t.y, t.s) }));
      allBuildings().forEach(b => renderables.push({ y: wy(b.y), draw: () => drawBuilding(b, st) }));
      npcs.forEach(n => renderables.push({ y: n.y, draw: () => drawNpc(n) }));
      cats.forEach(c => renderables.push({ y: c.y, draw: () => drawCat(c) }));
      renderables.push({ y: player.y, draw: () => drawPlayer() });

      renderables.sort((a, b) => a.y - b.y);
      for (const r of renderables) r.draw();

      drawParticles();
      ctx.restore();

      drawWeather(st.weather || 'sunny');
      drawTimeOfDayTint(st);
      drawScreenCompass(st);
    }

    requestAnimationFrame(loop);
  }

  function triggerNearestInteract() {
    if (isModalOpen()) return;
    const nearCat = findNearestCat(player.x, player.y, 68);
    if (nearCat) { petCat(nearCat); return; }
    const nearNpc = findNearestNpc(player.x, player.y, 78);
    if (nearNpc && onInteractNpc) { onInteractNpc(nearNpc); return; }
    const nearB = findNearestBuilding(player.x, player.y, 130);
    if (nearB && onInteractBuilding) { onInteractBuilding(nearB); }
  }

  function setTouchInput(vx, vy) {
    touchInput.x = vx;
    touchInput.y = vy;
  }

  function setTouchSprint(active) {
    touchInput.sprint = !!active;
  }

  function getNearestInteractLabel() {
    const nearCat = findNearestCat(player.x, player.y, 68);
    if (nearCat) return `🐾 ${nearCat.name}'ı Sev`;
    const nearNpc = findNearestNpc(player.x, player.y, 78);
    if (nearNpc) return `💬 ${nearNpc.name}`;
    const nearB = findNearestBuilding(player.x, player.y, 130);
    if (nearB) return `✋ ${nearB.name}`;
    return '✋ Etkileşim';
  }

  return { init, setGpsTarget, clearGpsTarget, getPlayerNormPos, triggerNearestInteract, setTouchInput, setTouchSprint, getNearestInteractLabel };
})();
