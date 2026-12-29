// TOP CHIEF: The Culinary Showdown — Playable USP Micro-Prototype
// Level 1 (stl01s01): The Street Stall — Round 5 Showdown vs. Rushing Rex
// Proves the GDD Core USP: Master Cookbook Reference Judge (30/30/20/20) + Battle-to-Menu Loop
// + Midnight Ghost Chef Optional Bonus & Assignment 2/3/4 Design Principles.

(() => {
  'use strict';

  const CANVAS_W = 1280;
  const CANVAS_H = 720;

  // 16 x 10 Player Unit Arena (Assignment 2 & 3 Metrics: 1 U = Nour's height)
  const ARENA_W_U = 16;
  const ARENA_H_U = 10;
  const UNIT_PX = 66;
  const ORIGIN_X = Math.round((CANVAS_W - ARENA_W_U * UNIT_PX) / 2); // 112
  const ORIGIN_Y = Math.round((CANVAS_H - ARENA_H_U * UNIT_PX) / 2) + 12; // 42

  const ux = (u) => ORIGIN_X + u * UNIT_PX;
  const uy = (u) => ORIGIN_Y + u * UNIT_PX;

  const RECIPES = [
    {
      id: 'kofta_wok',
      name: 'Cairo Spicy Seared Kofta',
      subtitle: 'Tier 1 • Round 5 Showdown Dish',
      ingredients: ['onion', 'beef', 'chili'],
      labels: { onion: 'Onion', beef: 'Prime Beef', chili: 'Chili Pepper' },
      decoys: ['fish_decoy', 'mushroom_decoy'],
      searMin: 0.50,
      searMax: 0.76,
      searTargetSec: 4.8,
      platingTargets: [
        { id: 'base',    label: 'Seared Kofta Base',  x: 0.50, y: 0.54, color: '#8f3c1e', r: 44 },
        { id: 'garnish', label: 'Diced Onion Crown',  x: 0.42, y: 0.36, color: '#e6b8db', r: 24 },
        { id: 'accent',  label: 'Chili Glaze Arc',    x: 0.64, y: 0.42, color: '#e83420', r: 20 },
      ],
    },
    {
      id: 'shawarma_bowl',
      name: 'Golden Street Shawarma',
      subtitle: 'Bonus Recipe • Night-Market Special',
      ingredients: ['tomato', 'chicken', 'garlic'],
      labels: { tomato: 'Tomato', chicken: 'Spiced Chicken', garlic: 'Garlic Clove' },
      decoys: ['fish_decoy', 'mushroom_decoy'],
      searMin: 0.44,
      searMax: 0.70,
      searTargetSec: 4.8,
      platingTargets: [
        { id: 'base',    label: 'Seared Chicken Bed', x: 0.50, y: 0.52, color: '#d98a38', r: 44 },
        { id: 'garnish', label: 'Fresh Tomato Dice',  x: 0.37, y: 0.40, color: '#e83c2c', r: 24 },
        { id: 'accent',  label: 'Garlic Toum Swirl',  x: 0.63, y: 0.38, color: '#f7f1e1', r: 20 },
      ],
    }
  ];

  const ITEM_NAMES = {
    onion: 'Onion',
    beef: 'Prime Beef',
    chili: 'Chili Pepper',
    tomato: 'Tomato',
    chicken: 'Spiced Chicken',
    garlic: 'Garlic',
    fish_decoy: 'Old Fish (Decoy!)',
    mushroom_decoy: 'Wild Mushroom (Decoy!)',
    ghost: 'Ghost Star-Anise (+10)',
    golden_spice: 'Golden Spice',
  };

  class TopChiefGame {
    constructor() {
      this.canvas = document.getElementById('game-canvas');
      this.ctx = this.canvas.getContext('2d');
      this.audio = new window.TopChiefAudio();
      this.sprites = new window.TopChiefSprites();

      this.state = 'loading'; // loading | title | playing | plating | paused | reference | results
      this.selectedRecipeIdx = 0;
      this.recipe = RECIPES[0];

      // Timing & Juice
      this.lastTime = 0;
      this.elapsed = 0;
      this.roundDuration = 75;
      this.timeLeft = 75;
      this.hitStopTimer = 0;
      this.shakeTimer = 0;
      this.shakeMag = 0;
      this.flickerTimer = 0;

      // Input state
      this.keys = {};
      this.mouseDown = false;
      this.interactHeld = false;
      this.interactHoldTime = 0;
      this.interactTriggeredSlam = false;
      this.minimapFadeTimer = 0;
      this.safeFrameVisible = false;

      // Entities & World
      this.particles = [];
      this.floatTexts = [];
      this.afterimages = [];
      this.coinsTotal = 0;
      this.roundsWon = 0;

      // Plating minigame state
      this.platingCanvas = document.getElementById('plating-canvas');
      this.platingCtx = this.platingCanvas.getContext('2d');
      this.platingPlacements = [];
      this.platingStep = 0;
      this.platingScore = 0;

      this._bindUI();
      this._bindInputs();
      this._boot();
    }

    async _boot() {
      await this.sprites.loadAll();
      const bgEl = document.getElementById('title-bg');
      if (bgEl && this.sprites.keyArtUrl) {
        bgEl.style.backgroundImage = `url("${this.sprites.keyArtUrl}")`;
      }
      this.state = 'title';
      this._showScreen('title-screen');
      requestAnimationFrame((t) => this._loop(t));
    }

    // ==================== WORLD INITIALIZATION ====================
    startRound(recipeIdx = this.selectedRecipeIdx) {
      this.selectedRecipeIdx = recipeIdx;
      this.recipe = RECIPES[recipeIdx];
      this.audio.init();
      this.audio.startMusic();
      this.audio.setUrgency(0);

      this.elapsed = 0;
      this.roundDuration = 75;
      this.timeLeft = this.roundDuration;
      this.hitStopTimer = 0;
      this.shakeTimer = 0;
      this.flickerTimer = 0;
      this.particles = [];
      this.floatTexts = [];
      this.afterimages = [];
      this.minimapFadeTimer = 4;

      // Chef Nour (Assignment 2 metrics: 4 U/s jog, 3 U dash in 0.25s, 2s cd, 1 U interact reach)
      this.nour = {
        x: 4.5,
        y: 5.5,
        vx: 0,
        vy: 0,
        facing: 1,
        bobPhase: 0,
        dashTimer: 0,
        dashCooldown: 0,
        dashDirX: 1,
        dashDirY: 0,
        composure: 100,
        faintTimer: 0,
        heartbeatAcc: 0,
        // Inventory & buffs
        basket: [],          // raw picked ingredients (max 3)
        holdingCooked: null, // { type:'chopped'|'seared'|'plated', items:[], chopQuality, searQuality, plateQuality }
        hasGoldenSpice: false,
        hasGhostSecret: false,
        flashChopStreak: 0,
        streakDecayTimer: 0,
      };

      // Stations (Grid metrics enforced: 2.5 U spacing, generous corridors, zero HUD overlap!)
      this.stations = {
        conveyor: { x: 8.1, y: 2.15, w: 7.4, h: 1.0 },
        trash:    { x: 2.8, y: 4.9, r: 0.65, label: 'Trash' },
        spiceNook:{ x: 1.6, y: 3.65, r: 0.72, taken: false, label: 'Golden Spice' },
        board:    { x: 8.8, y: 4.45, w: 1.7, h: 1.2, items: [], progress: 0, needed: 6, chopScores: [], done: false },
        stove:    { x: 11.4, y: 4.45, w: 1.7, h: 1.2, hasFood: false, foodItems: [], chopQuality: 0, heat: 0.22, searTime: 0, inGreenTime: 0, totalCookTime: 0, fireWarnTimer: 0, onFire: false, done: false },
        plating:  { x: 13.8, y: 4.45, w: 1.6, h: 1.2, hasFood: false },
        pass:     { x: 14.3, y: 6.25, w: 1.5, h: 1.25 },
      };

      // Oil Spill in the Golden Loop lane between Conveyor/Nook and Board
      this.oilSpill = { x: 6.2, y: 4.5, rx: 1.15, ry: 0.78 };

      // Conveyor items
      this.beltItems = [];
      this.beltSpawnTimer = 0.2;
      this._seedConveyor();

      // Rushing Rex rival AI (visible in lower stall lane with active rival stations!)
      const rexFinishTime = 51 + Math.random() * 6; // finishes fast (~51–57s)
      this.rex = {
        x: 5.0,
        y: 8.55,
        targetX: 5.0,
        step: 0, // 0:grab, 1:chop, 2:sear, 3:plate, 4:served
        progress: 0,
        finishTime: rexFinishTime,
        served: false,
        speech: 'Eat my dust, rookie!',
        speechTimer: 3.2,
        scores: {
          ingredients: 21 + Math.floor(Math.random() * 3), // 21-23 / 30 (sloppy cuts)
          temperature: 18 + Math.floor(Math.random() * 4), // 18-21 / 30 (scorched)
          presentation: 12 + Math.floor(Math.random() * 3), // 12-14 / 20 (messy)
          speed: 19, // 19 / 20 (fast!)
        }
      };

      // Sneaky Sly enemy thief AI (Assignment 1/2/3/4: prowls arena, steals ingredients, counter with E Snatch Back!)
      this.sly = {
        x: 4.0,
        y: 6.35,
        facing: 1,
        state: 'prowl', // prowl | steal_belt | flee | stunned
        timer: 4.5,
        stunTimer: 0,
        stolenItem: null,
        targetBeltItem: null,
        patrolDir: 1,
        detectRadius: 2.35,
        speech: 'Heheh... nice ingredients!',
        speechTimer: 3.0,
        snatchCount: 0,
      };

      // Midnight Ghost Chef optional bonus challenge (triggers at 22s elapsed)
      const ghostPedestals = [
        { x: 1.7, y: 6.0 },
        { x: 3.4, y: 6.8 },
      ];
      const trueIdx = Math.random() < 0.5 ? 0 : 1;
      this.ghostEvent = {
        state: 'waiting', // waiting | active | claimed | expired
        triggerAt: 20,
        countdown: 15,
        ghostX: 1.6,
        ghostY: 4.5,
        pedestals: ghostPedestals,
        trueIdx,
        hintHeard: false,
      };

      // Big Chef contextual mentor
      this.bigChefTip = {
        text: `Check the checklist: grab ${this.recipe.ingredients.map(i => ITEM_NAMES[i]).join(', ')} from the belt!`,
        timer: 5.5,
        cooldown: 0,
      };

      this.activeFocus = null; // Nearest usable station / item
      this.servedResult = null;
      this.interactHeld = false;
      this.interactHoldTime = 0;

      this._hideAllOverlays();
      this.state = 'playing';
      this._populateReferenceCardModal();
    }

    _seedConveyor() {
      // Seed 4 initial items spread along belt so player acts immediately (Zero dead time!)
      const startTypes = [...this.recipe.ingredients, this.recipe.decoys[0]];
      startTypes.forEach((t, idx) => {
        this.beltItems.push({
          type: t,
          x: 4.9 + idx * 1.75,
          y: this.stations.conveyor.y,
        });
      });
    }

    // ==================== MAIN LOOP ====================
    _loop(timestamp) {
      const dt = Math.min(0.05, (timestamp - (this.lastTime || timestamp)) / 1000);
      this.lastTime = timestamp;

      if (this.state === 'playing') {
        if (this.hitStopTimer > 0) {
          this.hitStopTimer -= dt;
        } else {
          this._update(dt);
        }
      } else if (this.state === 'plating') {
        // Timer keeps gently ticking at 40% speed during plating for fair tension without unfair loss
        this._updatePlatingAnim(dt);
      }

      this._render();
      requestAnimationFrame((t) => this._loop(t));
    }

    _update(dt) {
      this.elapsed += dt;
      this.timeLeft = Math.max(0, this.roundDuration - this.elapsed);

      // Speed up jazz tempo in final 25 seconds
      this.audio.setUrgency(this.timeLeft < 25 ? (25 - this.timeLeft) / 25 : 0);

      if (this.timeLeft <= 0) {
        this._finishRound(false, 'Time expired! Rushing Rex claimed the Menu Slot.');
        return;
      }

      if (this.shakeTimer > 0) this.shakeTimer = Math.max(0, this.shakeTimer - dt);
      if (this.flickerTimer > 0) this.flickerTimer = Math.max(0, this.flickerTimer - dt);
      if (this.bigChefTip.timer > 0) this.bigChefTip.timer = Math.max(0, this.bigChefTip.timer - dt);
      if (this.bigChefTip.cooldown > 0) this.bigChefTip.cooldown = Math.max(0, this.bigChefTip.cooldown - dt);
      if (this.minimapFadeTimer > 0) this.minimapFadeTimer = Math.max(0, this.minimapFadeTimer - dt);

      this._updateConveyor(dt);
      this._updateNour(dt);
      this._updateCuttingAndSlam(dt);
      this._updateStove(dt);
      this._updateGhostEvent(dt);
      this._updateSly(dt);
      this._updateRex(dt);
      this._updateParticles(dt);
    }

    _updateConveyor(dt) {
      const beltSpeed = 1.45; // U/s
      const leftEdge = this.stations.conveyor.x - this.stations.conveyor.w / 2 + 0.35;
      const rightEdge = this.stations.conveyor.x + this.stations.conveyor.w / 2 - 0.35;

      for (let i = this.beltItems.length - 1; i >= 0; i--) {
        this.beltItems[i].x += beltSpeed * dt;
        if (this.beltItems[i].x > rightEdge) {
          this.beltItems.splice(i, 1);
        }
      }

      this.beltSpawnTimer -= dt;
      if (this.beltSpawnTimer <= 0 && this.beltItems.length < 6) {
        this.beltSpawnTimer = 1.35;
        // Ensure needed recipe ingredients appear reliably (76% recipe items, 24% decoys)
        const needed = this.recipe.ingredients.filter(
          (req) => !this.nour.basket.includes(req) && !this.stations.board.items.includes(req)
        );
        let type;
        if (needed.length > 0 && Math.random() < 0.72) {
          type = needed[Math.floor(Math.random() * needed.length)];
        } else if (Math.random() < 0.65) {
          type = this.recipe.ingredients[Math.floor(Math.random() * this.recipe.ingredients.length)];
        } else {
          type = this.recipe.decoys[Math.floor(Math.random() * this.recipe.decoys.length)];
        }
        this.beltItems.push({ type, x: leftEdge, y: this.stations.conveyor.y });
      }
    }

    _updateNour(dt) {
      const n = this.nour;

      // Faint recovery
      if (n.faintTimer > 0) {
        n.faintTimer -= dt;
        if (n.faintTimer <= 0) {
          n.composure = 60;
          this._spawnFloatText(n.x, n.y - 0.8, 'Back on your feet!', '#F2C94C');
        }
        return;
      }

      // Low composure heartbeat audio (<33%)
      if (n.composure < 33) {
        n.heartbeatAcc += dt;
        if (n.heartbeatAcc >= 0.85) {
          n.heartbeatAcc = 0;
          this.audio.playHeartbeat();
        }
      }

      if (n.dashCooldown > 0) n.dashCooldown = Math.max(0, n.dashCooldown - dt);
      if (n.streakDecayTimer > 0) {
        n.streakDecayTimer -= dt;
        if (n.streakDecayTimer <= 0) n.flashChopStreak = 0;
      }

      // Rooted during Cleaver Slam wind-up (Assignment 2 Risk vs. Reward!)
      const isChargingSlam = this._isChargingCleaverSlam();

      let mx = 0, my = 0;
      if (!isChargingSlam) {
        if (this.keys['KeyW'] || this.keys['ArrowUp']) my -= 1;
        if (this.keys['KeyS'] || this.keys['ArrowDown']) my += 1;
        if (this.keys['KeyA'] || this.keys['ArrowLeft']) mx -= 1;
        if (this.keys['KeyD'] || this.keys['ArrowRight']) mx += 1;
      }

      if (mx !== 0 || my !== 0) {
        const len = Math.hypot(mx, my);
        mx /= len;
        my /= len;
        if (mx !== 0) n.facing = mx > 0 ? 1 : -1;
        this.minimapFadeTimer = 3.5;
      }

      // Check Oil Spill overlap
      const oilDx = (n.x - this.oilSpill.x) / this.oilSpill.rx;
      const oilDy = (n.y - this.oilSpill.y) / this.oilSpill.ry;
      const onOil = (oilDx * oilDx + oilDy * oilDy) < 1.0;

      if (n.dashTimer > 0) {
        // 3 U in 0.25 s = 12 U/s dash-slide (glides over oil!)
        n.dashTimer -= dt;
        const speed = 12.0;
        n.x += n.dashDirX * speed * dt;
        n.y += n.dashDirY * speed * dt;
        this.afterimages.push({ x: n.x, y: n.y, facing: n.facing, alpha: 0.45 });
        if (Math.random() < 0.7) {
          this._spawnParticle(n.x, n.y + 0.2, (Math.random() - 0.5) * 1.4, (Math.random() - 0.5) * 1.4, onOil ? '#F2C94C' : '#FF7A2F', 0.25, 5);
        }
      } else {
        // 4.0 U/s jog (Assignment 2 metric); limping slows by 22%; oil slows by 52%
        let speed = 4.2;
        if (n.composure < 33) speed *= 0.78;
        if (onOil) {
          speed *= 0.48;
          if ((mx !== 0 || my !== 0) && Math.random() < 0.25) {
            this._spawnParticle(n.x, n.y + 0.3, (Math.random() - 0.5) * 1.2, -0.5, '#3b2e1e', 0.35, 4);
          }
        }
        n.x += mx * speed * dt;
        n.y += my * speed * dt;
        if (mx !== 0 || my !== 0) n.bobPhase += dt * (n.composure < 33 ? 7 : 13);
      }

      // Arena bounds & solid visible counter collision (No invisible walls!)
      n.x = Math.max(0.95, Math.min(ARENA_W_U - 0.95, n.x));
      n.y = Math.max(2.75, Math.min(7.15, n.y)); // Conveyor at top (y=1.9), Rex's counter divider at y=7.4

      // Keep Nour from walking directly inside the solid counter islands (B, S, L)
      [this.stations.board, this.stations.stove, this.stations.plating].forEach((st) => {
        const hw = st.w / 2 + 0.28;
        const hh = st.h / 2 + 0.24;
        const dx = n.x - st.x;
        const dy = n.y - st.y;
        if (Math.abs(dx) < hw && Math.abs(dy) < hh) {
          if (hw - Math.abs(dx) < hh - Math.abs(dy)) {
            n.x = st.x + Math.sign(dx || 1) * hw;
          } else {
            n.y = st.y + Math.sign(dy || 1) * hh;
          }
        }
      });

      // Fade dash afterimages
      for (let i = this.afterimages.length - 1; i >= 0; i--) {
        this.afterimages[i].alpha -= dt * 2.2;
        if (this.afterimages[i].alpha <= 0) this.afterimages.splice(i, 1);
      }

      // Determine nearest context-sensitive interact target (Aim Assist Station Focus Ring)
      this.activeFocus = this._findBestFocusTarget();
    }

    _findBestFocusTarget() {
      const n = this.nour;
      const candidates = [];
      const add = (kind, x, y, dist, prompt, data = null) => {
        candidates.push({ kind, x, y, dist, prompt, data });
      };

      // 0. HIGHEST PRIORITY: Context-Sensitive SNATCH BACK vs. Sneaky Sly (Assignment 2 & 4!)
      if (this.sly && this.sly.stolenItem && this.sly.state === 'flee') {
        const dSly = Math.hypot(n.x - this.sly.x, n.y - this.sly.y);
        if (dSly < 1.95) {
          add('snatch_sly', this.sly.x, this.sly.y, dSly * 0.4, `SNATCH BACK ${ITEM_NAMES[this.sly.stolenItem]}!`);
        }
      }

      // 1. Conveyor items (within 1.55 U)
      if (!n.holdingCooked && n.basket.length < 3) {
        let bestBelt = null, bestD = 1.65;
        for (const item of this.beltItems) {
          const d = Math.hypot(n.x - item.x, n.y - (item.y + 0.7));
          if (d < bestD) { bestD = d; bestBelt = item; }
        }
        if (bestBelt) {
          add('belt', bestBelt.x, bestBelt.y, bestD, `Grab ${ITEM_NAMES[bestBelt.type]}`, bestBelt);
        }
      }

      // 2. Golden Spice pickup
      if (!this.stations.spiceNook.taken) {
        const d = Math.hypot(n.x - this.stations.spiceNook.x, n.y - this.stations.spiceNook.y);
        if (d < 1.35) add('spice', this.stations.spiceNook.x, this.stations.spiceNook.y, d, 'Grab Golden Spice (+10%)');
      }

      // 3. Ghost Secret Pedestal (when Ghost Event active)
      if (this.ghostEvent.state === 'active') {
        const ped = this.ghostEvent.pedestals[this.ghostEvent.trueIdx];
        const d = Math.hypot(n.x - ped.x, n.y - ped.y);
        if (d < 1.45) add('ghost_pedestal', ped.x, ped.y, d, 'Grab Secret Ingredient (+10)');
      }

      // 4. Trash Bin (if holding basket items)
      if (n.basket.length > 0) {
        const d = Math.hypot(n.x - this.stations.trash.x, n.y - this.stations.trash.y);
        if (d < 1.25) add('trash', this.stations.trash.x, this.stations.trash.y, d, 'Toss Last Item');
      }

      // 5. Cutting Board (B)
      const b = this.stations.board;
      const db = Math.hypot(n.x - b.x, n.y - b.y);
      if (db < 1.55) {
        if (b.done && !n.holdingCooked) {
          add('board_take', b.x, b.y, db, 'Take Chopped Batch');
        } else if (n.basket.length > 0 && !b.done) {
          add('board_place', b.x, b.y, db, `Place ${n.basket.length} on Board`);
        } else if (b.items.length > 0 && !b.done) {
          add('board_chop', b.x, b.y, db, 'Tap: Chop | Hold 1.2s: SLAM');
        }
      }

      // 6. Stove (S)
      const s = this.stations.stove;
      const ds = Math.hypot(n.x - s.x, n.y - s.y);
      if (ds < 1.65) {
        if (s.onFire) {
          add('stove_fire', s.x, s.y, ds, 'PUT OUT GREASE FIRE!');
        } else if (s.done && !n.holdingCooked) {
          add('stove_take', s.x, s.y, ds, 'Lift Seared Dish');
        } else if (!s.hasFood && n.holdingCooked && n.holdingCooked.type === 'chopped') {
          add('stove_place', s.x, s.y, ds, 'Start Searing');
        } else if (s.hasFood && !s.done) {
          add('stove_heat', s.x, s.y, ds, 'Hold E/Click: Raise Heat');
        }
      }

      // 7. Plating Station (L)
      const l = this.stations.plating;
      const dl = Math.hypot(n.x - l.x, n.y - l.y);
      if (dl < 1.55 && n.holdingCooked && n.holdingCooked.type === 'seared') {
        add('plating', l.x, l.y, dl, 'Plate to Reference');
      }

      // 8. Pass Window (SW1)
      const p = this.stations.pass;
      const dp = Math.hypot(n.x - p.x, n.y - p.y);
      if (dp < 1.65 && n.holdingCooked && n.holdingCooked.type === 'plated') {
        add('pass', p.x, p.y, dp, 'SERVE TO JUDGE!');
      }

      if (candidates.length === 0) return null;
      candidates.sort((a, b) => a.dist - b.dist);
      return candidates[0];
    }

    _isChargingCleaverSlam() {
      return (
        this.interactHeld &&
        !this.interactTriggeredSlam &&
        this.activeFocus &&
        this.activeFocus.kind === 'board_chop' &&
        this.interactHoldTime > 0.16
      );
    }

    _updateCuttingAndSlam(dt) {
      if (!this.interactHeld) {
        this.interactHoldTime = 0;
        this.interactTriggeredSlam = false;
        this.audio.stopCharge();
        return;
      }

      if (this.activeFocus && this.activeFocus.kind === 'board_chop') {
        this.interactHoldTime += dt;
        if (this.interactHoldTime > 0.18 && !this.interactTriggeredSlam) {
          this.audio.startCharge();
        }
        // Heavy Cleaver Slam completes at 1.2s wind-up (Assignment 2 exact metric!)
        if (this.interactHoldTime >= 1.2 && !this.interactTriggeredSlam) {
          this.interactTriggeredSlam = true;
          this._executeCleaverSlam();
        }
      } else {
        this.audio.stopCharge();
      }
    }

    _executeCleaverSlam() {
      const b = this.stations.board;
      b.progress = b.needed;
      b.chopScores = b.items.map(() => 1.0); // Guaranteed 100% Perfect-Cut Fidelity!
      b.done = true;

      // Tactile Juice (Assignment 2 exact specs: 60ms hit-stop + 0.15s 6px screen shake!)
      this.hitStopTimer = 0.06;
      this.shakeTimer = 0.16;
      this.shakeMag = 6.5;
      this.audio.playCleaverSlam();

      for (let i = 0; i < 24; i++) {
        const ang = (Math.PI * 2 * i) / 24;
        const spd = 2.5 + Math.random() * 3.5;
        this._spawnParticle(b.x, b.y, Math.cos(ang) * spd, Math.sin(ang) * spd, i % 2 === 0 ? '#F2C94C' : '#ffffff', 0.45, 5);
      }
      this._spawnFloatText(b.x, b.y - 0.8, 'CLEAVER SLAM! 100% CUT!', '#F2C94C');
    }

    _handleInteractPress() {
      if (this.state !== 'playing' || this.nour.faintTimer > 0) return;
      const f = this.activeFocus;
      if (!f) return; // Inert on empty floor (Assignment 2/4 spec!)

      const n = this.nour;
      const b = this.stations.board;
      const s = this.stations.stove;

      switch (f.kind) {
        case 'snatch_sly': {
          const recovered = this.sly.stolenItem;
          this.sly.stolenItem = null;
          this.sly.state = 'stunned';
          this.sly.stunTimer = 6.5;
          this.sly.speech = 'Ack! Foiled again!';
          this.sly.speechTimer = 2.6;
          this.sly.snatchCount++;

          // Recover directly into Nour's basket if space available
          if (!n.holdingCooked && n.basket.length < 3 && recovered) {
            n.basket.push(recovered);
          }
          // Tactile feedback juice: 50ms hit-stop + 5px shake + spark burst
          this.hitStopTimer = 0.05;
          this.shakeTimer = 0.14;
          this.shakeMag = 5;
          this.audio.playSnatchBack();
          for (let i = 0; i < 16; i++) {
            const ang = (Math.PI * 2 * i) / 16;
            this._spawnParticle(this.sly.x, this.sly.y, Math.cos(ang) * 3.2, Math.sin(ang) * 3.2, i % 2 === 0 ? '#FF7A2F' : '#F2C94C', 0.45, 5);
          }
          this._spawnFloatText(this.sly.x, this.sly.y - 0.85, `SNATCHED BACK ${ITEM_NAMES[recovered]}!`, '#F2C94C');
          break;
        }
        case 'belt': {
          const idx = this.beltItems.indexOf(f.data);
          if (idx >= 0) {
            this.beltItems.splice(idx, 1);
            n.basket.push(f.data.type);
            const isDecoy = !this.recipe.ingredients.includes(f.data.type);
            this.audio.playPickup(isDecoy);
            this._spawnFloatText(
              f.x, f.y - 0.5,
              isDecoy ? `Wrong item! (${ITEM_NAMES[f.data.type]})` : `+ ${ITEM_NAMES[f.data.type]}`,
              isDecoy ? '#FF7A2F' : '#46C97B'
            );
          }
          break;
        }
        case 'spice': {
          this.stations.spiceNook.taken = true;
          n.hasGoldenSpice = true;
          this.audio.playPowerup();
          this._spawnFloatText(f.x, f.y - 0.6, 'GOLDEN SPICE! +10% FIDELITY', '#F2C94C');
          for (let i = 0; i < 14; i++) {
            this._spawnParticle(n.x, n.y, (Math.random() - 0.5) * 3, (Math.random() - 0.5) * 3, '#F2C94C', 0.5, 4);
          }
          break;
        }
        case 'ghost_pedestal': {
          this.ghostEvent.state = 'claimed';
          n.hasGhostSecret = true;
          this.audio.playPowerup();
          this._spawnFloatText(f.x, f.y - 0.6, 'SECRET INGREDIENT! +10 BONUS!', '#4CE6F5');
          for (let i = 0; i < 18; i++) {
            this._spawnParticle(f.x, f.y, (Math.random() - 0.5) * 3.5, (Math.random() - 0.5) * 3.5, '#4CE6F5', 0.6, 5);
          }
          break;
        }
        case 'trash': {
          const tossed = n.basket.pop();
          this.audio.playPickup(true);
          this._spawnFloatText(f.x, f.y - 0.5, `Tossed ${ITEM_NAMES[tossed]}`, '#cbbda0');
          break;
        }
        case 'board_place': {
          while (n.basket.length > 0 && b.items.length < 3) {
            b.items.push(n.basket.shift());
          }
          b.needed = Math.max(4, b.items.length * 3);
          b.progress = 0;
          b.chopScores = [];
          b.done = false;
          this.audio.playPickup(false);
          this._spawnFloatText(b.x, b.y - 0.6, 'Tap E: Flash Chop | Hold: Slam!', '#F5E9CC');
          break;
        }
        case 'board_chop': {
          // Instant 0s wind-up Flash Chop on press!
          b.progress += 1;
          n.flashChopStreak = Math.min(12, n.flashChopStreak + 1);
          n.streakDecayTimer = 2.4;
          const cutGrade = Math.min(0.94, 0.85 + n.flashChopStreak * 0.01);
          b.chopScores.push(cutGrade);
          this.audio.playChop(n.flashChopStreak);
          for (let i = 0; i < 6; i++) {
            this._spawnParticle(b.x + (Math.random() - 0.5) * 0.6, b.y, (Math.random() - 0.5) * 2.5, -1.5 - Math.random() * 1.5, '#F5E9CC', 0.3, 3.5);
          }
          if (b.progress >= b.needed) {
            b.done = true;
            this._spawnFloatText(b.x, b.y - 0.7, 'CHOPPED! Take to Stove', '#46C97B');
          }
          break;
        }
        case 'board_take': {
          const avgCut = b.chopScores.length
            ? b.chopScores.reduce((a, c) => a + c, 0) / b.chopScores.length
            : 0.9;
          n.holdingCooked = {
            type: 'chopped',
            items: [...b.items],
            chopQuality: avgCut,
          };
          b.items = [];
          b.progress = 0;
          b.done = false;
          this.audio.playPickup(false);
          this._spawnFloatText(n.x, n.y - 0.7, 'Carry to Stove (S)', '#F2C94C');
          break;
        }
        case 'stove_place': {
          s.hasFood = true;
          s.foodItems = [...n.holdingCooked.items];
          s.chopQuality = n.holdingCooked.chopQuality;
          s.heat = 0.35;
          s.searTime = 0;
          s.inGreenTime = 0;
          s.totalCookTime = 0;
          s.fireWarnTimer = 0;
          s.onFire = false;
          s.done = false;
          n.holdingCooked = null;
          this.audio.playPickup(false);
          this._spawnFloatText(s.x, s.y - 0.8, 'Hold E/Click to stay in GREEN zone!', '#46C97B');
          break;
        }
        case 'stove_fire': {
          s.onFire = false;
          s.fireWarnTimer = 0;
          s.heat = 0.52;
          this.audio.playFirePutOut();
          this._spawnFloatText(s.x, s.y - 0.8, 'GREASE FIRE OUT!', '#46C97B');
          for (let i = 0; i < 16; i++) {
            this._spawnParticle(s.x, s.y, (Math.random() - 0.5) * 3.5, -1 - Math.random() * 2, '#e8e8e8', 0.45, 6);
          }
          break;
        }
        case 'stove_take': {
          const ratio = s.totalCookTime > 0 ? s.inGreenTime / s.totalCookTime : 0.8;
          const searQuality = Math.max(0.25, Math.min(1.0, 0.35 + ratio * 0.72));
          n.holdingCooked = {
            type: 'seared',
            items: [...s.foodItems],
            chopQuality: s.chopQuality,
            searQuality,
          };
          s.hasFood = false;
          s.done = false;
          s.heat = 0.2;
          this.audio.stopSizzle();
          this.audio.playPickup(false);
          this._spawnFloatText(n.x, n.y - 0.7, 'Carry to Plating (L)', '#F2C94C');
          break;
        }
        case 'plating': {
          this._openPlatingMinigame();
          break;
        }
        case 'pass': {
          this._serveDish();
          break;
        }
      }
    }

    _updateStove(dt) {
      const s = this.stations.stove;
      if (!s.hasFood) {
        this.audio.updateSizzle(false, 0);
        return;
      }

      const heating =
        this.interactHeld &&
        this.activeFocus &&
        this.activeFocus.kind === 'stove_heat';

      if (!s.done) {
        // Smooth analog-like burner thermal physics
        if (heating) {
          s.heat = Math.min(1.0, s.heat + dt * 0.46);
        } else {
          // Gentle simmer cooling if below high, slight thermal runaway if left way too hot
          const drift = s.heat > 0.80 ? 0.08 : -0.22;
          s.heat = Math.max(0.12, Math.min(1.0, s.heat + drift * dt));
        }

        s.totalCookTime += dt;
        const inGreen = s.heat >= this.recipe.searMin && s.heat <= this.recipe.searMax;
        if (inGreen && !s.onFire) {
          s.inGreenTime += dt;
          s.searTime += dt * 1.05;
          if (Math.random() < 0.28) {
            this._spawnParticle(s.x + (Math.random() - 0.5) * 0.7, s.y - 0.2, (Math.random() - 0.5) * 0.8, -1.6, '#46C97B', 0.45, 4);
          }
        } else if (s.heat > 0.30 && !s.onFire) {
          // Still cooks slowly outside green zone, but lowers Temperature Precision!
          s.searTime += dt * 0.45;
        }

        // Steam particles scaling with heat
        if (Math.random() < 0.15 + s.heat * 0.45) {
          this._spawnParticle(
            s.x + (Math.random() - 0.5) * 0.65,
            s.y - 0.25,
            (Math.random() - 0.5) * 0.5,
            -1.0 - s.heat * 1.4,
            s.heat > 0.82 ? 'rgba(255,140,60,0.85)' : 'rgba(245,233,204,0.55)',
            0.55,
            4 + s.heat * 5
          );
        }

        // Grease Fire Telegraph (2s warning hiss before erupting!)
        if (s.heat >= 0.84 && !s.onFire) {
          const prevFloor = Math.floor(s.fireWarnTimer * 2);
          s.fireWarnTimer += dt;
          if (Math.floor(s.fireWarnTimer * 2) !== prevFloor) {
            this.audio.playFireWarning();
          }
          if (s.fireWarnTimer >= 2.0) {
            s.onFire = true;
            this.shakeTimer = 0.2;
            this.shakeMag = 5;
            this._spawnFloatText(s.x, s.y - 0.9, 'GREASE FIRE! Press E!', '#FF7A2F');
          }
        } else if (!s.onFire) {
          s.fireWarnTimer = Math.max(0, s.fireWarnTimer - dt * 1.4);
        }

        if (s.onFire) {
          // Flame particles + drain Nour's Composure if close!
          if (Math.random() < 0.75) {
            this._spawnParticle(s.x + (Math.random() - 0.5) * 0.7, s.y - 0.2, (Math.random() - 0.5) * 1.2, -2.5, Math.random() < 0.5 ? '#FF7A2F' : '#F2C94C', 0.4, 7);
          }
          const distNour = Math.hypot(this.nour.x - s.x, this.nour.y - s.y);
          if (distNour < 2.2) {
            this.nour.composure = Math.max(0, this.nour.composure - dt * 18);
            if (this.nour.composure <= 0 && this.nour.faintTimer <= 0) {
              this.nour.faintTimer = 3.5;
              this.shakeTimer = 0.25;
              this.shakeMag = 7;
              this._spawnFloatText(this.nour.x, this.nour.y - 0.9, 'COMPOSURE 0! FAINTED!', '#FF7A2F');
            }
          }
        }

        if (s.searTime >= this.recipe.searTargetSec && !s.onFire) {
          s.done = true;
          this.audio.playPowerup();
          this._spawnFloatText(s.x, s.y - 0.9, 'SEAR COMPLETE! Lift with E', '#46C97B');
        }
      }

      this.audio.updateSizzle(s.hasFood && !s.done, s.heat);
    }

    _updateGhostEvent(dt) {
      const g = this.ghostEvent;
      if (g.state === 'waiting' && this.elapsed >= g.triggerAt) {
        g.state = 'active';
        this.flickerTimer = 0.9;
        this.audio.playGhostWhisper();
        this._spawnFloatText(g.ghostX + 0.5, g.ghostY - 0.8, 'GHOST CHEF! Hold SHIFT (Ghost Ear)', '#4CE6F5');
        this.minimapFadeTimer = 5;
      } else if (g.state === 'active') {
        g.countdown -= dt;
        if (this.keys['ShiftLeft'] || this.keys['ShiftRight']) {
          if (!g.hintHeard) {
            g.hintHeard = true;
            this.audio.playGhostWhisper();
          }
        }
        if (g.countdown <= 0) {
          g.state = 'expired';
          this._spawnFloatText(g.ghostX + 0.5, g.ghostY - 0.6, 'Ghost vanished...', '#4CE6F5');
        }
      }
    }

    _updateSly(dt) {
      const sly = this.sly;
      if (!sly) return;
      if (sly.speechTimer > 0) sly.speechTimer -= dt;

      if (sly.state === 'stunned') {
        sly.stunTimer -= dt;
        if (sly.stunTimer <= 0) {
          sly.state = 'prowl';
          sly.timer = 4.0;
          sly.speech = 'I\'ll be back for those spices...';
          sly.speechTimer = 2.4;
        }
        return;
      }

      if (sly.state === 'prowl') {
        // Prowl stealthily across the middle-left corridor
        sly.x += sly.patrolDir * 1.85 * dt;
        sly.y += (6.15 - sly.y) * Math.min(1, dt * 2.5);
        sly.facing = sly.patrolDir;
        if (sly.x > 7.4) sly.patrolDir = -1;
        if (sly.x < 3.4) sly.patrolDir = 1;

        sly.timer -= dt;
        // Look for a tasty recipe ingredient on the conveyor to swipe!
        if (sly.timer <= 0) {
          const target = this.beltItems.find(
            (it) => this.recipe.ingredients.includes(it.type) && it.x >= 5.0 && it.x <= 10.6
          );
          if (target) {
            sly.targetBeltItem = target;
            sly.state = 'steal_belt';
            sly.speech = 'Ooh, I\'ll take that!';
            sly.speechTimer = 1.8;
          } else {
            sly.timer = 1.2;
          }
        }
      } else if (sly.state === 'steal_belt') {
        const t = sly.targetBeltItem;
        if (!t || !this.beltItems.includes(t)) {
          sly.targetBeltItem = null;
          sly.state = 'prowl';
          sly.timer = 2.0;
          return;
        }
        const tx = t.x;
        const ty = 2.95;
        const dx = tx - sly.x;
        const dy = ty - sly.y;
        const dist = Math.hypot(dx, dy);
        if (dist > 0.35) {
          const spd = 3.25;
          sly.x += (dx / dist) * spd * dt;
          sly.y += (dy / dist) * spd * dt;
          if (Math.abs(dx) > 0.1) sly.facing = dx > 0 ? 1 : -1;
        } else {
          // YOINK! Steals ingredient off the belt!
          const idx = this.beltItems.indexOf(t);
          if (idx >= 0) this.beltItems.splice(idx, 1);
          sly.stolenItem = t.type;
          sly.targetBeltItem = null;
          sly.state = 'flee';
          sly.speech = 'YOINK! Catch me if you can!';
          sly.speechTimer = 3.0;
          this.audio.playStealAlert();
          this.minimapFadeTimer = 5.0;
          this._spawnFloatText(sly.x, sly.y - 0.8, `SLY STOLE ${ITEM_NAMES[sly.stolenItem]}! Press E!`, '#FF7A2F');
        }
      } else if (sly.state === 'flee') {
        // Sprints toward left alley escape route (2.45 U/s — fair for Nour's 4.2 U/s jog & 12 U/s dash!)
        const exitX = 1.15;
        const exitY = 6.35;
        const dx = exitX - sly.x;
        const dy = exitY - sly.y;
        const dist = Math.hypot(dx, dy);
        if (dist > 0.35) {
          const spd = 2.35;
          sly.x += (dx / dist) * spd * dt;
          sly.y += (dy / dist) * spd * dt;
          sly.facing = -1;
          if (Math.random() < 0.25) {
            this._spawnParticle(sly.x, sly.y + 0.25, (Math.random() - 0.5), -0.4, '#9B5DE5', 0.35, 3.5);
          }
        } else {
          // Escaped with stolen item!
          this._spawnFloatText(sly.x + 0.5, sly.y - 0.7, 'Sly got away with it!', '#FF7A2F');
          sly.stolenItem = null;
          sly.state = 'prowl';
          sly.timer = 5.5;
          sly.speech = 'Haha! Too slow!';
          sly.speechTimer = 2.2;
        }
      }
    }

    _updateRex(dt) {
      const r = this.rex;
      if (r.served) return;
      r.progress = Math.min(1, this.elapsed / r.finishTime);
      if (r.speechTimer > 0) r.speechTimer -= dt;

      const prevStep = r.step;
      if (r.progress < 0.25) { r.step = 0; r.targetX = 5.0; }
      else if (r.progress < 0.55) { r.step = 1; r.targetX = 8.4; }
      else if (r.progress < 0.85) { r.step = 2; r.targetX = 11.2; }
      else if (r.progress < 1.0) { r.step = 3; r.targetX = 13.4; }
      else { r.step = 4; r.targetX = 14.3; r.served = true; }

      // Emit frantic rival smoke/sparks from Rex's active station so he looks alive & reckless!
      if (r.step === 1 && Math.random() < 0.22) {
        this._spawnParticle(8.4 + (Math.random() - 0.5) * 0.4, 8.15, (Math.random() - 0.5) * 2.2, -1.6, '#F5E9CC', 0.35, 3.5);
      } else if (r.step === 2 && Math.random() < 0.45) {
        this._spawnParticle(11.2 + (Math.random() - 0.5) * 0.5, 8.05, (Math.random() - 0.5) * 1.2, -2.0, Math.random() < 0.5 ? '#FF7A2F' : '#3a3a3a', 0.5, 5.5);
      }

      if (r.step !== prevStep) {
        const lines = [
          'Grabbing fast!',
          'Chop-chop! No time to measure!',
          'Crank the burner to MAX!',
          'Slapping it on the plate!',
          'SERVED! Beat THAT speed, rookie!'
        ];
        r.speech = lines[r.step];
        r.speechTimer = 3.0;
        if (r.served) {
          this._spawnFloatText(r.x, r.y - 0.9, 'REX SERVED! Finish before 0:00!', '#FF7A2F');
        }
      }
      r.x += (r.targetX - r.x) * Math.min(1, dt * 4);
    }

    _updateParticles(dt) {
      for (let i = this.particles.length - 1; i >= 0; i--) {
        const p = this.particles[i];
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.life -= dt;
        if (p.life <= 0) this.particles.splice(i, 1);
      }
      for (let i = this.floatTexts.length - 1; i >= 0; i--) {
        const f = this.floatTexts[i];
        f.y -= dt * 0.75;
        f.life -= dt;
        if (f.life <= 0) this.floatTexts.splice(i, 1);
      }
    }

    _spawnParticle(x, y, vx, vy, color, life, size) {
      this.particles.push({ x, y, vx, vy, color, life, maxLife: life, size });
    }

    _spawnFloatText(x, y, text, color) {
      this.floatTexts.push({ x, y, text, color, life: 1.65, maxLife: 1.65 });
    }

    _triggerDash() {
      if (this.state !== 'playing' || this.nour.faintTimer > 0) return;
      const n = this.nour;
      if (n.dashCooldown > 0 || this._isChargingCleaverSlam()) return;

      let dx = 0, dy = 0;
      if (this.keys['KeyW'] || this.keys['ArrowUp']) dy -= 1;
      if (this.keys['KeyS'] || this.keys['ArrowDown']) dy += 1;
      if (this.keys['KeyA'] || this.keys['ArrowLeft']) dx -= 1;
      if (this.keys['KeyD'] || this.keys['ArrowRight']) dx += 1;
      if (dx === 0 && dy === 0) dx = n.facing;
      const len = Math.hypot(dx, dy);
      n.dashDirX = dx / len;
      n.dashDirY = dy / len;
      n.dashTimer = 0.25;
      n.dashCooldown = 2.0;

      const oilDx = (n.x - this.oilSpill.x) / this.oilSpill.rx;
      const oilDy = (n.y - this.oilSpill.y) / this.oilSpill.ry;
      const nearOil = Math.hypot(oilDx, oilDy) < 1.8;
      this.audio.playDash(nearOil);
      if (nearOil) {
        this._spawnFloatText(n.x, n.y - 0.65, 'OIL DASH!', '#F2C94C');
      }
    }

    _callBigChef() {
      if (this.state !== 'playing') return;
      if (this.bigChefTip.cooldown > 0) return;
      this.audio.playUIClick();
      this.bigChefTip.cooldown = 3.0;
      this.bigChefTip.timer = 5.0;

      const n = this.nour;
      const b = this.stations.board;
      const s = this.stations.stove;

      if (s.onFire) {
        this.bigChefTip.text = 'Big Chef: Smother that Grease Fire at the Stove with E immediately!';
      } else if (n.holdingCooked && n.holdingCooked.type === 'plated') {
        this.bigChefTip.text = 'Big Chef: Bring your plated dish right to the glowing Pass Window (SW1)!';
      } else if (n.holdingCooked && n.holdingCooked.type === 'seared') {
        this.bigChefTip.text = 'Big Chef: Take your seared dish to the Plating Station (L) to align it with the Reference!';
      } else if (s.done) {
        this.bigChefTip.text = 'Big Chef: Perfect sear! Press E at the Stove to lift the dish.';
      } else if (s.hasFood) {
        this.bigChefTip.text = 'Big Chef: Pulse E or Left-Click at the Stove to keep the needle in the GREEN arc!';
      } else if (n.holdingCooked && n.holdingCooked.type === 'chopped') {
        this.bigChefTip.text = 'Big Chef: Bring those chopped ingredients to the Stove (S)!';
      } else if (b.done) {
        this.bigChefTip.text = 'Big Chef: Grab your chopped batch from the Cutting Board with E!';
      } else if (b.items.length > 0) {
        this.bigChefTip.text = 'Big Chef: Hold E for 1.2s at the Board for a Cleaver Slam — 100% cut grade!';
      } else {
        const missing = this.recipe.ingredients.filter((r) => !n.basket.includes(r));
        if (missing.length > 0) {
          this.bigChefTip.text = `Big Chef: Still need ${missing.map(m => ITEM_NAMES[m]).join(' & ')} from the belt! Dash over oil with Space.`;
        } else {
          this.bigChefTip.text = 'Big Chef: You have all 3 ingredients! Dash to the Cutting Board (B)!';
        }
      }
    }

    // ==================== INTERACTIVE PLATING MINIGAME ====================
    _openPlatingMinigame() {
      this.state = 'plating';
      this.audio.stopSizzle();
      this.audio.playUIClick();
      this.platingPlacements = [];
      this.platingStep = 0;

      const overlay = document.getElementById('plating-overlay');
      overlay.classList.remove('hidden');
      this._renderPlatingSidebar();
      this._renderPlatingCanvas();
    }

    _renderPlatingSidebar() {
      const side = document.getElementById('plating-sidebar');
      const targets = this._getActivePlatingTargets();
      side.innerHTML = targets.map((t, idx) => {
        const placed = this.platingPlacements[idx];
        const cls = placed ? 'done' : (idx === this.platingStep ? 'current' : '');
        const badge = placed ? `${Math.round(placed.acc * 100)}%` : (idx === this.platingStep ? 'CLICK PLATE' : 'NEXT');
        return `<div class="plate-item-pill ${cls}"><span>${idx + 1}. ${t.label}</span><span>${badge}</span></div>`;
      }).join('');
    }

    _getActivePlatingTargets() {
      const list = [...this.recipe.platingTargets];
      if (this.nour.hasGhostSecret) {
        list.push({ id: 'ghost', label: 'Ghost Star-Anise', x: 0.50, y: 0.25, color: '#4CE6F5', r: 19 });
      }
      return list;
    }

    _handlePlatingClick(clientX, clientY) {
      if (this.state !== 'plating') return;
      const rect = this.platingCanvas.getBoundingClientRect();
      const px = ((clientX - rect.left) / rect.width) * this.platingCanvas.width;
      const py = ((clientY - rect.top) / rect.height) * this.platingCanvas.height;

      const targets = this._getActivePlatingTargets();
      const target = targets[this.platingStep];
      if (!target) return;

      const tx = target.x * this.platingCanvas.width;
      const ty = target.y * this.platingCanvas.height;
      const dist = Math.hypot(px - tx, py - ty);
      // Generous fair alignment curve: within 14px = 100%, falls smoothly to 35% at 100px
      const acc = Math.max(0.35, Math.min(1.0, 1.0 - Math.max(0, dist - 14) / 115));

      this.platingPlacements.push({ x: px, y: py, target, acc });
      this.audio.playPlateDrop(acc >= 0.78);
      this.platingStep++;
      this._renderPlatingSidebar();
      this._renderPlatingCanvas();

      if (this.platingStep >= targets.length) {
        const avgAcc = this.platingPlacements.reduce((a, p) => a + p.acc, 0) / this.platingPlacements.length;
        this.platingScore = avgAcc;
        setTimeout(() => {
          document.getElementById('plating-overlay').classList.add('hidden');
          this.nour.holdingCooked.type = 'plated';
          this.nour.holdingCooked.plateQuality = avgAcc;
          this.state = 'playing';
          this._spawnFloatText(this.nour.x, this.nour.y - 0.8, `PLATED ${Math.round(avgAcc * 100)}%! Serve at Pass!`, '#F2C94C');
        }, 420);
      }
    }

    _updatePlatingAnim(dt) {
      this.elapsed += dt * 0.35;
      this.timeLeft = Math.max(1, this.roundDuration - this.elapsed);
      this._renderPlatingCanvas();
    }

    _renderPlatingCanvas() {
      const ctx = this.platingCtx;
      const w = this.platingCanvas.width;
      const h = this.platingCanvas.height;
      ctx.clearRect(0, 0, w, h);

      // Marble counter surface
      ctx.fillStyle = '#2d2520';
      ctx.fillRect(0, 0, w, h);

      // Ceramic gourmet plate
      ctx.fillStyle = '#f5eedc';
      ctx.strokeStyle = '#181412';
      ctx.lineWidth = 6;
      ctx.beginPath();
      ctx.arc(w / 2, h / 2, 134, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      ctx.strokeStyle = '#d4a84b';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(w / 2, h / 2, 114, 0, Math.PI * 2);
      ctx.stroke();

      // Master Cookbook Reference Blueprint Ghosts
      const targets = this._getActivePlatingTargets();
      const pulse = 0.5 + 0.5 * Math.sin(performance.now() * 0.008);
      targets.forEach((t, idx) => {
        const tx = t.x * w;
        const ty = t.y * h;
        const isCurr = idx === this.platingStep;
        ctx.save();
        ctx.setLineDash([7, 5]);
        ctx.strokeStyle = isCurr ? `rgba(242, 201, 76, ${0.65 + pulse * 0.35})` : 'rgba(31, 58, 47, 0.35)';
        ctx.lineWidth = isCurr ? 3.5 : 2;
        ctx.beginPath();
        ctx.arc(tx, ty, t.r, 0, Math.PI * 2);
        ctx.stroke();
        ctx.setLineDash([]);
        if (isCurr) {
          ctx.fillStyle = 'rgba(242, 201, 76, 0.14)';
          ctx.fill();
          ctx.fillStyle = '#1F3A2F';
          ctx.font = '700 13px Barlow Semi Condensed, sans-serif';
          ctx.textAlign = 'center';
          ctx.fillText(`TARGET ${idx + 1}`, tx, ty + 4);
        }
        ctx.restore();
      });

      // Placed food items
      this.platingPlacements.forEach((p) => {
        if (p.target.id === 'base') {
          this.sprites.drawIngredient(ctx, 'beef', p.x, p.y, p.target.r, false, true);
        } else if (p.target.id === 'ghost') {
          this.sprites.drawIngredient(ctx, 'ghost', p.x, p.y, p.target.r);
        } else {
          ctx.save();
          ctx.fillStyle = p.target.color;
          ctx.strokeStyle = '#191412';
          ctx.lineWidth = 3;
          ctx.beginPath();
          ctx.arc(p.x, p.y, p.target.r * 0.85, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
          ctx.fillStyle = 'rgba(255,255,255,0.35)';
          ctx.beginPath();
          ctx.arc(p.x - p.target.r * 0.25, p.y - p.target.r * 0.25, p.target.r * 0.25, 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();
        }
        ctx.fillStyle = p.acc >= 0.85 ? '#1F3A2F' : '#8a3a14';
        ctx.font = '800 14px Barlow Semi Condensed, sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText(`${Math.round(p.acc * 100)}%`, p.x, p.y - p.target.r - 6);
      });
    }

    // ==================== MASTER COOKBOOK REFERENCE JUDGE (30/30/20/20) ====================
    _serveDish() {
      const dish = this.nour.holdingCooked;
      if (!dish || dish.type !== 'plated') return;

      // 1. Ingredient Fidelity (30 pts): exact recipe match + cut quality + Golden Spice cushion
      const req = [...this.recipe.ingredients];
      let matched = 0;
      const used = [];
      dish.items.forEach((item) => {
        const idx = req.indexOf(item);
        if (idx >= 0) {
          matched++;
          req.splice(idx, 1);
        } else {
          used.push(item);
        }
      });
      const matchRatio = matched / this.recipe.ingredients.length;
      const decoyPenalty = used.length * 0.12;
      const cutFactor = dish.chopQuality || 0.88;
      const spiceBoost = this.nour.hasGoldenSpice ? 0.10 : 0;
      const rawIng = Math.max(0.15, Math.min(1.0, (matchRatio * 0.72 + cutFactor * 0.28) - decoyPenalty + spiceBoost));
      const ingScore = Math.round(rawIng * 30);

      // 2. Temperature Precision (30 pts)
      const tempScore = Math.round((dish.searQuality || 0.75) * 30);

      // 3. Presentation Alignment (20 pts)
      const plateScore = Math.round((dish.plateQuality || 0.8) * 20);

      // 4. Completion Speed (20 pts)
      const speedRatio = Math.max(0.25, Math.min(1.0, (this.timeLeft / this.roundDuration) * 1.45 + 0.15));
      const speedScore = Math.round(speedRatio * 20);

      // Optional Midnight Ghost Chef Secret Ingredient Bonus (+10)
      const ghostBonus = this.nour.hasGhostSecret ? 10 : 0;

      const nourTotal = ingScore + tempScore + plateScore + speedScore + ghostBonus;
      const rex = this.rex.scores;
      const rexTotal = rex.ingredients + rex.temperature + rex.presentation + rex.speed;

      const won = nourTotal >= rexTotal;
      this.servedResult = {
        won,
        nour: { ingredients: ingScore, temperature: tempScore, presentation: plateScore, speed: speedScore, ghostBonus, total: nourTotal },
        rex:  { ...rex, total: rexTotal },
        timeUsed: Math.round(this.elapsed),
      };

      this._finishRound(won, null);
    }

    _finishRound(won, failReason) {
      this.audio.stopMusic();
      this.audio.playServeFanfare(won);
      this.state = 'results';

      if (!this.servedResult) {
        const rex = this.rex.scores;
        const rexTotal = rex.ingredients + rex.temperature + rex.presentation + rex.speed;
        this.servedResult = {
          won: false,
          failReason,
          nour: { ingredients: 0, temperature: 0, presentation: 0, speed: 0, ghostBonus: 0, total: 0 },
          rex:  { ...rex, total: rexTotal },
          timeUsed: this.roundDuration,
        };
      }

      const res = this.servedResult;
      const verdictEl = document.getElementById('results-verdict');
      const subEl = document.getElementById('results-sub');

      if (res.won) {
        this.roundsWon++;
        verdictEl.textContent = res.nour.total >= 90 ? 'MASTER TOP CHIEF! MENU SLOT WON!' : 'VICTORY! MENU SLOT UNLOCKED!';
        verdictEl.classList.remove('lose');
        subEl.textContent = this.rex.served
          ? `Rushing Rex finished faster, but your Reference Score (${res.nour.total} vs ${res.rex.total}) proved precision beats sloppy speed!`
          : `Served in ${res.timeUsed}s and crushed Rushing Rex (${res.nour.total} vs ${res.rex.total}) on the Master Cookbook Reference!`;
      } else {
        verdictEl.textContent = 'RUSHING REX TOOK THE MENU SLOT!';
        verdictEl.classList.add('lose');
        subEl.textContent = res.failReason || `Close duel (${res.nour.total} vs ${res.rex.total}) — refine your lowest Reference pillar and rematch!`;
      }

      // Build Reference Judge Breakdown Table
      const breakdownEl = document.getElementById('judge-breakdown');
      const rows = [
        { label: 'Ingredient Fidelity (30%)', n: res.nour.ingredients, r: res.rex.ingredients, max: 30 },
        { label: 'Temperature Precision (30%)', n: res.nour.temperature, r: res.rex.temperature, max: 30 },
        { label: 'Presentation Alignment (20%)', n: res.nour.presentation, r: res.rex.presentation, max: 20 },
        { label: 'Completion Speed (20%)', n: res.nour.speed, r: res.rex.speed, max: 20 },
      ];

      breakdownEl.innerHTML = `
        <div class="score-row head"><span>Reference Pillar</span><span style="text-align:right">Chef Nour</span><span style="text-align:right">Rushing Rex</span></div>
        ${rows.map(row => `
          <div class="score-row">
            <div>
              <strong>${row.label}</strong>
              <div class="bar-mini"><div class="bar-mini-fill" style="width:${Math.round((row.n / row.max) * 100)}%"></div></div>
            </div>
            <span class="val-nour">${row.n} / ${row.max}</span>
            <span class="val-rex">${row.r} / ${row.max}</span>
          </div>
        `).join('')}
        ${res.nour.ghostBonus > 0 ? `
          <div class="score-row">
            <div><strong style="color:#4CE6F5">Ghost Chef Secret Bonus</strong></div>
            <span class="val-bonus">+${res.nour.ghostBonus}</span>
            <span class="val-rex">+0</span>
          </div>
        ` : ''}
        <div class="score-row total">
          <span>TOTAL REFERENCE SCORE</span>
          <span class="val-nour">${res.nour.total}</span>
          <span class="val-rex">${res.rex.total}</span>
        </div>
      `;

      // Build Battle-to-Menu Live Dining Room Payoff!
      const menuSlotEl = document.getElementById('menu-slot-card');
      const dinersEl = document.getElementById('diners-feed');

      if (res.won) {
        // Dynamic Menu Price strictly tied to Reference Score (GDD Phase 3!)
        const menuPrice = Math.max(12, Math.round(10 + (res.nour.total - 55) * 0.48));
        const tipBonus = res.nour.total >= 90 ? 12 : (res.nour.total >= 80 ? 7 : 4);
        const totalEarned = menuPrice * 3 + tipBonus * 3;
        this.coinsTotal += totalEarned;

        menuSlotEl.innerHTML = `
          <span class="menu-slot-badge">TONIGHT'S FEATURED MENU SPECIAL</span>
          <div class="menu-slot-title">${this.recipe.name}</div>
          <div class="menu-price-row">
            <span>Reference Price: $${menuPrice} / plate</span>
            <span>+${totalEarned} Coins Earned!</span>
          </div>
        `;

        const feedbacks = [
          res.nour.temperature >= 24
            ? { who: 'Diner Tariq', text: '"Spot-on sear! Not a single burnt edge."', tip: `+$${menuPrice + tipBonus}` }
            : { who: 'Diner Tariq', text: '"Tasty dish! A little more sear would make it perfection."', tip: `+$${menuPrice + 2}` },
          res.nour.presentation >= 16
            ? { who: 'Food Critic Layla', text: '"Plated straight out of the Master Cookbook!"', tip: `+$${menuPrice + tipBonus}` }
            : { who: 'Food Critic Layla', text: '"Bold street-food flavor—worth every coin."', tip: `+$${menuPrice + 3}` },
          res.nour.ghostBonus > 0
            ? { who: 'Midnight Regular', text: '"Wait... is that Ghost Star-Anise?! Five stars!"', tip: `+$${menuPrice + tipBonus + 5}` }
            : { who: 'Local Regular', text: '"Way better than Rushing Rex\'s burnt wok!"', tip: `+$${menuPrice + tipBonus}` },
        ];

        dinersEl.innerHTML = feedbacks.map((fb, idx) => `
          <div class="diner-bubble" style="animation-delay:${idx * 0.16}s">
            <div><strong>${fb.who}:</strong> ${fb.text}</div>
            <span class="diner-tip">${fb.tip}</span>
          </div>
        `).join('');

        setTimeout(() => this.audio.playCoin(), 350);
        setTimeout(() => this.audio.playCoin(), 550);
      } else {
        menuSlotEl.innerHTML = `
          <span class="menu-slot-badge" style="background:#8a3014;color:#fff">SLOT CLAIMED BY RUSHING REX</span>
          <div class="menu-slot-title">Rex's Scorched Speed-Wok ($11)</div>
          <div class="menu-price-row">
            <span>Score ${res.rex.total}+ to win Tonight's Menu!</span>
            <span>0 Coins</span>
          </div>
        `;
        // Helpful diagnostic tip on which pillar to improve
        const tips = [];
        if (res.nour.ingredients < 24) tips.push('Grab only the 3 Reference ingredients & Hold E (1.2s) for Cleaver Slam 100% cut!');
        if (res.nour.temperature < 23) tips.push('Pulse E / Click at the Stove to keep the heat dial inside the GREEN arc.');
        if (res.nour.presentation < 15) tips.push('Center each component inside the golden blueprint circles while plating.');
        if (tips.length === 0) tips.push('Try grabbing Golden Spice (top-left) or the Ghost Secret Ingredient (+10 bonus)!');
        dinersEl.innerHTML = tips.map((t, i) => `
          <div class="diner-bubble" style="animation-delay:${i * 0.12}s">
            <div><strong>Big Chef Coaching:</strong> ${t}</div>
          </div>
        `).join('');
      }

      this._showScreen('results-screen');
    }

    // ==================== RENDERING (ILLUSTRATED 2D NIGHT-MARKET STREET STALL) ====================
    _render() {
      const ctx = this.ctx;
      ctx.save();

      // Screen shake on Cleaver Slam / Grease Fire
      if (this.shakeTimer > 0) {
        const sx = (Math.random() - 0.5) * 2 * this.shakeMag;
        const sy = (Math.random() - 0.5) * 2 * this.shakeMag;
        ctx.translate(sx, sy);
      }

      // 1. Deep Dusk Night-Market Backdrop
      ctx.fillStyle = '#0f201b';
      ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);

      if (this.state === 'playing' || this.state === 'plating' || this.state === 'paused' || this.state === 'reference') {
        this._drawArenaEnvironment(ctx);
        this._drawOilSpill(ctx);
        this._drawStations(ctx);
        this._drawGhostEvent(ctx);
        this._drawBigChef(ctx);
        this._drawRex(ctx);
        this._drawSly(ctx);
        this._drawNour(ctx);
        this._drawParticlesAndTexts(ctx);
        this._drawScreenAtmosphere(ctx);
        this._drawSafeFrameHUD(ctx);
      }

      ctx.restore();
    }

    _drawArenaEnvironment(ctx) {
      const ax = ORIGIN_X, ay = ORIGIN_Y, aw = ARENA_W_U * UNIT_PX, ah = ARENA_H_U * UNIT_PX;

      // Exterior alley brickwork walls
      ctx.fillStyle = '#182b25';
      ctx.strokeStyle = '#0b1411';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.roundRect(ax - 18, ay - 18, aw + 36, ah + 36, 16);
      ctx.fill();
      ctx.stroke();

      // Main Kitchen Arena Floor (High-contrast warm cream cobble #EFE8D2 per Assignment 4!)
      ctx.fillStyle = '#ebe1c8';
      ctx.fillRect(ax, ay + 1.2 * UNIT_PX, aw, ah - 1.2 * UNIT_PX);

      // Subtle warm cobblestone / tile grid (1 U = 1 tile!)
      ctx.strokeStyle = 'rgba(43, 35, 25, 0.11)';
      ctx.lineWidth = 1.5;
      for (let gx = 0; gx <= ARENA_W_U; gx++) {
        ctx.beginPath();
        ctx.moveTo(ux(gx), ay + 1.2 * UNIT_PX);
        ctx.lineTo(ux(gx), ay + ah);
        ctx.stroke();
      }
      for (let gy = 2; gy <= ARENA_H_U; gy++) {
        ctx.beginPath();
        ctx.moveTo(ax, uy(gy));
        ctx.lineTo(ax + aw, uy(gy));
        ctx.stroke();
      }

      // Rival Stall Lane Floor (slightly cooler dusk slate so player lane pops!)
      ctx.fillStyle = '#d3ccb9';
      ctx.fillRect(ax, uy(7.55), aw, 2.45 * UNIT_PX);

      // Divider Counter between Chef Nour's Arena & Rushing Rex's Rival Stall
      ctx.fillStyle = '#2b2b2b';
      ctx.strokeStyle = '#141414';
      ctx.lineWidth = 3;
      ctx.fillRect(ax, uy(7.38), aw, 0.34 * UNIT_PX);
      ctx.strokeRect(ax, uy(7.38), aw, 0.34 * UNIT_PX);

      // Subtle Golden Loop dashed guide on floor (Squint Test leading line!)
      ctx.save();
      ctx.strokeStyle = 'rgba(217, 138, 40, 0.24)';
      ctx.lineWidth = 4;
      ctx.setLineDash([12, 10]);
      ctx.beginPath();
      ctx.moveTo(ux(5.2), uy(3.1));
      ctx.lineTo(ux(8.8), uy(5.3));
      ctx.lineTo(ux(11.4), uy(5.3));
      ctx.lineTo(ux(13.8), uy(5.3));
      ctx.lineTo(ux(14.3), uy(6.2));
      ctx.stroke();
      ctx.restore();

      // Dusk String Lights across top edge (Level 1 Street Stall mood!)
      ctx.save();
      ctx.strokeStyle = '#1b1a18';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(ax, ay + 14);
      ctx.quadraticCurveTo(ax + aw * 0.5, ay + 36, ax + aw, ay + 14);
      ctx.stroke();
      for (let i = 1; i < 11; i++) {
        const t = i / 11;
        const lx = ax + aw * t;
        const ly = ay + 14 + Math.sin(t * Math.PI) * 18;
        ctx.fillStyle = '#ffe58f';
        ctx.shadowColor = '#ff9d2e';
        ctx.shadowBlur = 12;
        ctx.beginPath();
        ctx.arc(lx, ly, 5, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();

      // Environmental Storytelling Props (Assignment 3): "Wanted: Ghost Chef" poster tucked below HUD
      ctx.save();
      ctx.fillStyle = '#d9cfb4';
      ctx.strokeStyle = '#2b2118';
      ctx.lineWidth = 2;
      ctx.fillRect(ux(0.25), uy(4.45), 62, 42);
      ctx.strokeRect(ux(0.25), uy(4.45), 62, 42);
      ctx.fillStyle = '#255259';
      ctx.font = '800 9px Barlow Semi Condensed, sans-serif';
      ctx.fillText('GHOST CHEF', ux(0.25) + 6, uy(4.45) + 16);
      ctx.fillStyle = '#5c4632';
      ctx.font = '700 8px Barlow Semi Condensed, sans-serif';
      ctx.fillText('SHIFT = LISTEN', ux(0.25) + 5, uy(4.45) + 30);
      ctx.restore();

      // Level 1 WEENIE: Glowing Orange & Magenta NEON WOK SIGN centered cleanly above the Conveyor!
      const wx = ux(8.1), wy = uy(0.88);
      const neonPulse = 0.85 + 0.15 * Math.sin(this.elapsed * 5);
      ctx.save();
      ctx.fillStyle = '#19131c';
      ctx.strokeStyle = '#ff3ea5';
      ctx.lineWidth = 3;
      ctx.shadowColor = '#ff3ea5';
      ctx.shadowBlur = 14 * neonPulse;
      ctx.beginPath();
      ctx.roundRect(wx - 84, wy - 22, 168, 42, 10);
      ctx.fill();
      ctx.stroke();

      ctx.shadowColor = '#ff8c2b';
      ctx.shadowBlur = 12 * neonPulse;
      ctx.fillStyle = '#ffae42';
      ctx.font = '900 17px Alfa Slab One, serif';
      ctx.textAlign = 'center';
      ctx.fillText('NEON WOK', wx, wy + 6);
      ctx.restore();
    }

    _drawOilSpill(ctx) {
      const ox = ux(this.oilSpill.x), oy = uy(this.oilSpill.y);
      const rx = this.oilSpill.rx * UNIT_PX, ry = this.oilSpill.ry * UNIT_PX;
      ctx.save();
      // Glossy dark puddle with iridescent sheen
      const grad = ctx.createRadialGradient(ox - 14, oy - 8, 8, ox, oy, rx);
      grad.addColorStop(0, '#5a4326');
      grad.addColorStop(0.55, '#332515');
      grad.addColorStop(1, 'rgba(35, 25, 14, 0.88)');
      ctx.fillStyle = grad;
      ctx.strokeStyle = '#1b140c';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.ellipse(ox, oy, rx, ry, 0.12, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      // Glossy highlight & warning label
      ctx.fillStyle = 'rgba(242, 201, 76, 0.25)';
      ctx.beginPath();
      ctx.ellipse(ox - 22, oy - 12, rx * 0.32, ry * 0.18, -0.2, 0, Math.PI * 2);
      ctx.fill();

      // Tipped yellow oil tin (Environmental telegraph from Assignment 3!)
      ctx.save();
      ctx.translate(ox - rx + 6, oy + ry * 0.45);
      ctx.rotate(-0.55);
      ctx.fillStyle = '#e0a92b';
      ctx.strokeStyle = '#191412';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.roundRect(-14, -10, 28, 20, 4);
      ctx.fill();
      ctx.stroke();
      ctx.restore();

      ctx.fillStyle = 'rgba(245, 233, 204, 0.72)';
      ctx.font = '800 11px Barlow Semi Condensed, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('OIL — SPACE TO DASH', ox, oy + 4);
      ctx.restore();
    }

    _drawStations(ctx) {
      const s = this.stations;

      // 1. INGREDIENT CONVEYOR BELT
      const cv = s.conveyor;
      const cvX = ux(cv.x - cv.w / 2);
      const cvY = uy(cv.y - cv.h / 2);
      const cvW = cv.w * UNIT_PX;
      const cvH = cv.h * UNIT_PX;
      ctx.save();
      ctx.fillStyle = '#2b2b2b';
      ctx.strokeStyle = '#111';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.roundRect(cvX, cvY, cvW, cvH, 12);
      ctx.fill();
      ctx.stroke();

      // Animated metallic slats & orange directional chevrons (Squint Test saturated warm cue!)
      ctx.save();
      ctx.beginPath();
      ctx.roundRect(cvX + 6, cvY + 6, cvW - 12, cvH - 12, 8);
      ctx.clip();
      ctx.fillStyle = '#3b3733';
      ctx.fillRect(cvX + 6, cvY + 6, cvW - 12, cvH - 12);
      const offset = (this.elapsed * 1.45 * UNIT_PX) % 34;
      ctx.strokeStyle = '#f28c38';
      ctx.lineWidth = 2.5;
      for (let x = cvX - 34 + offset; x < cvX + cvW + 34; x += 34) {
        ctx.beginPath();
        ctx.moveTo(x, cvY + 12);
        ctx.lineTo(x + 12, cvY + cvH / 2);
        ctx.lineTo(x, cvY + cvH - 12);
        ctx.stroke();
      }
      ctx.restore();

      // Belt items
      this.beltItems.forEach((item) => {
        const ix = ux(item.x), iy = uy(item.y);
        const isReq = this.recipe.ingredients.includes(item.type);
        // Subtle cream glow under required items so player reads them clearly
        if (isReq) {
          ctx.fillStyle = 'rgba(245, 233, 204, 0.25)';
          ctx.beginPath();
          ctx.arc(ix, iy, 25, 0, Math.PI * 2);
          ctx.fill();
        }
        this.sprites.drawIngredient(ctx, item.type, ix, iy, 21);
      });
      ctx.restore();

      // 2. F1 SPICE CART NOOK (Golden Spice KYSS Green Rounded-Square Pickup!)
      const sp = s.spiceNook;
      const spx = ux(sp.x), spy = uy(sp.y);
      ctx.save();
      ctx.fillStyle = '#4a3321';
      ctx.strokeStyle = '#191412';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.roundRect(spx - 34, spy - 28, 68, 56, 10);
      ctx.fill();
      ctx.stroke();
      if (!sp.taken) {
        const glow = 0.5 + 0.5 * Math.sin(this.elapsed * 6);
        ctx.fillStyle = '#46C97B';
        ctx.strokeStyle = '#111';
        ctx.lineWidth = 4;
        ctx.shadowColor = '#46C97B';
        ctx.shadowBlur = 10 + glow * 8;
        ctx.beginPath();
        ctx.roundRect(spx - 22, spy - 22, 44, 44, 10);
        ctx.fill();
        ctx.stroke();
        ctx.shadowBlur = 0;
        this.sprites.drawIngredient(ctx, 'golden_spice', spx, spy, 15);
      } else {
        ctx.fillStyle = 'rgba(245,233,204,0.4)';
        ctx.font = '700 10px Barlow Semi Condensed, sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText('CLAIMED', spx, spy + 4);
      }
      ctx.restore();

      // 3. TRASH BIN
      const tr = s.trash;
      const trx = ux(tr.x), try_ = uy(tr.y);
      ctx.save();
      ctx.fillStyle = '#3b4240';
      ctx.strokeStyle = '#141414';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(trx, try_, 24, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#1c2120';
      ctx.beginPath();
      ctx.arc(trx, try_, 17, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#10201A';
      ctx.beginPath();
      ctx.roundRect(trx - 24, try_ + 26, 48, 16, 4);
      ctx.fill();
      ctx.fillStyle = '#F5E9CC';
      ctx.font = '800 10px Barlow Semi Condensed, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('TRASH', trx, try_ + 38);
      ctx.restore();

      // 4. CUTTING BOARD (B)
      this._drawCounterBase(ctx, s.board, 'B • CHOP BOARD', this._shouldGlowStation('board'));
      const bx = ux(s.board.x), by = uy(s.board.y);
      // Warm butcher-block wooden board
      ctx.save();
      ctx.fillStyle = '#d4a36a';
      ctx.strokeStyle = '#291c11';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.roundRect(bx - 38, by - 24, 76, 48, 7);
      ctx.fill();
      ctx.stroke();
      // Items on board
      s.board.items.forEach((it, i) => {
        const ox = (i - (s.board.items.length - 1) / 2) * 24;
        this.sprites.drawIngredient(ctx, it, bx + ox, by, 14, s.board.done);
      });
      // Progress bar when chopping
      if (s.board.items.length > 0 && !s.board.done) {
        const pct = Math.min(1, s.board.progress / s.board.needed);
        ctx.fillStyle = '#141414';
        ctx.fillRect(bx - 36, by - 36, 72, 9);
        ctx.fillStyle = '#F2C94C';
        ctx.fillRect(bx - 34, by - 34, 68 * pct, 5);
      }
      ctx.restore();

      // 5. ADJUSTABLE BURNER STOVE (S) with DIEGETIC HEAT DIAL!
      this._drawCounterBase(ctx, s.stove, 'S • STOVE', this._shouldGlowStation('stove'));
      const sx = ux(s.stove.x), sy = uy(s.stove.y);
      ctx.save();
      // Cast-iron burner grate
      ctx.fillStyle = '#1c1c1e';
      ctx.strokeStyle = '#0c0c0c';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(sx, sy, 28, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      // Flame glow under skillet
      if (s.stove.hasFood) {
        const fCol = s.stove.onFire ? '#ff4411' : (s.stove.heat > 0.78 ? '#ff7a2f' : '#3ca9ff');
        ctx.strokeStyle = fCol;
        ctx.lineWidth = 4;
        ctx.shadowColor = fCol;
        ctx.shadowBlur = 12;
        ctx.beginPath();
        ctx.arc(sx, sy, 24, 0, Math.PI * 2);
        ctx.stroke();
        ctx.shadowBlur = 0;

        // Cast-iron skillet + food
        ctx.fillStyle = '#2e2e32';
        ctx.strokeStyle = '#111';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.arc(sx, sy, 21, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        this.sprites.drawIngredient(ctx, 'beef', sx, sy, 14, !s.stove.done, s.stove.done || s.stove.searTime > 1.5);

        // DIEGETIC CIRCULAR HEAT DIAL RIGHT ON THE STOVE (Assignment 4 Spec #7!)
        const dialR = 39;
        const startA = Math.PI * 0.78;
        const sweepA = Math.PI * 1.44;
        // Track
        ctx.strokeStyle = 'rgba(16, 32, 26, 0.9)';
        ctx.lineWidth = 10;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.arc(sx, sy, dialR, startA, startA + sweepA);
        ctx.stroke();
        // Green Perfect Sear Zone arc!
        const gStart = startA + sweepA * this.recipe.searMin;
        const gEnd = startA + sweepA * this.recipe.searMax;
        ctx.strokeStyle = '#46C97B';
        ctx.lineWidth = 7;
        ctx.beginPath();
        ctx.arc(sx, sy, dialR, gStart, gEnd);
        ctx.stroke();
        // Danger Red-Orange Burn Zone arc (>84%)
        ctx.strokeStyle = '#FF7A2F';
        ctx.lineWidth = 7;
        ctx.beginPath();
        ctx.arc(sx, sy, dialR, startA + sweepA * 0.84, startA + sweepA);
        ctx.stroke();

        // Live Heat Needle
        const nAng = startA + sweepA * s.stove.heat;
        ctx.strokeStyle = '#F5E9CC';
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.moveTo(sx + Math.cos(nAng) * (dialR - 10), sy + Math.sin(nAng) * (dialR - 10));
        ctx.lineTo(sx + Math.cos(nAng) * (dialR + 7), sy + Math.sin(nAng) * (dialR + 7));
        ctx.stroke();

        // Sear Completion bar above stove
        const searPct = Math.min(1, s.stove.searTime / this.recipe.searTargetSec);
        ctx.fillStyle = '#10201A';
        ctx.fillRect(sx - 38, sy - 54, 76, 10);
        ctx.fillStyle = s.stove.done ? '#F2C94C' : '#46C97B';
        ctx.fillRect(sx - 36, sy - 52, 72 * searPct, 6);

        // Grease Fire KYSS Orange-Red Triangle Hazard Warning!
        if (s.stove.fireWarnTimer > 0.1 || s.stove.onFire) {
          const blink = Math.sin(this.elapsed * 18) > 0;
          if (blink || s.stove.onFire) {
            this._drawKYSSHazardTriangle(ctx, sx, sy - 74, 18);
          }
        }
      }
      ctx.restore();

      // 6. PLATING STATION (L)
      this._drawCounterBase(ctx, s.plating, 'L • PLATING', this._shouldGlowStation('plating'));
      const lx = ux(s.plating.x), ly = uy(s.plating.y);
      ctx.save();
      ctx.fillStyle = '#f5eedc';
      ctx.strokeStyle = '#1b1a18';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(lx, ly, 22, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.strokeStyle = '#d4a84b';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(lx, ly, 15, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();

      // 7. PASS WINDOW (SW1)
      this._drawCounterBase(ctx, s.pass, 'PASS WINDOW', this._shouldGlowStation('pass'), true);
      const px = ux(s.pass.x), py = uy(s.pass.y);
      // Service bell
      ctx.save();
      ctx.fillStyle = '#f2c94c';
      ctx.strokeStyle = '#191412';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.arc(px, py + 4, 14, Math.PI, 0);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.fillRect(px - 16, py + 4, 32, 5);
      ctx.restore();

      // STATION FOCUS RING (Assignment 4 Spec #6: cream ring on stations, ORANGE lock-on ring on Sneaky Sly!)
      if (this.activeFocus) {
        const fx = ux(this.activeFocus.x);
        const fy = uy(this.activeFocus.y);
        const pulse = 1 + 0.06 * Math.sin(this.elapsed * 10);
        const ringColor =
          this.activeFocus.kind === 'snatch_sly' ? '#FF7A2F' :
          (this.activeFocus.kind === 'ghost_pedestal' ? '#4CE6F5' : '#F5E9CC');
        ctx.save();
        ctx.strokeStyle = '#121212';
        ctx.lineWidth = 11;
        ctx.beginPath();
        ctx.arc(fx, fy, 34 * pulse, 0, Math.PI * 2);
        ctx.stroke();
        ctx.strokeStyle = ringColor;
        ctx.lineWidth = 5;
        ctx.beginPath();
        ctx.arc(fx, fy, 34 * pulse, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }
    }

    _shouldGlowStation(name) {
      const n = this.nour;
      const b = this.stations.board;
      const s = this.stations.stove;
      if (name === 'board') return (n.basket.length > 0 && !b.done) || (b.items.length > 0 && !n.holdingCooked);
      if (name === 'stove') return (n.holdingCooked && n.holdingCooked.type === 'chopped') || s.hasFood;
      if (name === 'plating') return n.holdingCooked && n.holdingCooked.type === 'seared';
      if (name === 'pass') return n.holdingCooked && n.holdingCooked.type === 'plated';
      return false;
    }

    _drawCounterBase(ctx, st, label, glow, isPass = false) {
      const cx = ux(st.x), cy = uy(st.y);
      const w = st.w * UNIT_PX, h = st.h * UNIT_PX;
      ctx.save();
      if (glow) {
        ctx.shadowColor = isPass ? '#F2C94C' : '#F5E9CC';
        ctx.shadowBlur = 18;
      }
      ctx.fillStyle = isPass ? '#3a2d1d' : '#2b2b2b';
      ctx.strokeStyle = glow ? '#F5E9CC' : '#141414';
      ctx.lineWidth = glow ? 4 : 3;
      ctx.beginPath();
      ctx.roundRect(cx - w / 2, cy - h / 2, w, h, 10);
      ctx.fill();
      ctx.stroke();
      ctx.shadowBlur = 0;

      // High-contrast label pill on floor (>10:1 contrast per Assignment 4!)
      ctx.font = '800 11px Barlow Semi Condensed, sans-serif';
      const lw = ctx.measureText(label).width + 14;
      ctx.fillStyle = '#10201A';
      ctx.beginPath();
      ctx.roundRect(cx - lw / 2, cy + h / 2 + 4, lw, 17, 4);
      ctx.fill();
      ctx.fillStyle = glow ? '#F2C94C' : '#F5E9CC';
      ctx.textAlign = 'center';
      ctx.fillText(label, cx, cy + h / 2 + 16);
      ctx.restore();
    }

    _drawKYSSHazardTriangle(ctx, x, y, r) {
      ctx.save();
      ctx.translate(x, y);
      ctx.fillStyle = '#FF7A2F';
      ctx.strokeStyle = '#111111';
      ctx.lineWidth = 5;
      ctx.lineJoin = 'round';
      ctx.beginPath();
      ctx.moveTo(0, -r);
      ctx.lineTo(r * 0.95, r * 0.8);
      ctx.lineTo(-r * 0.95, r * 0.8);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#111';
      ctx.font = '900 16px Barlow Semi Condensed, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('!', 0, r * 0.45);
      ctx.restore();
    }

    _drawGhostEvent(ctx) {
      const g = this.ghostEvent;
      if (g.state !== 'active') return;
      const listening = !!(this.keys['ShiftLeft'] || this.keys['ShiftRight']);

      // Pedestals
      g.pedestals.forEach((ped, idx) => {
        const px = ux(ped.x), py = uy(ped.y);
        const isTrue = idx === g.trueIdx;
        ctx.save();
        ctx.fillStyle = '#25353c';
        ctx.strokeStyle = (isTrue && listening) ? '#4CE6F5' : '#141c20';
        ctx.lineWidth = (isTrue && listening) ? 4 : 2.5;
        if (isTrue && listening) {
          ctx.shadowColor = '#4CE6F5';
          ctx.shadowBlur = 16;
        }
        ctx.beginPath();
        ctx.arc(px, py, 24, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.shadowBlur = 0;

        if (isTrue && listening) {
          this.sprites.drawIngredient(ctx, 'ghost', px, py, 16);
        } else {
          ctx.fillStyle = 'rgba(76, 230, 245, 0.45)';
          ctx.font = '800 16px Alfa Slab One, serif';
          ctx.textAlign = 'center';
          ctx.fillText('?', px, py + 6);
        }
        ctx.restore();
      });

      // Cyan whispered trail when holding SHIFT (Ghost Ear!)
      const gx = ux(g.ghostX), gy = uy(g.ghostY) + Math.sin(this.elapsed * 3.5) * 8;
      if (listening) {
        const truePed = g.pedestals[g.trueIdx];
        ctx.save();
        ctx.strokeStyle = 'rgba(76, 230, 245, 0.85)';
        ctx.lineWidth = 4;
        ctx.setLineDash([8, 8]);
        ctx.lineDashOffset = -this.elapsed * 45;
        ctx.beginPath();
        ctx.moveTo(gx, gy);
        ctx.lineTo(ux(truePed.x), uy(truePed.y));
        ctx.stroke();
        ctx.restore();
      }

      // Draw Ghost Chef illustrated sprite!
      ctx.save();
      ctx.globalAlpha = 0.9;
      ctx.shadowColor = '#4CE6F5';
      ctx.shadowBlur = 16;
      const spr = this.sprites.sprites.ghost;
      if (spr) {
        const h = 84;
        const w = (spr.width / spr.height) * h;
        ctx.drawImage(spr, gx - w / 2, gy - h / 2, w, h);
      }
      ctx.shadowBlur = 0;
      ctx.fillStyle = '#4CE6F5';
      ctx.font = '800 12px Barlow Semi Condensed, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(`GHOST SECRET • ${Math.ceil(g.countdown)}s`, gx + 10, gy - 46);
      ctx.restore();
    }

    _drawBigChef(ctx) {
      const bx = ux(15.05), by = uy(3.05);
      ctx.save();
      // Ground shadow
      ctx.fillStyle = 'rgba(0,0,0,0.28)';
      ctx.beginPath();
      ctx.ellipse(bx, by + 30, 24, 9, 0, 0, Math.PI * 2);
      ctx.fill();

      const spr = this.sprites.sprites.big;
      if (spr) {
        const h = 82;
        const w = (spr.width / spr.height) * h;
        ctx.drawImage(spr, bx - w / 2, by - h / 2, w, h);
      }
      // Speech bubble when Big Chef gives tip
      if (this.bigChefTip.timer > 0) {
        const txt = this.bigChefTip.text;
        ctx.font = '700 13px Barlow Semi Condensed, sans-serif';
        const tw = Math.min(360, ctx.measureText(txt).width + 24);
        const rx = bx - tw - 22;
        const ry = by - 36;
        ctx.fillStyle = '#F5E9CC';
        ctx.strokeStyle = '#1F3A2F';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.roundRect(rx, ry, tw, 34, 8);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#10201A';
        ctx.textAlign = 'left';
        ctx.fillText(txt, rx + 12, ry + 21, tw - 20);
      }
      ctx.restore();
    }

    _drawRex(ctx) {
      const r = this.rex;

      // Draw Rushing Rex's visible rival kitchen stations along the lower lane!
      const rivalStations = [
        { x: 5.0,  label: 'CRATE', col: '#5a3f28' },
        { x: 8.4,  label: 'CHOP',  col: '#38322c' },
        { x: 11.2, label: 'STOVE', col: '#2b2422', flame: r.step === 2 },
        { x: 13.4, label: 'PLATE', col: '#323638' },
      ];
      ctx.save();
      rivalStations.forEach((st) => {
        const sx = ux(st.x), sy = uy(8.05);
        ctx.fillStyle = st.col;
        ctx.strokeStyle = '#141414';
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.roundRect(sx - 34, sy - 18, 68, 36, 7);
        ctx.fill();
        ctx.stroke();
        if (st.flame) {
          ctx.fillStyle = '#FF7A2F';
          ctx.shadowColor = '#FF7A2F';
          ctx.shadowBlur = 12;
          ctx.beginPath();
          ctx.arc(sx, sy, 12, 0, Math.PI * 2);
          ctx.fill();
          ctx.shadowBlur = 0;
        }
        ctx.fillStyle = 'rgba(245, 233, 204, 0.72)';
        ctx.font = '800 9px Barlow Semi Condensed, sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText(st.label, sx, sy + 4);
      });
      ctx.restore();

      const rx = ux(r.x), ry = uy(r.y);
      const bob = Math.abs(Math.sin(this.elapsed * 9)) * 4;

      ctx.save();
      // Rival ground shadow
      ctx.fillStyle = 'rgba(0,0,0,0.32)';
      ctx.beginPath();
      ctx.ellipse(rx, ry + 34, 28, 10, 0, 0, Math.PI * 2);
      ctx.fill();

      const spr = this.sprites.sprites.rex;
      if (spr) {
        const h = 88;
        const w = (spr.width / spr.height) * h;
        ctx.drawImage(spr, rx - w / 2, ry - h / 2 - bob, w, h);
      }

      // Rival tag
      ctx.fillStyle = '#10201A';
      ctx.strokeStyle = '#FF7A2F';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.roundRect(rx - 52, ry + 36, 104, 18, 5);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#FF7A2F';
      ctx.font = '800 10.5px Barlow Semi Condensed, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('RIVAL • RUSHING REX', rx, ry + 49);

      if (r.speechTimer > 0) {
        ctx.font = '700 13px Barlow Semi Condensed, sans-serif';
        const tw = ctx.measureText(r.speech).width + 20;
        ctx.fillStyle = '#192336';
        ctx.strokeStyle = '#FF7A2F';
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.roundRect(rx - tw / 2, ry - 68, tw, 26, 7);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#F5E9CC';
        ctx.fillText(r.speech, rx, ry - 51);
      }
      ctx.restore();
    }

    _drawSly(ctx) {
      const sly = this.sly;
      if (!sly) return;
      const sx = ux(sly.x), sy = uy(sly.y);
      const bob = sly.state === 'stunned' ? 0 : Math.abs(Math.sin(this.elapsed * 11)) * 4;

      ctx.save();
      // Dashed steal/detect radius ring (Assignment 3 & 4 visual tell!)
      if (sly.state !== 'stunned') {
        ctx.strokeStyle = sly.stolenItem ? 'rgba(255, 122, 47, 0.55)' : 'rgba(155, 93, 229, 0.34)';
        ctx.lineWidth = 2;
        ctx.setLineDash([7, 6]);
        ctx.beginPath();
        ctx.arc(sx, sy + 14, sly.stolenItem ? 1.85 * UNIT_PX : 1.35 * UNIT_PX, 0, Math.PI * 2);
        ctx.stroke();
        ctx.setLineDash([]);
      }

      // Ground shadow
      ctx.fillStyle = 'rgba(0,0,0,0.34)';
      ctx.beginPath();
      ctx.ellipse(sx, sy + 29, 23, 8, 0, 0, Math.PI * 2);
      ctx.fill();

      // Sneaky Sly illustrated sprite
      ctx.save();
      ctx.translate(sx, sy - bob);
      ctx.scale(sly.facing, 1);
      if (sly.state === 'stunned') ctx.rotate(0.22 * Math.sin(this.elapsed * 14));
      const spr = this.sprites.sprites.sly;
      if (spr) {
        const h = 80;
        const w = (spr.width / spr.height) * h;
        ctx.drawImage(spr, -w / 2, -h / 2, w, h);
      }
      ctx.restore();

      // Stolen item glowing bright orange above Sly's head (Scooby-Doo Effect from Assignment 4!)
      if (sly.stolenItem) {
        ctx.save();
        ctx.shadowColor = '#FF7A2F';
        ctx.shadowBlur = 16;
        ctx.fillStyle = 'rgba(255, 122, 47, 0.32)';
        ctx.beginPath();
        ctx.arc(sx, sy - 50, 22, 0, Math.PI * 2);
        ctx.fill();
        ctx.shadowBlur = 0;
        this.sprites.drawIngredient(ctx, sly.stolenItem, sx, sy - 50, 15);
        ctx.restore();
      }

      // Dizzy stars while stunned after Snatch Back!
      if (sly.state === 'stunned') {
        for (let i = 0; i < 3; i++) {
          const ang = this.elapsed * 5 + (i * Math.PI * 2) / 3;
          ctx.fillStyle = '#F2C94C';
          ctx.beginPath();
          ctx.arc(sx + Math.cos(ang) * 20, sy - 44 + Math.sin(ang) * 7, 4, 0, Math.PI * 2);
          ctx.fill();
        }
      }

      // Enemy Nameplate
      ctx.fillStyle = '#1c1429';
      ctx.strokeStyle = sly.stolenItem ? '#FF7A2F' : '#9B5DE5';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.roundRect(sx - 48, sy + 33, 96, 17, 5);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = sly.stolenItem ? '#FF7A2F' : '#e0c6ff';
      ctx.font = '800 10px Barlow Semi Condensed, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(sly.stolenItem ? 'THIEF! CATCH!' : 'ENEMY • SLY', sx, sy + 45);

      // Sly speech taunt
      if (sly.speechTimer > 0) {
        ctx.font = '700 12.5px Barlow Semi Condensed, sans-serif';
        const tw = ctx.measureText(sly.speech).width + 18;
        const by = sly.stolenItem ? sy - 86 : sy - 64;
        ctx.fillStyle = '#211533';
        ctx.strokeStyle = sly.stolenItem ? '#FF7A2F' : '#9B5DE5';
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.roundRect(sx - tw / 2, by, tw, 24, 7);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#F5E9CC';
        ctx.fillText(sly.speech, sx, by + 16);
      }
      ctx.restore();
    }

    _drawNour(ctx) {
      const n = this.nour;
      const nx = ux(n.x), ny = uy(n.y);

      // Dash afterimages + orange neckerchief trail
      this.afterimages.forEach((a) => {
        const spr = this.sprites.sprites.nour;
        if (!spr) return;
        ctx.save();
        ctx.globalAlpha = a.alpha * 0.65;
        ctx.translate(ux(a.x), uy(a.y));
        ctx.scale(a.facing, 1);
        const h = 82;
        const w = (spr.width / spr.height) * h;
        ctx.drawImage(spr, -w / 2, -h / 2, w, h);
        ctx.restore();
      });

      ctx.save();
      // Diegetic Composure Ring ONLY appears below 66% (Assignment 4 Crash Bandicoot / Dead Space rule!)
      if (n.composure < 66) {
        const pct = n.composure / 100;
        ctx.strokeStyle = 'rgba(16, 32, 26, 0.75)';
        ctx.lineWidth = 7;
        ctx.beginPath();
        ctx.arc(nx, ny + 22, 30, 0, Math.PI * 2);
        ctx.stroke();
        ctx.strokeStyle = n.composure < 33 ? '#FF7A2F' : '#F2C94C';
        ctx.lineWidth = 5;
        ctx.beginPath();
        ctx.arc(nx, ny + 22, 30, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * pct);
        ctx.stroke();
      }

      // Ground shadow
      ctx.fillStyle = 'rgba(0, 0, 0, 0.34)';
      ctx.beginPath();
      ctx.ellipse(nx, ny + 31, 24, 9, 0, 0, Math.PI * 2);
      ctx.fill();

      // Diegetic Body State transforms (Assignment 2!)
      const bob = Math.abs(Math.sin(n.bobPhase)) * (n.composure < 33 ? 2 : 5);
      let tilt = 0.07 * n.facing; // constant ~4-5 deg forward lean = speedy!
      if (n.faintTimer > 0) tilt = Math.PI * 0.45;
      else if (n.composure < 66) tilt += 0.14;

      ctx.save();
      ctx.translate(nx, ny - bob);
      ctx.rotate(tilt);
      ctx.scale(n.facing, 1);

      const spr = this.sprites.sprites.nour;
      if (spr) {
        const h = 84;
        const w = (spr.width / spr.height) * h;
        ctx.drawImage(spr, -w / 2, -h / 2, w, h);
      }

      // Diegetic Soot Marks when Scorched (<66%)
      if (n.composure < 66) {
        ctx.fillStyle = 'rgba(25, 22, 20, 0.55)';
        ctx.beginPath();
        ctx.arc(-6, 8, 6, 0, Math.PI * 2);
        ctx.arc(8, 16, 5, 0, Math.PI * 2);
        if (n.composure < 33) ctx.arc(0, -14, 7, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();

      // Upgrade / Buff Diegetic Visuals (Assignment 2!)
      if (n.hasGoldenSpice) {
        // Golden sparkles orbiting apron
        for (let i = 0; i < 3; i++) {
          const ang = this.elapsed * 3.2 + (i * Math.PI * 2) / 3;
          ctx.fillStyle = '#F2C94C';
          ctx.beginPath();
          ctx.arc(nx + Math.cos(ang) * 26, ny + Math.sin(ang) * 14, 3.5, 0, Math.PI * 2);
          ctx.fill();
        }
      }
      if (n.hasGhostSecret) {
        // Pale-blue ghost wisp curling beside Nour's ear!
        const wy = ny - 14 + Math.sin(this.elapsed * 6) * 4;
        ctx.fillStyle = '#4CE6F5';
        ctx.shadowColor = '#4CE6F5';
        ctx.shadowBlur = 10;
        ctx.beginPath();
        ctx.arc(nx + 22 * n.facing, wy, 5.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.shadowBlur = 0;
      }

      // Cleaver Slam 1.2s Wind-up Radial Ring (Gold Circle KYSS Ability!)
      if (this._isChargingCleaverSlam()) {
        const pct = Math.min(1, this.interactHoldTime / 1.2);
        ctx.strokeStyle = '#121212';
        ctx.lineWidth = 10;
        ctx.beginPath();
        ctx.arc(nx, ny, 44, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * pct);
        ctx.stroke();
        ctx.strokeStyle = '#F2C94C';
        ctx.lineWidth = 6;
        ctx.beginPath();
        ctx.arc(nx, ny, 44, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * pct);
        ctx.stroke();

        ctx.fillStyle = '#F2C94C';
        ctx.font = '900 13px Alfa Slab One, serif';
        ctx.textAlign = 'center';
        ctx.fillText('CLEAVER SLAM...', nx, ny - 54);
      }

      // Carried Items / Dish visibly held by Nour!
      if (n.holdingCooked) {
        const hx = nx + n.facing * 26;
        const hy = ny + 2;
        if (n.holdingCooked.type === 'plated') {
          this.sprites.drawPlatedDish(ctx, hx, hy, 20, n.hasGhostSecret, n.holdingCooked.plateQuality || 0.9);
        } else {
          this.sprites.drawIngredient(ctx, n.holdingCooked.items[0] || 'beef', hx, hy, 16, n.holdingCooked.type === 'chopped', n.holdingCooked.type === 'seared');
        }
      } else if (n.basket.length > 0) {
        n.basket.forEach((it, idx) => {
          this.sprites.drawIngredient(ctx, it, nx + (idx - (n.basket.length - 1) / 2) * 20, ny - 54, 13);
        });
      }

      // Context-Sensitive Floating Button Prompt above Nour's Hat (Assignment 2 & 4!)
      if (this.activeFocus && !this._isChargingCleaverSlam()) {
        const label = this.activeFocus.prompt;
        ctx.font = '800 13px Barlow Semi Condensed, sans-serif';
        const tw = ctx.measureText(label).width + 38;
        const py = ny - (n.basket.length > 0 ? 78 : 58);
        ctx.fillStyle = '#10201A';
        ctx.strokeStyle = '#F5E9CC';
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.roundRect(nx - tw / 2, py - 14, tw, 26, 7);
        ctx.fill();
        ctx.stroke();

        // Key glyph circle [E]
        ctx.fillStyle = '#F2C94C';
        ctx.beginPath();
        ctx.arc(nx - tw / 2 + 14, py - 1, 9, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#10201A';
        ctx.font = '900 12px Barlow Semi Condensed, sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText('E', nx - tw / 2 + 14, py + 3);

        ctx.fillStyle = '#F5E9CC';
        ctx.font = '700 13px Barlow Semi Condensed, sans-serif';
        ctx.textAlign = 'left';
        ctx.fillText(label, nx - tw / 2 + 28, py + 3);
      }

      ctx.restore();
    }

    _drawParticlesAndTexts(ctx) {
      this.particles.forEach((p) => {
        ctx.save();
        ctx.globalAlpha = Math.max(0, p.life / p.maxLife);
        ctx.fillStyle = p.color;
        ctx.beginPath();
        ctx.arc(ux(p.x), uy(p.y), p.size, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      });

      this.floatTexts.forEach((f) => {
        ctx.save();
        ctx.globalAlpha = Math.min(1, (f.life / f.maxLife) * 1.4);
        ctx.font = '900 16px Barlow Semi Condensed, sans-serif';
        ctx.textAlign = 'center';
        ctx.lineWidth = 4;
        ctx.strokeStyle = '#10201A';
        ctx.strokeText(f.text, ux(f.x), uy(f.y));
        ctx.fillStyle = f.color;
        ctx.fillText(f.text, ux(f.x), uy(f.y));
        ctx.restore();
      });
    }

    _drawScreenAtmosphere(ctx) {
      // Ghost Chef cyan shimmer at edges when active
      if (this.ghostEvent.state === 'active') {
        const listening = !!(this.keys['ShiftLeft'] || this.keys['ShiftRight']);
        const grad = ctx.createRadialGradient(CANVAS_W / 2, CANVAS_H / 2, 260, CANVAS_W / 2, CANVAS_H / 2, 720);
        grad.addColorStop(0, 'rgba(76, 230, 245, 0)');
        grad.addColorStop(1, listening ? 'rgba(76, 230, 245, 0.28)' : 'rgba(76, 230, 245, 0.12)');
        ctx.fillStyle = grad;
        ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);
      }

      // Midnight flicker on Ghost entry
      if (this.flickerTimer > 0) {
        ctx.fillStyle = `rgba(10, 20, 38, ${Math.abs(Math.sin(this.flickerTimer * 18)) * 0.45})`;
        ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);
      }

      // Danger orange edge flicker when stove is on fire
      if (this.stations.stove.onFire) {
        const a = 0.14 + 0.1 * Math.sin(this.elapsed * 16);
        const grad = ctx.createRadialGradient(CANVAS_W / 2, CANVAS_H / 2, 280, CANVAS_W / 2, CANVAS_H / 2, 720);
        grad.addColorStop(0, 'rgba(255, 122, 47, 0)');
        grad.addColorStop(1, `rgba(255, 122, 47, ${a})`);
        ctx.fillStyle = grad;
        ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);
      }

      // Low Composure (<33%) pulsing vignette (Assignment 2 & 4!)
      if (this.nour.composure < 33) {
        const pulse = 0.18 + 0.12 * Math.sin(this.elapsed * 7.5);
        const grad = ctx.createRadialGradient(CANVAS_W / 2, CANVAS_H / 2, 240, CANVAS_W / 2, CANVAS_H / 2, 700);
        grad.addColorStop(0, 'rgba(180, 32, 24, 0)');
        grad.addColorStop(1, `rgba(180, 32, 24, ${pulse})`);
        ctx.fillStyle = grad;
        ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);
      }
    }

    // ==================== CLEAN 90% SAFE-FRAME HUD (ASSIGNMENT 4 EXACT SPEC) ====================
    _drawSafeFrameHUD(ctx) {
      // Safe Frame margins: 5% inset on all sides => X: 64..1216, Y: 36..684
      const sx0 = 64, sy0 = 36, sx1 = CANVAS_W - 64, sy1 = CANVAS_H - 36;

      // --- TOP-LEFT: Primary Info (Recipe Reference Checklist — zero station overlap!) ---
      ctx.save();
      ctx.fillStyle = 'rgba(16, 32, 26, 0.92)';
      ctx.strokeStyle = '#F5E9CC';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.roundRect(sx0, sy0, 250, 126, 12);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = '#F2C94C';
      ctx.font = '800 11px Barlow Semi Condensed, sans-serif';
      ctx.fillText('MASTER COOKBOOK • TAB FOR CARD', sx0 + 12, sy0 + 18);
      ctx.fillStyle = '#F5E9CC';
      ctx.font = '700 15px Alfa Slab One, serif';
      ctx.fillText(this.recipe.name, sx0 + 12, sy0 + 36, 226);

      // Dynamic 4-step checklist (current step highlighted in GOLD!)
      const n = this.nour;
      const b = this.stations.board;
      const s = this.stations.stove;
      const step1Done = b.items.length >= 3 || b.done || s.hasFood || !!n.holdingCooked || n.basket.length >= 3;
      const step2Done = b.done || s.hasFood || !!n.holdingCooked;
      const step3Done = s.done || (n.holdingCooked && (n.holdingCooked.type === 'seared' || n.holdingCooked.type === 'plated'));
      const step4Done = n.holdingCooked && n.holdingCooked.type === 'plated';

      const steps = [
        { text: `1. Grab: ${this.recipe.ingredients.map(i => ITEM_NAMES[i]).join(', ')}`, done: step1Done },
        { text: '2. Chop at Board (Hold E = Slam)', done: step2Done },
        { text: '3. Sear in Green Zone (Stove)', done: step3Done },
        { text: step4Done ? '4. Serve at Pass Window!' : '4. Plate to Reference & Serve', done: false },
      ];
      let foundCurrent = false;
      steps.forEach((st, idx) => {
        const isCurrent = !st.done && !foundCurrent;
        if (isCurrent) foundCurrent = true;
        const y = sy0 + 56 + idx * 17.5;
        ctx.fillStyle = st.done ? '#46C97B' : (isCurrent ? '#F2C94C' : '#b7ab94');
        ctx.font = `${isCurrent ? '800' : '600'} 13px Barlow Semi Condensed, sans-serif`;
        ctx.fillText(`${st.done ? '✓' : (isCurrent ? '▸' : '○')} ${st.text}`, sx0 + 12, y, 228);
      });
      ctx.restore();

      // --- TOP-RIGHT: Secondary Info (Timer, Tier/Round, Rival Rex Bar) ---
      ctx.save();
      const trW = 222, trH = 98;
      ctx.fillStyle = 'rgba(16, 32, 26, 0.90)';
      ctx.strokeStyle = this.timeLeft < 15 ? '#FF7A2F' : '#F5E9CC';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.roundRect(sx1 - trW, sy0, trW, trH, 12);
      ctx.fill();
      ctx.stroke();

      const mins = Math.floor(this.timeLeft / 60);
      const secs = Math.floor(this.timeLeft % 60);
      const timeStr = `${mins}:${secs.toString().padStart(2, '0')}`;
      ctx.fillStyle = this.timeLeft < 15 ? '#FF7A2F' : '#F5E9CC';
      ctx.font = '900 30px Alfa Slab One, serif';
      ctx.textAlign = 'right';
      ctx.fillText(timeStr, sx1 - 16, sy0 + 36);

      ctx.fillStyle = '#F2C94C';
      ctx.font = '800 12px Barlow Semi Condensed, sans-serif';
      ctx.textAlign = 'left';
      ctx.fillText('TIER 1 • ROUND 5', sx1 - trW + 14, sy0 + 22);
      ctx.fillStyle = '#cbbda0';
      ctx.fillText('STREET STALL', sx1 - trW + 14, sy0 + 37);

      // Rival Rex progress meter
      ctx.fillStyle = '#F5E9CC';
      ctx.font = '700 12px Barlow Semi Condensed, sans-serif';
      ctx.fillText(this.rex.served ? 'REX: SERVED!' : 'RUSHING REX:', sx1 - trW + 14, sy0 + 62);
      ctx.fillStyle = 'rgba(255,255,255,0.14)';
      ctx.fillRect(sx1 - trW + 14, sy0 + 70, trW - 28, 12);
      ctx.fillStyle = this.rex.served ? '#FF7A2F' : '#e08b3b';
      ctx.fillRect(sx1 - trW + 14, sy0 + 70, (trW - 28) * this.rex.progress, 12);
      ctx.restore();

      // --- BOTTOM-LEFT: Bracketing Panel (ONLY VISIBLE WHEN ACTIVE!) ---
      const showBottomLeft = n.flashChopStreak > 0 || n.hasGoldenSpice || n.hasGhostSecret || n.dashCooldown > 0;
      if (showBottomLeft) {
        ctx.save();
        const blW = 248, blH = 58;
        ctx.fillStyle = 'rgba(16, 32, 26, 0.88)';
        ctx.strokeStyle = 'rgba(245, 233, 204, 0.65)';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.roundRect(sx0, sy1 - blH, blW, blH, 10);
        ctx.fill();
        ctx.stroke();

        let cx = sx0 + 14;
        // Dash cooldown pill
        const dashReady = n.dashCooldown <= 0;
        ctx.fillStyle = dashReady ? '#46C97B' : '#FF7A2F';
        ctx.font = '800 12px Barlow Semi Condensed, sans-serif';
        ctx.fillText(dashReady ? 'DASH READY [SPACE]' : `DASH ${n.dashCooldown.toFixed(1)}s`, cx, sy1 - 35);

        // Active buffs & streak
        const tags = [];
        if (n.flashChopStreak > 0) tags.push(`CHOP x${n.flashChopStreak}`);
        if (n.hasGoldenSpice) tags.push('GOLDEN SPICE');
        if (n.hasGhostSecret) tags.push('GHOST +10');
        ctx.fillStyle = '#F2C94C';
        ctx.font = '800 13px Barlow Semi Condensed, sans-serif';
        ctx.fillText(tags.join('  •  ') || '∞ PANTRY STAPLES', cx, sy1 - 14);
        ctx.restore();
      }

      // --- BOTTOM-RIGHT: Fixed-North Paper Order-Ticket Minimap (Assignment 4 Spec #9!) ---
      ctx.save();
      const mapW = 152, mapH = 96;
      const mx0 = sx1 - mapW, my0 = sy1 - mapH;
      ctx.globalAlpha = this.minimapFadeTimer > 0 ? 0.92 : 0.42; // Fades smoothly when unchanged!
      ctx.fillStyle = '#1b3127';
      ctx.strokeStyle = '#F5E9CC';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.roundRect(mx0, my0, mapW, mapH, 10);
      ctx.fill();
      ctx.stroke();

      const mapX = (u) => mx0 + 8 + (u / ARENA_W_U) * (mapW - 16);
      const mapY = (u) => my0 + 14 + (u / ARENA_H_U) * (mapH - 28);

      // North indicator & Assignment 4 exact legend: ● Nour  ■ Rex  ▲ Sly
      ctx.fillStyle = '#F5E9CC';
      ctx.font = '800 10px Barlow Semi Condensed, sans-serif';
      ctx.fillText('N ↑', mx0 + 8, my0 + 13);
      ctx.fillStyle = '#cbbda0';
      ctx.textAlign = 'right';
      ctx.fillText('●Nour ■Rex ▲Sly', mx0 + mapW - 6, my0 + mapH - 6);
      ctx.textAlign = 'left';

      // Oil spill on minimap
      ctx.fillStyle = '#7c5c32';
      ctx.beginPath();
      ctx.ellipse(mapX(this.oilSpill.x), mapY(this.oilSpill.y), 9, 6, 0, 0, Math.PI * 2);
      ctx.fill();

      // Stations
      ctx.fillStyle = '#cbbda0';
      [this.stations.board, this.stations.stove, this.stations.plating, this.stations.pass].forEach((st) => {
        ctx.fillRect(mapX(st.x) - 4, mapY(st.y) - 3, 8, 6);
      });

      // Ghost Pedestal cyan dot when active
      if (this.ghostEvent.state === 'active') {
        const ped = this.ghostEvent.pedestals[this.ghostEvent.trueIdx];
        ctx.fillStyle = '#4CE6F5';
        ctx.beginPath();
        ctx.arc(mapX(ped.x), mapY(ped.y), 4.5, 0, Math.PI * 2);
        ctx.fill();
      }

      // Sneaky Sly triangle (▲) + dashed detect ring!
      if (this.sly) {
        const sxm = mapX(this.sly.x), sym = mapY(this.sly.y);
        ctx.strokeStyle = 'rgba(155, 93, 229, 0.65)';
        ctx.lineWidth = 1;
        ctx.setLineDash([2, 2]);
        ctx.beginPath();
        ctx.arc(sxm, sym, 11, 0, Math.PI * 2);
        ctx.stroke();
        ctx.setLineDash([]);
        ctx.fillStyle = this.sly.stolenItem ? '#FF7A2F' : '#9B5DE5';
        ctx.beginPath();
        ctx.moveTo(sxm, sym - 5);
        ctx.lineTo(sxm + 4.5, sym + 4);
        ctx.lineTo(sxm - 4.5, sym + 4);
        ctx.closePath();
        ctx.fill();
      }

      // Nour dot (●)
      ctx.fillStyle = '#F2C94C';
      ctx.beginPath();
      ctx.arc(mapX(n.x), mapY(n.y), 4.5, 0, Math.PI * 2);
      ctx.fill();

      // Rex square (■)
      ctx.fillStyle = '#FF7A2F';
      ctx.fillRect(mapX(this.rex.x) - 4, mapY(this.rex.y) - 4, 8, 8);
      ctx.restore();
    }

    // ==================== UI & OVERLAY MANAGEMENT ====================
    _populateReferenceCardModal() {
      const r = this.recipe;
      document.getElementById('ref-dish-title').textContent = r.name;
      document.getElementById('ref-dish-sub').textContent = r.subtitle;
      document.getElementById('ref-steps-list').innerHTML = `
        <li><strong>1. Exact Ingredients (30%):</strong> Grab <strong>${r.ingredients.map(i => ITEM_NAMES[i]).join(', ')}</strong> from the conveyor (skip decoys!). Grab Golden Spice (top-left) for +10% seasoning buffer.</li>
        <li><strong>2. Knife Craft (included in 30%):</strong> Tap <kbd>E</kbd> for safe Flash Chops, OR hold <kbd>E</kbd> for <strong>1.2s Cleaver Slam</strong> (rooted risk, guaranteed 100% Perfect-Cut!).</li>
        <li><strong>3. Temperature Precision (30%):</strong> Hold/pulse <kbd>E</kbd> or Click at the Stove to keep the heat dial inside the <strong>GREEN zone (${Math.round(r.searMin * 100)}%–${Math.round(r.searMax * 100)}%)</strong>. Avoid Grease Fires above 84%!</li>
        <li><strong>4. Presentation (20%) & Speed (20%):</strong> Align your dish on the Plating blueprint, then serve at the Pass Window before Rushing Rex wins the Menu Slot! Hold <kbd>Shift</kbd> when the Ghost Chef whispers for <strong>+10 Bonus</strong>.</li>
      `;
    }

    _hideAllOverlays() {
      ['title-screen', 'results-screen', 'pause-modal', 'reference-modal', 'plating-overlay'].forEach((id) => {
        document.getElementById(id).classList.add('hidden');
      });
    }

    _showScreen(id) {
      this._hideAllOverlays();
      document.getElementById(id).classList.remove('hidden');
    }

    _togglePause() {
      if (this.state === 'playing') {
        this.state = 'paused';
        this.audio.stopSizzle();
        this.audio.playUIClick();
        document.getElementById('pause-modal').classList.remove('hidden');
      } else if (this.state === 'paused') {
        this.state = 'playing';
        this.audio.playUIClick();
        document.getElementById('pause-modal').classList.add('hidden');
      } else if (this.state === 'reference') {
        this.state = 'playing';
        this.audio.playUIClick();
        document.getElementById('reference-modal').classList.add('hidden');
      }
    }

    _toggleReferenceCard() {
      if (this.state === 'playing') {
        this.state = 'reference';
        this.audio.stopSizzle();
        this.audio.playUIClick();
        document.getElementById('reference-modal').classList.remove('hidden');
      } else if (this.state === 'reference') {
        this.state = 'playing';
        this.audio.playUIClick();
        document.getElementById('reference-modal').classList.add('hidden');
      } else if (this.state === 'paused') {
        document.getElementById('pause-modal').classList.add('hidden');
        this.state = 'reference';
        document.getElementById('reference-modal').classList.remove('hidden');
      }
    }

    _bindUI() {
      // Hover wooden-spoon sound on all buttons (Assignment 4 spec!)
      document.querySelectorAll('button').forEach((btn) => {
        btn.addEventListener('mouseenter', () => this.audio.playUIHover());
      });

      // Recipe selector buttons on Title Screen
      document.querySelectorAll('.recipe-btn').forEach((btn) => {
        btn.addEventListener('click', () => {
          this.audio.playUIClick();
          document.querySelectorAll('.recipe-btn').forEach(b => b.classList.remove('active'));
          btn.classList.add('active');
          this.selectedRecipeIdx = Number(btn.dataset.recipe || 0);
        });
      });

      document.getElementById('btn-start').addEventListener('click', () => {
        this.audio.playUIClick();
        this.startRound(this.selectedRecipeIdx);
      });

      document.getElementById('btn-title-ref').addEventListener('click', () => {
        this.audio.playUIClick();
        this.recipe = RECIPES[this.selectedRecipeIdx];
        this._populateReferenceCardModal();
        document.getElementById('reference-modal').classList.remove('hidden');
      });

      document.getElementById('btn-close-ref').addEventListener('click', () => {
        this.audio.playUIClick();
        document.getElementById('reference-modal').classList.add('hidden');
        if (this.state === 'reference') this.state = 'playing';
      });

      // Pause Menu (Assignment 4 Priority Order: 1. Resume, 2. Reference Card, 3. Restart Round, 4. Toggle Audio, 5. Safe Frame Guide, 6. Quit)
      document.getElementById('btn-resume').addEventListener('click', () => this._togglePause());
      document.getElementById('btn-pause-ref').addEventListener('click', () => this._toggleReferenceCard());
      document.getElementById('btn-restart').addEventListener('click', () => {
        this.audio.playUIClick();
        this.startRound(this.selectedRecipeIdx);
      });
      document.getElementById('btn-mute').addEventListener('click', (e) => {
        const m = this.audio.toggleMute();
        e.currentTarget.querySelector('span').textContent = m ? 'Audio: Muted' : 'Audio: On';
      });
      document.getElementById('btn-safeframe').addEventListener('click', () => {
        this.safeFrameVisible = !this.safeFrameVisible;
        document.getElementById('safe-frame-guide').classList.toggle('visible', this.safeFrameVisible);
      });
      document.getElementById('btn-quit').addEventListener('click', () => {
        this.audio.stopMusic();
        this.audio.playUIClick();
        this.state = 'title';
        this._showScreen('title-screen');
      });

      // Results actions
      document.getElementById('btn-rematch').addEventListener('click', () => {
        this.audio.playUIClick();
        this.startRound(this.selectedRecipeIdx);
      });
      document.getElementById('btn-next-recipe').addEventListener('click', () => {
        this.audio.playUIClick();
        this.selectedRecipeIdx = (this.selectedRecipeIdx + 1) % RECIPES.length;
        this.startRound(this.selectedRecipeIdx);
      });
      document.getElementById('btn-results-title').addEventListener('click', () => {
        this.audio.playUIClick();
        this.state = 'title';
        this._showScreen('title-screen');
      });

      // Plating Canvas click
      this.platingCanvas.addEventListener('mousedown', (e) => {
        this._handlePlatingClick(e.clientX, e.clientY);
      });
    }

    _bindInputs() {
      window.addEventListener('keydown', (e) => {
        if (['Space', 'Tab', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.code)) {
          e.preventDefault();
        }
        if (e.code === 'F1') {
          e.preventDefault();
          this.safeFrameVisible = !this.safeFrameVisible;
          document.getElementById('safe-frame-guide').classList.toggle('visible', this.safeFrameVisible);
          return;
        }
        if (e.code === 'Escape') {
          if (this.state === 'playing' || this.state === 'paused' || this.state === 'reference') {
            this._togglePause();
          }
          return;
        }
        if (e.code === 'Tab') {
          if (this.state === 'playing' || this.state === 'reference') {
            this._toggleReferenceCard();
          }
          return;
        }
        if (e.code === 'Enter' && this.state === 'title') {
          this.startRound(this.selectedRecipeIdx);
          return;
        }

        const wasDown = !!this.keys[e.code];
        this.keys[e.code] = true;

        if (!wasDown && this.state === 'playing') {
          if (e.code === 'Space') this._triggerDash();
          if (e.code === 'KeyE') {
            this.interactHeld = true;
            this.interactHoldTime = 0;
            this.interactTriggeredSlam = false;
            this._handleInteractPress();
          }
          if (e.code === 'KeyQ') this._callBigChef();
        }
      });

      window.addEventListener('keyup', (e) => {
        this.keys[e.code] = false;
        if (e.code === 'KeyE' && !this.mouseDown) {
          this.interactHeld = false;
        }
      });

      this.canvas.addEventListener('mousedown', (e) => {
        if (e.button !== 0 || this.state !== 'playing') return;
        this.mouseDown = true;
        this.interactHeld = true;
        this.interactHoldTime = 0;
        this.interactTriggeredSlam = false;
        this._handleInteractPress();
      });

      window.addEventListener('mouseup', () => {
        this.mouseDown = false;
        if (!this.keys['KeyE']) {
          this.interactHeld = false;
        }
      });
    }
  }

  window.addEventListener('DOMContentLoaded', () => {
    window.__topChiefGame = new TopChiefGame();
  });
})();
