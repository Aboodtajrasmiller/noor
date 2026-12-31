(function (window, document) {
  'use strict';

  var NoorApp = (window.NoorApp = window.NoorApp || {});

  var ARABIC_DIGITS = ['٠', '١', '٢', '٣', '٤', '٥', '٦', '٧', '٨', '٩'];

  function $(id) {
    return document.getElementById(id);
  }

  function toArabicDigits(value) {
    return String(value).replace(/\d/g, function (d) {
      return ARABIC_DIGITS[Number(d)];
    });
  }

  function padTwoArabic(num) {
    var str = num < 10 ? '0' + num : String(num);
    return toArabicDigits(str);
  }

  var swapTimers = new WeakMap();

  function swapTextSmooth(elements, updater, instant) {
    var validEls = [];
    for (var i = 0; i < elements.length; i++) {
      if (elements[i]) validEls.push(elements[i]);
    }
    if (validEls.length === 0) {
      updater();
      return;
    }

    var keyEl = validEls[0];
    var prevTimer = swapTimers.get(keyEl);
    if (prevTimer) {
      window.clearTimeout(prevTimer);
      swapTimers.delete(keyEl);
    }

    if (instant) {
      for (var m = 0; m < validEls.length; m++) {
        validEls[m].style.opacity = '1';
        validEls[m].style.transform = 'translateY(0)';
      }
      updater();
      return;
    }

    for (var j = 0; j < validEls.length; j++) {
      validEls[j].style.transition = 'opacity 220ms ease, transform 220ms ease';
      validEls[j].style.opacity = '0';
      validEls[j].style.transform = 'translateY(6px)';
    }

    var timerId = window.setTimeout(function () {
      swapTimers.delete(keyEl);
      updater();
      window.requestAnimationFrame(function () {
        for (var k = 0; k < validEls.length; k++) {
          validEls[k].style.opacity = '1';
          validEls[k].style.transform = 'translateY(0)';
        }
      });
    }, 200);
    swapTimers.set(keyEl, timerId);
  }

  function init() {
    var content = NoorApp.content || {};
    var Canvas = NoorApp.Canvas || {};
    var Audio = NoorApp.Audio || {};

    var skyWhispers = Array.isArray(content.skyWhispers) ? content.skyWhispers : [];
    var constellationStars = Array.isArray(content.constellationStars) ? content.constellationStars : [];
    var reasons = Array.isArray(content.reasons) ? content.reasons : [];
    var letter = content.letter || null;
    var wishes = Array.isArray(content.wishes) ? content.wishes : [];

    // -----------------------------------------------------------------------
    // 1. Background Starry Canvas
    // -----------------------------------------------------------------------
    var bgCanvas = $('bg-canvas');
    if (bgCanvas && typeof Canvas.initBackground === 'function') {
      Canvas.initBackground(bgCanvas);
    }

    // -----------------------------------------------------------------------
    // 2. Sound Toggle Helper
    // -----------------------------------------------------------------------
    var soundToggleBtn = $('sound-toggle');

    function syncSoundToggle(isActive) {
      if (!soundToggleBtn) return;
      soundToggleBtn.setAttribute('aria-pressed', isActive ? 'true' : 'false');
      soundToggleBtn.setAttribute('aria-label', isActive ? 'إيقاف الموسيقى' : 'تشغيل الموسيقى');
      soundToggleBtn.classList.toggle('is-active', !!isActive);
    }

    syncSoundToggle(typeof Audio.isPlaying === 'function' ? Audio.isPlaying() : false);

    if (soundToggleBtn) {
      soundToggleBtn.addEventListener('click', function () {
        if (typeof Audio.toggle !== 'function') return;
        var active = Audio.toggle();
        syncSoundToggle(active);
        if (active && typeof Audio.playChime === 'function') {
          window.setTimeout(function () {
            Audio.playChime(3);
          }, 120);
        }
      });
    }

    // -----------------------------------------------------------------------
    // 3. Intro Veil
    // -----------------------------------------------------------------------
    var introVeil = $('intro-veil');
    var enterBtn = $('enter-btn');
    var enterMutedBtn = $('enter-muted-btn');

    if (introVeil && !introVeil.classList.contains('is-hidden')) {
      document.body.classList.add('veil-open');
    }

    function dismissIntro(withAudio) {
      document.body.classList.remove('veil-open');
      if (introVeil) {
        if (document.activeElement && introVeil.contains(document.activeElement) && typeof document.activeElement.blur === 'function') {
          document.activeElement.blur();
        }
        introVeil.classList.add('is-hidden');
        introVeil.setAttribute('aria-hidden', 'true');
      }

      if (withAudio && typeof Audio.start === 'function') {
        var started = Audio.start();
        syncSoundToggle(started);
        if (started && typeof Audio.playChime === 'function') {
          window.setTimeout(function () {
            Audio.playChime(0);
          }, 180);
          window.setTimeout(function () {
            Audio.playChime(4);
          }, 390);
        }
      } else {
        syncSoundToggle(false);
      }

      if (typeof Canvas.bloomAt === 'function') {
        Canvas.bloomAt(window.innerWidth * 0.5, window.innerHeight * 0.5, 1.35);
      }
    }

    if (enterBtn) {
      enterBtn.addEventListener('click', function () {
        dismissIntro(true);
      });
    }

    if (enterMutedBtn) {
      enterMutedBtn.addEventListener('click', function () {
        dismissIntro(false);
      });
    }

    // -----------------------------------------------------------------------
    // 4. Scroll Progress Bar & Reveal Animations
    // -----------------------------------------------------------------------
    var scrollProgress = $('scroll-progress');
    var scrollTicking = false;

    function updateScrollProgress() {
      scrollTicking = false;
      if (!scrollProgress) return;
      var docEl = document.documentElement;
      var maxScroll = docEl.scrollHeight - window.innerHeight;
      var pct = maxScroll > 0 ? Math.min(100, Math.max(0, (window.scrollY / maxScroll) * 100)) : 0;
      scrollProgress.style.width = pct.toFixed(2) + '%';
    }

    if (scrollProgress) {
      updateScrollProgress();
      window.addEventListener(
        'scroll',
        function () {
          if (!scrollTicking) {
            scrollTicking = true;
            window.requestAnimationFrame(updateScrollProgress);
          }
        },
        { passive: true }
      );
      window.addEventListener('resize', updateScrollProgress, { passive: true });
    }

    var revealEls = document.querySelectorAll('.reveal');
    if (revealEls.length > 0) {
      if (typeof window.IntersectionObserver === 'function') {
        var revealObserver = new window.IntersectionObserver(
          function (entries, observer) {
            for (var i = 0; i < entries.length; i++) {
              if (entries[i].isIntersecting) {
                entries[i].target.classList.add('is-visible');
                observer.unobserve(entries[i].target);
              }
            }
          },
          { threshold: 0.01, rootMargin: '0px 0px -20px 0px' }
        );

        for (var r = 0; r < revealEls.length; r++) {
          revealObserver.observe(revealEls[r]);
        }
      } else {
        for (var rf = 0; rf < revealEls.length; rf++) {
          revealEls[rf].classList.add('is-visible');
        }
      }
    }

    // -----------------------------------------------------------------------
    // 5. Background Click/Tap -> Light Bloom + Floating Sky Whispers
    // -----------------------------------------------------------------------
    var whisperLayer = $('whisper-layer');
    var whisperIndex = 0;

    function spawnSkyWhisper(x, y, customText) {
      if (!whisperLayer) return;
      var text = customText || (skyWhispers.length > 0 ? skyWhispers[whisperIndex % skyWhispers.length] : '');
      if (!text) return;

      if (!customText) {
        whisperIndex = (whisperIndex + 1) % skyWhispers.length;
      }

      // Keep floating whispers uncluttered
      var activeWhispers = whisperLayer.querySelectorAll('.sky-whisper');
      if (activeWhispers.length >= 7 && activeWhispers[0].parentNode) {
        activeWhispers[0].parentNode.removeChild(activeWhispers[0]);
      }

      var span = document.createElement('span');
      span.className = 'sky-whisper';
      span.textContent = text;

      var padX = Math.min(130, window.innerWidth * 0.18);
      var padY = 64;
      var safeX = Math.max(padX, Math.min(window.innerWidth - padX, x));
      var safeY = Math.max(padY, Math.min(window.innerHeight - padY, y));

      span.style.left = safeX + 'px';
      span.style.top = safeY + 'px';

      whisperLayer.appendChild(span);

      var removed = false;
      function cleanup() {
        if (removed) return;
        removed = true;
        if (span.parentNode) {
          span.parentNode.removeChild(span);
        }
      }

      var computed = window.getComputedStyle(span);
      var hasCssAnim = computed && computed.animationName && computed.animationName !== 'none';

      if (hasCssAnim) {
        span.addEventListener('animationend', cleanup, { once: true });
        window.setTimeout(cleanup, 4800);
      } else if (typeof span.animate === 'function') {
        var anim = span.animate(
          [
            { opacity: 0, transform: 'translate(-50%, 6px) scale(0.95)' },
            { opacity: 1, transform: 'translate(-50%, -14px) scale(1)', offset: 0.2 },
            { opacity: 0.92, transform: 'translate(-50%, -44px) scale(1)', offset: 0.72 },
            { opacity: 0, transform: 'translate(-50%, -68px) scale(0.98)' }
          ],
          { duration: 3400, easing: 'cubic-bezier(0.22, 1, 0.36, 1)', fill: 'forwards' }
        );
        anim.onfinish = cleanup;
        window.setTimeout(cleanup, 3800);
      } else {
        window.setTimeout(cleanup, 3200);
      }
    }

    var INTERACTIVE_SELECTOR =
      'button, a, input, textarea, select, label, #envelope, #constellation-canvas, .reason-card, .lantern, [role="button"]';

    document.addEventListener('click', function (e) {
      // Do not trigger background blooms while intro veil is covering the screen
      if (introVeil && !introVeil.classList.contains('is-hidden')) return;

      var target = e.target;
      if (target && typeof target.closest === 'function' && target.closest(INTERACTIVE_SELECTOR)) {
        return;
      }

      if (typeof Canvas.bloomAt === 'function') {
        Canvas.bloomAt(e.clientX, e.clientY, 1);
      }
      spawnSkyWhisper(e.clientX, e.clientY);

      if (typeof Audio.playChime === 'function') {
        Audio.playChime(whisperIndex);
      }
    });

    // -----------------------------------------------------------------------
    // 6. Interactive Constellation Wiring
    // -----------------------------------------------------------------------
    var constellationCanvas = $('constellation-canvas');
    var starCardIndex = $('star-card-index');
    var starCardTitle = $('star-card-title');
    var starCardText = $('star-card-text');
    var starCardElements = [starCardIndex, starCardTitle, starCardText];

    function updateStarCard(star, index, instant) {
      if (!star) return;
      var total = constellationStars.length || 1;
      swapTextSmooth(
        starCardElements,
        function () {
          if (starCardIndex) {
            starCardIndex.textContent = padTwoArabic(index + 1) + ' / ' + padTwoArabic(total);
          }
          if (starCardTitle) {
            starCardTitle.textContent = star.title || '';
          }
          if (starCardText) {
            starCardText.textContent = star.message || '';
          }
        },
        instant
      );
    }

    if (constellationCanvas && constellationStars.length > 0 && typeof Canvas.initConstellation === 'function') {
      var constellationCtrl = Canvas.initConstellation(constellationCanvas, constellationStars, function (star, idx) {
        updateStarCard(star, idx, false);
        if (typeof Audio.playChime === 'function') {
          Audio.playChime(idx);
        }
      });

      // Select star 0 initially without sound or flicker
      if (constellationCtrl && typeof constellationCtrl.selectStar === 'function') {
        constellationCtrl.selectStar(0, true);
      }
      updateStarCard(constellationStars[0], 0, true);
    } else if (constellationStars.length > 0) {
      updateStarCard(constellationStars[0], 0, true);
    }

    // -----------------------------------------------------------------------
    // 7. Reasons Section
    // -----------------------------------------------------------------------
    var reasonsGrid = $('reasons-grid');
    var reasonShuffleBtn = $('reason-shuffle-btn');
    var reasonFeaturedNum = $('reason-featured-num');
    var reasonFeaturedTitle = $('reason-featured-title');
    var reasonFeaturedText = $('reason-featured-text');
    var featuredReasonEls = [reasonFeaturedNum, reasonFeaturedTitle, reasonFeaturedText];

    var currentReasonIndex = 0;
    var reasonCards = [];

    function formatReasonNum(reason, idx) {
      if (reason && reason.number !== undefined && reason.number !== null && String(reason.number).trim() !== '') {
        return toArabicDigits(reason.number);
      }
      return padTwoArabic(idx + 1);
    }

    function setFeaturedReason(index, instant, withSound) {
      if (reasons.length === 0) return;
      var safeIdx = ((index % reasons.length) + reasons.length) % reasons.length;
      var reason = reasons[safeIdx];
      currentReasonIndex = safeIdx;

      for (var i = 0; i < reasonCards.length; i++) {
        var isActive = i === safeIdx;
        reasonCards[i].classList.toggle('is-active', isActive);
        reasonCards[i].setAttribute('aria-pressed', isActive ? 'true' : 'false');
      }

      swapTextSmooth(
        featuredReasonEls,
        function () {
          if (reasonFeaturedNum) {
            reasonFeaturedNum.textContent = formatReasonNum(reason, safeIdx);
          }
          if (reasonFeaturedTitle) {
            reasonFeaturedTitle.textContent = reason.title || '';
          }
          if (reasonFeaturedText) {
            reasonFeaturedText.textContent = reason.text || '';
          }
        },
        instant
      );

      if (withSound && typeof Audio.playChime === 'function') {
        Audio.playChime(safeIdx);
      }
    }

    if (reasonsGrid && reasons.length > 0) {
      reasonsGrid.innerHTML = '';
      reasonCards = [];

      reasons.forEach(function (reason, idx) {
        var card = document.createElement('article');
        card.className = 'reason-card';
        card.setAttribute('role', 'button');
        card.setAttribute('tabindex', '0');
        card.setAttribute('aria-pressed', idx === 0 ? 'true' : 'false');

        var header = document.createElement('div');
        header.className = 'reason-card-head';

        var numEl = document.createElement('span');
        numEl.className = 'reason-num';
        numEl.textContent = formatReasonNum(reason, idx);

        var tagEl = document.createElement('span');
        tagEl.className = 'reason-tag';
        tagEl.textContent = reason.tag || '';

        header.appendChild(numEl);
        if (reason.tag) {
          header.appendChild(tagEl);
        }

        var titleEl = document.createElement('h3');
        titleEl.className = 'reason-title';
        titleEl.textContent = reason.title || '';

        var textEl = document.createElement('p');
        textEl.className = 'reason-text';
        textEl.textContent = reason.text || '';

        card.appendChild(header);
        card.appendChild(titleEl);
        card.appendChild(textEl);

        var activate = function () {
          setFeaturedReason(idx, false, true);
        };

        card.addEventListener('click', activate);
        card.addEventListener('keydown', function (e) {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            activate();
          }
        });

        reasonsGrid.appendChild(card);
        reasonCards.push(card);
      });

      setFeaturedReason(0, true, false);
    } else if (reasons.length > 0) {
      setFeaturedReason(0, true, false);
    }

    if (reasonShuffleBtn && reasons.length > 0) {
      reasonShuffleBtn.addEventListener('click', function () {
        var nextIdx = 0;
        if (reasons.length > 1) {
          do {
            nextIdx = Math.floor(Math.random() * reasons.length);
          } while (nextIdx === currentReasonIndex);
        }
        setFeaturedReason(nextIdx, false, true);
      });
    }

    // -----------------------------------------------------------------------
    // 8. Wax-Seal Envelope & Love Letter
    // -----------------------------------------------------------------------
    var envelope = $('envelope');
    var envelopeBtn = $('envelope-btn');
    var letterSheet = $('letter-sheet');
    var letterGreeting = $('letter-greeting');
    var letterBody = $('letter-body');
    var letterClosing = $('letter-closing');
    var letterSignature = $('letter-signature');
    var letterDate = $('letter-date');

    if (letter) {
      if (letterGreeting && letter.greeting) {
        letterGreeting.textContent = letter.greeting;
      }
      if (letterBody && Array.isArray(letter.paragraphs)) {
        letterBody.innerHTML = '';
        for (var p = 0; p < letter.paragraphs.length; p++) {
          var para = document.createElement('p');
          para.textContent = letter.paragraphs[p];
          letterBody.appendChild(para);
        }
      }
      if (letterClosing && letter.closing) {
        letterClosing.textContent = letter.closing;
      }
      if (letterSignature && letter.signature) {
        letterSignature.textContent = letter.signature;
      }
      if (letterDate && letter.dateLabel) {
        letterDate.textContent = letter.dateLabel;
      }
    }

    function toggleEnvelope() {
      if (!envelope) return;
      var willOpen = !envelope.classList.contains('is-open');
      envelope.classList.toggle('is-open', willOpen);

      if (envelopeBtn) {
        envelopeBtn.setAttribute('aria-expanded', willOpen ? 'true' : 'false');
        if (willOpen && document.activeElement === envelopeBtn && typeof envelopeBtn.blur === 'function') {
          envelopeBtn.blur();
        }
      }

      if (typeof Audio.playChime === 'function') {
        if (willOpen) {
          Audio.playChime(2);
          window.setTimeout(function () {
            Audio.playChime(5);
          }, 150);
        } else {
          Audio.playChime(0);
        }
      }

      if (willOpen && typeof Canvas.bloomAt === 'function') {
        var rect = envelope.getBoundingClientRect();
        Canvas.bloomAt(rect.left + rect.width * 0.5, rect.top + rect.height * 0.4, 1.15);
      }
    }

    if (envelopeBtn) {
      envelopeBtn.setAttribute('aria-expanded', envelope && envelope.classList.contains('is-open') ? 'true' : 'false');
      envelopeBtn.addEventListener('click', function (e) {
        e.stopPropagation();
        toggleEnvelope();
      });
    }

    if (envelope) {
      envelope.addEventListener('click', function (e) {
        if (envelopeBtn && (e.target === envelopeBtn || envelopeBtn.contains(e.target))) {
          return;
        }
        // When open, allow selecting/reading text inside the letter without accidentally closing
        var isOpen = envelope.classList.contains('is-open');
        if (isOpen) {
          var selection = window.getSelection ? window.getSelection().toString() : '';
          if (selection) return;
          if (letterSheet && letterSheet.contains(e.target)) return;
        }
        toggleEnvelope();
      });
    }

    // -----------------------------------------------------------------------
    // 9. Sky Lanterns
    // -----------------------------------------------------------------------
    var lanternSky = $('lantern-sky');
    var releaseLanternBtn = $('release-lantern-btn');
    var customWishInput = $('custom-wish-input');
    var customWishBtn = $('custom-wish-btn');
    var lanternCountEl = $('lantern-count');

    var lanternCount = 0;
    var wishIndex = 0;
    var lanternLaneCursor = 0;

    function updateLanternCount() {
      if (lanternCountEl) {
        lanternCountEl.textContent = toArabicDigits(lanternCount);
      }
    }

    function pickSafeLanternLeft(requestedLeft, skyWidth) {
      var isNarrow = skyWidth < 520;
      var wishHalfPx = isNarrow ? 80 : 106;
      var driftMarginPx = isNarrow ? 14 : 26;
      var safePct = Math.min(28, Math.max(16, ((wishHalfPx + driftMarginPx) / Math.max(260, skyWidth)) * 100));
      var minPct = safePct;
      var maxPct = 100 - safePct;

      if (typeof requestedLeft === 'number') {
        return Math.max(minPct, Math.min(maxPct, requestedLeft));
      }

      // Cycle across maximally separated horizontal lanes so consecutive lanterns never collide
      var lanePattern = isNarrow
        ? [0.0, 1.0, 0.5]
        : [0.0, 0.66, 0.33, 1.0, 0.16, 0.83, 0.5];
      var frac = lanePattern[lanternLaneCursor % lanePattern.length];
      lanternLaneCursor += 1;

      var span = Math.max(0, maxPct - minPct);
      var jitter = (Math.random() - 0.5) * (isNarrow ? 3 : 4);
      return Math.max(minPct, Math.min(maxPct, minPct + frac * span + jitter));
    }

    function releaseLantern(wishText, opts) {
      if (!lanternSky) return;
      var options = opts || {};
      var text = wishText;
      if (!text && wishes.length > 0) {
        text = wishes[wishIndex % wishes.length];
        wishIndex = (wishIndex + 1) % wishes.length;
      }
      if (!text) return;

      var lantern = document.createElement('div');
      lantern.className = 'lantern' + (options.isCustom ? ' is-custom' : '');

      var wishSpan = document.createElement('span');
      wishSpan.className = 'lantern-wish';
      wishSpan.textContent = text;
      lantern.appendChild(wishSpan);

      var skyWidth = lanternSky.clientWidth || window.innerWidth || 600;
      var isNarrow = skyWidth < 520;
      var leftPct = pickSafeLanternLeft(options.left, skyWidth);

      var durationSec = 11.5 + Math.random() * 5.0;
      var maxSway = isNarrow ? 12 : 24;
      var minSway = isNarrow ? 5 : 10;
      var swayPx = (Math.random() < 0.5 ? -1 : 1) * (minSway + Math.random() * (maxSway - minSway));
      var scale = options.isCustom ? 1.06 : 0.88 + Math.random() * 0.22;

      lantern.style.left = leftPct.toFixed(1) + '%';
      lantern.style.setProperty('--duration', durationSec.toFixed(2) + 's');
      lantern.style.setProperty('--sway', swayPx.toFixed(0) + 'px');
      lantern.style.setProperty('--drift', swayPx.toFixed(0) + 'px');
      lantern.style.setProperty('--scale', scale.toFixed(2));
      lantern.style.animationDuration = durationSec.toFixed(2) + 's';

      lanternSky.appendChild(lantern);

      lanternCount += 1;
      updateLanternCount();

      var emptyPrompt = lanternSky.querySelector('.lantern-sky__empty');
      if (emptyPrompt && lanternCount === 1) {
        emptyPrompt.textContent = 'أطلقي قنديلاً آخر إلى السماء…';
      }

      var removed = false;
      function cleanup() {
        if (removed) return;
        removed = true;
        if (lantern.parentNode) {
          lantern.parentNode.removeChild(lantern);
        }
      }

      var computed = window.getComputedStyle(lantern);
      var hasCssAnim = computed && computed.animationName && computed.animationName !== 'none';

      if (hasCssAnim) {
        lantern.addEventListener('animationend', cleanup, { once: true });
        window.setTimeout(cleanup, durationSec * 1000 + 1200);
      } else if (typeof lantern.animate === 'function') {
        var skyHeight = lanternSky.clientHeight || 420;
        var anim = lantern.animate(
          [
            { opacity: 0, transform: 'translate(-50%, 24px) scale(' + (scale * 0.85).toFixed(2) + ')' },
            { opacity: 1, transform: 'translate(calc(-50% + ' + (swayPx * 0.45).toFixed(0) + 'px), -' + Math.round(skyHeight * 0.28) + 'px) scale(' + scale.toFixed(2) + ')', offset: 0.2 },
            { opacity: 0.95, transform: 'translate(calc(-50% - ' + (swayPx * 0.55).toFixed(0) + 'px), -' + Math.round(skyHeight * 0.72) + 'px) scale(' + (scale * 0.94).toFixed(2) + ')', offset: 0.75 },
            { opacity: 0, transform: 'translate(calc(-50% + ' + (swayPx * 0.3).toFixed(0) + 'px), -' + Math.round(skyHeight + 90) + 'px) scale(' + (scale * 0.8).toFixed(2) + ')' }
          ],
          { duration: durationSec * 1000, easing: 'ease-in-out', fill: 'forwards' }
        );
        anim.onfinish = cleanup;
        window.setTimeout(cleanup, durationSec * 1000 + 800);
      } else {
        window.setTimeout(cleanup, durationSec * 1000);
      }

      if (options.withSound && typeof Audio.playChime === 'function') {
        Audio.playChime(lanternCount);
      }
    }

    // Spawn 3 ambient lanterns when the lanterns section enters view
    var lanternsSection = $('lanterns-section');
    var ambientLanternsLaunched = false;

    function launchInitialLanterns() {
      if (ambientLanternsLaunched || !lanternSky || wishes.length === 0) return;
      ambientLanternsLaunched = true;
      for (var i = 0; i < 3; i++) {
        window.setTimeout(function () {
          releaseLantern(null, { withSound: false });
        }, i * 1800);
      }
    }

    updateLanternCount();

    if (lanternSky && wishes.length > 0) {
      if (lanternsSection && typeof window.IntersectionObserver === 'function') {
        var lanternObserver = new window.IntersectionObserver(
          function (entries, observer) {
            for (var i = 0; i < entries.length; i++) {
              if (entries[i].isIntersecting) {
                launchInitialLanterns();
                observer.unobserve(entries[i].target);
                break;
              }
            }
          },
          { threshold: 0.2 }
        );
        lanternObserver.observe(lanternsSection);
      } else {
        launchInitialLanterns();
      }
    }

    if (releaseLanternBtn) {
      releaseLanternBtn.addEventListener('click', function () {
        releaseLantern(null, { withSound: true });
        if (typeof Canvas.bloomAt === 'function') {
          var rect = releaseLanternBtn.getBoundingClientRect();
          Canvas.bloomAt(rect.left + rect.width * 0.5, rect.top, 0.9);
        }
      });
    }

    function submitCustomWish() {
      if (!customWishInput) return;
      var text = customWishInput.value.trim();
      if (!text) {
        customWishInput.focus();
        return;
      }

      releaseLantern(text, { isCustom: true, withSound: true });
      customWishInput.value = '';

      if (typeof Audio.playChime === 'function') {
        window.setTimeout(function () {
          Audio.playChime(6);
        }, 160);
      }

      if (typeof Canvas.bloomAt === 'function' && customWishBtn) {
        var rect = customWishBtn.getBoundingClientRect();
        Canvas.bloomAt(rect.left + rect.width * 0.5, rect.top, 1.1);
      }
    }

    if (customWishBtn) {
      customWishBtn.addEventListener('click', submitCustomWish);
    }

    if (customWishInput) {
      customWishInput.addEventListener('keydown', function (e) {
        if (e.key === 'Enter') {
          e.preventDefault();
          submitCustomWish();
        }
      });
    }

    // -----------------------------------------------------------------------
    // 10. Finale Light Celebration
    // -----------------------------------------------------------------------
    var finaleBtn = $('finale-light-btn');
    var finaleTimers = [];

    if (finaleBtn) {
      finaleBtn.addEventListener('click', function () {
        for (var i = 0; i < finaleTimers.length; i++) {
          window.clearTimeout(finaleTimers[i]);
        }
        finaleTimers = [];

        finaleBtn.classList.add('is-celebrating');
        finaleTimers.push(
          window.setTimeout(function () {
            finaleBtn.classList.remove('is-celebrating');
          }, 2400)
        );

        if (typeof Canvas.celebrate === 'function') {
          Canvas.celebrate();
        }

        // Ascending golden arpeggio chime
        if (typeof Audio.playChime === 'function') {
          var arpeggioNotes = [0, 2, 4, 6, 7, 8, 9];
          arpeggioNotes.forEach(function (noteIdx, step) {
            finaleTimers.push(
              window.setTimeout(function () {
                Audio.playChime(noteIdx);
              }, step * 115)
            );
          });
        }

        // Spawn poetic sky whispers around the margins so they frame rather than cover the finale vow
        var isWide = window.innerWidth >= 820;
        var whisperSpots = isWide
          ? [
              { delay: 120, rx: 0.14, ry: 0.28 },
              { delay: 620, rx: 0.86, ry: 0.26 },
              { delay: 1120, rx: 0.16, ry: 0.68 },
              { delay: 1620, rx: 0.84, ry: 0.66 }
            ]
          : [
              { delay: 120, rx: 0.5, ry: 0.89 },
              { delay: 1550, rx: 0.5, ry: 0.91 }
            ];

        whisperSpots.forEach(function (spot) {
          finaleTimers.push(
            window.setTimeout(function () {
              spawnSkyWhisper(window.innerWidth * spot.rx, window.innerHeight * spot.ry);
            }, spot.delay)
          );
        });
      });
    }
  }

  NoorApp.init = init;

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init, { once: true });
  } else {
    init();
  }
})(window, document);
