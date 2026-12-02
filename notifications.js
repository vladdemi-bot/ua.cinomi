// Модуль сповіщень, власних нагадувань та анонсів для КіноСвіт
(() => {
  const READ_KEY = 'kinosvit_notifications_read_v1';
  const DISMISSED_KEY = 'kinosvit_notifications_dismissed_v1';
  const CUSTOM_REMINDERS_KEY = 'kinosvit_custom_reminders_v1';
  const SENT_REMINDERS_KEY = 'kinosvit_sent_custom_reminders_v1';
  const CALENDAR_EVENTS_KEY = 'kinosvit_calendar_events_v1';
  const FOLLOW_KEY = 'kinosvit_calendar_follows_v1';
  const DELIVERED_SESSION_KEY = 'kinosvit_unread_delivered_v2';

  let activeFilter = 'all';
  let lastAuthKey = null;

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

  function localIsoDate(date = new Date()) {
    return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
  }

  function localTimeHHMM(date = new Date()) {
    return `${String(date.getHours()).padStart(2, '0')}:${String(date.getMinutes()).padStart(2, '0')}`;
  }

  function user() {
    return window.KinoAuth?.current?.() || null;
  }

  function authKey() {
    return (user()?.email || 'guest').toLowerCase();
  }

  function userFollows() {
    const email = user()?.email?.toLowerCase();
    return email ? read(`${FOLLOW_KEY}_${email}`, []) : [];
  }

  function getReadIds() {
    return read(READ_KEY, []);
  }

  function markAsRead(id) {
    if (!id) return;
    const list = getReadIds();
    if (!list.includes(id)) {
      list.push(id);
      write(READ_KEY, list);
    }
    updateBadge();
    render();
  }

  function markAsUnread(id) {
    if (!id) return;
    const list = getReadIds().filter(item => item !== id);
    write(READ_KEY, list);
    updateBadge();
    render();
  }

  function markAllAsRead() {
    const all = collectNotifications();
    const allIds = all.map(n => n.id);
    write(READ_KEY, allIds);
    clearDigestToasts();
    showToast('✓ Усі прочитано', 'Всі сповіщення позначено як прочитані', '✓');
    updateBadge();
    render();
  }

  function getDismissedIds() {
    return read(DISMISSED_KEY, []);
  }

  function dismissNotification(id) {
    if (!id) return;
    if (id.startsWith('notif-cust-')) {
      const rawId = id.slice('notif-cust-'.length);
      const customList = getCustomReminders().filter(r => String(r.id) !== rawId);
      write(CUSTOM_REMINDERS_KEY, customList);
    } else {
      const list = getDismissedIds();
      if (!list.includes(id)) {
        list.push(id);
        write(DISMISSED_KEY, list);
      }
    }
    updateBadge();
    render();
  }

  function getCustomReminders() {
    return read(CUSTOM_REMINDERS_KEY, []);
  }

  function getSentReminderIds() {
    return read(SENT_REMINDERS_KEY, []);
  }

  function markReminderSent(rawId) {
    const sent = getSentReminderIds();
    if (!sent.includes(rawId)) {
      sent.push(rawId);
      write(SENT_REMINDERS_KEY, sent);
    }
  }

  function sendReminderPopup(rem, { prefix = '⏰ Нагадування' } = {}) {
    const movies = window.KinoApp?.movies?.() || [];
    const movie = rem.movieId ? movies.find(m => Number(m.id) === Number(rem.movieId)) : null;
    const bodyText = rem.note
      ? `${rem.title} — ${rem.note}`
      : `${rem.title} (${rem.date}${rem.time ? ' о ' + rem.time : ''})`;

    const actions = [];
    if (movie) {
      actions.push({
        label: 'До фільму →',
        href: `#movie/${movie.id}`,
        primary: true
      });
    } else {
      actions.push({
        label: 'У сповіщення →',
        href: '#notifications',
        primary: true
      });
    }
    actions.push({
      label: '✓ Прочитано',
      onClick: () => markAsRead(`notif-cust-${rem.id}`)
    });

    showToast(prefix, bodyText, movie?.art || '⏰', {
      duration: 12000,
      actions
    });

    if ('Notification' in window && Notification.permission === 'granted') {
      try {
        new Notification(`КіноСвіт · ${rem.title}`, { body: bodyText });
      } catch {
        // Ігноруємо обмеження середовища без фокусу/SW
      }
    }
  }

  function saveCustomReminder(reminder, notifyNow = true) {
    const list = getCustomReminders();
    list.unshift(reminder);
    write(CUSTOM_REMINDERS_KEY, list);

    const scheduledMs = new Date(`${reminder.date}T${reminder.time || '00:00'}:00`).getTime();
    const isDueNow = Number.isFinite(scheduledMs) && scheduledMs <= Date.now() + 60000;

    if (notifyNow || isDueNow) {
      if (isDueNow) markReminderSent(reminder.id);
      sendReminderPopup(reminder, { prefix: '🔔 Моє нагадування' });
    } else {
      showToast(
        '📅 Нагадування заплановано',
        `«${reminder.title}» — сповіщення прийде ${reminder.date} о ${reminder.time || '10:00'}`,
        '⏰',
        { duration: 7000 }
      );
    }

    updateBadge();
    render();
  }

  function checkDueReminders() {
    const now = Date.now();
    const sent = getSentReminderIds();
    const list = getCustomReminders();
    const triggeredIds = [];
    let changed = false;

    for (const rem of list) {
      if (sent.includes(rem.id)) continue;
      const dueMs = new Date(`${rem.date}T${rem.time || '00:00'}:00`).getTime();
      if (Number.isFinite(dueMs) && dueMs <= now) {
        sent.push(rem.id);
        changed = true;
        triggeredIds.push(`notif-cust-${rem.id}`);
        sendReminderPopup(rem, { prefix: '⏰ Час нагадування' });
      }
    }

    if (changed) {
      write(SENT_REMINDERS_KEY, sent);
    }
    return triggeredIds;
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
        isCustom: true,
        movieId: rem.movieId,
        kind: rem.kind || 'announcement',
        badge: 'МОЄ СПОВІЩЕННЯ',
        badgeType: 'badge-followed',
        art: movie?.art || '⏰',
        title: rem.title,
        text: rem.note || `Заплановано на ${rem.date}${rem.time ? ' о ' + rem.time : ''}`,
        date: rem.date,
        time: rem.time || '',
        link: movie ? `#movie/${movie.id}` : '#notifications',
        linkLabel: movie ? 'До фільму →' : 'Показати вікно',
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
    let primaryAction = `<a href="${esc(n.link)}" class="notif-action-btn primary">${esc(n.linkLabel)}</a>`;
    if (n.newsId) {
      primaryAction = `<button type="button" class="notif-action-btn primary" data-open-news="${esc(n.newsId)}">Читати новину →</button>`;
    } else if (n.isCustom && !n.movieId) {
      primaryAction = `<button type="button" class="notif-action-btn primary" data-trigger-reminder="${esc(n.rawId)}">🔔 Показати вікно</button>`;
    }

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
          ${primaryAction}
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

    listContainer.querySelectorAll('[data-trigger-reminder]').forEach(btn => {
      btn.addEventListener('click', () => {
        const rem = getCustomReminders().find(r => String(r.id) === String(btn.dataset.triggerReminder));
        if (rem) {
          sendReminderPopup(rem, { prefix: '🔔 Моє нагадування' });
        }
      });
    });

    updateBadge();
  }

  function removeToast(toast) {
    if (!toast || !toast.isConnected) return;
    toast.classList.add('hiding');
    window.setTimeout(() => toast.remove(), 240);
  }

  function clearDigestToasts() {
    document.querySelectorAll('#toastContainer [data-unread-digest="1"]').forEach(el => removeToast(el));
  }

  function showToast(title, message, icon = '🔔', options = {}) {
    const container = document.querySelector('#toastContainer');
    if (!container) return null;

    const toast = document.createElement('div');
    toast.className = `toast-card${options.className ? ' ' + options.className : ''}`;
    if (options.isDigest) toast.dataset.unreadDigest = '1';

    toast.innerHTML = `
      <div class="toast-icon">${esc(icon)}</div>
      <div class="toast-body">
        <div class="toast-title">${esc(title)}</div>
        <div class="toast-message">${esc(message)}</div>
        ${options.actions?.length ? '<div class="toast-actions"></div>' : ''}
      </div>
      <button type="button" class="toast-close" aria-label="Закрити">×</button>
    `;

    if (options.actions?.length) {
      const actionsWrap = toast.querySelector('.toast-actions');
      options.actions.forEach(action => {
        const el = document.createElement(action.href ? 'a' : 'button');
        el.className = `toast-action-btn${action.primary ? ' primary' : ''}`;
        el.textContent = action.label;
        if (action.href) {
          el.setAttribute('href', action.href);
          el.addEventListener('click', () => {
            action.onClick?.();
            if (!action.keepOpen) removeToast(toast);
          });
        } else {
          el.type = 'button';
          el.addEventListener('click', () => {
            action.onClick?.();
            if (!action.keepOpen) removeToast(toast);
          });
        }
        actionsWrap.append(el);
      });
    }

    toast.querySelector('.toast-close')?.addEventListener('click', () => removeToast(toast));
    container.appendChild(toast);

    const duration = options.duration !== undefined ? options.duration : 5000;
    if (duration > 0) {
      window.setTimeout(() => removeToast(toast), duration);
    }

    return toast;
  }

  function deliverUnreadNotifications({ force = false, excludeIds = [] } = {}) {
    const key = authKey();
    const delivered = readSessionMap();
    if (!force && delivered[key]) return;

    const unread = collectNotifications().filter(n => !n.isRead && !excludeIds.includes(n.id));
    delivered[key] = true;
    sessionStorage.setItem(DELIVERED_SESSION_KEY, JSON.stringify(delivered));

    if (!unread.length) return;

    clearDigestToasts();

    const currentUser = user();
    const headerTitle = currentUser
      ? `🔔 Сповіщення для ${currentUser.name} (${unread.length})`
      : `🔔 Непрочитані сповіщення (${unread.length})`;

    showToast(
      headerTitle,
      `Усі непрочитані оновлення (${unread.length}) готові до перегляду.`,
      '🔔',
      {
        isDigest: true,
        className: 'toast-digest',
        duration: 22000,
        actions: [
          { label: 'Відкрити всі →', href: '#notifications', primary: true, onClick: clearDigestToasts },
          { label: '✓ Прочитати всі', onClick: markAllAsRead },
          { label: 'Закрити все', onClick: clearDigestToasts }
        ]
      }
    );

    unread.forEach(item => {
      const actions = [];
      if (item.newsId) {
        actions.push({
          label: 'Читати →',
          primary: true,
          onClick: () => {
            markAsRead(item.id);
            window.KinoNews?.openNewsDetail?.(item.newsId);
          }
        });
      } else if (item.isCustom && !item.movieId) {
        actions.push({
          label: 'У сповіщення →',
          href: '#notifications',
          primary: true,
          onClick: () => markAsRead(item.id)
        });
      } else {
        actions.push({
          label: item.linkLabel || 'Відкрити →',
          href: item.link || '#notifications',
          primary: true,
          onClick: () => markAsRead(item.id)
        });
      }
      actions.push({
        label: '✓ Прочитано',
        onClick: () => markAsRead(item.id)
      });

      showToast(
        `${item.badge}: ${item.title}`,
        item.text,
        item.art || '🔔',
        {
          isDigest: true,
          duration: 22000,
          actions
        }
      );
    });
  }

  function readSessionMap() {
    try {
      return JSON.parse(sessionStorage.getItem(DELIVERED_SESSION_KEY)) || {};
    } catch {
      return {};
    }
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
      const timeInput = customForm?.querySelector('[name="time"]');
      const notifyCheck = customForm?.querySelector('[name="notifyNow"]');
      if (dateInput) dateInput.value = localIsoDate();
      if (timeInput) timeInput.value = localTimeHHMM();
      if (notifyCheck) notifyCheck.checked = true;
      customDialog?.showModal();
    });

    customClose?.addEventListener('click', () => customDialog?.close());
    customDialog?.addEventListener('click', (e) => {
      if (e.target === customDialog) customDialog.close();
    });

    customForm?.addEventListener('submit', (e) => {
      e.preventDefault();
      const data = new FormData(customForm);
      const titleText = String(data.get('title') || '').trim();
      if (!titleText) return;

      const reminder = {
        id: 'cust-' + Date.now(),
        title: titleText,
        date: String(data.get('date') || localIsoDate()),
        time: String(data.get('time') || localTimeHHMM()),
        kind: String(data.get('kind') || 'announcement'),
        movieId: data.get('movieId') ? Number(data.get('movieId')) : null,
        note: String(data.get('note') || '').trim()
      };
      const notifyNow = data.get('notifyNow') !== null;
      saveCustomReminder(reminder, notifyNow);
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
      } catch {
        if (notice) {
          notice.hidden = false;
          notice.textContent = 'Сповіщення працюють на сайті.';
        }
        showToast('Сповіщення', 'Працюють на сторінці КіноСвіт', 'ℹ️');
      }
    });
  }

  function onStartup() {
    lastAuthKey = authKey();
    updateBadge();
    if (location.hash === '#notifications') {
      render();
    }
    window.setTimeout(() => {
      const triggered = checkDueReminders();
      deliverUnreadNotifications({ excludeIds: triggered });
    }, 550);
  }

  window.KinoNotifications = {
    render,
    updateBadge,
    showToast,
    deliverUnreadNotifications,
    refreshNotifications: () => {
      updateBadge();
      render();
    }
  };

  initListeners();

  window.addEventListener('authchange', () => {
    const nextKey = authKey();
    const loggedInNow = Boolean(user()) && nextKey !== lastAuthKey;
    lastAuthKey = nextKey;
    updateBadge();
    render();
    if (loggedInNow) {
      const triggered = checkDueReminders();
      deliverUnreadNotifications({ force: true, excludeIds: triggered });
    }
  });

  window.setInterval(checkDueReminders, 15000);

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', onStartup);
  } else {
    onStartup();
  }
})();
