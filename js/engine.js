/* 베이스볼 클래식 - 규칙 엔진 (화면과 분리된 순수 게임 로직) */
(function (BC) {
  'use strict';

  function shuffle(a, rng) { for (var i = a.length - 1; i > 0; i--) { var j = Math.floor(rng() * (i + 1)); var t = a[i]; a[i] = a[j]; a[j] = t; } return a; }
  function d6(rng) { return 1 + Math.floor(rng() * 6); }
  function other(side) { return side === 'away' ? 'home' : 'away'; }

  // ---------- 자동 라인업 ----------
  function batterValue(b) { return b.grade * 2 + (b.vsR + b.vsL) * 0.5 + (b.trait ? 1 : 0); }
  BC.autoLineup = function (teamDef) {
    var pool = teamDef.batters.slice().sort(function (a, b) { return batterValue(b) - batterValue(a); });
    var nine = pool.slice(0, 9), bench = pool.slice(9);
    // 타순: 1-2번 = 발 빠른/교타자, 3-5번 = 강타자, 나머지
    var order = [];
    function take(pred) { for (var i = 0; i < nine.length; i++) if (pred(nine[i])) return nine.splice(i, 1)[0]; return nine.shift(); }
    order.push(take(function (b) { return b.trait === 'SPEED' || b.spd === 3; }));
    order.push(take(function (b) { return b.trait === 'CONTACT' || b.trait === 'EYE'; }));
    nine.sort(function (a, b) { return b.grade - a.grade; });
    order.push(nine.shift(), nine.shift(), nine.shift());
    order = order.concat(nine);
    return { lineup: order, bench: bench };
  };
  BC.autoStarter = function (teamDef) {
    var sps = teamDef.pitchers.filter(function (p) { return p.type === 'SP'; });
    sps.sort(function (a, b) { return b.grade - a.grade; });
    return sps[0];
  };

  // ---------- 게임 생성 ----------
  function Game(cfg, awayKey, homeKey, setup, rng) {
    this.rng = rng || Math.random;
    this.cfg = cfg;
    this.inning = 1; this.half = 'top'; this.outs = 0;
    this.bases = [null, null, null];
    this.log = [];
    this.over = false; this.winner = null;
    this.event = null;
    setup = setup || {};
    this.sides = { away: this._makeSide('away', awayKey, setup.away), home: this._makeSide('home', homeKey, setup.home) };

    // 전략 카드 덱
    var deck = [];
    Object.keys(BC.STRATEGY_CARDS).forEach(function (k) { for (var i = 0; i < BC.STRATEGY_CARDS[k].copies; i++) deck.push(k); });
    this.deck = shuffle(deck, this.rng); this.discard = [];
    var ev = [];
    BC.EVENT_CARDS.forEach(function (e) { for (var i = 0; i < e.copies; i++) ev.push(e); });
    this.eventDeck = shuffle(ev, this.rng);

    var missions = shuffle(BC.MISSIONS.slice(), this.rng);
    this.sides.away.mission = missions[0];
    this.sides.home.mission = missions[1];
    for (var i = 0; i < 2; i++) { this._draw('away', true); this._draw('home', true); }

    this._startHalf();
  }
  BC.Game = Game;
  var G = Game.prototype;

  G._makeSide = function (side, key, s) {
    var def = BC.TEAMS[key];
    s = s || {};
    var auto = BC.autoLineup(def);
    var lineup = s.lineup || auto.lineup;
    var inLineup = {}; lineup.forEach(function (b) { inLineup[b.id] = 1; });
    var bench = def.batters.filter(function (b) { return !inLineup[b.id]; });
    var starter = s.starter || BC.autoStarter(def);
    var catcher = s.catcher || def.catchers[0];
    return {
      side: side, key: key, def: def,
      lineup: lineup.slice(), bench: bench, order: 0,
      pitcher: starter, usedPitchers: [starter.id], pc: {},
      catcher: catcher,
      hand: [], momentum: 0, stars: 0,
      mission: null, missionProg: 0, missionDone: false,
      R: 0, H: 0, E: 0, innings: [],
      stats: { HR: 0, XBH: 0, Kp: 0, SB: 0, DPp: 0, BIG: 0, HINN: 0, SNO: 0, K: 0, BB: 0 }
    };
  };

  // ---------- 조회 ----------
  G.offSide = function () { return this.half === 'top' ? 'away' : 'home'; };
  G.defSide = function () { return other(this.offSide()); };
  G.off = function () { return this.sides[this.offSide()]; };
  G.def = function () { return this.sides[this.defSide()]; };
  G.batter = function () { var o = this.off(); return o.lineup[o.order]; };
  G.onDeck = function (n) { var o = this.off(); return o.lineup[(o.order + (n || 1)) % 9]; };
  G.pitcher = function () { return this.def().pitcher; };
  G.pitchCount = function (t, p) { p = p || t.pitcher; return t.pc[p.id] || 0; };
  G.thresholds = function (p) {
    var base = BC.FATIGUE[p.type].slice();
    if (p.trait === 'IRON') base = base.map(function (v, i) { return i === 0 ? 0 : v + 15; });
    return base;
  };
  G.fatigueStage = function (t, p) {
    p = p || t.pitcher;
    var th = this.thresholds(p), n = this.pitchCount(t, p), st = 0;
    for (var i = 0; i < th.length; i++) if (n >= th[i]) st = i;
    return st;
  };
  G.diceLeft = function (t, p) { p = p || t.pitcher; return p.dice - ((t.diceUsed && t.diceUsed[p.id]) || 0); };
  G.bullpen = function (t) { return t.def.pitchers.filter(function (p) { return t.usedPitchers.indexOf(p.id) < 0; }); };
  G.risp = function () { return !!(this.bases[1] || this.bases[2]); };
  G.runnersOn = function () { return this.bases.filter(Boolean).length; };
  G.scoreDiff = function (side) { return this.sides[side].R - this.sides[other(side)].R; };
  G.isLate = function () { return this.inning >= this.cfg.innings - 1; };

  G.pushLog = function (text, cls) { this.log.push({ text: text, cls: cls || '', inning: this.inning, half: this.half }); };

  // ---------- 카드 / 기세 ----------
  G._draw = function (side, silent) {
    var t = this.sides[side];
    if (t.hand.length >= 4) return null;
    if (!this.deck.length) { this.deck = shuffle(this.discard, this.rng); this.discard = []; }
    if (!this.deck.length) return null;
    var c = this.deck.pop();
    t.hand.push(c);
    if (!silent) this.pushLog(t.def.name + ' 전략 카드 획득: ' + BC.STRATEGY_CARDS[c].name, 'card');
    return c;
  };

  G.addMomentum = function (side, n, events) {
    var t = this.sides[side];
    for (var i = 0; i < n; i++) {
      t.momentum++;
      if (t.momentum === BC.TRACK_BALL) {
        var c = this._draw(side);
        if (events) events.push({ type: 'trackCard', side: side, card: c });
      }
      if (t.momentum >= BC.TRACK_LEN) {
        t.momentum = 0;
        t.stars = Math.min(2, t.stars + 1);
        this.pushLog('★ ' + t.def.name + ' 스타 파워 충전! (스타 토큰 ' + t.stars + '개)', 'star');
        if (events) events.push({ type: 'star', side: side });
      }
    }
    if (n > 0 && t.momentum === BC.TRACK_X && t.hand.length) {
      var idx = Math.floor(this.rng() * t.hand.length);
      var lost = t.hand.splice(idx, 1)[0];
      this.discard.push(lost);
      t.E++;
      this.pushLog('✕ 칸! ' + t.def.name + ' 실책으로 전략 카드 [' + BC.STRATEGY_CARDS[lost].name + '] 잃음', 'bad');
      if (events) events.push({ type: 'trackX', side: side, card: lost });
    }
  };

  G._missionCheck = function (side, events) {
    var t = this.sides[side];
    if (t.missionDone || !t.mission) return;
    t.missionProg = Math.min(t.mission.target, t.stats[t.mission.stat] || 0);
    if (t.missionProg >= t.mission.target) {
      t.missionDone = true;
      this.pushLog('🎯 ' + t.def.name + ' 미션 성공: ' + t.mission.name + '! 기세 +' + BC.MOMENTUM.MISSION + ', 전략 카드 1장', 'star');
      if (events) events.push({ type: 'mission', side: side });
      this._draw(side);
      this.addMomentum(side, BC.MOMENTUM.MISSION, events);
    }
  };

  // ---------- 이닝 진행 ----------
  G._startHalf = function () {
    this.outs = 0; this.bases = [null, null, null];
    this.halfStat = { runs: 0, hits: 0, batters: 0 };
    this.firstOfHalf = true;
    var off = this.off();
    off.innings[this.inning - 1] = off.innings[this.inning - 1] || 0;
    if (this.half === 'top') {
      if (!this.eventDeck.length) {
        var ev = []; BC.EVENT_CARDS.forEach(function (e) { for (var i = 0; i < e.copies; i++) ev.push(e); });
        this.eventDeck = shuffle(ev, this.rng);
      }
      this.event = this.eventDeck.pop();
      this.pushLog('━━ ' + this.inning + '회 이벤트: ' + this.event.icon + ' ' + this.event.name + ' — ' + this.event.desc, 'event');
      var k = this.event.key, self = this;
      if (k === 'HOMEFANS') this.addMomentum('home', 2);
      if (k === 'AWAYFANS') this.addMomentum('away', 2);
      if (k === 'LUCKY') { this._draw('away'); this._draw('home'); }
      if (k === 'REST') ['away', 'home'].forEach(function (s) { var t = self.sides[s]; t.pc[t.pitcher.id] = Math.max(0, (t.pc[t.pitcher.id] || 0) - 10); });
    }
    this.pushLog((this.inning) + '회' + (this.half === 'top' ? '초' : '말') + ' — ' + off.def.name + ' 공격', 'half');
    this.beginPA();
  };

  G.beginPA = function () {
    this.pa = { off: { card: null, star: false }, def: { card: null, star: false, trait: false }, stole: false, done: false };
  };

  // 타석(또는 이닝/경기)이 끝난 뒤 다음 상태로
  G.proceed = function () {
    if (this.over) return { type: 'over' };
    if (this.outs >= 3) {
      var off = this.off(), def = this.def();
      if (this.halfStat.batters === 3 && this.halfStat.runs === 0) { def.stats.SNO++; this._missionCheck(def.side); }
      // 경기 종료 판정
      var last = this.cfg.innings;
      if (this.half === 'top' && this.inning >= last && this.sides.home.R > this.sides.away.R) return this._end();
      if (this.half === 'bottom' && this.inning >= last && this.sides.home.R !== this.sides.away.R) return this._end();
      if (this.half === 'bottom' && this.inning >= last + 3) return this._end();
      if (this.half === 'top') { this.half = 'bottom'; } else { this.half = 'top'; this.inning++; }
      this._startHalf();
      return { type: 'half' };
    }
    this.beginPA();
    return { type: 'pa' };
  };

  G._end = function () {
    this.over = true;
    var a = this.sides.away.R, h = this.sides.home.R;
    this.winner = a > h ? 'away' : h > a ? 'home' : null;
    this.pushLog('🏁 경기 종료! ' + this.sides.away.def.name + ' ' + a + ' : ' + h + ' ' + this.sides.home.def.name, 'over');
    return { type: 'over' };
  };

  G._nextBatter = function () { var o = this.off(); o.order = (o.order + 1) % 9; this.halfStat.batters++; this.firstOfHalf = false; };

  G._score = function (runners, events) {
    var off = this.off(), self = this;
    runners.forEach(function (r) {
      off.R++; off.innings[self.inning - 1] = (off.innings[self.inning - 1] || 0) + 1; self.halfStat.runs++;
      events.push({ type: 'run', runner: r, side: off.side });
    });
    if (this.halfStat.runs >= 3 && !this.halfStat.bigDone) { this.halfStat.bigDone = true; off.stats.BIG++; }
    // 끝내기
    if (this.half === 'bottom' && this.inning >= this.cfg.innings && this.sides.home.R > this.sides.away.R) {
      this.walkoff = true;
    }
  };

  // ---------- 작전 ----------
  G.stealTarget = function () {
    if (this.pa.stole || this.outs >= 3) return null;
    if (this.bases[1] && !this.bases[2]) return 2;   // 2루 → 3루
    if (this.bases[0] && !this.bases[1]) return 1;   // 1루 → 2루
    return null;
  };
  G.stealOdds = function () {
    var from = this.stealTarget(); if (from === null) return null;
    var r = this.bases[from - 1];
    var bonus = r.spd + (r.trait === 'SPEED' ? 2 : 0) + (this.off().def.ability.key === 'FLIGHT' ? 1 : 0);
    var need = 7 + (this.def().catcher.trait === 'ARM' ? 2 : 0) + (from === 2 ? 1 : 0);
    var p = 0; for (var i = 1; i <= 6; i++) if (i + bonus >= need) p++;
    return { runner: r, from: from, bonus: bonus, need: need, pct: Math.round(p / 6 * 100) };
  };
  G.steal = function () {
    var o = this.stealOdds(); if (!o) return null;
    var roll = d6(this.rng), ok = roll + o.bonus >= o.need, events = [];
    this.pa.stole = true;
    var idx = o.from === 2 ? 1 : 0;
    if (ok) {
      this.bases[idx + 1] = this.bases[idx]; this.bases[idx] = null;
      this.off().stats.SB++;
      this.pushLog('🏃 ' + o.runner.name + ' 도루 성공! (주사위 ' + roll + ' + ' + o.bonus + ' ≥ ' + o.need + ')', 'good');
      this.addMomentum(this.offSide(), BC.MOMENTUM.SB, events);
      this._missionCheck(this.offSide(), events);
    } else {
      this.bases[idx] = null; this.outs++;
      this.pushLog('🚫 ' + o.runner.name + ' 도루 실패, 아웃! (주사위 ' + roll + ' + ' + o.bonus + ' < ' + o.need + ')', 'bad');
    }
    return { type: 'steal', ok: ok, roll: roll, odds: o, events: events, halfOver: this.outs >= 3 };
  };

  G.canBunt = function () { return this.outs < 2 && this.runnersOn() > 0; };
  G._checkWalkoff = function () { if (this.walkoff && !this.over) { this.pushLog('🎉 끝내기! ' + this.off().def.name + ' 승리!', 'star'); this._end(); } };
  G.bunt = function () {
    var b = this.batter(), events = [];
    var auto = b.trait === 'BUNT', roll = d6(this.rng), ok = auto || roll >= 3;
    var before = this.bases.slice();
    if (ok) {
      this.outs++;
      var scored = [];
      if (this.outs < 3) {
        if (this.bases[2]) scored.push(this.bases[2]);
        this.bases = [null, this.bases[0], this.bases[1]];
        this._score(scored, events);
      }
      this.pushLog('🎌 ' + b.name + ' 희생 번트 성공' + (auto ? ' (작전수행)' : ' (주사위 ' + roll + ')') + ' — 주자 진루', 'good');
    } else {
      // 선행 주자 아웃, 타자 1루
      var lead = this.bases[2] ? 2 : this.bases[1] ? 1 : 0;
      this.bases[lead] = null; this.outs++;
      // 남은 주자 밀어내기
      var nb = [b, null, null];
      if (lead !== 0 && this.bases[0]) nb[1] = this.bases[0];
      if (lead === 2 && this.bases[1]) nb[2] = this.bases[1];
      this.bases = nb;
      this.pushLog('❌ ' + b.name + ' 번트 실패 (주사위 ' + roll + ') — 선행 주자 아웃', 'bad');
    }
    this.def().pc[this.pitcher().id] = this.pitchCount(this.def()) + 2;
    this._nextBatter();
    this._checkWalkoff();
    return { type: 'bunt', ok: ok, roll: roll, before: before, after: this.bases.slice(), events: events, halfOver: this.outs >= 3 };
  };

  G.intentionalWalk = function () {
    var b = this.batter(), events = [], before = this.bases.slice();
    var scored = this._forceAdvance(b);
    this._score(scored, events);
    this.def().pc[this.pitcher().id] = this.pitchCount(this.def()) + 4;
    this.pushLog('🙅 고의4구 — ' + b.name + ' 1루로', '');
    this._nextBatter();
    this._checkWalkoff();
    return { type: 'ibb', before: before, after: this.bases.slice(), events: events };
  };

  G.changePitcher = function (side, pid) {
    var t = this.sides[side];
    var p = t.def.pitchers.filter(function (x) { return x.id === pid; })[0];
    if (!p || t.usedPitchers.indexOf(pid) >= 0) return false;
    this.pushLog('🔄 ' + t.def.name + ' 투수 교체: ' + t.pitcher.name + ' → ' + p.name, '');
    t.pitcher = p; t.usedPitchers.push(pid);
    return true;
  };

  G.pinchHit = function (bid) {
    var t = this.off();
    var i = -1; t.bench.forEach(function (b, k) { if (b.id === bid) i = k; });
    if (i < 0) return false;
    var nb = t.bench.splice(i, 1)[0], old = t.lineup[t.order];
    t.lineup[t.order] = nb;
    this.pushLog('🔁 ' + t.def.name + ' 대타: ' + old.name + ' → ' + nb.name, '');
    return true;
  };

  G.playCard = function (side, idx) {
    var t = this.sides[side], role = side === this.offSide() ? 'off' : 'def';
    var key = t.hand[idx]; if (!key) return false;
    var c = BC.STRATEGY_CARDS[key];
    if (this.pa[role].card) return false;
    if (c.side !== 'any' && c.side !== role) return false;
    if (key === 'HITRUN' && !this.bases[0]) return false;
    t.hand.splice(idx, 1); this.discard.push(key);
    this.pa[role].card = key;
    if (key === 'VISIT') { t.pc[t.pitcher.id] = Math.max(0, this.pitchCount(t) - 15); }
    this.pushLog('🃏 ' + t.def.name + ' 전략 카드: ' + c.name + ' — ' + c.desc, 'card');
    return true;
  };
  G.cardPlayable = function (side, key) {
    var role = side === this.offSide() ? 'off' : 'def', c = BC.STRATEGY_CARDS[key];
    if (this.pa[role].card) return false;
    if (c.side !== 'any' && c.side !== role) return false;
    if (key === 'HITRUN' && !this.bases[0]) return false;
    if (key === 'VISIT' && this.pitchCount(this.sides[side]) === 0) return false;
    return true;
  };

  G.useStar = function (side) {
    var t = this.sides[side], role = side === this.offSide() ? 'off' : 'def';
    if (t.stars <= 0 || this.pa[role].star) return false;
    t.stars--; this.pa[role].star = true;
    this.pushLog('⭐ ' + t.def.name + ' 스타 파워 발동! 이번 타석 +3', 'star');
    return true;
  };
  G.toggleTraitDie = function (on) {
    var t = this.def();
    if (on && this.diceLeft(t) <= 0) return false;
    this.pa.def.trait = !!on; return true;
  };

  // ---------- 판정 ----------
  G.modifiers = function (pitchType, readType) {
    var off = this.off(), def = this.def(), b = this.batter(), p = this.pitcher(), pa = this.pa;
    var bm = [], pm = [];
    bm.push({ label: '타격 등급 ' + b.grade, val: b.grade - 4 });
    var vs = p.hand === 'R' ? b.vsR : b.vsL;
    if (vs) bm.push({ label: 'VS ' + (p.hand === 'R' ? '오른손' : '왼손'), val: vs });
    if (readType !== undefined) {
      var hit = pa.off.card === 'READ' || readType === pitchType;
      if (hit) {
        var rb = off.def.ability.key === 'CATEYE' ? 3 : 2;
        if (def.catcher.trait === 'LEAD') rb -= 1;
        if (pa.def.card === 'MIND') rb = 0;
        bm.push({ label: pa.off.card === 'READ' ? '노림수 간파' : '노림수 적중', val: rb });
      }
    }
    if (b.trait === 'CLUTCH' && this.risp()) bm.push({ label: '해결사', val: 2 });
    if (b.trait === 'BUNT') bm.push({ label: '작전수행', val: 1 });
    if (off.def.ability.key === 'GRIT' && this.outs === 2) bm.push({ label: '끈기', val: 1 });
    if (pa.off.card === 'CHEER') bm.push({ label: '응원 함성', val: 2 });
    if (pa.off.star) bm.push({ label: '스타 파워', val: 3 });
    if (this.event && this.event.key === 'MAGIC' && this.firstOfHalf) bm.push({ label: '매직 이닝', val: 3 });

    pm.push({ label: '구위 ' + p.grade, val: p.grade - 4 });
    var st = this.fatigueStage(def);
    if (st) pm.push({ label: '피로 ' + st + '단계', val: -BC.FATIGUE_PENALTY[st] });
    if (def.catcher.trait === 'ARM' && this.runnersOn()) pm.push({ label: '강견 포수', val: 1 });
    if (pitchType === 'FB' && p.trait === 'FIRE') pm.push({ label: '강속구', val: 1 });
    if (pitchType === 'BR' && p.trait === 'BREAK') pm.push({ label: '마구', val: 1 });
    if (pa.def.card === 'POWERP') pm.push({ label: '전력 투구', val: 2 });
    if (pa.def.star) pm.push({ label: '스타 파워', val: 3 });
    if (this.event && this.event.key === 'RAIN') pm.push({ label: '이슬비', val: 1 });
    return { bat: bm, pit: pm };
  };

  G.table = function () {
    var t = { K: BC.BASE_TABLE.K, BB: BC.BASE_TABLE.BB, H1: BC.BASE_TABLE.H1, H2: BC.BASE_TABLE.H2, H3: BC.BASE_TABLE.H3, HR: BC.BASE_TABLE.HR };
    var b = this.batter(), p = this.pitcher(), off = this.off(), pa = this.pa, xb = 0;
    if (b.trait === 'EYE') { t.K -= 1; t.BB -= 1; }
    if (p.trait === 'STRIKE') t.K += 1;
    if (b.trait === 'POWER') xb++;
    if (off.def.ability.key === 'MIGHT') xb++;
    if (this.event && this.event.key === 'TAILWIND') xb++;
    if (this.event && this.event.key === 'HEADWIND') xb--;
    t.H2 -= xb; t.H3 -= xb; t.HR -= xb;
    if (pa.def.card === 'SHIFT') t.H1 += 1;
    if (t.H2 <= t.H1) t.H2 = t.H1 + 1;
    if (t.H3 <= t.H2) t.H3 = t.H2 + 1;
    if (t.HR <= t.H3) t.HR = t.H3 + 1;
    return t;
  };

  function rollDice(n, rng) { var a = []; for (var i = 0; i < n; i++) a.push(d6(rng)); return a; }
  function top2(a) { var s = a.slice().sort(function (x, y) { return y - x; }); return [s[0], s[1]]; }
  function sum(arr) { return arr.reduce(function (s, m) { return s + m.val; }, 0); }

  G.resolve = function (pitchType, readType) {
    var off = this.off(), def = this.def(), b = this.batter(), p = this.pitcher(), pa = this.pa, rng = this.rng;
    var mods = this.modifiers(pitchType, readType);
    var tb = this.table();
    var bDice = rollDice(2 + (pa.off.card === 'FOCUS' ? 1 : 0), rng);
    var pExtra = (pa.def.card === 'FOCUS' ? 1 : 0) + (pa.def.trait ? 1 : 0);
    var pDice = rollDice(2 + pExtra, rng);
    if (pa.def.trait) { def.diceUsed = def.diceUsed || {}; def.diceUsed[p.id] = (def.diceUsed[p.id] || 0) + 1; }
    var bTop = top2(bDice), pTop = top2(pDice);
    var B = bTop[0] + bTop[1] + sum(mods.bat), P = pTop[0] + pTop[1] + sum(mods.pit);
    var d = B - P;

    var res;
    if (d >= tb.HR) res = 'HR';
    else if (d >= tb.H3) res = 'H3';
    else if (d >= tb.H2) res = 'H2';
    else if (d >= tb.H1) res = 'H1';
    else if (d >= tb.BB) res = 'BB';
    else if (d <= tb.K) res = 'K';
    else {
      var k = d - tb.K; // 1..
      res = k === 1 ? 'GO' : k === 2 ? 'PO' : k === 3 ? 'FO' : k === 4 ? 'ADV' : 'LO';
    }
    var notes = [];
    // 교타자: 잘 맞은 아웃 → 1루타
    if (res === 'LO' && b.trait === 'CONTACT') { res = 'H1'; notes.push('교타자: 잘 맞은 타구가 안타로!'); }
    // 제구력: 볼넷 → 범타
    if (res === 'BB' && p.trait === 'CONTROL') { res = 'LO'; notes.push('제구력: 볼넷 대신 범타 유도'); }
    // 더블(같은 눈) 보너스
    var bDouble = bTop[0] === bTop[1], pDouble = pTop[0] === pTop[1];
    if (bDouble && bTop[0] === 6 && (res === 'H1' || res === 'H2' || res === 'H3' || res === 'BB')) { res = 'HR'; notes.push('6·6 더블! 담장을 넘어갑니다!'); }
    else if (bDouble && res === 'H1') { res = 'H2'; notes.push('타자 더블(' + bTop[0] + '·' + bTop[1] + ')! 타구가 더 멀리 갑니다'); }
    if (pDouble && pTop[0] >= 5 && ['GO', 'PO', 'FO', 'ADV', 'LO'].indexOf(res) >= 0) { res = 'K'; notes.push('투수 더블(' + pTop[0] + '·' + pTop[1] + ')! 결정구로 삼진!'); }

    var r = this._apply(res, pitchType);
    r.pitchType = pitchType; r.readType = readType; r.mods = mods; r.table = tb;
    r.bDice = bDice; r.pDice = pDice; r.bTop = bTop; r.pTop = pTop; r.B = B; r.P = P; r.d = d;
    r.notes = notes.concat(r.notes || []);
    r.read = readType === pitchType || pa.off.card === 'READ';
    return r;
  };

  G._forceAdvance = function (batter) {
    var b = this.bases, scored = [];
    if (b[0]) { if (b[1]) { if (b[2]) scored.push(b[2]); b[2] = b[1]; } b[1] = b[0]; }
    b[0] = batter;
    return scored;
  };

  G.RESULT_NAMES = { K: '삼진', GO: '내야 땅볼', PO: '내야 뜬공', FO: '외야 뜬공', ADV: '진루타', LO: '잘 맞은 타구 아웃', BB: '볼넷', H1: '안타', H2: '2루타', H3: '3루타', HR: '홈런', DP: '병살타', SF: '희생 플라이' };

  G._apply = function (res, pitchType) {
    var off = this.off(), def = this.def(), b = this.batter(), p = this.pitcher(), pa = this.pa, rng = this.rng;
    var before = this.bases.slice(), events = [], notes = [], scored = [];
    var bs = this.bases, offS = this.offSide(), defS = this.defSide();
    var flight = off.def.ability.key === 'FLIGHT', hitrun = pa.off.card === 'HITRUN';
    var extra = function (r) { return r && (hitrun || r.trait === 'SPEED' || flight); };
    var name = res, outsBefore = this.outs;

    // 투구수
    var pitches = res === 'K' ? 4 + Math.floor(rng() * 3) : res === 'BB' ? 5 + Math.floor(rng() * 2) : 2 + Math.floor(rng() * 4);
    if (pa.def.card === 'POWERP') pitches += 6;
    def.pc[p.id] = this.pitchCount(def) + pitches;

    var dpRisk = bs[0] && this.outs < 2 && !(bs[0].trait === 'SPEED') && !hitrun && b.trait !== 'SPEED';
    if (dpRisk && (res === 'GO' || (p.trait === 'GROUND' && ['PO', 'ADV', 'LO'].indexOf(res) >= 0))) {
      name = 'DP';
      this.outs += 2; bs[0] = null;
      if (this.outs < 3) { if (bs[2]) { scored.push(bs[2]); bs[2] = null; } if (bs[1]) { bs[2] = bs[1]; bs[1] = null; } }
      def.stats.DPp++;
      this.addMomentum(defS, BC.MOMENTUM.DP, events);
      if (p.trait === 'GROUND' && res !== 'GO') notes.push('땅볼 유도: 병살 처리!');
    } else if (res === 'K' || res === 'GO' || res === 'PO' || res === 'LO') {
      this.outs++;
      if (res === 'K') { def.stats.Kp++; off.stats.K++; this.addMomentum(defS, BC.MOMENTUM.K, events); }
    } else if (res === 'FO') {
      this.outs++;
      if (this.outs < 3 && bs[2]) { scored.push(bs[2]); bs[2] = null; name = 'SF'; }
    } else if (res === 'ADV') {
      this.outs++;
      if (this.outs < 3) { if (bs[2]) scored.push(bs[2]); this.bases = bs = [null, bs[0], bs[1]]; }
    } else if (res === 'BB') {
      scored = this._forceAdvance(b); bs = this.bases;
      off.stats.BB++;
      this.addMomentum(offS, BC.MOMENTUM.BB, events);
    } else if (res === 'H1') {
      var nb = [b, null, null];
      if (bs[2]) scored.push(bs[2]);
      if (bs[1]) scored.push(bs[1]);
      if (bs[0]) { if (extra(bs[0])) nb[2] = bs[0]; else nb[1] = bs[0]; }
      this.bases = bs = nb;
    } else if (res === 'H2') {
      var nb2 = [null, b, null];
      if (bs[2]) scored.push(bs[2]);
      if (bs[1]) scored.push(bs[1]);
      if (bs[0]) { if (extra(bs[0])) scored.push(bs[0]); else nb2[2] = bs[0]; }
      this.bases = bs = nb2;
    } else if (res === 'H3' || res === 'HR') {
      bs.forEach(function (r) { if (r) scored.push(r); });
      this.bases = bs = res === 'H3' ? [null, null, b] : [null, null, null];
      if (res === 'HR') scored.push(b);
    }

    var isHit = ['H1', 'H2', 'H3', 'HR'].indexOf(res) >= 0;
    if (isHit) {
      off.H++; this.halfStat.hits++;
      if (res !== 'H1') off.stats.XBH++;
      if (res === 'HR') off.stats.HR++;
      if (this.halfStat.hits >= 3 && !this.halfStat.hinnDone) { this.halfStat.hinnDone = true; off.stats.HINN++; }
      this.addMomentum(offS, BC.MOMENTUM[res], events);
    }
    this._score(scored, events);
    this._missionCheck(offS, events); this._missionCheck(defS, events);

    var label = this.RESULT_NAMES[name];
    var line = b.name + ' — ' + label + (scored.length ? ' (' + scored.length + '점!)' : '');
    this.pushLog(line, isHit || res === 'BB' ? 'good' : 'out');
    this._nextBatter();
    this._checkWalkoff();
    return { type: 'pa', res: res, name: name, label: label, scored: scored, before: before, after: this.bases.slice(), events: events, notes: notes, outsBefore: outsBefore, outs: this.outs, pitches: pitches, batter: b, pitcher: p, halfOver: this.outs >= 3, hit: isHit };
  };

  // 더블 플레이 등으로 3아웃 되면 남은 주자 정리
  G.halfOver = function () { return this.outs >= 3; };
})(window.BC = window.BC || {});
