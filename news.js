// Новини кіно та анонси для КіноСвіт
(() => {
  const NEWS_KEY = 'kinosvit_news_v2';
  const NEWS_SUBS_KEY = 'kinosvit_news_subscriptions_v1';

  const DEFAULT_NEWS = [
    {
      id: 'news-dune-3',
      title: '«Дюна: Месія» — Дені Вільньов офіційно розпочав роботу над триквелом',
      category: 'announcement',
      date: '2026-11-24',
      tag: 'АНОНС',
      art: '🪐',
      movieId: 1,
      summary: 'Режисер Дені Вільньов підтвердив, що сценарій фінальної частини трилогії про Пола Атріда завершено. Тімоті Шаламе, Зендея та Флоренс П’ю повертаються до своїх ролей.',
      content: 'Студія Legendary офіційно затвердила графік зйомок довгоочікуваної стрічки «Дюна: Месія». Дені Вільньов зазначив, що цей фільм стане логічним і драматичним завершенням історії Пола Атріда. Зйомки пройдуть у мальовничих пустелях Йорданії та в павільйонах Будапешта. Вільньов також підтвердив, що Ганс Ціммер уже працює над новими музичними темами. Очікуваний вихід у прокат — кінець 2026 або початок 2027 року.',
      source: 'КіноСвіт Преса'
    },
    {
      id: 'news-avengers-doomsday',
      title: '«Месники: Судний день» — грандіозний кросовер із Робертом Дауні-мол.',
      category: 'casting',
      date: '2026-11-23',
      tag: 'MARVEL',
      art: '🦸',
      movieId: 21,
      summary: 'Marvel Studios розкрила перші деталі появи Доктора Дума. Брати Руссо повернулися у режисерські крісла культової франшизи.',
      content: 'Віктор фон Дум стане центральною фігурою нової ери MCU. Студія підтвердила, що фільм об’єднає новий склад Месників, Людей Ікс та Фантастичну четвірку в епічній битві за мультивсесвіт. Зйомки стартують найближчими місяцями, а стрічка отримає повний український дубляж від провідних акторів дубляжу.',
      source: 'Marvel Insider'
    },
    {
      id: 'news-stranger-things-5',
      title: '«Дивні дива: 5 сезон» — оголошено фінал та список усіх епізодів',
      category: 'release',
      date: '2026-11-22',
      tag: 'СЕРІАЛИ',
      art: '🚲',
      movieId: null,
      summary: 'Брати Даффер анонсували фінал культової саги. Опубліковано офіційний тизер та назви всіх 8 фінальних серій.',
      content: 'Останній сезон серіалу від Netflix стане наймасштабнішим в історії стрімінгу: кожен епізод матиме тривалість понад 70 хвилин, а фінальна битва за Гокінс та Виворіт триватиме понад дві з половиною години. Творці обіцяють розкрити всі таємниці походження Векни та майбутнє Одинадцять.',
      source: 'Netflix Ukraine'
    },
    {
      id: 'news-batman-2',
      title: '«Бетмен: Частина 2» — Метт Рівз завершив сценарій продовження',
      category: 'announcement',
      date: '2026-11-21',
      tag: 'DC',
      art: '🦇',
      movieId: 25,
      summary: 'Роберт Паттінсон знову вдягне плащ Темного лицаря. Зйомки стартують навесні у Великобританії.',
      content: 'Сюжет продовжить похмуру детективну лінію першого фільму та події хітового серіалу «Пінгвін». Ґотем оговтується від повені, а на сцену виходять нові небезпечні кримінальні авторитети. Режисер пообіцяв ще глибше зануритися у психологію молодого Брюса Вейна.',
      source: 'DC Studios'
    },
    {
      id: 'news-arcane-universe',
      title: '«Аркейн» — Riot Games розробляє нові аніме-серіали про Ноксус та Іонію',
      category: 'announcement',
      date: '2026-11-20',
      tag: 'АНІМАЦІЯ',
      art: '⚡',
      movieId: 3,
      summary: 'Успіх «Аркейн» відкрив дорогу для цілої лінійки анімаційних історій за мотивами всесвіту League of Legends.',
      content: 'Французька студія Fortiche продовжує плідну співпрацю з Riot Games. Наступні проєкти досліджуватимуть містичні землі Іонії та мілітаристську імперію Ноксус із новими героями та неповторним авторським художнім стилем.',
      source: 'Animation World'
    },
    {
      id: 'news-jjk-season-3',
      title: '«Магічна битва» — офіційно анонсовано арку «Смертельна міграція»',
      category: 'release',
      date: '2026-11-19',
      tag: 'АНІМЕ',
      art: '✨',
      movieId: 14,
      summary: 'Студія MAPPA поділилася першим поглядом на продовження «Jujutsu Kaisen» та роботу над українським озвученням.',
      content: 'Третій сезон покаже найкривавішу й найзапеклішу арку манґи. Юдзі Ітадорі, Меґумі Фушіґуро та Юта Оккоцу вступають у гру на виживання. Українські глядачі отримають офіційний переклад та озвучення одночасно зі світовою прем’єрою.',
      source: 'Anime News Net'
    },
    {
      id: 'news-mandalorian-grogu',
      title: '«Мандалорець і Ґроґу» — перший тизер майбутнього космічного фільму',
      category: 'trailer',
      date: '2026-11-18',
      tag: 'ФАНТАСТИКА',
      art: '🚀',
      movieId: 18,
      summary: 'Джон Фавро представив ексклюзивні кадри кінопрокатного дебюту Діна Джаріна та маленького Ґроґу на великих екранах.',
      content: 'Фільм стане першим кінотеатральним проєктом за «Зоряними війнами» за останні роки. Глядачів чекають космічні баталії нового покоління, зустріч із залишками Імперії та захоплюючі пригоди на незвіданих планетах.',
      source: 'Star Wars Daily'
    }
  ];

  let activeCategory = 'all';
  let searchQuery = '';

  function read(key, fallback) {
    try {
      return JSON.parse(localStorage.getItem(key)) ?? fallback;
    } catch {
      return fallback;
    }
  }

  function write(key, value) {
    localStorage.setItem(key, JSON.stringify(value));
  }

  function esc(value = '') {
    return String(value ?? '').replace(/[&<>"']/g, c => ({
      '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
    }[c]));
  }

  function getNews() {
    let list = read(NEWS_KEY, null);
    if (!list) {
      list = DEFAULT_NEWS;
      write(NEWS_KEY, list);
    }
    return list;
  }

  function getSubscriptions() {
    return read(NEWS_SUBS_KEY, []);
  }

  function isSubscribed(newsId) {
    return getSubscriptions().includes(newsId);
  }

  function toggleSubscription(newsId) {
    const list = getSubscriptions();
    const index = list.indexOf(newsId);
    let subscribed = false;
    if (index >= 0) {
      list.splice(index, 1);
      subscribed = false;
    } else {
      list.push(newsId);
      subscribed = true;
    }
    write(NEWS_SUBS_KEY, list);

    const newsItem = getNews().find(n => n.id === newsId);
    if (newsItem) {
      if (subscribed) {
        window.KinoNotifications?.showToast?.(
          '🔔 Сповіщення додано',
          `Стежимо за новинами: «${newsItem.title}»`,
          newsItem.art
        );
      } else {
        window.KinoNotifications?.showToast?.(
          '🔕 Сповіщення скасовано',
          `Ви вимкнули сповіщення для новини «${newsItem.title}»`,
          'ℹ️'
        );
      }
    }

    render();
    window.KinoNotifications?.refreshNotifications?.();
  }

  function openNewsDetail(newsId) {
    const item = getNews().find(n => n.id === newsId);
    if (!item) return;

    const dialog = document.querySelector('#newsDetailDialog');
    const body = document.querySelector('#newsDetailBody');
    if (!dialog || !body) return;

    const subscribed = isSubscribed(item.id);
    const relatedMovie = item.movieId ? window.KinoApp?.movies?.().find(m => Number(m.id) === Number(item.movieId)) : null;

    body.innerHTML = `
      <span class="eyebrow">${esc(item.tag)} · ${esc(item.source)}</span>
      <h2 style="font-size:24px; margin: 10px 0 6px;">${esc(item.title)}</h2>
      <div class="news-dialog-meta">
        <span>📅 ${esc(item.date)}</span>
        <span>•</span>
        <span>${esc(item.source)}</span>
        ${relatedMovie ? `<span>•</span> <a href="#movie/${esc(relatedMovie.id)}" class="text-link" id="dialogRelatedMovie">Сторінка фільму <span>→</span></a>` : ''}
      </div>
      <div class="news-dialog-content">
        <p style="font-size:15px; font-weight:600; color:#fff; margin-bottom:14px;">${esc(item.summary)}</p>
        <p>${esc(item.content)}</p>
      </div>
      <div class="news-dialog-actions">
        <button type="button" class="button ${subscribed ? 'button-quiet' : 'button-primary'}" id="dialogToggleSub">
          ${subscribed ? '✓ Ви отримуєте сповіщення' : '🔔 Стежити за цією новиною'}
        </button>
        ${relatedMovie ? `<a href="#movie/${esc(relatedMovie.id)}" class="button button-quiet" id="dialogOpenMovie">Перейти до фільму</a>` : ''}
      </div>
    `;

    body.querySelector('#dialogToggleSub')?.addEventListener('click', () => {
      toggleSubscription(item.id);
      openNewsDetail(item.id);
    });

    body.querySelector('#dialogRelatedMovie')?.addEventListener('click', () => {
      dialog.close();
    });
    body.querySelector('#dialogOpenMovie')?.addEventListener('click', () => {
      dialog.close();
    });

    if (!dialog.open) {
      dialog.showModal();
    }
  }

  function renderNewsCard(item) {
    const subscribed = isSubscribed(item.id);
    return `
      <article class="news-card" data-news-id="${esc(item.id)}">
        <div class="news-card-header">
          <span class="news-tag">${esc(item.tag)}</span>
          <time class="news-date">${esc(item.date)}</time>
        </div>
        <div class="news-art">${esc(item.art)}</div>
        <h3 class="news-title">${esc(item.title)}</h3>
        <p class="news-summary">${esc(item.summary)}</p>
        <div class="news-card-footer">
          <button type="button" class="news-read-btn" data-read-news="${esc(item.id)}">
            Читати повністю →
          </button>
          <button type="button" class="news-notif-toggle ${subscribed ? 'subscribed' : ''}" data-sub-news="${esc(item.id)}" title="${subscribed ? 'Скасувати сповіщення' : 'Отримувати сповіщення'}">
            ${subscribed ? '✓ У сповіщеннях' : '🔔 Сповіщати'}
          </button>
        </div>
      </article>
    `;
  }

  function render() {
    const grid = document.querySelector('#newsGrid');
    const empty = document.querySelector('#newsEmpty');
    if (!grid) return;

    const all = getNews();
    const query = searchQuery.trim().toLowerCase();

    const filtered = all.filter(item => {
      const matchCat = activeCategory === 'all' || item.category === activeCategory;
      const matchSearch = !query ||
        item.title.toLowerCase().includes(query) ||
        item.summary.toLowerCase().includes(query) ||
        item.tag.toLowerCase().includes(query);
      return matchCat && matchSearch;
    });

    grid.innerHTML = filtered.map(renderNewsCard).join('');
    if (empty) empty.hidden = filtered.length > 0;

    grid.querySelectorAll('[data-read-news]').forEach(btn => {
      btn.addEventListener('click', () => openNewsDetail(btn.dataset.readNews));
    });

    grid.querySelectorAll('[data-sub-news]').forEach(btn => {
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        toggleSubscription(btn.dataset.subNews);
      });
    });
  }

  function initListeners() {
    // Категорії
    document.querySelectorAll('.news-tab').forEach(tab => {
      tab.addEventListener('click', () => {
        document.querySelectorAll('.news-tab').forEach(t => t.classList.remove('selected'));
        tab.classList.add('selected');
        activeCategory = tab.dataset.newsCategory || 'all';
        render();
      });
    });

    // Пошук
    const searchInput = document.querySelector('#newsSearchInput');
    searchInput?.addEventListener('input', (e) => {
      searchQuery = e.target.value;
      render();
    });

    // Закриття діалогу новини
    document.querySelector('#newsDetailClose')?.addEventListener('click', () => {
      document.querySelector('#newsDetailDialog')?.close();
    });
    const dialog = document.querySelector('#newsDetailDialog');
    dialog?.addEventListener('click', (e) => {
      if (e.target === dialog) dialog.close();
    });
  }

  // Експорт у глобальний простір
  window.KinoNews = {
    render,
    getNews,
    openNewsDetail,
    isSubscribed,
    toggleSubscription,
    getSubscriptions
  };

  initListeners();
  if (location.hash === '#news') {
    render();
  }
})();
