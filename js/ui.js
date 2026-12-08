/* 베이스볼 클래식 - 화면 / 진행 */
(function (BC) {
  'use strict';
  var $ = function (s, r) { return (r || document).querySelector(s); };
  var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };
  var sleep = function (ms) { return new Promise(function (r) { setTimeout(r, ms); }); };
  var esc = function (s) { return String(s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); };
  var SFX = function (n) { BC.Sound.play(n); };

  var UI = BC.UI = {
    mode: 'cpu', innings: 5, mySide: 'home',
    picks: { away: 'bird', home: 'dog' },
    setup: {}, g: null, editSide: null, luPick: null, runToken: 0
  };

  // ---------- 화면 맞춤 ----------
  function fit() {
    var s = Math.min(window.innerWidth / 1600, window.innerHeight / 900);
    $('#stage').style.transform = 'scale(' + s + ')';
  }
  window.addEventListener('resize', fit);

  function show(id) { $$('.screen').forEach(function (e) { e.classList.toggle('active', e.id === id); }); }

  // ---------- 공용 그리기 ----------
  function teamStyle(t) { return '--tc:' + t.color + ';--td:' + t.dark + ';'; }
  function gems(n) { var h = ''; for (var i = 1; i <= 7; i++) h += '<i class="gem' + (i <= n ? ' on' : '') + '"></i>'; return h; }
  function handKr(h) { return h === 'R' ? '오른손' : '왼손'; }

  UI.batterCard = function (b, o) {
    o = o || {}; var t = BC.TEAMS[b.team], tr = b.trait && BC.BATTER_TRAITS[b.trait];
    return '<div class="pcard batter' + (o.cls ? ' ' + o.cls : '') + '" data-id="' + b.id + '" style="' + teamStyle(t) + '">' +
      (o.flag ? '<div class="pc-flag">' + o.flag + '</div>' : '') +
      '<div class="pc-head"><div class="pc-pos">' + esc(b.pos) + '</div><div class="pc-team">' + t.name + '</div><div class="pc-hand">' + handKr(b.hand) + '</div></div>' +
      '<div class="pc-art" style="background-image:url(' + b.img + ')"><div class="pc-logo l" style="background-image:url(' + t.logo + ')"></div><div class="pc-logo r" style="background-image:url(' + t.logo + ')"></div><div class="pc-pname">' + esc(b.name) + '</div></div>' +
      '<div class="pc-gems">' + gems(b.grade) + '</div>' +
      '<div class="pc-vs' + (o.vs === 'R' ? ' hl' : '') + '">VS 오른손 <b>+' + b.vsR + '</b></div>' +
      '<div class="pc-vs' + (o.vs === 'L' ? ' hl' : '') + '">VS 왼손 <b>+' + b.vsL + '</b></div>' +
      '<div class="pc-trait">' + (tr ? tr.icon + ' <b>' + tr.name + '</b> ' + tr.desc : '특성 없음') + ' · 주력 ' + '●'.repeat(b.spd) + '</div>' +
      '</div>';
  };

  UI.pitcherCard = function (p, o) {
    o = o || {}; var t = BC.TEAMS[p.team], tr = p.trait && BC.PITCHER_TRAITS[p.trait];
    var g = UI.g, th = (g ? g.thresholds(p) : BC.FATIGUE[p.type]);
    if (!g && p.trait === 'IRON') th = th.map(function (v, i) { return i ? v + 15 : 0; });
    var pc = o.pc || 0, st = 0; th.forEach(function (v, i) { if (pc >= v) st = i; });
    var rows = '';
    for (var i = 0; i < 5; i++) {
      var range = i < 4 ? th[i] + '~' + (th[i + 1] - 1) : th[i] + '~';
      rows += '<div class="fr' + (o.live && i === st ? ' cur' : o.live && i < st ? ' past' : '') + '"><span>' + i + ' 단계</span><span>' + range + '구</span><span>' + (i ? '−' + BC.FATIGUE_PENALTY[i] : '±0') + '</span></div>';
    }
    var left = o.diceLeft === undefined ? p.dice : o.diceLeft, boxes = '';
    for (var k = 0; k < 7; k++) boxes += '<i class="' + (k < left ? 'on' : '') + '" style="' + (k >= p.dice ? 'opacity:.25' : '') + '"></i>';
    return '<div class="pcard pitcher' + (o.cls ? ' ' + o.cls : '') + '" data-id="' + p.id + '" style="' + teamStyle(t) + '">' +
      (o.flag ? '<div class="pc-flag">' + o.flag + '</div>' : '') +
      '<div class="pc-head"><div class="pc-pos">' + (p.type === 'SP' ? '선발<br>SP' : '불펜<br>RP') + '</div><div class="pc-team">' + t.name + '</div><div class="pc-hand">' + handKr(p.hand) + '</div></div>' +
      '<div class="pc-art" style="height:112px;background-image:url(' + p.img + ')"><div class="pc-logo l" style="background-image:url(' + t.logo + ')"></div><div class="pc-pname">' + esc(p.name) + '</div></div>' +
      '<div class="pc-gems">' + gems(p.grade) + '</div>' +
      '<div class="pc-fat"><div class="fh"><span>🔋 피로도</span><span>' + (o.live ? pc + '구' : '') + '</span></div>' + rows + '</div>' +
      '<div class="pc-tdice">★ 특성 주사위 ' + boxes + '</div>' +
      '<div class="pc-trait">' + (tr ? tr.icon + ' <b>' + tr.name + '</b> ' + tr.desc : '특성 없음') + '</div>' +
      '</div>';
  };

  UI.catcherCard = function (c, o) {
    o = o || {}; var t = BC.TEAMS[c.team], tr = BC.CATCHER_TRAITS[c.trait];
    return '<div class="pcard catcher' + (o.cls ? ' ' + o.cls : '') + '" data-id="' + c.id + '" style="' + teamStyle(t) + '">' +
      '<div class="pc-head"><div class="pc-pos">포수(2)</div><div class="pc-team">' + t.name + '</div><div class="pc-hand">포수</div></div>' +
      '<div class="pc-art" style="background-image:url(' + c.img + ')"><div class="pc-logo l" style="background-image:url(' + t.logo + ')"></div><div class="pc-logo r" style="background-image:url(' + t.logo + ')"></div><div class="pc-pname">' + esc(c.name) + '</div></div>' +
      '<div class="pc-trait" style="font-size:13px">' + tr.icon + ' <b>' + tr.name + '</b><br>' + tr.desc + '</div>' +
      '</div>';
  };

  function sCard(key, cls, side) {
    var c = BC.STRATEGY_CARDS[key];
    return '<div class="scard ' + (cls || '') + '" data-key="' + key + '" title="' + esc(c.name + ' — ' + c.desc) + '"><span class="sd ' + c.side + '">' + (c.side === 'off' ? '공' : c.side === 'def' ? '수' : '공수') + '</span><span class="ic">' + c.icon + '</span>' + c.name + '</div>';
  }

  // ---------- 타이틀 ----------
  function initTitle() {
    var arts = [['cat', 'b4', -8], ['dog', 'b2', -3], ['bear', 'b5', 3], ['bird', 'p3', 8]];
    $('#title-teams').innerHTML = arts.map(function (a) { return '<div class="tt" style="--r:' + a[2] + 'deg;background-image:url(assets/chars/' + a[0] + '/' + a[1] + '.jpg)"></div>'; }).join('');
    $('#btn-sound').textContent = BC.Sound.isOn() ? '효과음 켜짐' : '효과음 꺼짐';
  }

  // ---------- 설정 ----------
  function segInit(id, cb) {
    $$('#' + id + ' button').forEach(function (b) {
      b.onclick = function () { SFX('click'); $$('#' + id + ' button').forEach(function (x) { x.classList.toggle('on', x === b); }); cb(b.dataset.v); renderSetup(); };
    });
  }
  function who(side) {
    if (UI.mode === 'watch') return 'CPU';
    if (UI.mode === '2p') return side === 'away' ? '플레이어 1' : '플레이어 2';
    return side === UI.mySide ? '나' : 'CPU';
  }
  function renderSetup() {
    $('#row-myside').style.visibility = UI.mode === 'cpu' ? 'visible' : 'hidden';
    ['away', 'home'].forEach(function (side) {
      $('#who-' + side).textContent = who(side);
      $('#tiles-' + side).innerHTML = BC.TEAM_ORDER.map(function (k) {
        var t = BC.TEAMS[k], art = t.batters[k === 'cat' ? 3 : k === 'bear' ? 4 : 1].img;
        var sel = UI.picks[side] === k, dis = UI.picks[side === 'away' ? 'home' : 'away'] === k;
        return '<div class="team-tile' + (sel ? ' sel' : '') + (dis ? ' dis' : '') + '" data-k="' + k + '" style="' + teamStyle(t) + '">' +
          '<div class="tt-art" style="background-image:url(' + art + ')"></div>' +
          '<div class="tt-info"><div class="tt-name"><img src="' + t.logo + '">' + t.name + '</div><div class="tt-kr">' + t.kname + ' · ' + t.animal + ' 구단</div>' +
          '<div class="tt-ab"><b>팀 능력 · ' + t.ability.name + '</b><br>' + t.ability.desc + '</div></div></div>';
      }).join('');
      $$('#tiles-' + side + ' .team-tile').forEach(function (el) {
        el.onclick = function () { SFX('click'); UI.picks[side] = el.dataset.k; renderSetup(); };
      });
    });
  }

  // ---------- 라인업 ----------
  function humanSides() {
    if (UI.mode === 'watch') return [];
    if (UI.mode === '2p') return ['away', 'home'];
    return [UI.mySide];
  }
  function prepSetup() {
    UI.setup = {};
    ['away', 'home'].forEach(function (side) {
      var def = BC.TEAMS[UI.picks[side]], auto = BC.autoLineup(def);
      UI.setup[side] = { lineup: auto.lineup, bench: auto.bench, starter: BC.autoStarter(def), catcher: def.catchers.filter(function (c) { return c.trait === 'LEAD'; })[0] || def.catchers[0] };
    });
  }
  function renderLineup() {
    var side = UI.editSide, s = UI.setup[side], def = BC.TEAMS[UI.picks[side]];
    var hs = humanSides();
    $('#lineup-title').innerHTML = '선수 구성 — <span style="color:' + lighten(def) + '">' + def.name + '</span> <small style="font-size:18px;color:#a9bbd3">(' + (side === 'home' ? '홈' : '원정') + ' · ' + who(side) + ')</small>';
    var row = function (b, i, bench) {
      var tr = b.trait ? BC.BATTER_TRAITS[b.trait] : null;
      var key = (bench ? 'b' : 'l') + i;
      return '<div class="lu-row' + (UI.luPick === key ? ' pick' : '') + '" data-k="' + key + '" style="' + teamStyle(def) + '"><span class="num">' + (bench ? '−' : i + 1) + '</span><span class="face" style="background-image:url(' + b.img + ')"></span><span class="nm">' + esc(b.name) + '</span><span class="ps">' + esc(b.pos) + ' · ' + (b.hand === 'R' ? '우타' : '좌타') + '</span><span class="gr">' + '⬟'.repeat(b.grade) + '</span><span class="tr">' + (tr ? tr.icon + ' ' + tr.name : '') + '</span></div>';
    };
    var tabs = hs.length > 1 ? '<div class="lu-team-switch">' + hs.slice().reverse().map(function (x) { var d = BC.TEAMS[UI.picks[x]]; return '<button class="btn small' + (x === side ? ' on' : '') + '" data-side="' + x + '">' + (x === 'away' ? '원정 ' : '홈 ') + d.name + '</button>'; }).join('') + '</div>' : '';
    $('#lineup-body').innerHTML =
      '<div class="lu-col lu-order">' + tabs + '<h3>타순 <small>클릭해서 순서 바꾸기</small></h3><div class="lu-list">' + s.lineup.map(function (b, i) { return row(b, i, false); }).join('') + '</div>' +
      '<h3 style="margin-top:10px">벤치 <small>대타 요원</small></h3><div class="lu-list lu-bench">' + s.bench.map(function (b, i) { return row(b, i, true); }).join('') + '</div></div>' +
      '<div class="lu-col" style="flex:1.35"><h3>선발 투수 <small>SP는 오래 던지고 RP는 빨리 지칩니다</small></h3><div class="lu-cards" id="lu-pitchers">' +
      def.pitchers.map(function (p) { return UI.pitcherCard(p, { cls: s.starter.id === p.id ? 'sel' : '' }); }).join('') + '</div></div>' +
      '<div class="lu-col" style="flex:.5"><h3>포수</h3><div class="lu-cards" id="lu-catchers">' +
      def.catchers.map(function (c) { return UI.catcherCard(c, { cls: s.catcher.id === c.id ? 'sel' : '' }); }).join('') + '</div></div>';
    $$('#lineup-body .lu-row').forEach(function (el) {
      el.onclick = function () {
        SFX('click');
        var k = el.dataset.k;
        if (!UI.luPick) { UI.luPick = k; }
        else if (UI.luPick === k) { UI.luPick = null; }
        else {
          var a = UI.luPick, b = k;
          var get = function (x) { return x[0] === 'l' ? s.lineup : s.bench; };
          var ia = +a.slice(1), ib = +b.slice(1), la = get(a), lb = get(b);
          if (!(a[0] === 'b' && b[0] === 'b')) { var tmp = la[ia]; la[ia] = lb[ib]; lb[ib] = tmp; }
          UI.luPick = null;
        }
        renderLineup();
      };
    });
    $$('#lu-pitchers .pcard').forEach(function (el) { el.onclick = function () { SFX('click'); s.starter = def.pitchers.filter(function (p) { return p.id === el.dataset.id; })[0]; renderLineup(); }; });
    $$('#lu-catchers .pcard').forEach(function (el) { el.onclick = function () { SFX('click'); s.catcher = def.catchers.filter(function (c) { return c.id === el.dataset.id; })[0]; renderLineup(); }; });
    $$('#lineup-body .lu-team-switch button').forEach(function (el) { el.onclick = function () { UI.editSide = el.dataset.side; UI.luPick = null; renderLineup(); }; });
  }

  // ---------- 경기 시작 ----------
  UI.human = function (side) {
    if (UI.mode === 'watch') return false;
    if (UI.mode === '2p') return true;
    return side === UI.mySide;
  };
  function startGame() {
    var setup = {};
    ['away', 'home'].forEach(function (s) { var x = UI.setup[s]; setup[s] = { lineup: x.lineup, starter: x.starter, catcher: x.catcher }; });
    UI.g = new BC.Game({ innings: UI.innings }, UI.picks.away, UI.picks.home, setup);
    UI.tokens = {};
    $('#ov-tokens').innerHTML = '';
    show('scr-game');
    UI.runToken++;
    var token = UI.runToken;
    SFX('whistle');
    gameLoop(token);
  }

  // ---------- 보드 ----------
  function bpos(x, y, el) { el.style.left = x + 'px'; el.style.top = y + 'px'; }
  function laneXY(side, pos) {
    var B = BC.BOARD, p;
    if (pos <= 0) p = [B.starBottom[0] - 64, B.starBottom[1] + 12]; else if (pos >= BC.TRACK_LEN) p = B.starTop; else p = B.lane[pos - 1];
    return side === 'home' ? p : [B.size - p[0], p[1]];
  }
  function token(key, cls, styleBg, tc, label) {
    var el = UI.tokens[key];
    if (!el) {
      el = document.createElement('div'); el.className = 'tok ' + cls;
      $('#ov-tokens').appendChild(el); UI.tokens[key] = el; el._new = true;
    } else el._new = false;
    el.style.backgroundImage = 'url(' + styleBg + ')';
    el.style.setProperty('--tc', tc);
    el.innerHTML = label ? '<span class="tlabel">' + esc(label) + '</span>' : '';
    el._seen = true;
    return el;
  }
  UI.renderBoard = function (opts) {
    opts = opts || {};
    var g = UI.g, B = BC.BOARD;
    Object.keys(UI.tokens).forEach(function (k) { UI.tokens[k]._seen = false; });
    // 투수 / 타자
    var p = g.pitcher(), pt = BC.TEAMS[p.team];
    bpos(B.mound[0], B.mound[1], token('pitcher', 'pitcher', p.img, pt.color, p.name));
    if (!g.over) {
      var b = g.batter(), bt = BC.TEAMS[b.team];
      var bx = b.hand === 'R' ? B.bases[0][0] - 70 : B.bases[0][0] + 70;
      bpos(bx, B.bases[0][1] - 14, token('bat-' + b.id, 'batter', b.img, bt.color, b.name));
    }
    // 주자
    g.bases.forEach(function (r, i) {
      if (!r) return;
      var el = token('run-' + r.id, 'runner', r.img, BC.TEAMS[r.team].color, '');
      var to = B.bases[i + 1];
      if (el._new) { var from = opts.from && opts.from[r.id] !== undefined ? B.bases[opts.from[r.id]] : B.bases[0]; bpos(from[0], from[1], el); el.offsetWidth; }
      bpos(to[0], to[1], el);
    });
    // 득점 주자
    (opts.scored || []).forEach(function (r) {
      var el = UI.tokens['run-' + r.id] || UI.tokens['bat-' + r.id];
      if (!el) { el = token('score-' + r.id, 'runner', r.img, BC.TEAMS[r.team].color, ''); bpos(B.bases[0][0], B.bases[0][1], el); }
      el._seen = true;
      bpos(B.bases[0][0], B.bases[0][1], el);
      (function (e, keyList) { setTimeout(function () { e.classList.add('scored'); }, 450); setTimeout(function () { e.remove(); }, 900); })(el);
      Object.keys(UI.tokens).forEach(function (k) { if (UI.tokens[k] === el) delete UI.tokens[k]; });
    });
    // 기세 토큰
    ['home', 'away'].forEach(function (side) {
      var t = g.sides[side], xy = laneXY(side, t.momentum);
      var el = token('mom-' + side, 'mom', t.def.logo, t.def.color, '');
      el.style.backgroundColor = '#fff';
      bpos(xy[0], xy[1], el);
    });
    // 사라진 토큰 정리
    Object.keys(UI.tokens).forEach(function (k) {
      var el = UI.tokens[k];
      if (!el._seen) { el.classList.add('gone'); setTimeout(function () { el.remove(); }, 400); delete UI.tokens[k]; }
    });
    // 더그아웃(전략 카드 수) + 스타
    var extra = '';
    ['home', 'away'].forEach(function (side) {
      var t = g.sides[side], slots = B.dugout[side];
      for (var i = 0; i < Math.min(3, t.hand.length); i++) extra += '<div class="dug-card" style="left:' + slots[i][0] + 'px;top:' + slots[i][1] + 'px;--rot:' + (side === 'home' ? 45 : -45) + 'deg">' + (i === 2 && t.hand.length > 3 ? '+' + (t.hand.length - 2) : '🎴') + '</div>';
      for (var s = 0; s < t.stars; s++) {
        var sx = side === 'home' ? 560 - s * 38 : 694 + s * 38;
        extra += '<div class="star-badge" style="left:' + (sx - 15) + 'px;top:232px">⭐</div>';
      }
    });
    $('#ov-score').innerHTML = scoreboardHTML() + extra;
    // 이벤트
    var ev = g.event;
    $('#ov-event').innerHTML = ev && ev.key !== 'CLEAR' ? '<div class="ev"><div class="t">' + ev.icon + ' ' + ev.name + '</div><div class="d">' + ev.desc + '</div></div>' : '';
  };

  function scoreboardHTML() {
    var g = UI.g, S = BC.BOARD.score, h = '';
    var start = Math.max(0, g.inning - 9);
    [['home', S.rowHome], ['away', S.rowAway]].forEach(function (a) {
      var t = g.sides[a[0]], y = a[1];
      h += '<div class="sc-team" style="top:' + y + 'px;background:' + (a[0] === 'home' ? '#d42a2f' : '#2457c9') + '">' + t.def.name + '</div>';
      for (var i = 0; i < 9; i++) {
        var inn = start + i, v = t.innings[inn];
        var now = inn === g.inning - 1 && g.offSide() === a[0] && !g.over;
        if (v !== undefined) h += '<div class="sc-cell' + (now ? ' now' : '') + '" style="left:' + S.cols[i] + 'px;top:' + y + 'px">' + v + '</div>';
      }
      h += '<div class="sc-cell rhe" style="left:' + S.R + 'px;top:' + y + 'px">' + t.R + '</div>';
      h += '<div class="sc-cell rhe" style="left:' + S.H + 'px;top:' + y + 'px">' + t.H + '</div>';
      h += '<div class="sc-cell rhe" style="left:' + S.E + 'px;top:' + y + 'px">' + t.E + '</div>';
    });
    return h;
  }

  // ---------- 패널 ----------
  UI.renderHud = function () {
    var g = UI.g, a = g.sides.away, h = g.sides.home;
    $('#hud-inning').textContent = g.over ? '경기 종료' : g.inning + '회' + (g.half === 'top' ? '초' : '말');
    $$('.hud-outs i').forEach(function (e, i) { e.classList.toggle('on', i < g.outs && !g.over); });
    $('#hud-score').innerHTML = '<span style="color:' + lighten(h.def) + '">' + h.def.name + '</span><span class="s">' + h.R + ' : ' + a.R + '</span><span style="color:' + lighten(a.def) + '">' + a.def.name + '</span>';
  };
  function lighten(d) { return d.key === 'bear' ? '#9fb3e6' : d.color; }

  UI.renderTeambars = function () {
    var g = UI.g, phase = UI.phase || '';
    $('#teambars').innerHTML = ['home', 'away'].map(function (side) {
      var t = g.sides[side], human = UI.human(side), batting = g.offSide() === side && !g.over;
      var canPlay = human && ((phase === 'def' && g.defSide() === side) || (phase === 'off' && g.offSide() === side));
      var showHand = human || UI.mode === 'watch';
      var hand = t.hand.map(function (k, i) {
        if (!showHand) return '<div class="scard hidden"></div>';
        var ok = canPlay && g.cardPlayable(side, k);
        return sCard(k, ok ? 'playable' : '').replace('class="scard', 'data-i="' + i + '" data-side="' + side + '" class="scard');
      }).join('');
      var m = t.mission, mtxt = m ? (showHand ? '🎯 ' + m.name + ': ' + m.desc + ' (' + Math.min(t.missionProg, m.target) + '/' + m.target + ')' : '🎯 비밀 미션') : '';
      return '<div class="tbar' + (batting ? ' batting' : '') + '" style="' + teamStyle(t.def) + '">' +
        '<div class="tbar-top"><img src="' + t.def.logo + '"><span class="tbar-name">' + t.def.name + '</span><span class="tbar-side ' + side + '">' + (side === 'home' ? 'HOME' : 'AWAY') + '</span><span class="tbar-who">' + who(side) + (batting ? ' · 공격' : g.over ? '' : ' · 수비') + '</span>' +
        '<span class="tbar-stars">' + (t.stars ? '⭐×' + t.stars : '') + '</span><span class="tbar-mom">기세 ' + t.momentum + '/' + BC.TRACK_LEN + '</span></div>' +
        '<div class="tbar-mission' + (t.missionDone ? ' done' : '') + '">' + (t.missionDone ? '✅ ' + m.name + ' 성공!' : mtxt) + '</div>' +
        '<div class="tbar-hand">' + (hand || '<span style="font-size:12px;color:#6d84a6;align-self:center">전략 카드 없음</span>') + '</div></div>';
    }).join('');
    $$('#teambars .scard.playable').forEach(function (el) {
      el.onclick = function () {
        var side = el.dataset.side;
        if (UI.g.playCard(side, +el.dataset.i)) { SFX('card'); toast('🃏 ' + BC.STRATEGY_CARDS[el.dataset.key].name + ' 사용!', g.sides[side].def.color); UI.refresh(); }
      };
    });
  };

  UI.renderMatchup = function (mid) {
    var g = UI.g;
    if (g.over) { $('#mu-pitcher').innerHTML = ''; $('#mu-batter').innerHTML = ''; $('#mu-mid').innerHTML = ''; return; }
    var p = g.pitcher(), b = g.batter(), d = g.def(), o = g.off();
    $('#mu-pitcher').innerHTML = '<div class="mu-label">투수 · ' + d.def.name + '</div>' + UI.pitcherCard(p, { live: true, pc: g.pitchCount(d), diceLeft: g.diceLeft(d) });
    $('#mu-batter').innerHTML = '<div class="mu-label">' + (o.order + 1) + '번 타자 · ' + o.def.name + '</div>' + UI.batterCard(b, { vs: p.hand });
    if (mid !== undefined) $('#mu-mid').innerHTML = mid;
    else $('#mu-mid').innerHTML = previewMid();
  };
  function modList(arr) {
    return arr.map(function (m) { return '<div><span class="' + (m.val >= 0 ? 'p' : 'm') + '">' + (m.val >= 0 ? '+' : '') + m.val + '</span> ' + m.label + '</div>'; }).join('');
  }
  function previewMid() {
    var g = UI.g, m = g.modifiers('X', undefined), sb = 0, sp = 0;
    m.bat.forEach(function (x) { sb += x.val; }); m.pit.forEach(function (x) { sp += x.val; });
    var nd = g.onDeck(1), nd2 = g.onDeck(2);
    return '<div class="mu-vs">VS</div>' +
      '<div class="mu-total"><div class="mu-col"><div class="lbl">투구 보정</div><div class="big" style="font-size:30px">' + (sp >= 0 ? '+' : '') + sp + '</div><div class="mods">' + modList(m.pit) + '</div></div>' +
      '<div class="mu-col"><div class="lbl">타격 보정</div><div class="big" style="font-size:30px">' + (sb >= 0 ? '+' : '') + sb + '</div><div class="mods">' + modList(m.bat) + '</div></div></div>' +
      '<div class="diffline">노림수 적중 시 타자 +' + (g.off().def.ability.key === 'CATEYE' ? 3 : 2) + (g.def().catcher.trait === 'LEAD' ? ' (볼 배합 −1)' : '') + '</div>' +
      '<div class="diffline">대기: ' + esc(nd.name) + ' · ' + esc(nd2.name) + '</div>';
  }

  UI.renderLog = function () {
    var g = UI.g, el = $('#log');
    el.innerHTML = g.log.slice(-80).map(function (l) { return '<div class="' + l.cls + '">' + esc(l.text) + '</div>'; }).join('');
    el.scrollTop = el.scrollHeight;
  };

  UI.refresh = function (mid) {
    UI.renderHud(); UI.renderTeambars(); UI.renderBoard(); UI.renderMatchup(mid); UI.renderLog();
    if (UI.redrawAction) UI.redrawAction();
  };

  // ---------- 알림 ----------
  function toast(text, color) {
    var el = document.createElement('div'); el.className = 'toast'; el.textContent = text;
    if (color) el.style.setProperty('--tc', color);
    $('#toast-wrap').appendChild(el);
    setTimeout(function () { el.classList.add('out'); }, 1900);
    setTimeout(function () { el.remove(); }, 2300);
  }
  function banner(text, color, small) {
    var el = $('#banner');
    el.innerHTML = '<div class="bn' + (small ? ' sm' : '') + '" style="--tc:' + (color || '#c8161b') + '">' + text + '</div>';
    clearTimeout(UI._bt); UI._bt = setTimeout(function () { el.innerHTML = ''; }, 1500);
  }
  function toastNewLogs(from) {
    var g = UI.g;
    g.log.slice(from).forEach(function (l) { if (l.cls !== 'half' && l.cls !== 'event') toast(l.text, null); });
  }

  // ---------- 액션 패널 ----------
  function setAction(html, bind) {
    UI.redrawAction = function () { $('#action').innerHTML = typeof html === 'function' ? html() : html; if (bind) bind(); };
    UI.redrawAction();
  }
  function waitButtons(htmlFn, handlers) {
    return new Promise(function (resolve) {
      setAction(htmlFn, function () {
        $$('#action [data-a]').forEach(function (b) {
          b.onclick = function () {
            if (b.disabled) return;
            SFX('click');
            var r = handlers[b.dataset.a] ? handlers[b.dataset.a](b) : b.dataset.a;
            if (r !== undefined && r !== null) resolve(r);
          };
        });
      });
    });
  }

  function defTacticsUI() {
    var g = UI.g; UI.phase = 'def'; UI.renderTeambars();
    var side = g.defSide(), t = g.sides[side];
    return waitButtons(function () {
      var pen = g.bullpen(t).length, st = g.fatigueStage(t), dl = g.diceLeft(t);
      return '<div class="act-title" style="' + teamStyle(t.def) + '">🛡️ 수비 작전 <span class="who">' + t.def.name + '</span></div>' +
        '<div class="act-sub">투수 ' + esc(g.pitcher().name) + ' · 투구수 ' + g.pitchCount(t) + '구 · 피로 ' + st + '단계' + (st >= 2 ? ' — <b style="color:#ff9a9a">지쳐 가고 있어요!</b>' : '') + ' · 초록 테두리 카드를 눌러 사용</div>' +
        '<div class="act-btns">' +
        '<button class="btn" data-a="change"' + (pen ? '' : ' disabled') + '>🔄 투수 교체 (' + pen + ')</button>' +
        '<button class="btn' + (g.pa.def.trait ? ' on' : '') + '" data-a="trait"' + (dl > 0 || g.pa.def.trait ? '' : ' disabled') + '>★ 특성 주사위 ' + (g.pa.def.trait ? '사용함' : '쓰기') + ' (' + dl + ')</button>' +
        '<button class="btn' + (g.pa.def.star ? ' on' : '') + '" data-a="star"' + (t.stars > 0 && !g.pa.def.star ? '' : ' disabled') + '>⭐ 스타 파워 +3</button>' +
        '<button class="btn" data-a="ibb">🙅 고의4구</button>' +
        '<span class="grow"></span><button class="btn primary big" data-a="go">투구 준비 ▶</button></div>';
    }, {
      change: function () { pickPitcherModal(side); return null; },
      trait: function () { g.toggleTraitDie(!g.pa.def.trait); UI.refresh(); return null; },
      star: function () { if (g.useStar(side)) { SFX('star'); UI.refresh(); } return null; },
      ibb: function () { return 'ibb'; },
      go: function () { return 'go'; }
    });
  }

  function offTacticsUI() {
    var g = UI.g; UI.phase = 'off'; UI.renderTeambars();
    var side = g.offSide(), t = g.sides[side];
    return waitButtons(function () {
      var so = g.stealOdds();
      return '<div class="act-title" style="' + teamStyle(t.def) + '">⚔️ 공격 작전 <span class="who">' + t.def.name + '</span></div>' +
        '<div class="act-sub">' + g.outs + '아웃 · 주자 ' + (g.runnersOn() ? ['1루', '2루', '3루'].filter(function (x, i) { return g.bases[i]; }).join(', ') : '없음') + ' · 초록 테두리 카드를 눌러 사용</div>' +
        '<div class="act-btns">' +
        '<button class="btn" data-a="steal"' + (so ? '' : ' disabled') + '>🏃 도루' + (so ? '<span class="odds">' + (so.from === 2 ? '3루' : '2루') + ' · 성공률 ' + so.pct + '%</span>' : '') + '</button>' +
        '<button class="btn" data-a="bunt"' + (g.canBunt() ? '' : ' disabled') + '>🎌 번트' + (g.canBunt() ? '<span class="odds">' + (g.batter().trait === 'BUNT' ? '100%' : '67%') + '</span>' : '') + '</button>' +
        '<button class="btn" data-a="pinch"' + (t.bench.length ? '' : ' disabled') + '>🔁 대타 (' + t.bench.length + ')</button>' +
        '<button class="btn' + (g.pa.off.star ? ' on' : '') + '" data-a="star"' + (t.stars > 0 && !g.pa.off.star ? '' : ' disabled') + '>⭐ 스타 파워 +3</button>' +
        '<span class="grow"></span><button class="btn primary big" data-a="go">타석으로 ▶</button></div>';
    }, {
      steal: function () {
        var r = g.steal(); if (!r) return null;
        SFX(r.ok ? 'run' : 'out');
        banner(r.ok ? '도루 성공!' : '도루 실패', r.ok ? '#1a9d55' : '#c8161b', true);
        UI.refresh();
        if (r.ok) r.events.forEach(evToast);
        return r.halfOver ? 'halfover' : null;
      },
      bunt: function () { return 'bunt'; },
      pinch: function () { pickPinchModal(side); return null; },
      star: function () { if (g.useStar(side)) { SFX('star'); UI.refresh(); } return null; },
      go: function () { return 'go'; }
    });
  }

  function chooseUI(kind) {
    var g = UI.g; UI.phase = kind;
    var side = kind === 'pitch' ? g.defSide() : g.offSide(), t = g.sides[side];
    UI.renderTeambars();
    var p = g.pitcher();
    return waitButtons(function () {
      if (kind === 'pitch') {
        return '<div class="act-title" style="' + teamStyle(t.def) + '">⚾ 구종 선택 <span class="who">' + t.def.name + ' 투수</span></div>' +
          '<div class="act-sub">타자가 노리는 공을 피하세요! ' + (p.trait === 'FIRE' ? '🔥 강속구 투수: 직구 +1' : p.trait === 'BREAK' ? '🌀 마구 투수: 변화구 +1' : '') + '</div>' +
          '<div class="pick-btns"><button class="btn red" data-a="FB">🔥 직구<small>빠르고 묵직하게</small></button><button class="btn blue" data-a="BR">🌀 변화구<small>휘어지고 떨어지게</small></button></div>';
      }
      return '<div class="act-title" style="' + teamStyle(t.def) + '">🎯 노림수 선택 <span class="who">' + t.def.name + ' 타자</span></div>' +
        '<div class="act-sub">투수의 공을 맞히면 타자 +' + (t.def.ability.key === 'CATEYE' ? 3 : 2) + (g.pa.off.card === 'READ' ? ' — 🔍 노림수 간파 사용 중: 무조건 적중!' : '') + (p.trait === 'FIRE' ? ' · 상대는 강속구 투수' : p.trait === 'BREAK' ? ' · 상대는 변화구 투수' : '') + '</div>' +
        '<div class="pick-btns"><button class="btn red" data-a="FB">🔥 직구 노림<small>빠른 공에 타이밍</small></button><button class="btn blue" data-a="BR">🌀 변화구 노림<small>끝까지 보고 친다</small></button></div>';
    }, {});
  }

  function coverFor(side, msg) {
    var t = UI.g.sides[side].def;
    return new Promise(function (resolve) {
      var c = $('#cover');
      c.innerHTML = '<img src="' + t.logo + '"><div class="cv-team" style="color:' + lighten(t) + '">' + t.name + ' 차례</div><div class="cv-msg">' + msg + '</div><button class="btn primary big">준비 완료</button>';
      c.classList.add('show');
      $('button', c).onclick = function () { SFX('click'); c.classList.remove('show'); resolve(); };
    });
  }

  function continueUI(label) {
    if (UI.mode === 'watch') return sleep(1500);
    return waitButtons(function () {
      return '<div class="act-btns" style="justify-content:flex-end;margin-top:auto"><button class="btn primary big" data-a="next">' + (label || '다음 타자 ▶') + '</button></div>';
    }, {});
  }

  // ---------- 모달 ----------
  function modal(html, bind) {
    var m = $('#modal'); m.innerHTML = '<div class="mdl">' + html + '</div>'; m.classList.add('show');
    if (bind) bind(m);
  }
  function closeModal() { $('#modal').classList.remove('show'); $('#modal').innerHTML = ''; }
  function pickPitcherModal(side) {
    var g = UI.g, t = g.sides[side], pen = g.bullpen(t);
    modal('<h3>🔄 투수 교체 — 불펜에서 고르세요 (현재 ' + esc(t.pitcher.name) + ', ' + g.pitchCount(t) + '구)</h3><div class="mdl-cards">' + pen.map(function (p) { return UI.pitcherCard(p, { live: true, pc: 0 }); }).join('') + '</div><div class="mdl-foot"><button class="btn" data-x>취소</button></div>', function (m) {
      $$('.pcard', m).forEach(function (el) { el.onclick = function () { g.changePitcher(side, el.dataset.id); SFX('whistle'); closeModal(); UI.refresh(); }; });
      $('[data-x]', m).onclick = closeModal;
    });
  }
  function pickPinchModal(side) {
    var g = UI.g, t = g.sides[side];
    modal('<h3>🔁 대타 — ' + esc(g.batter().name) + ' 대신 나갈 타자 (교체된 타자는 다시 못 나옵니다)</h3><div class="mdl-cards">' + t.bench.map(function (b) { return UI.batterCard(b, { vs: g.pitcher().hand }); }).join('') + '</div><div class="mdl-foot"><button class="btn" data-x>취소</button></div>', function (m) {
      $$('.pcard', m).forEach(function (el) { el.onclick = function () { g.pinchHit(el.dataset.id); SFX('click'); closeModal(); UI.refresh(); }; });
      $('[data-x]', m).onclick = closeModal;
    });
  }

  // ---------- 주사위 연출 ----------
  var PIPS = { 1: [4], 2: [0, 8], 3: [0, 4, 8], 4: [0, 2, 6, 8], 5: [0, 2, 4, 6, 8], 6: [0, 2, 3, 5, 6, 8] };
  function dieHTML(v, cls, color) {
    var h = '<div class="die ' + (cls || '') + '"' + (color ? ' style="--tc:' + color + '"' : '') + '>';
    for (var i = 0; i < 9; i++) h += '<span class="pip' + (PIPS[v].indexOf(i) >= 0 ? ' on' : '') + '"></span>';
    return h + '</div>';
  }
  function diceRow(arr, top, color) {
    var used = top.slice();
    return arr.map(function (v) { var k = used.indexOf(v); var drop = k < 0; if (!drop) used.splice(k, 1); return dieHTML(v, 'team' + (drop ? ' drop' : ''), color); }).join('');
  }
  async function showRoll(r, token) {
    var g = UI.g, pc = BC.TEAMS[r.pitcher.team].color, bc = BC.TEAMS[r.batter.team].color;
    var chips = '<div class="chips"><span class="choice-chip">투수: ' + (r.pitchType === 'FB' ? '🔥 직구' : '🌀 변화구') + '</span><span class="choice-chip' + (r.read ? ' hit' : '') + '">타자: ' + (r.readType === 'FB' ? '🔥 직구' : '🌀 변화구') + ' 노림' + (r.read ? ' ✔' : '') + '</span></div>';
    UI.setActionText('<div class="act-title">🎲 주사위 대결!</div>');
    var dS = g.def();
    $('#mu-pitcher').innerHTML = '<div class="mu-label">투수 · ' + dS.def.name + '</div>' + UI.pitcherCard(r.pitcher, { live: true, pc: g.pitchCount(dS, r.pitcher), diceLeft: g.diceLeft(dS, r.pitcher) });
    $('#mu-batter').innerHTML = '<div class="mu-label">타자 · ' + BC.TEAMS[r.batter.team].name + '</div>' + UI.batterCard(r.batter, { vs: r.pitcher.hand });
    // 굴리는 중
    SFX('dice');
    for (var f = 0; f < 9; f++) {
      if (token !== UI.runToken) return;
      var rb = r.bDice.map(function () { return 1 + Math.floor(Math.random() * 6); }), rp = r.pDice.map(function () { return 1 + Math.floor(Math.random() * 6); });
      $('#mu-mid').innerHTML = (chips +'<div class="mu-total"><div class="mu-col"><div class="lbl">투수</div><div class="dice-row">' + rp.map(function (v) { return dieHTML(v, 'team rolling', pc); }).join('') + '</div></div><div class="mu-col"><div class="lbl">타자</div><div class="dice-row">' + rb.map(function (v) { return dieHTML(v, 'team rolling', bc); }).join('') + '</div></div></div>');
      await sleep(85);
    }
    var sP = r.mods.pit.reduce(function (s, m) { return s + m.val; }, 0), sB = r.mods.bat.reduce(function (s, m) { return s + m.val; }, 0);
    var good = r.hit || r.res === 'BB', cls = r.res === 'HR' ? 'hr' : good ? 'good' : 'out';
    var mid = chips +
      '<div class="mu-total"><div class="mu-col"><div class="lbl">투수 합계</div><div class="dice-row">' + diceRow(r.pDice, r.pTop, pc) + '</div><div class="big">' + r.P + '</div><div class="mods">' + r.pTop.join('+') + ' 주사위<br>' + modList(r.mods.pit) + '</div></div>' +
      '<div class="mu-col"><div class="lbl">타자 합계</div><div class="dice-row">' + diceRow(r.bDice, r.bTop, bc) + '</div><div class="big">' + r.B + '</div><div class="mods">' + r.bTop.join('+') + ' 주사위<br>' + modList(r.mods.bat) + '</div></div></div>' +
      '<div class="diffline">차이 ' + (r.d >= 0 ? '+' : '') + r.d + '</div>' +
      '<div class="result-big ' + cls + '">' + r.label + (r.scored.length ? '<br><span style="font-size:22px">' + r.scored.length + '점 득점!</span>' : '') + '</div>' +
      (r.notes.length ? '<div class="notes">' + r.notes.map(esc).join('<br>') + '</div>' : '');
    // 이전 타석 기준으로 매치업 카드 유지
    UI.renderHud(); UI.renderTeambars();
    $('#mu-mid').innerHTML = mid;
    var from = {};
    r.before.forEach(function (x, i) { if (x) from[x.id] = i + 1; });
    UI.renderBoard({ scored: r.scored, from: from });
    UI.renderLog();
    var sfx = { HR: 'hr', H3: 'hit', H2: 'hit', H1: 'hit', BB: 'walk', K: 'k' }[r.res] || 'out';
    SFX(sfx);
    if (r.scored.length) setTimeout(function () { SFX('run'); }, 500);
    var bnText = { HR: '홈런!!', H3: '3루타!', H2: '2루타!', K: '삼진!', DP: '병살!' }[r.name === 'DP' ? 'DP' : r.res];
    if (g.over && g.walkoff) banner('끝내기!!', bc);
    else if (bnText) banner(bnText, r.res === 'K' || r.name === 'DP' ? pc : bc, r.res !== 'HR');
    if (r.res === 'HR') SFX('cheer');
    r.events.forEach(evToast);
  }
  function evToast(e) {
    var t = UI.g.sides[e.side].def;
    if (e.type === 'star') { SFX('star'); toast('⭐ ' + t.name + ' 스타 파워 충전!', t.color); }
    if (e.type === 'trackCard' && e.card) toast('⚾ ' + t.name + ' 기세 공 칸! 전략 카드 획득', t.color);
    if (e.type === 'trackX') toast('✕ ' + t.name + ' 실책! 카드 1장 잃음', t.color);
    if (e.type === 'mission') { SFX('star'); toast('🎯 ' + t.name + ' 미션 성공!', t.color); }
  }
  UI.setActionText = function (html) { UI.redrawAction = null; $('#action').innerHTML = html; };

  async function showSimple(res, title) {
    var from = {};
    (res.before || []).forEach(function (x, i) { if (x) from[x.id] = i + 1; });
    var scored = (res.events || []).filter(function (e) { return e.type === 'run'; }).map(function (e) { return e.runner; });
    UI.renderHud(); UI.renderTeambars(); UI.renderBoard({ scored: scored, from: from }); UI.renderLog();
    UI.renderMatchup('<div class="result-big good" style="font-size:30px">' + title + '</div>');
  }

  async function halfTransition() {
    var g = UI.g, off = g.off();
    UI.refresh();
    SFX('whistle');
    banner(g.inning + '회' + (g.half === 'top' ? '초' : '말'), off.def.color, true);
    if (g.half === 'top' && g.event) setTimeout(function () { toast(g.event.icon + ' 이닝 이벤트: ' + g.event.name + ' — ' + g.event.desc, '#ffc531'); }, 700);
    await sleep(UI.mode === 'watch' ? 1400 : 1200);
  }

  // ---------- 경기 진행 ----------
  async function gameLoop(token) {
    var g = UI.g;
    UI.refresh();
    await halfTransition();
    while (!g.over && token === UI.runToken) {
      await playPA(token);
    }
    if (token !== UI.runToken) return;
    UI.phase = ''; UI.refresh('');
    await sleep(900);
    showResult();
  }

  async function afterPA(token) {
    var g = UI.g;
    UI.phase = ''; UI.renderTeambars();
    if (g.over) { await continueUI('경기 결과 보기 ▶'); return; }
    if (g.outs >= 3) { await continueUI('공수 교대 ▶'); }
    else await continueUI();
    if (token !== UI.runToken) return;
    var p = g.proceed();
    if (p.type === 'half') await halfTransition();
    else UI.refresh();
  }

  async function cpuStep(fn, label) {
    var g = UI.g, n = g.log.length;
    if (label) UI.setActionText('<div class="act-title">⏳ ' + label + '</div>');
    await sleep(UI.mode === 'watch' ? 500 : 350);
    var r = fn();
    toastNewLogs(n);
    UI.refresh();
    return r;
  }

  async function playPA(token) {
    var g = UI.g, ds = g.defSide(), os = g.offSide();
    UI.refresh();
    // 1) 수비 작전
    var dres;
    if (UI.human(ds)) dres = await defTacticsUI();
    else { var d = await cpuStep(function () { return BC.AI.defense(g); }, g.def().def.name + ' 수비 작전 중...'); dres = d.ibb ? 'ibb' : 'go'; }
    if (token !== UI.runToken) return;
    if (dres === 'ibb') {
      var ir = g.intentionalWalk(); SFX('walk');
      await showSimple(ir, '고의4구');
      return afterPA(token);
    }
    // 2) 공격 작전
    var ores;
    if (UI.human(os)) ores = await offTacticsUI();
    else {
      var o = await cpuStep(function () { return BC.AI.offense(g); }, g.off().def.name + ' 공격 작전 중...');
      ores = 'go';
      if (o.steal) { SFX(o.steal.ok ? 'run' : 'out'); banner(o.steal.ok ? '도루 성공!' : '도루 실패', o.steal.ok ? '#1a9d55' : '#c8161b', true); o.steal.events.forEach(evToast); await sleep(900); if (o.steal.halfOver) ores = 'halfover'; }
      if (o.bunt) ores = 'bunt';
    }
    if (token !== UI.runToken) return;
    if (ores === 'halfover') return afterPA(token);
    if (ores === 'bunt') {
      var br = g.bunt(); SFX(br.ok ? 'hit' : 'out');
      await showSimple(br, br.ok ? '희생 번트 성공' : '번트 실패');
      return afterPA(token);
    }
    // 3) 구종 / 노림수
    UI.phase = ''; UI.renderTeambars();
    var both = UI.human(ds) && UI.human(os);
    var pitch, read;
    if (UI.human(ds)) { if (both) await coverFor(ds, '공격팀은 화면을 보지 마세요!<br>투수가 구종을 고릅니다.'); pitch = await chooseUI('pitch'); }
    else pitch = BC.AI.pitch(g);
    if (UI.human(os)) { if (both) await coverFor(os, '수비팀은 화면을 보지 마세요!<br>타자가 노림수를 고릅니다.'); read = await chooseUI('read'); }
    else { if (UI.mode !== 'watch') { UI.setActionText('<div class="act-title">🤔 상대 타자가 노림수를 고르는 중...</div>'); await sleep(450); } read = BC.AI.read(g); }
    if (token !== UI.runToken) return;
    // 4) 주사위
    var r = g.resolve(pitch, read);
    await showRoll(r, token);
    if (token !== UI.runToken) return;
    await afterPA(token);
  }

  function showResult() {
    var g = UI.g, a = g.sides.away, h = g.sides.home, w = g.winner ? g.sides[g.winner] : null;
    var title = !w ? '무승부' : UI.mode === 'cpu' ? (g.winner === UI.mySide ? '승리!' : '패배...') : w.def.name + ' 승리!';
    if (w) SFX('cheer');
    var n = Math.max(g.cfg.innings, a.innings.length, h.innings.length), head = '<tr><th></th>', ra = '<tr><th>' + a.def.name + '</th>', rh = '<tr><th>' + h.def.name + '</th>';
    for (var i = 0; i < n; i++) { head += '<th>' + (i + 1) + '</th>'; ra += '<td>' + (a.innings[i] !== undefined ? a.innings[i] : '-') + '</td>'; rh += '<td>' + (h.innings[i] !== undefined ? h.innings[i] : (i < n ? 'X' : '-')) + '</td>'; }
    head += '<th>R</th><th>H</th><th>E</th><th>HR</th><th>K</th></tr>';
    ra += '<td><b>' + a.R + '</b></td><td>' + a.H + '</td><td>' + a.E + '</td><td>' + a.stats.HR + '</td><td>' + a.stats.K + '</td></tr>';
    rh += '<td><b>' + h.R + '</b></td><td>' + h.H + '</td><td>' + h.E + '</td><td>' + h.stats.HR + '</td><td>' + h.stats.K + '</td></tr>';
    modal('<div class="mdl-result" style="display:flex;flex-direction:column;gap:16px">' +
      '<div class="res-title" style="color:' + (w ? lighten(w.def) : '#fff') + '">' + title + '</div>' +
      '<div class="res-score"><img src="' + h.def.logo + '">' + h.def.name + ' <span style="color:#ffc531">' + h.R + ' : ' + a.R + '</span> ' + a.def.name + '<img src="' + a.def.logo + '"></div>' +
      '<table class="res-line">' + head + ra + rh + '</table>' +
      '<div style="color:#a9bbd3">미션 — ' + a.def.name + ': ' + (a.missionDone ? '✅ ' : '❌ ') + a.mission.name + ' · ' + h.def.name + ': ' + (h.missionDone ? '✅ ' : '❌ ') + h.mission.name + '</div>' +
      '<div class="mdl-foot" style="justify-content:center"><button class="btn big primary" data-again>다시 하기</button><button class="btn big" data-title>처음으로</button></div></div>', function (m) {
      $('[data-again]', m).onclick = function () { closeModal(); prepSetup(); startGame(); };
      $('[data-title]', m).onclick = function () { closeModal(); UI.runToken++; show('scr-title'); };
    });
  }

  // ---------- 규칙 ----------
  function openRules(i) {
    var r = $('#rules'); i = i || 0;
    r.innerHTML = '<div class="rules-box"><div class="rules-nav">' + BC.RULES.map(function (s, k) { return '<button data-i="' + k + '"' + (k === i ? ' class="on"' : '') + '>' + s.t + '</button>'; }).join('') + '<button class="btn primary rn-close" data-close>닫기</button></div><div class="rules-body">' + BC.RULES[i].h + '</div></div>';
    r.classList.add('show');
    $$('.rules-nav [data-i]', r).forEach(function (b) { b.onclick = function () { openRules(+b.dataset.i); }; });
    $('[data-close]', r).onclick = function () { r.classList.remove('show'); };
  }

  function openMenu() {
    modal('<h3>메뉴</h3><div style="display:flex;flex-direction:column;gap:10px;width:360px">' +
      '<button class="btn big primary" data-c>계속하기</button><button class="btn big" data-s>' + (BC.Sound.isOn() ? '효과음 끄기' : '효과음 켜기') + '</button><button class="btn big red" data-q>경기 포기하고 처음으로</button></div>', function (m) {
      $('[data-c]', m).onclick = closeModal;
      $('[data-s]', m).onclick = function () { BC.Sound.toggle(); closeModal(); };
      $('[data-q]', m).onclick = function () { closeModal(); UI.runToken++; show('scr-title'); };
    });
  }

  // ---------- 버튼 연결 ----------
  document.addEventListener('click', function (e) {
    var b = e.target.closest('[data-act]'); if (!b) return;
    var a = b.dataset.act; SFX('click');
    if (a === 'goto-setup') { show('scr-setup'); renderSetup(); }
    if (a === 'goto-title') show('scr-title');
    if (a === 'open-rules') openRules(0);
    if (a === 'open-menu') openMenu();
    if (a === 'toggle-sound') { BC.Sound.toggle(); initTitle(); }
    if (a === 'goto-lineup') {
      prepSetup();
      var hs = humanSides();
      if (!hs.length) { startGame(); return; }
      UI.editSide = hs[hs.length - 1]; UI.luPick = null; show('scr-lineup'); renderLineup();
    }
    if (a === 'lineup-next') startGame();
  });
  document.addEventListener('keydown', function (e) {
    if (e.key === 'Escape') { $('#rules').classList.remove('show'); }
  });

  segInit('seg-mode', function (v) { UI.mode = v; });
  segInit('seg-inn', function (v) { UI.innings = +v; });
  segInit('seg-side', function (v) { UI.mySide = v; });
  initTitle(); fit();

  // 개발/테스트용: ?dev=setup|lineup|game|watch&inn=3&away=bird&home=dog
  (function () {
    var q = new URLSearchParams(location.search), dev = q.get('dev');
    if (!dev) return;
    if (q.get('inn')) UI.innings = +q.get('inn');
    if (q.get('away')) UI.picks.away = q.get('away');
    if (q.get('home')) UI.picks.home = q.get('home');
    if (q.get('side')) UI.mySide = q.get('side');
    if (dev === 'setup') { show('scr-setup'); renderSetup(); }
    if (dev === 'lineup') { prepSetup(); UI.editSide = UI.mySide; show('scr-lineup'); renderLineup(); }
    if (dev === 'game' || dev === 'watch') { UI.mode = dev === 'watch' ? 'watch' : 'cpu'; prepSetup(); startGame(); }
    if (dev === 'rules') openRules(+(q.get('p') || 0));
  })();
})(window.BC = window.BC || {});
