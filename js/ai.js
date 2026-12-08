/* 베이스볼 클래식 - 컴퓨터 상대 */
(function (BC) {
  'use strict';
  var AI = BC.AI = {};

  function cardIdx(t, key) { return t.hand.indexOf(key); }
  function tryCard(g, side, key) { var i = cardIdx(g.sides[side], key); if (i >= 0 && g.cardPlayable(side, key)) return g.playCard(side, i); return false; }

  // 수비 작전: 투수 교체, 고의4구, 카드, 특성 주사위, 스타
  AI.defense = function (g, rng) {
    rng = rng || Math.random;
    var side = g.defSide(), t = g.sides[side], acts = [];
    var st = g.fatigueStage(t), pen = g.bullpen(t);
    var close = Math.abs(g.scoreDiff(side)) <= 2;
    if (pen.length && (st >= 4 || (st >= 3 && rng() < 0.7) || (st >= 2 && g.isLate() && close && rng() < 0.5))) {
      pen.sort(function (a, b) { return b.grade - a.grade; });
      // 마무리는 아껴두되 막판에는 투입
      var pick = g.isLate() ? pen[0] : pen[pen.length > 1 ? 1 : 0];
      g.changePitcher(side, pick.id); acts.push('change');
    } else if (st >= 2 && tryCard(g, side, 'VISIT')) acts.push('visit');

    var b = g.batter(), danger = g.risp() || b.grade >= 6 || (b.trait === 'POWER');
    // 고의4구: 1루 비어 있고 2아웃, 득점권, 강타자 → 다음 타자가 약할 때
    if (!g.bases[0] && g.outs === 2 && g.risp() && b.grade >= 6 && g.onDeck().grade <= 4 && rng() < 0.6) {
      return { ibb: true, acts: acts };
    }
    if (danger) {
      if (!tryCard(g, side, 'POWERP')) if (!tryCard(g, side, 'SHIFT')) if (!tryCard(g, side, 'MIND')) tryCard(g, side, 'FOCUS');
      if (g.diceLeft(t) > 0 && (g.risp() || rng() < 0.3)) g.toggleTraitDie(true);
      if (t.stars > 0 && g.risp() && (g.isLate() || t.stars >= 2)) g.useStar(side);
    } else if (rng() < 0.15) {
      tryCard(g, side, 'SHIFT');
    }
    return { ibb: false, acts: acts };
  };

  // 공격 작전: 대타, 도루, 번트, 카드, 스타
  AI.offense = function (g, rng) {
    rng = rng || Math.random;
    var side = g.offSide(), t = g.sides[side], b = g.batter();
    var late = g.isLate(), diff = g.scoreDiff(side);
    // 대타
    if (late && g.risp() && b.grade <= 3 && t.bench.length) {
      var best = t.bench.slice().sort(function (x, y) { return y.grade - x.grade; })[0];
      if (best.grade >= 5) { g.pinchHit(best.id); b = g.batter(); }
    }
    // 도루
    var so = g.stealOdds();
    if (so && g.outs < 2 && so.pct >= 67 && rng() < 0.6) {
      var r = g.steal();
      if (r) return { steal: r };
    }
    // 번트
    if (g.canBunt() && g.outs === 0 && !g.bases[2] && (b.trait === 'BUNT' || (b.grade <= 3 && late && Math.abs(diff) <= 1)) && rng() < 0.7) {
      return { bunt: true };
    }
    // 카드
    if (g.risp() || b.grade >= 6) {
      if (!tryCard(g, side, 'CHEER')) if (!tryCard(g, side, 'READ')) tryCard(g, side, 'FOCUS');
      if (t.stars > 0 && (late || t.stars >= 2)) g.useStar(side);
    } else if (g.bases[0] && !g.bases[1] && g.outs < 2 && (b.trait === 'CONTACT' || b.trait === 'SPEED') && rng() < 0.5) {
      tryCard(g, side, 'HITRUN');
    } else if (t.hand.length >= 4) {
      // 손이 가득 차면 하나 쓰기
      if (!tryCard(g, side, 'CHEER')) tryCard(g, side, 'FOCUS');
    }
    return {};
  };

  AI.pitch = function (g, rng) {
    rng = rng || Math.random;
    var p = g.pitcher(), fb = 0.5;
    if (p.trait === 'FIRE') fb = 0.62; if (p.trait === 'BREAK') fb = 0.38;
    return rng() < fb ? 'FB' : 'BR';
  };
  AI.read = function (g, rng) {
    rng = rng || Math.random;
    var p = g.pitcher(), fb = 0.5;
    if (p.trait === 'FIRE') fb = 0.58; if (p.trait === 'BREAK') fb = 0.42;
    return rng() < fb ? 'FB' : 'BR';
  };

  // 전체 경기 자동 시뮬레이션 (밸런스 확인용)
  AI.simulate = function (awayKey, homeKey, innings, rng) {
    rng = rng || Math.random;
    var g = new BC.Game({ innings: innings || 9 }, awayKey, homeKey, null, rng);
    var guard = 0;
    while (!g.over && guard++ < 2000) {
      var d = AI.defense(g, rng);
      if (d.ibb) { g.intentionalWalk(); g.proceed(); continue; }
      var o = AI.offense(g, rng);
      if (o.steal && o.steal.halfOver) { g.proceed(); continue; }
      if (o.bunt) { g.bunt(); g.proceed(); continue; }
      g.resolve(AI.pitch(g, rng), AI.read(g, rng));
      g.proceed();
    }
    return g;
  };
})(window.BC = window.BC || {});
