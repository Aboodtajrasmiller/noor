(function (window) {
  'use strict';

  var NoorApp = (window.NoorApp = window.NoorApp || {});

  // Dreamy D Nahawand / warm Arabic-pentatonic palette (Hz)
  // Warm, nocturnal, deeply romantic and never harsh
  var PAD_CHORDS = [
    [146.83, 220.0, 261.63, 329.63],  // Dm9   (D3, A3, C4, E4)
    [116.54, 174.61, 220.0, 293.66],  // Bbmaj7(Bb2, F3, A3, D4)
    [130.81, 196.0, 246.94, 293.66],  // C6/9  (C3, G3, B3/D4 — gentle lift)
    [110.0, 164.81, 220.0, 261.63]    // Am7   (A2, E3, A3, C4)
  ];

  // Delicate harp / qanun melodic scale (D Nahawand / pentatonic shimmer)
  var HARP_SCALE = [
    293.66, // D4
    329.63, // E4
    349.23, // F4
    392.00, // G4
    440.00, // A4
    466.16, // Bb4 (soulful Arabic inflection)
    523.25, // C5
    587.33, // D5
    659.25, // E5
    698.46, // F5
    880.00  // A5
  ];

  // Crystalline golden chime frequencies (upper warm register)
  var CHIME_SCALE = [
    587.33,  // D5
    659.25,  // E5
    698.46,  // F5
    783.99,  // G5
    880.00,  // A5
    932.33,  // Bb5
    1046.50, // C6
    1174.66, // D6
    1318.51, // E6
    1396.91  // F6
  ];

  var ctx = null;
  var masterGain = null;
  var dryBus = null;
  var echoInput = null;
  var padFilter = null;
  var padGain = null;
  var padOscillators = [];
  var lfoOsc = null;

  var playing = false;
  var chordIndex = 0;
  var chordTimer = null;
  var harpTimer = null;
  var lastHarpIdx = 4;

  function getAudioContextClass() {
    return window.AudioContext || window.webkitAudioContext || null;
  }

  function ensureContext() {
    if (ctx) return true;
    var AudioCtx = getAudioContextClass();
    if (!AudioCtx) return false;

    try {
      ctx = new AudioCtx();
    } catch (e) {
      return false;
    }

    var now = ctx.currentTime;

    // Gentle master volume ceiling so it is always warm and intimate
    masterGain = ctx.createGain();
    masterGain.gain.setValueAtTime(0.0001, now);
    masterGain.connect(ctx.destination);

    // Subtle soft-clipping/warmth low-pass bus on output
    dryBus = ctx.createBiquadFilter();
    dryBus.type = 'lowpass';
    dryBus.frequency.setValueAtTime(3400, now);
    dryBus.Q.setValueAtTime(0.4, now);
    dryBus.connect(masterGain);

    // Ethereal dual-tap feedback delay echo bus
    echoInput = ctx.createGain();
    echoInput.gain.setValueAtTime(0.55, now);

    var delayA = ctx.createDelay(1.5);
    delayA.delayTime.setValueAtTime(0.42, now);

    var delayB = ctx.createDelay(1.5);
    delayB.delayTime.setValueAtTime(0.67, now);

    var echoFilterA = ctx.createBiquadFilter();
    echoFilterA.type = 'lowpass';
    echoFilterA.frequency.setValueAtTime(1450, now);

    var echoFilterB = ctx.createBiquadFilter();
    echoFilterB.type = 'lowpass';
    echoFilterB.frequency.setValueAtTime(1050, now);

    var feedbackA = ctx.createGain();
    feedbackA.gain.setValueAtTime(0.36, now);

    var feedbackB = ctx.createGain();
    feedbackB.gain.setValueAtTime(0.28, now);

    var wetGain = ctx.createGain();
    wetGain.gain.setValueAtTime(0.42, now);

    // Cross-coupled gentle echo network
    echoInput.connect(delayA);
    delayA.connect(echoFilterA);
    echoFilterA.connect(wetGain);
    echoFilterA.connect(feedbackA);
    feedbackA.connect(delayB);

    delayB.connect(echoFilterB);
    echoFilterB.connect(wetGain);
    echoFilterB.connect(feedbackB);
    feedbackB.connect(delayA);

    wetGain.connect(masterGain);

    // Warm breathing ambient pad
    padGain = ctx.createGain();
    padGain.gain.setValueAtTime(0.24, now);

    padFilter = ctx.createBiquadFilter();
    padFilter.type = 'lowpass';
    padFilter.frequency.setValueAtTime(480, now);
    padFilter.Q.setValueAtTime(0.65, now);

    padFilter.connect(padGain);
    padGain.connect(dryBus);
    padGain.connect(echoInput);

    // Slow breathing LFO modulating pad filter warmth
    lfoOsc = ctx.createOscillator();
    var lfoGain = ctx.createGain();
    lfoOsc.type = 'sine';
    lfoOsc.frequency.setValueAtTime(0.08, now); // ~12.5s serene breath cycle
    lfoGain.gain.setValueAtTime(135, now);
    lfoOsc.connect(lfoGain);
    lfoGain.connect(padFilter.frequency);
    lfoOsc.start(now);

    // 4-voice layered pad (sine + gently detuned triangle pairs)
    var initialChord = PAD_CHORDS[0];
    padOscillators = [];

    for (var i = 0; i < initialChord.length; i++) {
      var freq = initialChord[i];

      var voiceGain = ctx.createGain();
      voiceGain.gain.setValueAtTime(i === 0 ? 0.24 : 0.16, now);
      voiceGain.connect(padFilter);

      var oscMain = ctx.createOscillator();
      oscMain.type = 'sine';
      oscMain.frequency.setValueAtTime(freq, now);
      oscMain.connect(voiceGain);
      oscMain.start(now);

      var oscWarm = ctx.createOscillator();
      var warmGain = ctx.createGain();
      oscWarm.type = 'triangle';
      oscWarm.frequency.setValueAtTime(freq, now);
      oscWarm.detune.setValueAtTime((i % 2 === 0 ? 1 : -1) * 5.5, now);
      warmGain.gain.setValueAtTime(0.22, now);
      oscWarm.connect(warmGain);
      warmGain.connect(voiceGain);
      oscWarm.start(now);

      padOscillators.push({ main: oscMain, warm: oscWarm });
    }

    return true;
  }

  function advanceChord() {
    if (!playing || !ctx) return;
    chordIndex = (chordIndex + 1) % PAD_CHORDS.length;
    var chord = PAD_CHORDS[chordIndex];
    var now = ctx.currentTime;

    for (var i = 0; i < padOscillators.length && i < chord.length; i++) {
      var freq = chord[i];
      padOscillators[i].main.frequency.setTargetAtTime(freq, now, 1.35);
      padOscillators[i].warm.frequency.setTargetAtTime(freq, now, 1.35);
    }
  }

  function triggerHarpNote(freq, delayOffset, velocity) {
    if (!ctx || !playing) return;
    var now = ctx.currentTime + (delayOffset || 0);
    var vol = (velocity || 0.12);

    var noteFilter = ctx.createBiquadFilter();
    noteFilter.type = 'lowpass';
    noteFilter.frequency.setValueAtTime(1950, now);
    noteFilter.frequency.exponentialRampToValueAtTime(620, now + 1.9);
    noteFilter.Q.setValueAtTime(0.7, now);

    var env = ctx.createGain();
    env.gain.setValueAtTime(0.0001, now);
    env.gain.linearRampToValueAtTime(vol, now + 0.022);
    env.gain.exponentialRampToValueAtTime(0.0001, now + 2.45);

    var osc1 = ctx.createOscillator();
    osc1.type = 'sine';
    osc1.frequency.setValueAtTime(freq, now);

    var osc2 = ctx.createOscillator();
    var osc2Gain = ctx.createGain();
    osc2.type = 'triangle';
    osc2.frequency.setValueAtTime(freq * 2, now);
    osc2Gain.gain.setValueAtTime(0.18, now);

    osc1.connect(noteFilter);
    osc2.connect(osc2Gain);
    osc2Gain.connect(noteFilter);

    noteFilter.connect(env);
    env.connect(dryBus);
    env.connect(echoInput);

    osc1.start(now);
    osc2.start(now);
    osc1.stop(now + 2.55);
    osc2.stop(now + 2.55);
  }

  function scheduleNextHarpPluck() {
    if (!playing) return;
    var delayMs = 2600 + Math.random() * 2900;

    harpTimer = window.setTimeout(function () {
      if (!playing || !ctx || document.hidden) {
        if (playing) scheduleNextHarpPluck();
        return;
      }

      // Melodic step close to previous note for poetic continuity
      var step = Math.floor(Math.random() * 5) - 2; // -2..+2
      if (step === 0) step = Math.random() < 0.5 ? 1 : -1;
      lastHarpIdx = Math.max(0, Math.min(HARP_SCALE.length - 1, lastHarpIdx + step));

      var freq = HARP_SCALE[lastHarpIdx];
      triggerHarpNote(freq, 0, 0.11);

      // Occasional delicate qanun-style ornamental echo note
      if (Math.random() < 0.36) {
        var graceIdx = Math.max(0, Math.min(HARP_SCALE.length - 1, lastHarpIdx + (Math.random() < 0.6 ? 1 : -1)));
        triggerHarpNote(HARP_SCALE[graceIdx], 0.24, 0.065);
      }

      scheduleNextHarpPluck();
    }, delayMs);
  }

  function clearSchedulers() {
    if (chordTimer) {
      window.clearInterval(chordTimer);
      chordTimer = null;
    }
    if (harpTimer) {
      window.clearTimeout(harpTimer);
      harpTimer = null;
    }
  }

  function start() {
    if (!ensureContext()) return false;

    if (ctx.state === 'suspended') {
      try {
        var resumePromise = ctx.resume();
        if (resumePromise && typeof resumePromise.catch === 'function') {
          resumePromise.catch(function () {});
        }
      } catch (e) {
        // Ignore resume errors outside gesture
      }
    }

    if (playing) return true;
    playing = true;

    var now = ctx.currentTime;
    masterGain.gain.cancelScheduledValues(now);
    masterGain.gain.setValueAtTime(Math.max(0.0001, masterGain.gain.value), now);
    masterGain.gain.setTargetAtTime(0.26, now, 0.65);

    clearSchedulers();
    chordTimer = window.setInterval(advanceChord, 10800);
    scheduleNextHarpPluck();

    return true;
  }

  function stop() {
    playing = false;
    clearSchedulers();

    if (ctx && masterGain) {
      var now = ctx.currentTime;
      masterGain.gain.cancelScheduledValues(now);
      masterGain.gain.setValueAtTime(Math.max(0.0001, masterGain.gain.value), now);
      masterGain.gain.setTargetAtTime(0.0001, now, 0.28);
    }

    return false;
  }

  function toggle() {
    if (playing) {
      stop();
      return false;
    }
    return start();
  }

  function isPlaying() {
    return playing;
  }

  function playChime(pitchIndex) {
    if (!playing || !ctx) return;

    if (ctx.state === 'suspended') {
      try {
        var chimeResume = ctx.resume();
        if (chimeResume && typeof chimeResume.catch === 'function') {
          chimeResume.catch(function () {});
        }
      } catch (e) {
        return;
      }
    }

    var idx = typeof pitchIndex === 'number' && !isNaN(pitchIndex) ? Math.floor(pitchIndex) : 0;
    var safeIdx = ((idx % CHIME_SCALE.length) + CHIME_SCALE.length) % CHIME_SCALE.length;
    var freq = CHIME_SCALE[safeIdx];
    var now = ctx.currentTime;

    var filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(3200, now);
    filter.frequency.exponentialRampToValueAtTime(1100, now + 1.6);

    var env = ctx.createGain();
    env.gain.setValueAtTime(0.0001, now);
    env.gain.linearRampToValueAtTime(0.115, now + 0.014);
    env.gain.exponentialRampToValueAtTime(0.0001, now + 1.9);

    // Pure crystalline fundamental
    var oscMain = ctx.createOscillator();
    oscMain.type = 'sine';
    oscMain.frequency.setValueAtTime(freq, now);

    // Delicate golden octave shimmer
    var oscOct = ctx.createOscillator();
    var octGain = ctx.createGain();
    oscOct.type = 'sine';
    oscOct.frequency.setValueAtTime(freq * 2, now);
    octGain.gain.setValueAtTime(0.16, now);

    // Ultra-soft warm fifth overtone
    var oscFifth = ctx.createOscillator();
    var fifthGain = ctx.createGain();
    oscFifth.type = 'triangle';
    oscFifth.frequency.setValueAtTime(freq * 1.5, now);
    fifthGain.gain.setValueAtTime(0.045, now);

    oscMain.connect(filter);
    oscOct.connect(octGain);
    octGain.connect(filter);
    oscFifth.connect(fifthGain);
    fifthGain.connect(filter);

    filter.connect(env);
    env.connect(dryBus);
    env.connect(echoInput);

    oscMain.start(now);
    oscOct.start(now);
    oscFifth.start(now);

    oscMain.stop(now + 2.0);
    oscOct.stop(now + 2.0);
    oscFifth.stop(now + 2.0);
  }

  NoorApp.Audio = {
    start: start,
    stop: stop,
    toggle: toggle,
    isPlaying: isPlaying,
    playChime: playChime
  };
})(window);
