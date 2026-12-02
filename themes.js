// Модуль палітр дизайну та сезонних ефектів (доступно лише підписникам)
(() => {
  const THEME_KEY = 'kinosvit_subscriber_theme_v1';
  const SNOW_KEY = 'kinosvit_subscriber_snow_v1';

  const PALETTES = [
    { id: 'gold', name: 'Золота класика', swatch: '#f4b942', bg: '#101116' },
    { id: 'emerald', name: 'Смарагдовий неон', swatch: '#4ade80', bg: '#0b1411' },
    { id: 'amethyst', name: 'Кібер-аметист', swatch: '#b388ff', bg: '#100e1c' },
    { id: 'crimson', name: 'Рубіновий IMAX', swatch: '#ff5e6c', bg: '#160d11' },
    { id: 'frost', name: 'Зимовий лід', swatch: '#5cc8ff', bg: '#0b131d' }
  ];

  const MONTH_NAMES_UK = [
    'Січень', 'Лютий', 'Березень', 'Квітень', 'Травень', 'Червень',
    'Липень', 'Серпень', 'Вересень', 'Жовтень', 'Листопад', 'Грудень'
  ];

  function currentEmail() {
    return (window.KinoAuth?.current?.()?.email || 'guest').toLowerCase();
  }

  function scoped(base) {
    return `${base}_${currentEmail()}`;
  }

  function isSubscribed() {
    return Boolean(window.KinoLiqPay?.hasPro?.());
  }

  function currentSeasonInfo() {
    const month = new Date().getMonth();
    const monthName = MONTH_NAMES_UK[month];
    if ([11, 0, 1].includes(month)) {
      return {
        id: 'winter',
        icon: '❄️',
        title: `Зимовий сезон · ${monthName}`,
        effectName: 'Снігопад на задньому плані',
        desc: `Зараз ${monthName.toLowerCase()} — м’який сніг на фоні сайту лише для підписників.`
      };
    }
    if ([2, 3, 4].includes(month)) {
      return {
        id: 'spring',
        icon: '🌸',
        title: `Весняний сезон · ${monthName}`,
        effectName: 'Весняне мерехтіння',
        desc: `Сезонна атмосфера (${monthName.toLowerCase()}) для підписників.`
      };
    }
    if ([5, 6, 7].includes(month)) {
      return {
        id: 'summer',
        icon: '✨',
        title: `Літній сезон · ${monthName}`,
        effectName: 'Сяйво вечірнього кіно',
        desc: `Сезонна атмосфера (${monthName.toLowerCase()}) для підписників.`
      };
    }
    return {
      id: 'autumn',
      icon: '🍂',
      title: `Осінній сезон · ${monthName}`,
      effectName: 'Золотий листопад',
      desc: `Сезонна атмосфера (${monthName.toLowerCase()}) для підписників.`
    };
  }

  function getSavedTheme() {
    const raw = localStorage.getItem(scoped(THEME_KEY)) || 'gold';
    return PALETTES.some(p => p.id === raw) ? raw : 'gold';
  }

  function setSavedTheme(themeId) {
    if (!isSubscribed()) {
      promptSubscription('Зміна палітри дизайну доступна лише для підписників.');
      return false;
    }
    localStorage.setItem(scoped(THEME_KEY), themeId);
    applyTheme();
    renderAllStudios();
    const palette = PALETTES.find(p => p.id === themeId);
    window.KinoNotifications?.showToast?.(
      '🎨 Палітру оновлено',
      `Застосовано дизайн «${palette?.name || themeId}»`,
      '✨'
    );
    return true;
  }

  function isSeasonalEnabled() {
    if (!isSubscribed()) return false;
    const saved = localStorage.getItem(scoped(SNOW_KEY));
    // Для підписників у сезон сніг увімкнений за замовчуванням
    return saved === null ? true : saved === '1';
  }

  function toggleSeasonal() {
    if (!isSubscribed()) {
      promptSubscription('Сезонний снігопад доступний лише для підписників.');
      return false;
    }
    const next = !isSeasonalEnabled();
    localStorage.setItem(scoped(SNOW_KEY), next ? '1' : '0');
    applySeasonalEffect();
    renderAllStudios();
    window.KinoNotifications?.showToast?.(
      next ? '❄️ Сезонний ефект увімкнено' : 'Сезонний ефект вимкнено',
      next ? 'На задньому плані пішов сніг (бонус підписника).' : 'Фонову анімацію призупинено.',
      next ? '❄️' : 'ℹ️'
    );
    return next;
  }

  function promptSubscription(reason) {
    window.KinoNotifications?.showToast?.(
      '🔒 Лише для підписників',
      `${reason} Обери рівень підписки від 100 ₴/міс.`,
      '👑'
    );
    window.KinoLiqPay?.openPlan?.('pro');
  }

  function applyTheme() {
    const active = isSubscribed() ? getSavedTheme() : 'gold';
    if (active === 'gold') {
      document.documentElement.removeAttribute('data-kino-theme');
    } else {
      document.documentElement.setAttribute('data-kino-theme', active);
    }
  }

  // Анімація снігу / сезонних частинок на <canvas id="seasonalCanvas">
  let animId = null;
  let particles = [];
  let resizeHandlerBound = false;

  function ensureCanvas() {
    let canvas = document.querySelector('#seasonalCanvas');
    if (!canvas) {
      canvas = document.createElement('canvas');
      canvas.id = 'seasonalCanvas';
      canvas.setAttribute('aria-hidden', 'true');
      document.body.prepend(canvas);
    }
    return canvas;
  }

  function createParticle(width, height, randomY = false) {
    const season = currentSeasonInfo().id;
    const radius = season === 'winter' ? 1.4 + Math.random() * 2.8 : 1.5 + Math.random() * 2.4;
    return {
      x: Math.random() * width,
      y: randomY ? Math.random() * height : -10 - Math.random() * 40,
      r: radius,
      speedY: 0.45 + Math.random() * 1.15,
      speedX: (Math.random() - 0.5) * 0.45,
      driftPhase: Math.random() * Math.PI * 2,
      alpha: 0.22 + Math.random() * 0.45
    };
  }

  function stopSeasonalCanvas() {
    if (animId) {
      cancelAnimationFrame(animId);
      animId = null;
    }
    const canvas = document.querySelector('#seasonalCanvas');
    if (canvas) {
      const ctx = canvas.getContext('2d');
      ctx?.clearRect(0, 0, canvas.width, canvas.height);
      canvas.hidden = true;
    }
  }

  function startSeasonalCanvas() {
    const canvas = ensureCanvas();
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    canvas.hidden = false;

    const resize = () => {
      canvas.width = window.innerWidth;
      canvas.height = window.innerHeight;
      const targetCount = Math.min(95, Math.max(40, Math.floor((canvas.width * canvas.height) / 18000)));
      if (particles.length !== targetCount) {
        particles = Array.from({ length: targetCount }, () => createParticle(canvas.width, canvas.height, true));
      }
    };

    resize();
    if (!resizeHandlerBound) {
      window.addEventListener('resize', () => {
        if (isSeasonalEnabled()) resize();
      });
      resizeHandlerBound = true;
    }

    if (animId) return; // Вже запущено

    const seasonId = currentSeasonInfo().id;
    const step = () => {
      if (!isSeasonalEnabled()) {
        stopSeasonalCanvas();
        return;
      }

      const w = canvas.width;
      const h = canvas.height;
      ctx.clearRect(0, 0, w, h);

      for (let i = 0; i < particles.length; i++) {
        const p = particles[i];
        p.driftPhase += 0.015;
        p.y += p.speedY;
        p.x += p.speedX + Math.sin(p.driftPhase) * 0.35;

        if (p.y > h + 12) {
          particles[i] = createParticle(w, h, false);
          continue;
        }
        if (p.x > w + 10) p.x = -10;
        if (p.x < -10) p.x = w + 10;

        ctx.beginPath();
        ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
        if (seasonId === 'winter') {
          ctx.fillStyle = `rgba(232, 244, 255, ${p.alpha})`;
        } else if (seasonId === 'spring') {
          ctx.fillStyle = `rgba(255, 198, 224, ${p.alpha})`;
        } else if (seasonId === 'autumn') {
          ctx.fillStyle = `rgba(244, 185, 66, ${p.alpha})`;
        } else {
          ctx.fillStyle = `rgba(255, 240, 175, ${p.alpha})`;
        }
        ctx.fill();
      }

      animId = requestAnimationFrame(step);
    };

    animId = requestAnimationFrame(step);
  }

  function applySeasonalEffect() {
    if (isSeasonalEnabled()) {
      startSeasonalCanvas();
    } else {
      stopSeasonalCanvas();
    }
  }

  function renderStudio(container, { compact = false } = {}) {
    if (!container) return;
    const subscribed = isSubscribed();
    const activeTheme = subscribed ? getSavedTheme() : 'gold';
    const snowOn = isSeasonalEnabled();
    const season = currentSeasonInfo();
    const pro = window.KinoLiqPay?.getProStatus?.();

    container.className = `${compact ? 'profile-studio' : 'subscriber-studio'} ${subscribed ? '' : 'is-locked'}`;
    container.innerHTML = `
      <div class="studio-head">
        <div>
          <strong>🎨 Оформлення та сезонні фічі</strong>
          <small>${subscribed
            ? `Активний рівень: ${pro?.badge || 'PRO'} · змінюй палітру сайту та ефекти в один клік.`
            : 'Зміна палітри сайту та сніг на фоні відкриваються після оформлення будь-якої підписки.'}</small>
        </div>
        <span class="studio-lock-pill ${subscribed ? 'unlocked' : ''}">
          ${subscribed ? `✓ Відкрито (${pro?.badge || 'PRO'})` : '🔒 Тільки підписникам'}
        </span>
      </div>

      <div class="palette-grid" role="group" aria-label="Палітра дизайну сайту">
        ${PALETTES.map(p => `
          <button type="button"
            class="palette-btn ${activeTheme === p.id ? 'active' : ''} ${subscribed ? '' : 'locked'}"
            data-select-palette="${p.id}"
            title="${subscribed ? p.name : 'Оформи підписку, щоб змінити палітру'}">
            <span class="palette-swatch" style="background: linear-gradient(135deg, ${p.swatch}, ${p.bg});"></span>
            <span class="palette-name">${p.name}</span>
          </button>
        `).join('')}
      </div>

      <div class="seasonal-row">
        <div class="seasonal-info">
          <div class="seasonal-icon" aria-hidden="true">${season.icon}</div>
          <div>
            <strong>${season.title} · ${season.effectName}</strong>
            <small>${season.desc}</small>
          </div>
        </div>
        <button type="button"
          class="seasonal-toggle-btn ${snowOn ? 'active' : ''} ${subscribed ? '' : 'locked'}"
          data-toggle-seasonal>
          ${!subscribed ? '🔒 Відкрити з підпискою' : snowOn ? '❄️ Сніг увімкнено' : 'Увімкнути сніг ❄️'}
        </button>
      </div>
    `;

    container.querySelectorAll('[data-select-palette]').forEach(btn => {
      btn.addEventListener('click', () => setSavedTheme(btn.dataset.selectPalette));
    });

    container.querySelector('[data-toggle-seasonal]')?.addEventListener('click', () => {
      toggleSeasonal();
    });
  }

  function renderAllStudios() {
    renderStudio(document.querySelector('#subscriberStudio'), { compact: false });
    const profileStudio = document.querySelector('#profilePanel .profile-studio');
    if (profileStudio) {
      renderStudio(profileStudio, { compact: true });
    }
  }

  function syncState() {
    applyTheme();
    applySeasonalEffect();
    renderAllStudios();
  }

  window.KinoThemes = {
    PALETTES,
    syncState,
    renderStudio,
    setSavedTheme,
    toggleSeasonal,
    isSeasonalEnabled,
    currentSeasonInfo
  };

  window.addEventListener('liqpaychange', syncState);
  window.addEventListener('authchange', syncState);

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', syncState);
  } else {
    syncState();
  }
})();
