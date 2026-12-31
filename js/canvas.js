(function (window, document) {
  'use strict';

  var NoorApp = (window.NoorApp = window.NoorApp || {});

  var PALETTE = {
    warmGold: [247, 230, 188],   // #f7e6bc
    champagne: [233, 201, 131],  // #e9c983
    softRose: [224, 142, 121],   // #e08e79
    pearlWhite: [248, 245, 240], // #f8f5f0
    paleGold: [255, 244, 214]
  };

  var STAR_COLORS = [
    PALETTE.warmGold,
    PALETTE.warmGold,
    PALETTE.champagne,
    PALETTE.champagne,
    PALETTE.pearlWhite,
    PALETTE.pearlWhite,
    PALETTE.softRose
  ];

  var reducedMotionQuery =
    window.matchMedia ? window.matchMedia('(prefers-reduced-motion: reduce)') : null;
  var prefersReducedMotion = reducedMotionQuery ? reducedMotionQuery.matches : false;

  if (reducedMotionQuery) {
    var onMotionChange = function (e) {
      prefersReducedMotion = e.matches;
    };
    if (typeof reducedMotionQuery.addEventListener === 'function') {
      reducedMotionQuery.addEventListener('change', onMotionChange);
    } else if (typeof reducedMotionQuery.addListener === 'function') {
      reducedMotionQuery.addListener(onMotionChange);
    }
  }

  function rgba(rgb, alpha) {
    return 'rgba(' + rgb[0] + ',' + rgb[1] + ',' + rgb[2] + ',' + Math.max(0, Math.min(1, alpha)).toFixed(4) + ')';
  }

  function rand(min, max) {
    return min + Math.random() * (max - min);
  }

  function clamp(val, min, max) {
    return Math.max(min, Math.min(max, val));
  }

  function lerp(a, b, t) {
    return a + (b - a) * t;
  }

  function pick(arr) {
    return arr[Math.floor(Math.random() * arr.length)];
  }

  function drawFourPointFlare(ctx, x, y, size, color, alpha) {
    if (alpha <= 0.01 || size <= 0.5) return;
    ctx.save();
    ctx.translate(x, y);
    ctx.fillStyle = rgba(color, alpha);

    ctx.beginPath();
    ctx.moveTo(0, -size);
    ctx.quadraticCurveTo(size * 0.14, -size * 0.14, size, 0);
    ctx.quadraticCurveTo(size * 0.14, size * 0.14, 0, size);
    ctx.quadraticCurveTo(-size * 0.14, size * 0.14, -size, 0);
    ctx.quadraticCurveTo(-size * 0.14, -size * 0.14, 0, -size);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  // =========================================================================
  // 1. BACKGROUND NIGHT SKY CANVAS
  // =========================================================================
  var bgState = null;

  function initBackground(canvasEl) {
    if (!canvasEl || !canvasEl.getContext) return null;

    if (bgState && typeof bgState.destroy === 'function') {
      bgState.destroy();
    }

    var ctx = canvasEl.getContext('2d');
    if (!ctx) return null;

    var width = window.innerWidth;
    var height = window.innerHeight;
    var dpr = Math.min(window.devicePixelRatio || 1, 2);

    var stars = [];
    var nebulae = [];
    var shootingStars = [];
    var dustParticles = [];
    var blooms = [];
    var celebrateTimers = [];

    var mouseX = 0;
    var mouseY = 0;
    var targetMouseX = 0;
    var targetMouseY = 0;
    var lastPointerX = -999;
    var lastPointerY = -999;
    var lastDustTime = 0;
    var scrollY = window.scrollY || window.pageYOffset || 0;
    var smoothScrollY = scrollY;

    var nextShootingStarAt = performance.now() + rand(3200, 6800);
    var rafId = null;
    var lastTime = performance.now();
    var elapsed = 0;
    var isDestroyed = false;

    function createStars() {
      stars = [];
      var area = width * height;
      var baseCount = clamp(Math.floor(area / 6200), 110, 290);

      for (var i = 0; i < baseCount; i++) {
        var layerRoll = Math.random();
        var depth, radius, baseAlpha, hasFlare;

        if (layerRoll < 0.58) {
          // Far micro-stars
          depth = rand(0.12, 0.34);
          radius = rand(0.45, 1.05);
          baseAlpha = rand(0.24, 0.58);
          hasFlare = false;
        } else if (layerRoll < 0.9) {
          // Mid sparkling stars
          depth = rand(0.35, 0.72);
          radius = rand(0.95, 1.75);
          baseAlpha = rand(0.42, 0.82);
          hasFlare = Math.random() < 0.14;
        } else {
          // Warm foreground hero stars
          depth = rand(0.73, 1.0);
          radius = rand(1.6, 2.55);
          baseAlpha = rand(0.68, 0.96);
          hasFlare = true;
        }

        stars.push({
          x: Math.random() * width,
          y: Math.random() * height,
          radius: radius,
          depth: depth,
          color: pick(STAR_COLORS),
          baseAlpha: baseAlpha,
          twinklePhase: rand(0, Math.PI * 2),
          twinkleSpeed: rand(0.55, 1.9),
          hasFlare: hasFlare
        });
      }
    }

    function createNebulae() {
      nebulae = [
        {
          nx: 0.22,
          ny: 0.24,
          radiusFactor: 0.52,
          color: [28, 38, 86],
          alpha: 0.17,
          speedX: 0.09,
          speedY: 0.07,
          phase: 0.3
        },
        {
          nx: 0.78,
          ny: 0.28,
          radiusFactor: 0.48,
          color: [233, 201, 131],
          alpha: 0.052,
          speedX: 0.07,
          speedY: 0.1,
          phase: 1.9
        },
        {
          nx: 0.52,
          ny: 0.66,
          radiusFactor: 0.56,
          color: [56, 34, 72],
          alpha: 0.13,
          speedX: 0.06,
          speedY: 0.08,
          phase: 3.4
        },
        {
          nx: 0.28,
          ny: 0.76,
          radiusFactor: 0.42,
          color: [224, 142, 121],
          alpha: 0.044,
          speedX: 0.08,
          speedY: 0.06,
          phase: 4.8
        },
        {
          nx: 0.74,
          ny: 0.72,
          radiusFactor: 0.46,
          color: [24, 34, 74],
          alpha: 0.15,
          speedX: 0.05,
          speedY: 0.09,
          phase: 5.5
        }
      ];
    }

    function resize() {
      var prevWidth = width;
      var prevHeight = height;
      width = window.innerWidth;
      height = window.innerHeight;
      dpr = Math.min(window.devicePixelRatio || 1, 2);

      canvasEl.width = Math.round(width * dpr);
      canvasEl.height = Math.round(height * dpr);
      canvasEl.style.width = width + 'px';
      canvasEl.style.height = height + 'px';

      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      if (stars.length === 0 || Math.abs(width - prevWidth) > 2 || Math.abs(height - prevHeight) > 220) {
        createStars();
      }
      if (prefersReducedMotion) {
        renderFrame(0.016, performance.now());
      }
    }

    function spawnShootingStar(customOrigin) {
      var fromRight = customOrigin ? customOrigin.fromRight : Math.random() < 0.55;
      var startX = customOrigin && typeof customOrigin.x === 'number'
        ? customOrigin.x
        : fromRight ? rand(width * 0.45, width * 0.96) : rand(width * 0.04, width * 0.55);
      var startY = customOrigin && typeof customOrigin.y === 'number'
        ? customOrigin.y
        : rand(height * 0.04, height * 0.34);

      var angle = fromRight ? rand(Math.PI * 0.68, Math.PI * 0.84) : rand(Math.PI * 0.16, Math.PI * 0.32);
      var speed = rand(460, 740);

      shootingStars.push({
        x: startX,
        y: startY,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed,
        length: rand(95, 175),
        life: 0,
        maxLife: rand(0.85, 1.35),
        color: Math.random() < 0.72 ? PALETTE.warmGold : PALETTE.pearlWhite,
        width: rand(1.3, 2.2)
      });
    }

    function spawnDust(x, y, vx, vy, radius, maxLife, color, isSpark) {
      if (dustParticles.length > 340) {
        dustParticles.shift();
      }
      dustParticles.push({
        x: x,
        y: y,
        vx: vx,
        vy: vy,
        radius: radius,
        life: 0,
        maxLife: maxLife,
        color: color || pick([PALETTE.warmGold, PALETTE.champagne, PALETTE.softRose, PALETTE.paleGold]),
        twinklePhase: rand(0, Math.PI * 2),
        isSpark: !!isSpark
      });
    }

    function bloomAt(x, y, intensity) {
      var power = typeof intensity === 'number' && intensity > 0 ? intensity : 1;
      var cx = typeof x === 'number' ? x : width * 0.5;
      var cy = typeof y === 'number' ? y : height * 0.5;

      blooms.push({
        x: cx,
        y: cy,
        life: 0,
        maxLife: 1.45 + power * 0.2,
        maxRadius: (95 + power * 45),
        ringRadius: (120 + power * 65),
        intensity: power
      });

      var moteCount = prefersReducedMotion ? Math.round(6 * power) : Math.round(18 * power);
      for (var i = 0; i < moteCount; i++) {
        var angle = (Math.PI * 2 * i) / moteCount + rand(-0.22, 0.22);
        var speed = rand(22, 92) * Math.sqrt(power);
        var color = i % 5 === 0 ? PALETTE.softRose : i % 3 === 0 ? PALETTE.champagne : PALETTE.warmGold;
        spawnDust(
          cx + rand(-4, 4),
          cy + rand(-4, 4),
          Math.cos(angle) * speed,
          Math.sin(angle) * speed - rand(10, 26),
          rand(1.1, 2.7),
          rand(1.0, 2.2),
          color,
          i % 4 === 0
        );
      }

      if (prefersReducedMotion) {
        renderFrame(0.016, performance.now());
      }
    }

    function celebrate() {
      // Clear any previous staggered timers
      for (var t = 0; t < celebrateTimers.length; t++) {
        window.clearTimeout(celebrateTimers[t]);
      }
      celebrateTimers = [];

      var cx = width * 0.5;
      var cy = height * 0.48;

      // Wave 1: Grand central golden starburst
      bloomAt(cx, cy, 1.9);

      if (prefersReducedMotion) {
        bloomAt(width * 0.3, height * 0.38, 1.1);
        bloomAt(width * 0.7, height * 0.38, 1.1);
        return;
      }

      // Cascading golden light shower across upper viewport
      var showerCount = clamp(Math.floor(width / 16), 38, 85);
      for (var s = 0; s < showerCount; s++) {
        spawnDust(
          rand(width * 0.04, width * 0.96),
          rand(-20, height * 0.35),
          rand(-18, 18),
          rand(28, 76),
          rand(1.2, 2.9),
          rand(2.4, 4.2),
          s % 4 === 0 ? PALETTE.softRose : s % 2 === 0 ? PALETTE.warmGold : PALETTE.champagne,
          s % 3 === 0
        );
      }

      // Staggered celestial blooms & shooting stars
      var waves = [
        { delay: 220, x: 0.24, y: 0.34, power: 1.35, shoot: true },
        { delay: 460, x: 0.76, y: 0.32, power: 1.4, shoot: false },
        { delay: 780, x: 0.38, y: 0.24, power: 1.25, shoot: true },
        { delay: 1080, x: 0.64, y: 0.28, power: 1.35, shoot: false },
        { delay: 1450, x: 0.5, y: 0.4, power: 1.65, shoot: true }
      ];

      waves.forEach(function (wave) {
        var timer = window.setTimeout(function () {
          if (isDestroyed) return;
          bloomAt(width * wave.x, height * wave.y, wave.power);
          if (wave.shoot) {
            spawnShootingStar();
          }
          for (var k = 0; k < 14; k++) {
            spawnDust(
              rand(width * 0.1, width * 0.9),
              rand(0, height * 0.22),
              rand(-22, 22),
              rand(32, 72),
              rand(1.2, 2.6),
              rand(2.2, 3.8),
              pick([PALETTE.warmGold, PALETTE.champagne, PALETTE.paleGold, PALETTE.softRose]),
              k % 3 === 0
            );
          }
        }, wave.delay);
        celebrateTimers.push(timer);
      });
    }

    function handlePointerMove(clientX, clientY) {
      targetMouseX = (clientX / Math.max(1, width) - 0.5) * 2;
      targetMouseY = (clientY / Math.max(1, height) - 0.5) * 2;

      if (prefersReducedMotion) return;

      var now = performance.now();
      var dx = clientX - lastPointerX;
      var dy = clientY - lastPointerY;
      var dist = Math.sqrt(dx * dx + dy * dy);

      if (dist > 11 && now - lastDustTime > 26) {
        lastPointerX = clientX;
        lastPointerY = clientY;
        lastDustTime = now;

        var count = dist > 48 ? 2 : 1;
        for (var i = 0; i < count; i++) {
          spawnDust(
            clientX + rand(-5, 5),
            clientY + rand(-5, 5),
            rand(-14, 14) + dx * 0.06,
            rand(-26, -6) + dy * 0.04,
            rand(0.9, 2.1),
            rand(0.75, 1.45),
            Math.random() < 0.18 ? PALETTE.softRose : Math.random() < 0.5 ? PALETTE.warmGold : PALETTE.champagne,
            Math.random() < 0.22
          );
        }
      }
    }

    function onMouseMove(e) {
      handlePointerMove(e.clientX, e.clientY);
    }

    function onTouchMove(e) {
      if (e.touches && e.touches.length > 0) {
        handlePointerMove(e.touches[0].clientX, e.touches[0].clientY);
      }
    }

    function onScroll() {
      scrollY = window.scrollY || window.pageYOffset || 0;
    }

    function drawNebulae(time) {
      var minDim = Math.max(width, height);
      for (var i = 0; i < nebulae.length; i++) {
        var n = nebulae[i];
        var driftX = prefersReducedMotion ? 0 : Math.sin(time * n.speedX + n.phase) * width * 0.045;
        var driftY = prefersReducedMotion ? 0 : Math.cos(time * n.speedY + n.phase * 1.3) * height * 0.035;
        var cx = n.nx * width + driftX - mouseX * 14;
        var cy = n.ny * height + driftY - mouseY * 10;
        var r = minDim * n.radiusFactor;

        var grad = ctx.createRadialGradient(cx, cy, 0, cx, cy, r);
        grad.addColorStop(0, rgba(n.color, n.alpha));
        grad.addColorStop(0.5, rgba(n.color, n.alpha * 0.42));
        grad.addColorStop(1, rgba(n.color, 0));

        ctx.fillStyle = grad;
        ctx.fillRect(0, 0, width, height);
      }
    }

    function drawStars(time) {
      var parallaxX = mouseX * 22;
      var parallaxY = mouseY * 16;

      for (var i = 0; i < stars.length; i++) {
        var s = stars[i];
        var px = s.x - parallaxX * s.depth;
        var py = s.y - parallaxY * s.depth - smoothScrollY * s.depth * 0.14;

        // Wrap smoothly around viewport
        px = ((px % width) + width) % width;
        py = ((py % height) + height) % height;

        var twinkle = prefersReducedMotion
          ? 0.86
          : 0.62 + 0.38 * Math.sin(time * s.twinkleSpeed + s.twinklePhase);
        var alpha = s.baseAlpha * twinkle;

        // Soft glow halo for larger stars
        if (s.radius > 1.35) {
          var haloR = s.radius * 4.2;
          var halo = ctx.createRadialGradient(px, py, 0, px, py, haloR);
          halo.addColorStop(0, rgba(s.color, alpha * 0.45));
          halo.addColorStop(1, rgba(s.color, 0));
          ctx.fillStyle = halo;
          ctx.beginPath();
          ctx.arc(px, py, haloR, 0, Math.PI * 2);
          ctx.fill();
        }

        // Core star dot
        ctx.fillStyle = rgba(s.color, alpha);
        ctx.beginPath();
        ctx.arc(px, py, s.radius, 0, Math.PI * 2);
        ctx.fill();

        // Subtle diamond diffraction flare on bright hero stars
        if (s.hasFlare && alpha > 0.55) {
          drawFourPointFlare(ctx, px, py, s.radius * 4.1, s.color, alpha * 0.55);
        }
      }
    }

    function updateAndDrawShootingStars(dt, now) {
      if (!prefersReducedMotion && now >= nextShootingStarAt) {
        spawnShootingStar();
        nextShootingStarAt = now + rand(4600, 9600);
      }

      for (var i = shootingStars.length - 1; i >= 0; i--) {
        var st = shootingStars[i];
        st.life += dt;
        if (st.life >= st.maxLife) {
          shootingStars.splice(i, 1);
          continue;
        }

        st.x += st.vx * dt;
        st.y += st.vy * dt;

        var progress = st.life / st.maxLife;
        var fade = progress < 0.2 ? progress / 0.2 : Math.pow(1 - (progress - 0.2) / 0.8, 1.4);

        var speed = Math.sqrt(st.vx * st.vx + st.vy * st.vy) || 1;
        var tailX = st.x - (st.vx / speed) * st.length;
        var tailY = st.y - (st.vy / speed) * st.length;

        ctx.save();
        ctx.globalCompositeOperation = 'lighter';

        var grad = ctx.createLinearGradient(st.x, st.y, tailX, tailY);
        grad.addColorStop(0, rgba(PALETTE.paleGold, fade * 0.95));
        grad.addColorStop(0.28, rgba(st.color, fade * 0.65));
        grad.addColorStop(1, rgba(st.color, 0));

        ctx.strokeStyle = grad;
        ctx.lineWidth = st.width;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(st.x, st.y);
        ctx.lineTo(tailX, tailY);
        ctx.stroke();

        // Luminous head gleam
        var headGlow = ctx.createRadialGradient(st.x, st.y, 0, st.x, st.y, 10);
        headGlow.addColorStop(0, rgba(PALETTE.pearlWhite, fade * 0.95));
        headGlow.addColorStop(0.4, rgba(PALETTE.warmGold, fade * 0.45));
        headGlow.addColorStop(1, rgba(PALETTE.warmGold, 0));
        ctx.fillStyle = headGlow;
        ctx.beginPath();
        ctx.arc(st.x, st.y, 10, 0, Math.PI * 2);
        ctx.fill();

        ctx.restore();

        // Occasional delicate spark behind the shooting star
        if (Math.random() < 0.32) {
          spawnDust(
            st.x + rand(-2, 2),
            st.y + rand(-2, 2),
            -st.vx * 0.04 + rand(-10, 10),
            -st.vy * 0.04 + rand(-10, 10),
            rand(0.7, 1.4),
            rand(0.35, 0.75),
            PALETTE.warmGold,
            false
          );
        }
      }
    }

    function updateAndDrawBlooms(dt) {
      if (blooms.length === 0) return;

      ctx.save();
      ctx.globalCompositeOperation = 'lighter';

      for (var i = blooms.length - 1; i >= 0; i--) {
        var b = blooms[i];
        b.life += dt;
        if (b.life >= b.maxLife) {
          blooms.splice(i, 1);
          continue;
        }

        var t = b.life / b.maxLife;
        var easeOut = 1 - Math.pow(1 - t, 3);
        var fade = Math.pow(1 - t, 1.65);

        // Warm radial golden light bloom
        var bloomR = b.maxRadius * (0.28 + 0.72 * easeOut);
        var glow = ctx.createRadialGradient(b.x, b.y, 0, b.x, b.y, bloomR);
        glow.addColorStop(0, rgba(PALETTE.paleGold, 0.42 * fade * Math.min(b.intensity, 1.4)));
        glow.addColorStop(0.36, rgba(PALETTE.champagne, 0.22 * fade));
        glow.addColorStop(0.7, rgba(PALETTE.softRose, 0.08 * fade));
        glow.addColorStop(1, rgba(PALETTE.champagne, 0));

        ctx.fillStyle = glow;
        ctx.beginPath();
        ctx.arc(b.x, b.y, bloomR, 0, Math.PI * 2);
        ctx.fill();

        // Primary expanding luminous ring
        var ringR = b.ringRadius * easeOut;
        ctx.strokeStyle = rgba(PALETTE.warmGold, 0.48 * fade);
        ctx.lineWidth = Math.max(0.6, 2.0 * (1 - t));
        ctx.beginPath();
        ctx.arc(b.x, b.y, ringR, 0, Math.PI * 2);
        ctx.stroke();

        // Secondary delicate inner echo ring
        if (t > 0.08) {
          var t2 = clamp((t - 0.08) / 0.92, 0, 1);
          var ringR2 = b.ringRadius * 0.74 * (1 - Math.pow(1 - t2, 2.5));
          ctx.strokeStyle = rgba(PALETTE.softRose, 0.26 * Math.pow(1 - t2, 1.5));
          ctx.lineWidth = 1;
          ctx.beginPath();
          ctx.arc(b.x, b.y, ringR2, 0, Math.PI * 2);
          ctx.stroke();
        }
      }

      ctx.restore();
    }

    function updateAndDrawDust(dt, time) {
      if (dustParticles.length === 0) return;

      ctx.save();
      ctx.globalCompositeOperation = 'lighter';

      for (var i = dustParticles.length - 1; i >= 0; i--) {
        var p = dustParticles[i];
        p.life += dt;
        if (p.life >= p.maxLife) {
          dustParticles.splice(i, 1);
          continue;
        }

        // Gentle atmospheric drag
        var drag = Math.pow(0.96, dt * 60);
        p.vx *= drag;
        p.vy *= drag;
        p.x += p.vx * dt;
        p.y += p.vy * dt;

        var progress = p.life / p.maxLife;
        var envelope = progress < 0.14 ? progress / 0.14 : Math.pow(1 - (progress - 0.14) / 0.86, 1.45);
        var shimmer = 0.72 + 0.28 * Math.sin(time * 7 + p.twinklePhase);
        var alpha = envelope * shimmer * 0.9;

        var glowR = p.radius * 3.4;
        var grad = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, glowR);
        grad.addColorStop(0, rgba(p.color, alpha * 0.75));
        grad.addColorStop(1, rgba(p.color, 0));

        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.arc(p.x, p.y, glowR, 0, Math.PI * 2);
        ctx.fill();

        ctx.fillStyle = rgba(PALETTE.paleGold, alpha);
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.radius * 0.7, 0, Math.PI * 2);
        ctx.fill();

        if (p.isSpark && alpha > 0.35) {
          drawFourPointFlare(ctx, p.x, p.y, p.radius * 3.5, p.color, alpha * 0.75);
        }
      }

      ctx.restore();
    }

    function renderFrame(dt, now) {
      elapsed += dt;

      mouseX = lerp(mouseX, targetMouseX, Math.min(1, dt * 3.5));
      mouseY = lerp(mouseY, targetMouseY, Math.min(1, dt * 3.5));
      smoothScrollY = lerp(smoothScrollY, scrollY, Math.min(1, dt * 5));

      ctx.clearRect(0, 0, width, height);

      drawNebulae(elapsed);
      drawStars(elapsed);
      updateAndDrawShootingStars(dt, now);
      updateAndDrawBlooms(dt);
      updateAndDrawDust(dt, elapsed);
    }

    function loop(now) {
      if (isDestroyed) return;
      var rawDt = (now - lastTime) / 1000;
      lastTime = now;
      var dt = clamp(rawDt, 0.001, 0.05);

      if (!document.hidden) {
        renderFrame(dt, now);
      }
      rafId = window.requestAnimationFrame(loop);
    }

    function onVisibilityChange() {
      if (!document.hidden) {
        lastTime = performance.now();
      }
    }

    createNebulae();
    resize();

    window.addEventListener('resize', resize, { passive: true });
    window.addEventListener('mousemove', onMouseMove, { passive: true });
    window.addEventListener('touchmove', onTouchMove, { passive: true });
    window.addEventListener('scroll', onScroll, { passive: true });
    document.addEventListener('visibilitychange', onVisibilityChange);

    lastTime = performance.now();
    rafId = window.requestAnimationFrame(loop);

    bgState = {
      bloomAt: bloomAt,
      celebrate: celebrate,
      destroy: function () {
        isDestroyed = true;
        if (rafId) window.cancelAnimationFrame(rafId);
        for (var i = 0; i < celebrateTimers.length; i++) {
          window.clearTimeout(celebrateTimers[i]);
        }
        window.removeEventListener('resize', resize);
        window.removeEventListener('mousemove', onMouseMove);
        window.removeEventListener('touchmove', onTouchMove);
        window.removeEventListener('scroll', onScroll);
        document.removeEventListener('visibilitychange', onVisibilityChange);
      }
    };

    return bgState;
  }

  // =========================================================================
  // 2. INTERACTIVE CONSTELLATION CANVAS
  // =========================================================================
  function initConstellation(canvasEl, stars, onSelectStar) {
    if (!canvasEl || !canvasEl.getContext) return null;

    var ctx = canvasEl.getContext('2d');
    if (!ctx) return null;

    var starList = Array.isArray(stars) ? stars : [];
    var width = 600;
    var height = 400;
    var dpr = Math.min(window.devicePixelRatio || 1, 2);

    var activeIndex = 0;
    var hoveredIndex = -1;
    var selectPulse = 1; // 0 -> 1 expanding pulse when star changes
    var elapsed = 0;
    var lastTime = performance.now();
    var rafId = null;
    var isDestroyed = false;
    var lastTouchTime = 0;
    var touchStartPos = null;

    // Subtle decorative micro-stars behind the constellation
    var bgMicroStars = [];
    for (var m = 0; m < 44; m++) {
      bgMicroStars.push({
        nx: Math.random(),
        ny: Math.random(),
        r: rand(0.45, 1.15),
        alpha: rand(0.15, 0.45),
        phase: rand(0, Math.PI * 2),
        speed: rand(0.6, 1.7),
        color: pick([PALETTE.warmGold, PALETTE.pearlWhite, PALETTE.champagne])
      });
    }

    function getStarCoords(star) {
      var padX = Math.max(34, width * 0.1);
      var padY = Math.max(34, height * 0.13);
      var usableW = Math.max(10, width - padX * 2);
      var usableH = Math.max(10, height - padY * 2);
      var nx = clamp(typeof star.x === 'number' ? star.x : 0.5, 0, 1);
      var ny = clamp(typeof star.y === 'number' ? star.y : 0.5, 0, 1);
      return {
        x: padX + nx * usableW,
        y: padY + ny * usableH
      };
    }

    function resize() {
      var rect = canvasEl.getBoundingClientRect();
      var nextW = rect.width || canvasEl.clientWidth || 600;
      var nextH = rect.height || canvasEl.clientHeight || 400;
      if (nextW < 10 || nextH < 10) return;

      width = nextW;
      height = nextH;
      dpr = Math.min(window.devicePixelRatio || 1, 2);

      canvasEl.width = Math.round(width * dpr);
      canvasEl.height = Math.round(height * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    }

    function getPointerPos(clientX, clientY) {
      var rect = canvasEl.getBoundingClientRect();
      return {
        x: clientX - rect.left,
        y: clientY - rect.top
      };
    }

    function findNearestStar(px, py, isTouch) {
      if (starList.length === 0) return -1;
      var baseRadius = clamp(Math.min(width, height) * 0.085, 28, 46);
      var hitRadius = isTouch ? baseRadius * 1.28 : baseRadius;
      var bestIdx = -1;
      var bestDist = hitRadius;

      for (var i = 0; i < starList.length; i++) {
        var pt = getStarCoords(starList[i]);
        var dx = px - pt.x;
        var dy = py - pt.y;
        var dist = Math.sqrt(dx * dx + dy * dy);
        if (dist <= bestDist) {
          bestDist = dist;
          bestIdx = i;
        }
      }
      return bestIdx;
    }

    function selectStar(index, silent) {
      if (starList.length === 0) return;
      var safeIdx = ((index % starList.length) + starList.length) % starList.length;
      activeIndex = safeIdx;
      selectPulse = 0;

      if (!silent && typeof onSelectStar === 'function') {
        onSelectStar(starList[safeIdx], safeIdx);
      }
    }

    function onMouseMove(e) {
      var pos = getPointerPos(e.clientX, e.clientY);
      hoveredIndex = findNearestStar(pos.x, pos.y, false);
      canvasEl.style.cursor = hoveredIndex >= 0 ? 'pointer' : 'default';
    }

    function onMouseLeave() {
      hoveredIndex = -1;
      canvasEl.style.cursor = 'default';
    }

    function onClick(e) {
      // Prevent synthetic click right after touch
      if (performance.now() - lastTouchTime < 450) return;
      var pos = getPointerPos(e.clientX, e.clientY);
      var idx = findNearestStar(pos.x, pos.y, false);
      if (idx >= 0) {
        selectStar(idx, false);
      }
    }

    function onTouchStart(e) {
      if (!e.touches || e.touches.length === 0) return;
      touchStartPos = {
        x: e.touches[0].clientX,
        y: e.touches[0].clientY
      };
    }

    function onTouchEnd(e) {
      if (!e.changedTouches || e.changedTouches.length === 0) return;
      var touch = e.changedTouches[0];
      if (touchStartPos) {
        var moveX = touch.clientX - touchStartPos.x;
        var moveY = touch.clientY - touchStartPos.y;
        touchStartPos = null;
        if (Math.sqrt(moveX * moveX + moveY * moveY) > 14) return;
      }
      var pos = getPointerPos(touch.clientX, touch.clientY);
      var idx = findNearestStar(pos.x, pos.y, true);
      if (idx >= 0) {
        lastTouchTime = performance.now();
        selectStar(idx, false);
      }
    }

    function onKeyDown(e) {
      if (starList.length === 0) return;
      if (e.key === 'ArrowRight' || e.key === 'ArrowDown') {
        e.preventDefault();
        selectStar(activeIndex + 1, false);
      } else if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') {
        e.preventDefault();
        selectStar(activeIndex - 1, false);
      }
    }

    function draw(dt) {
      elapsed += dt;
      if (selectPulse < 1) {
        selectPulse = Math.min(1, selectPulse + dt * 1.45);
      }

      ctx.clearRect(0, 0, width, height);

      // Subtle atmospheric center glow
      var bgGlow = ctx.createRadialGradient(
        width * 0.5,
        height * 0.5,
        0,
        width * 0.5,
        height * 0.5,
        Math.max(width, height) * 0.55
      );
      bgGlow.addColorStop(0, 'rgba(233, 201, 131, 0.055)');
      bgGlow.addColorStop(0.6, 'rgba(30, 38, 82, 0.04)');
      bgGlow.addColorStop(1, 'rgba(10, 14, 30, 0)');
      ctx.fillStyle = bgGlow;
      ctx.fillRect(0, 0, width, height);

      // Subtle ambient micro-stars
      for (var m = 0; m < bgMicroStars.length; m++) {
        var ms = bgMicroStars[m];
        var mTwinkle = prefersReducedMotion ? 0.8 : 0.55 + 0.45 * Math.sin(elapsed * ms.speed + ms.phase);
        ctx.fillStyle = rgba(ms.color, ms.alpha * mTwinkle);
        ctx.beginPath();
        ctx.arc(ms.nx * width, ms.ny * height, ms.r, 0, Math.PI * 2);
        ctx.fill();
      }

      if (starList.length === 0) return;

      var points = [];
      for (var i = 0; i < starList.length; i++) {
        points.push(getStarCoords(starList[i]));
      }

      // Gossamer connecting lines between consecutive stars
      if (points.length > 1) {
        ctx.save();
        ctx.lineCap = 'round';
        ctx.lineJoin = 'round';

        // Soft luminous outer stroke
        ctx.strokeStyle = 'rgba(233, 201, 131, 0.14)';
        ctx.lineWidth = 4.5;
        ctx.beginPath();
        ctx.moveTo(points[0].x, points[0].y);
        for (var l = 1; l < points.length; l++) {
          ctx.lineTo(points[l].x, points[l].y);
        }
        ctx.stroke();

        // Crisp gossamer golden filament
        ctx.strokeStyle = 'rgba(247, 230, 188, 0.46)';
        ctx.lineWidth = 1.15;
        ctx.setLineDash([5, 5]);
        ctx.lineDashOffset = prefersReducedMotion ? 0 : -elapsed * 10;
        ctx.beginPath();
        ctx.moveTo(points[0].x, points[0].y);
        for (var f = 1; f < points.length; f++) {
          ctx.lineTo(points[f].x, points[f].y);
        }
        ctx.stroke();
        ctx.setLineDash([]);

        // Subtle traveling light pulse gliding along the constellation
        if (!prefersReducedMotion) {
          var segCount = points.length - 1;
          var cycle = (elapsed * 0.22) % segCount;
          var segIdx = Math.floor(cycle);
          var segT = cycle - segIdx;
          var pA = points[segIdx];
          var pB = points[Math.min(segIdx + 1, points.length - 1)];
          var beadX = lerp(pA.x, pB.x, segT);
          var beadY = lerp(pA.y, pB.y, segT);

          var beadGlow = ctx.createRadialGradient(beadX, beadY, 0, beadX, beadY, 12);
          beadGlow.addColorStop(0, 'rgba(255, 246, 222, 0.72)');
          beadGlow.addColorStop(0.45, 'rgba(233, 201, 131, 0.26)');
          beadGlow.addColorStop(1, 'rgba(233, 201, 131, 0)');
          ctx.fillStyle = beadGlow;
          ctx.beginPath();
          ctx.arc(beadX, beadY, 12, 0, Math.PI * 2);
          ctx.fill();
        }

        ctx.restore();
      }

      // Draw each constellation star
      for (var s = 0; s < points.length; s++) {
        var pt = points[s];
        var isActive = s === activeIndex;
        var isHovered = s === hoveredIndex;
        var pulse = prefersReducedMotion ? 0.5 : 0.5 + 0.5 * Math.sin(elapsed * 2.1 + s * 1.15);

        // Pulsing golden halo
        var haloR = isActive ? 34 + pulse * 8 : isHovered ? 26 + pulse * 4 : 18 + pulse * 4;
        var haloGrad = ctx.createRadialGradient(pt.x, pt.y, 0, pt.x, pt.y, haloR);
        haloGrad.addColorStop(0, rgba(PALETTE.paleGold, isActive ? 0.62 : isHovered ? 0.45 : 0.32));
        haloGrad.addColorStop(0.45, rgba(PALETTE.champagne, isActive ? 0.24 : 0.12));
        haloGrad.addColorStop(1, rgba(PALETTE.champagne, 0));

        ctx.fillStyle = haloGrad;
        ctx.beginPath();
        ctx.arc(pt.x, pt.y, haloR, 0, Math.PI * 2);
        ctx.fill();

        // Hovered subtle ring
        if (isHovered && !isActive) {
          ctx.strokeStyle = rgba(PALETTE.warmGold, 0.55);
          ctx.lineWidth = 1.1;
          ctx.beginPath();
          ctx.arc(pt.x, pt.y, 15, 0, Math.PI * 2);
          ctx.stroke();
        }

        // Active star: radiant double-ring halo + selection ripple + orbiting sparks
        if (isActive) {
          // Selection expanding ripple
          if (selectPulse < 1) {
            var rippleR = 12 + selectPulse * 38;
            ctx.strokeStyle = rgba(PALETTE.warmGold, (1 - selectPulse) * 0.65);
            ctx.lineWidth = 1.5;
            ctx.beginPath();
            ctx.arc(pt.x, pt.y, rippleR, 0, Math.PI * 2);
            ctx.stroke();
          }

          // Inner crisp golden ring
          ctx.strokeStyle = rgba(PALETTE.warmGold, 0.72 + pulse * 0.22);
          ctx.lineWidth = 1.35;
          ctx.beginPath();
          ctx.arc(pt.x, pt.y, 14 + pulse * 1.5, 0, Math.PI * 2);
          ctx.stroke();

          // Outer delicate breathing dashed ring
          ctx.save();
          ctx.translate(pt.x, pt.y);
          ctx.rotate(prefersReducedMotion ? 0 : elapsed * 0.24);
          ctx.strokeStyle = rgba(PALETTE.champagne, 0.42 + pulse * 0.16);
          ctx.lineWidth = 1;
          ctx.setLineDash([4, 5]);
          ctx.beginPath();
          ctx.arc(0, 0, 23 + pulse * 2.4, 0, Math.PI * 2);
          ctx.stroke();
          ctx.restore();

          // 3 gentle orbiting golden sparks
          var orbitCount = 3;
          for (var o = 0; o < orbitCount; o++) {
            var angle = (prefersReducedMotion ? 0.5 : elapsed * (0.95 + o * 0.18)) + (Math.PI * 2 * o) / orbitCount;
            var orbitR = 18.5 + (o % 2) * 5.5;
            var ox = pt.x + Math.cos(angle) * orbitR;
            var oy = pt.y + Math.sin(angle) * orbitR;

            var sparkColor = o === 1 ? PALETTE.softRose : PALETTE.paleGold;
            var sparkGlow = ctx.createRadialGradient(ox, oy, 0, ox, oy, 5.5);
            sparkGlow.addColorStop(0, rgba(sparkColor, 0.9));
            sparkGlow.addColorStop(1, rgba(sparkColor, 0));
            ctx.fillStyle = sparkGlow;
            ctx.beginPath();
            ctx.arc(ox, oy, 5.5, 0, Math.PI * 2);
            ctx.fill();

            ctx.fillStyle = rgba(PALETTE.pearlWhite, 0.92);
            ctx.beginPath();
            ctx.arc(ox, oy, 1.45, 0, Math.PI * 2);
            ctx.fill();
          }
        }

        // Delicate 4-point star flare
        var flareSize = isActive ? 14.5 + pulse * 2.5 : isHovered ? 11.5 : 8.5 + pulse * 1.5;
        drawFourPointFlare(
          ctx,
          pt.x,
          pt.y,
          flareSize,
          isActive ? PALETTE.paleGold : PALETTE.warmGold,
          isActive ? 0.92 : isHovered ? 0.8 : 0.65
        );

        // Luminous star core
        var coreR = isActive ? 4.4 : isHovered ? 3.7 : 3.0;
        ctx.fillStyle = rgba(PALETTE.pearlWhite, isActive ? 1 : 0.92);
        ctx.beginPath();
        ctx.arc(pt.x, pt.y, coreR, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    function loop(now) {
      if (isDestroyed) return;
      var rawDt = (now - lastTime) / 1000;
      lastTime = now;
      var dt = clamp(rawDt, 0.001, 0.05);

      if (!document.hidden) {
        draw(dt);
      }
      rafId = window.requestAnimationFrame(loop);
    }

    resize();

    var resizeObserver = null;
    if (typeof window.ResizeObserver === 'function') {
      resizeObserver = new window.ResizeObserver(function () {
        resize();
      });
      resizeObserver.observe(canvasEl);
    }

    if (!canvasEl.hasAttribute('tabindex')) {
      canvasEl.setAttribute('tabindex', '0');
    }

    window.addEventListener('resize', resize, { passive: true });
    canvasEl.addEventListener('mousemove', onMouseMove);
    canvasEl.addEventListener('mouseleave', onMouseLeave);
    canvasEl.addEventListener('click', onClick);
    canvasEl.addEventListener('touchstart', onTouchStart, { passive: true });
    canvasEl.addEventListener('touchend', onTouchEnd, { passive: true });
    canvasEl.addEventListener('keydown', onKeyDown);

    lastTime = performance.now();
    rafId = window.requestAnimationFrame(loop);

    return {
      selectStar: selectStar,
      destroy: function () {
        isDestroyed = true;
        if (rafId) window.cancelAnimationFrame(rafId);
        if (resizeObserver) resizeObserver.disconnect();
        window.removeEventListener('resize', resize);
        canvasEl.removeEventListener('mousemove', onMouseMove);
        canvasEl.removeEventListener('mouseleave', onMouseLeave);
        canvasEl.removeEventListener('click', onClick);
        canvasEl.removeEventListener('touchstart', onTouchStart);
        canvasEl.removeEventListener('touchend', onTouchEnd);
        canvasEl.removeEventListener('keydown', onKeyDown);
      }
    };
  }

  NoorApp.Canvas = {
    initBackground: initBackground,
    initConstellation: initConstellation,
    bloomAt: function (x, y, intensity) {
      if (bgState && typeof bgState.bloomAt === 'function') {
        bgState.bloomAt(x, y, intensity);
      }
    },
    celebrate: function () {
      if (bgState && typeof bgState.celebrate === 'function') {
        bgState.celebrate();
      }
    }
  };
})(window, document);
