// Модуль вітального віконця сповіщення (при вході на сайт та після реєстрації)
(() => {
  const SESSION_SEEN_KEY = 'kinosvit_welcome_entry_shown_v2';
  let hideTimer = null;

  function show(options = {}) {
    const banner = document.querySelector('#welcomeBanner');
    if (!banner) return;

    if (hideTimer) clearTimeout(hideTimer);

    const iconEl = document.querySelector('#welcomeIcon');
    const eyebrowEl = document.querySelector('#welcomeEyebrow');
    const titleEl = document.querySelector('#welcomeTitle');
    const messageEl = document.querySelector('#welcomeMessage');
    const primaryBtn = document.querySelector('#welcomePrimaryBtn');
    const secondaryBtn = document.querySelector('#welcomeSecondaryBtn');

    if (iconEl) iconEl.textContent = options.icon || '🎬';
    if (eyebrowEl) eyebrowEl.textContent = options.eyebrow || 'КІНОСВІТ ВІТАЄ';
    if (titleEl) titleEl.textContent = options.title || 'Ласкаво просимо!';
    if (messageEl) messageEl.textContent = options.message || '';

    if (primaryBtn) {
      primaryBtn.textContent = options.primaryText || 'До каталогу →';
      if (options.primaryHref) primaryBtn.setAttribute('href', options.primaryHref);
      primaryBtn.onclick = (e) => {
        close();
        if (options.primaryAction) {
          e.preventDefault();
          options.primaryAction();
        }
      };
    }

    if (secondaryBtn) {
      if (options.secondaryText) {
        secondaryBtn.hidden = false;
        secondaryBtn.textContent = options.secondaryText;
        if (options.secondaryHref) secondaryBtn.setAttribute('href', options.secondaryHref);
        secondaryBtn.onclick = (e) => {
          close();
          if (options.secondaryAction) {
            e.preventDefault();
            options.secondaryAction();
          }
        };
      } else {
        secondaryBtn.hidden = true;
      }
    }

    banner.classList.remove('hiding');
    banner.hidden = false;

    // Автоматичне м’яке закриття через 16 секунд
    hideTimer = setTimeout(() => {
      close();
    }, 16000);
  }

  function close() {
    const banner = document.querySelector('#welcomeBanner');
    if (!banner || banner.hidden) return;
    if (hideTimer) clearTimeout(hideTimer);
    banner.classList.add('hiding');
    setTimeout(() => {
      banner.hidden = true;
      banner.classList.remove('hiding');
    }, 300);
  }

  function checkEntryWelcome() {
    const alreadySeen = sessionStorage.getItem(SESSION_SEEN_KEY);
    if (!alreadySeen) {
      sessionStorage.setItem(SESSION_SEEN_KEY, '1');
      setTimeout(() => {
        const user = window.KinoAuth?.current?.();
        if (user) {
          show({
            icon: '👋',
            eyebrow: 'З ПОВЕРНЕННЯМ',
            title: `Привіт, ${user.name}!`,
            message: 'Раді бачити тебе знову в КіноСвіт! Переглядай новинки, знаходь цікаві фільми та перевіряй свіжі анонси й розклад у календарі.',
            primaryText: 'Дивитися каталог →',
            primaryHref: '#catalog',
            secondaryText: 'Календар релізів ▦',
            secondaryHref: '#calendar'
          });
        } else {
          show({
            icon: '🎬',
            eyebrow: 'ЛАСКАВО ПРОСИМО',
            title: 'Вітаємо у КіноСвіт!',
            message: 'Твій затишний простір для хорошого кіно, серіалів та аніме. Обирай улюблені фільми, переглядай новини та слідкуй за релізами!',
            primaryText: 'Дивитися каталог →',
            primaryHref: '#catalog',
            secondaryText: 'Свіжі новини 📰',
            secondaryHref: '#news'
          });
        }
      }, 900);
    }
  }

  function initListeners() {
    document.querySelector('#welcomeClose')?.addEventListener('click', close);
  }

  window.KinoWelcome = {
    show,
    close,
    checkEntryWelcome
  };

  initListeners();
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', checkEntryWelcome);
  } else {
    checkEntryWelcome();
  }
})();
