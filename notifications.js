// Модуль сповіщень та анонсів для КіноСвіт
(() => {
  const READ_KEY = 'kinosvit_notifications_read_v1';
  const DISMISSED_KEY = 'kinosvit_notifications_dismissed_v1';
  const CUSTOM_REMINDERS_KEY = 'kinosvit_custom_reminders_v1';
  const CALENDAR_EVENTS_KEY = 'kinosvit_calendar_events_v1';
  const FOLLOW_KEY = 'kinosvit_calendar_follows_v1';

  let activeFilter = 'all';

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

  function user() {
    return window.KinoAuth?.current?.() || null;
  }

  function userFollows() {
    const email = user()?.email?.toLowerCase();
    return email ? read(`${FOLLOW_KEY}_${email}`, []) : [];
  }

  function getReadIds() {
    return read(READ_KEY, []);
  }

  function markAsRead(id) {
    const list = getReadIds();
    if (!list.includes(id)) {
      list.push(id);
      write(READ_KEY, list);
    }
    updateBadge();
    render();
  }

  function markAsUnread(id) {
    let list = getReadIds();
    list = list.filter(item => item !== id);
    write(READ_KEY, list);
    updateBadge();
    render();
  }

  function markAllAsRead() {
    const all = collectNotifications();
    const allIds = all.map(n => n.id);
    write(READ_KEY, allIds);
    showToast('✓ Усі прочитано', 'Всі сповіщення позначено як прочитані', '✓');
    updateBadge();
    render();
  }

  function getDismissedIds() {
    return read(DISMISSED_KEY, []);
  }

  function dismissNotification(id) {
    const list = getDismissedIds();
    if (!list.includes(id)) {
      list.push(id);
      write(DISMISSED_KEY, list);
    }
    updateBadge();
    render();
  }

  function getCustomReminders() {
    return read(CUSTOM_REMINDERS_KEY, []);
  }

  function saveCustomReminder(reminder) {
    const list = getCustomReminders();
    list.unshift(reminder);
    write(CUSTOM_REMINDERS_KEY, list);
    showToast('🔔 Нагадування додано', `Створено сповіщення: «${reminder.title}»`, '📅');
    updateBadge();
    render();
  }

  function collectNotifications() {
    const dismissed = getDismissedIds();
    const readIds = getReadIds();
    const follows = userFollows();
    const movies = window.KinoApp?.movies?.() || [];
    const notifications = [];

    // 1. Сповіщення з календаря релізів
    const calEvents = read(CALENDAR_EVENTS_KEY, []);
    for (const evt of calEvents) {
      const id = `notif-cal-${evt.id || evt.date + '-' + evt.movieId}`;
      if (dismissed.includes(id)) continue;

      const movie = movies.find(m => Number(m.id) === Number(evt.movieId));
      const movieTitle = movie ? movie.title : (evt.title || 'Фільм');
      const isFollowed = follows.some(f => Number(f.movieId) === Number(evt.movieId));

      let badge = 'ПРЕМ’ЄРА';
      let badgeType = 'badge-release';
      let title = `Прем'єра: ${movieTitle}`;
      let text = `Заплановано на ${evt.date}${evt.time ? ' о ' + evt.time : ''}. ${evt.note || ''}`;

      if (evt.kind === 'episode') {
        badge = 'НОВА СЕРІЯ';
        badgeType = 'badge-episode';
        title = `Нова серія: ${movieTitle}`;
        text = `${evt.season ? evt.season + ' сезон, ' : ''}${evt.episode ? evt.episode + ' серія. ' : ''}${evt.audio ? 'Озвучення: ' + evt.audio + '. ' : ''}${evt.eta ? 'Очікується: ' + evt.eta : ''}`;
      } else if (evt.kind === 'dub') {
        badge = 'ОЗВУЧЕННЯ';
        badgeType = 'badge-dub';
        title = `Вихід озвучення: ${movieTitle}`;
        text = `${evt.audio || 'Українська озвучка'} очікується ${evt.date}${evt.time ? ' о ' + evt.time : ''}. ${evt.eta || ''}`;
      } else if (evt.kind === 'free') {
        badge = 'БЕЗКОШТОВНО';
        badgeType = 'badge-free';
        title = `Безкоштовний перегляд: ${movieTitle}`;
        text = `Старт відкритого доступу з ${evt.date}. Не пропустіть вихідні з хорошим кіно!`;
      }

      notifications.push({
        id,
        rawId: evt.id,
        movieId: evt.movieId,
        kind: evt.kind === 'dub' ? 'dub' : evt.kind === 'free' ? 'release' : evt.kind,
        badge,
        badgeType,
        art: movie?.art || '🎬',
        title,
        text,
        date: evt.date,
        time: evt.time || '',
        link: movie ? `#movie/${movie.id}` : '#calendar',
        linkLabel: movie ? 'До фільму →' : 'У календар →',
        isFollowed,
        isRead: readIds.includes(id),
        timestamp: new Date(`${evt.date}T${evt.time || '12:00'}:00`).getTime() || Date.now()
      });
    }

    // 2. Сповіщення з новин та анонсів
    const newsList = window.KinoNews?.getNews?.() || [];
    const newsSubs = window.KinoNews?.getSubscriptions?.() || [];

    for (const item of newsList) {
      const id = `notif-news-${item.id}`;
      if (dismissed.includes(id)) continue;

      const isSub = newsSubs.includes(item.id);
      const isAnnouncement = item.category === 'announcement' || item.tag === 'АНОНС';

      // Показуємо всі анонси та новини, на які користувач підписався, або всі свіжі релізи
      notifications.push({
        id,
        rawId: item.id,
        movieId: item.movieId,
        kind: isAnnouncement ? 'announcement' : 'news',
        badge: isSub ? '★ ПІДПИСКА' : (item.tag || 'АНОНС'),
        badgeType: isSub ? 'badge-followed' : 'badge-announcement',
        art: item.art || '📰',
        title: item.title,
        text: item.summary,
        date: item.date,
        time: '',
        link: '#news',
        linkLabel: 'Читати новину →',
        newsId: item.id,
        isFollowed: isSub,
        isRead: readIds.includes(id),
        timestamp: new Date(`${item.date}T10:00:00`).getTime() || Date.now()
      });
    }

    // 3. Користувацькі власні нагадування
    const customReminders = getCustomReminders();
    for (const rem of customReminders) {
      const id = `notif-cust-${rem.id}`;
      if (dismissed.includes(id)) continue;

      const movie = rem.movieId ? movies.find(m => Number(m.id) === Number(rem.movieId)) : null;

      notifications.push({
        id,
        rawId: rem.id,
        movieId: rem.movieId,
        kind: rem.kind || 'announcement',
        badge: 'МОЄ СПОВІЩЕННЯ',
        badgeType: 'badge-followed',
        art: movie?.art || '⏰',
        title: rem.title,
        text: rem.note || `Заплановано на ${rem.date} ${rem.time || ''}`,
        date: rem.date,
        time: rem.time || '',
        link: movie ? `#movie/${movie.id}` : '#notifications',
        linkLabel: movie ? 'До фільму →' : 'Деталі →',
        isFollowed: true,
        isRead: readIds.includes(id),
        timestamp: new Date(`${rem.date}T${rem.time || '10:00'}:00`).getTime() || Date.now()
      });
    }

    // Сортування: спочатку новіші
    return notifications.sort((a, b) => b.timestamp - a.timestamp);
  }

  function updateBadge() {
    const notifications = collectNotifications();
    const unread = notifications.filter(n => !n.isRead);
    const badge = document.querySelector('#navNotificationsBadge');
    const countAll = document.querySelector('#notifCountAll');
    const countUnread = document.querySelector('#notifCountUnread');

    if (badge) {
      badge.hidden = true;
    }

    if (countAll) countAll.textContent = notifications.length;
    if (countUnread) countUnread.textContent = unread.length;
  }

  function renderCard(n) {
    return `
      <article class="notification-card ${n.isRead ? '' : 'is-unread'}" data-notif-id="${esc(n.id)}">
        <div class="notification-icon-wrap" aria-hidden="true">
          ${esc(n.art)}
        </div>
        <div class="notification-content">
          <div class="notification-meta">
            <span class="notif-badge ${esc(n.badgeType)}">${esc(n.badge)}</span>
            ${n.isFollowed ? '<span class="notif-badge badge-followed">⭐ Твоя підписка</span>' : ''}
            <span class="notif-time">📅 ${esc(n.date)}${n.time ? ' · ' + esc(n.time) : ''}</span>
          </div>
          <h3 class="notification-title">${esc(n.title)}</h3>
          <p class="notification-text">${esc(n.text)}</p>
        </div>
        <div class="notification-actions">
          ${n.newsId ? `<button type="button" class="notif-action-btn primary" data-open-news="${esc(n.newsId)}">Читати новину →</button>` : `<a href="${esc(n.link)}" class="notif-action-btn primary">${esc(n.linkLabel)}</a>`}
          <button type="button" class="notif-action-btn" data-toggle-read="${esc(n.id)}" title="${n.isRead ? 'Позначити як нове' : 'Позначити як прочитане'}">
            ${n.isRead ? 'Непрочитане' : '✓ Прочитано'}
          </button>
          <button type="button" class="notif-dismiss-btn" data-dismiss="${esc(n.id)}" aria-label="Видалити сповіщення" title="Видалити сповіщення">
            ✕
          </button>
        </div>
      </article>
    `;
  }

  function render() {
    const listContainer = document.querySelector('#notificationsList');
    const emptyState = document.querySelector('#notificationsEmpty');
    if (!listContainer) return;

    const all = collectNotifications();

    const filtered = all.filter(n => {
      if (activeFilter === 'unread') return !n.isRead;
      if (activeFilter === 'release') return n.kind === 'release' || n.kind === 'episode';
      if (activeFilter === 'announcement') return n.kind === 'announcement' || n.kind === 'news';
      if (activeFilter === 'dub') return n.kind === 'dub';
      if (activeFilter === 'follows') return n.isFollowed;
      return true;
    });

    listContainer.innerHTML = filtered.map(renderCard).join('');
    if (emptyState) emptyState.hidden = filtered.length > 0;

    // Обробники
    listContainer.querySelectorAll('[data-toggle-read]').forEach(btn => {
      btn.addEventListener('click', () => {
        const id = btn.dataset.toggleRead;
        const isRead = getReadIds().includes(id);
        if (isRead) markAsUnread(id);
        else markAsRead(id);
      });
    });

    listContainer.querySelectorAll('[data-dismiss]').forEach(btn => {
      btn.addEventListener('click', () => {
        dismissNotification(btn.dataset.dismiss);
      });
    });

    listContainer.querySelectorAll('[data-open-news]').forEach(btn => {
      btn.addEventListener('click', () => {
        markAsRead(btn.closest('.notification-card')?.dataset.notifId);
        window.KinoNews?.openNewsDetail?.(btn.dataset.openNews);
      });
    });

    updateBadge();
  }

  function showToast(title, message, icon = '🔔') {
    const container = document.querySelector('#toastContainer');
    if (!container) return;

    const toast = document.createElement('div');
    toast.className = 'toast-card';
    toast.innerHTML = `
      <div class="toast-icon">${esc(icon)}</div>
      <div class="toast-body">
        <div class="toast-title">${esc(title)}</div>
        <div class="toast-message">${esc(message)}</div>
      </div>
      <button class="toast-close" aria-label="Закрити">×</button>
    `;

    toast.querySelector('.toast-close').addEventListener('click', () => {
      toast.classList.add('hiding');
      window.setTimeout(() => toast.remove(), 250);
    });

    container.appendChild(toast);

    window.setTimeout(() => {
      if (toast.isConnected) {
        toast.classList.add('hiding');
        window.setTimeout(() => toast.remove(), 250);
      }
    }, 4500);
  }

  function populateMovieSelect() {
    const select = document.querySelector('#reminderMovieSelect');
    if (!select) return;
    const movies = window.KinoApp?.movies?.() || [];
    select.innerHTML = '<option value="">Без прив’язки до каталогу</option>' +
      movies.map(m => `<option value="${esc(m.id)}">${esc(m.title)} (${esc(m.year)})</option>`).join('');
  }

  function initListeners() {
    // Вкладки фільтрів
    document.querySelectorAll('.notif-tab').forEach(tab => {
      tab.addEventListener('click', () => {
        document.querySelectorAll('.notif-tab').forEach(t => t.classList.remove('selected'));
        tab.classList.add('selected');
        activeFilter = tab.dataset.filter || 'all';
        render();
      });
    });

    // Кнопка "Прочитати всі"
    document.querySelector('#notifMarkAllRead')?.addEventListener('click', markAllAsRead);

    // Додати власне нагадування
    const customBtn = document.querySelector('#notifAddCustomBtn');
    const customDialog = document.querySelector('#customReminderDialog');
    const customForm = document.querySelector('#customReminderForm');
    const customClose = document.querySelector('#customReminderClose');

    customBtn?.addEventListener('click', () => {
      populateMovieSelect();
      customForm?.reset();
      const dateInput = customForm?.querySelector('[name="date"]');
      if (dateInput) {
        const tomorrow = new Date();
        tomorrow.setDate(tomorrow.getDate() + 1);
        dateInput.value = tomorrow.toISOString().split('T')[0];
      }
      customDialog?.showModal();
    });

    customClose?.addEventListener('click', () => customDialog?.close());
    customDialog?.addEventListener('click', (e) => {
      if (e.target === customDialog) customDialog.close();
    });

    customForm?.addEventListener('submit', (e) => {
      e.preventDefault();
      const data = new FormData(customForm);
      const reminder = {
        id: 'cust-' + Date.now(),
        title: String(data.get('title')).trim(),
        date: String(data.get('date')),
        time: String(data.get('time') || '10:00'),
        kind: String(data.get('kind') || 'announcement'),
        movieId: data.get('movieId') ? Number(data.get('movieId')) : null,
        note: String(data.get('note') || '').trim()
      };
      saveCustomReminder(reminder);
      customDialog?.close();
    });

    // Кнопка браузерних сповіщень
    document.querySelector('#notifEnablePush')?.addEventListener('click', async () => {
      const notice = document.querySelector('#notificationsStatusNotice');
      if (!('Notification' in window)) {
        if (notice) {
          notice.hidden = false;
          notice.textContent = 'Цей браузер не підтримує системні Web Notifications. Сповіщення показуються безпосередньо на сайті.';
        }
        showToast('Сповіщення сайту', 'Нагадування активні всередині вкладки КіноСвіт', 'ℹ️');
        return;
      }

      try {
        const permission = await Notification.requestPermission();
        if (permission === 'granted') {
          if (notice) {
            notice.hidden = false;
            notice.textContent = '✓ Системні сповіщення увімкнено! Ви отримуватимете анонси та нагадування про прем’єри.';
          }
          showToast('🔔 Дозволено', 'Системні сповіщення активовано', '✓');
          new Notification('КіноСвіт · Сповіщення', {
            body: 'Сповіщення успішно налаштовані! Ми нагадаємо про гарячі анонси та релізи.'
          });
        } else {
          if (notice) {
            notice.hidden = false;
            notice.textContent = 'Системні сповіщення вимкнено в налаштуваннях браузера. Сповіщення продовжують працювати на цій вкладці.';
          }
          showToast('Сповіщення', 'Працюють на сторінці КіноСвіт', 'ℹ️');
        }
      } catch (err) {
        if (notice) {
          notice.hidden = false;
          notice.textContent = 'Сповіщення працюють на сайті.';
        }
      }
    });
  }

  window.KinoNotifications = {
    render,
    updateBadge,
    showToast,
    refreshNotifications: () => {
      updateBadge();
      render();
    }
  };

  initListeners();
  updateBadge();
  if (location.hash === '#notifications') {
    render();
  }
})();
