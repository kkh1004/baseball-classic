/* 베이스볼 클래식 - 효과음 (외부 파일 없이 WebAudio로 합성) */
(function (BC) {
  'use strict';
  var ctx = null, on = true;
  try { on = localStorage.getItem('bc-sound') !== 'off'; } catch (e) {}
  function ac() { if (!ctx) { try { ctx = new (window.AudioContext || window.webkitAudioContext)(); } catch (e) { return null; } } if (ctx.state === 'suspended') ctx.resume(); return ctx; }
  function noise(dur, freq, q, gain, delay) {
    var c = ac(); if (!c) return;
    var t = c.currentTime + (delay || 0), len = Math.floor(c.sampleRate * dur), buf = c.createBuffer(1, len, c.sampleRate), d = buf.getChannelData(0);
    for (var i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 2);
    var src = c.createBufferSource(); src.buffer = buf;
    var f = c.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = freq; f.Q.value = q;
    var g = c.createGain(); g.gain.value = gain;
    src.connect(f); f.connect(g); g.connect(c.destination); src.start(t);
  }
  function tone(freq, dur, type, gain, delay, slide) {
    var c = ac(); if (!c) return;
    var t = c.currentTime + (delay || 0), o = c.createOscillator(), g = c.createGain();
    o.type = type || 'sine'; o.frequency.setValueAtTime(freq, t);
    if (slide) o.frequency.exponentialRampToValueAtTime(slide, t + dur);
    g.gain.setValueAtTime(gain || .15, t); g.gain.exponentialRampToValueAtTime(.001, t + dur);
    o.connect(g); g.connect(c.destination); o.start(t); o.stop(t + dur);
  }
  BC.Sound = {
    isOn: function () { return on; },
    toggle: function () { on = !on; try { localStorage.setItem('bc-sound', on ? 'on' : 'off'); } catch (e) {} return on; },
    play: function (name) {
      if (!on) return;
      switch (name) {
        case 'click': tone(660, .06, 'square', .05); break;
        case 'dice': for (var i = 0; i < 6; i++) noise(.05, 2500 + Math.random() * 2000, 3, .35, i * .07); break;
        case 'hit': noise(.12, 1800, 1.2, 1.2); tone(180, .15, 'triangle', .25); break;
        case 'hr': noise(.12, 1800, 1.2, 1.2); for (var j = 0; j < 4; j++) tone(523 * Math.pow(1.26, j), .25, 'square', .07, .15 + j * .1); noise(1.6, 900, .4, .5, .2); break;
        case 'out': tone(300, .25, 'sawtooth', .08, 0, 120); break;
        case 'k': tone(900, .08, 'square', .08); tone(600, .3, 'square', .07, .09, 200); break;
        case 'walk': tone(520, .12, 'sine', .12); tone(660, .15, 'sine', .12, .1); break;
        case 'run': tone(784, .1, 'square', .07); tone(1046, .2, 'square', .07, .1); break;
        case 'star': for (var k = 0; k < 5; k++) tone(880 + k * 220, .15, 'sine', .08, k * .06); break;
        case 'card': tone(1200, .05, 'sine', .08); tone(1500, .08, 'sine', .06, .05); break;
        case 'whistle': tone(1400, .5, 'sine', .08, 0, 1700); break;
        case 'cheer': noise(1.4, 1000, .5, .6); break;
      }
    }
  };
})(window.BC = window.BC || {});
