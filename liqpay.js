// Модуль тестової інтеграції LiqPay (локальна симуляція без реальних даних + режим LiqPay Sandbox API)
(() => {
  const PAYMENTS_KEY = 'kinosvit_liqpay_payments_v1';
  const PRO_KEY = 'kinosvit_liqpay_pro_v1';
  const MOVIES_KEY = 'kinosvit_liqpay_movies_v1';
  const KEYS_KEY = 'kinosvit_liqpay_sandbox_keys_v1';
  const MOVIE_PRICE_UAH = 49;

  const SUBSCRIPTION_TIERS = Object.freeze({
    pro: Object.freeze({
      id: 'pro',
      badge: 'PRO',
      tierClass: 'tier-pro',
      title: 'КіноСвіт PRO · Місяць',
      description: 'Рівень PRO (100 ₴/міс): бейдж PRO біля профілю, палітри дизайну та сезонний сніг',
      amount: 100,
      currency: 'UAH',
      period: 'місяць'
    }),
    vip: Object.freeze({
      id: 'vip',
      badge: 'VIP',
      tierClass: 'tier-vip',
      title: 'КіноСвіт VIP · Місяць',
      description: 'Рівень VIP (200 ₴/міс): золотий бейдж VIP біля профілю, усі палітри та зимовий режим',
      amount: 200,
      currency: 'UAH',
      period: 'місяць'
    }),
    ultra: Object.freeze({
      id: 'ultra',
      badge: 'ULTRA',
      tierClass: 'tier-ultra',
      title: 'КіноСвіт ULTRA · Рік',
      description: 'Рівень ULTRA (960 ₴/рік): бейдж ULTRA біля профілю, усі палітри й сезонні фічі на рік',
      amount: 960,
      currency: 'UAH',
      period: 'рік'
    })
  });

  const TEST_CARDS = [
    {
      id: 'success',
      label: 'Успішна оплата',
      number: '4242 4242 4242 4242',
      expiry: '12/30',
      cvv: '123',
      hint: 'Тестова картка LiqPay · без 3DS'
    },
    {
      id: '3ds',
      label: 'Оплата з 3D Secure',
      number: '4000 0000 0000 3063',
      expiry: '12/30',
      cvv: '363',
      hint: 'Запитує тестовий SMS-код (1234)'
    },
    {
      id: 'fail',
      label: 'Відмова / ліміт',
      number: '4000 0000 0000 0002',
      expiry: '12/30',
      cvv: '002',
      hint: 'Імітує помилку ліміту картки'
    }
  ];

  // Константи для FIPS-202 SHA3-256 (відповідає актуальній документації LiqPay)
  const KECCAK_RC = [
    0x0000000000000001n, 0x0000000000008082n, 0x800000000000808an, 0x8000000080008000n,
    0x000000000000808bn, 0x0000000080000001n, 0x8000000080008081n, 0x8000000000008009n,
    0x000000000000008an, 0x0000000000000088n, 0x0000000080008009n, 0x000000008000000an,
    0x000000008000808bn, 0x800000000000008bn, 0x8000000000008089n, 0x8000000000008003n,
    0x8000000000008002n, 0x8000000000000080n, 0x000000000000800an, 0x800000008000000an,
    0x8000000080008081n, 0x8000000000008080n, 0x0000000080000001n, 0x8000000080008008n
  ];
  const KECCAK_ROTC = [
    1, 3, 6, 10, 15, 21, 28, 36, 45, 55, 2, 14,
    27, 41, 56, 8, 25, 43, 62, 18, 39, 61, 20, 44
  ];
  const KECCAK_PILN = [10, 7, 11, 17, 18, 3, 5, 16, 8, 21, 24, 4, 15, 23, 19, 13, 12, 2, 20, 14, 22, 9, 6, 1];
  const MASK64 = 0xffffffffffffffffn;

  function rotl64(x, n) {
    if (n === 0) return x;
    const bn = BigInt(n);
    return ((x << bn) | (x >> (64n - bn))) & MASK64;
  }

  function keccakF1600(state) {
    const bc = new Array(5);
    for (let round = 0; round < 24; round++) {
      for (let i = 0; i < 5; i++) {
        bc[i] = state[i] ^ state[i + 5] ^ state[i + 10] ^ state[i + 15] ^ state[i + 20];
      }
      for (let i = 0; i < 5; i++) {
        const t = bc[(i + 4) % 5] ^ rotl64(bc[(i + 1) % 5], 1);
        for (let j = 0; j < 25; j += 5) {
          state[i + j] ^= t;
        }
      }
      let t = state[1];
      for (let i = 0; i < 24; i++) {
        const j = KECCAK_PILN[i];
        const tmp = state[j];
        state[j] = rotl64(t, KECCAK_ROTC[i]);
        t = tmp;
      }
      for (let j = 0; j < 25; j += 5) {
        for (let i = 0; i < 5; i++) bc[i] = state[j + i];
        for (let i = 0; i < 5; i++) {
          state[j + i] ^= (~bc[(i + 1) % 5]) & bc[(i + 2) % 5];
        }
      }
      state[0] ^= KECCAK_RC[round];
    }
  }

  function sha3_256Bytes(str) {
    const input = new TextEncoder().encode(str);
    const rateBytes = 136; // (1600 - 512) / 8
    const padLen = rateBytes - (input.length % rateBytes);
    const padded = new Uint8Array(input.length + padLen);
    padded.set(input);
    padded[input.length] ^= 0x06;
    padded[padded.length - 1] ^= 0x80;

    const state = new Array(25).fill(0n);
    for (let offset = 0; offset < padded.length; offset += rateBytes) {
      for (let lane = 0; lane < rateBytes / 8; lane++) {
        const base = offset + lane * 8;
        let word = 0n;
        for (let b = 0; b < 8; b++) {
          word |= BigInt(padded[base + b]) << BigInt(b * 8);
        }
        state[lane] ^= word;
      }
      keccakF1600(state);
    }

    const out = new Uint8Array(32);
    for (let lane = 0; lane < 4; lane++) {
      let word = state[lane];
      for (let b = 0; b < 8; b++) {
        out[lane * 8 + b] = Number((word >> BigInt(b * 8)) & 0xffn);
      }
    }
    return out;
  }

  function bytesToBase64(bytes) {
    let binary = '';
    for (let i = 0; i < bytes.length; i++) {
      binary += String.fromCharCode(bytes[i]);
    }
    return btoa(binary);
  }

  function utf8ToBase64(str) {
    return bytesToBase64(new TextEncoder().encode(str));
  }

  async function buildSignature(privateKey, dataBase64, algo = 'sha3-256') {
    const raw = `${privateKey}${dataBase64}${privateKey}`;
    if (algo === 'sha1' && globalThis.crypto?.subtle) {
      const digest = await crypto.subtle.digest('SHA-1', new TextEncoder().encode(raw));
      return bytesToBase64(new Uint8Array(digest));
    }
    return bytesToBase64(sha3_256Bytes(raw));
  }

  function readStorage(key, fallback) {
    try {
      return JSON.parse(localStorage.getItem(key)) ?? fallback;
    } catch {
      return fallback;
    }
  }

  function writeStorage(key, value) {
    localStorage.setItem(key, JSON.stringify(value));
  }

  function esc(value = '') {
    return String(value ?? '').replace(/[&<>"']/g, c => ({
      '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
    }[c]));
  }

  function currentEmail() {
    return (window.KinoAuth?.current?.()?.email || 'guest').toLowerCase();
  }

  function scoped(base) {
    return `${base}_${currentEmail()}`;
  }

  function getPayments() {
    return readStorage(scoped(PAYMENTS_KEY), []);
  }

  function getProStatus() {
    return readStorage(scoped(PRO_KEY), null);
  }

  function getUnlockedMovies() {
    return readStorage(scoped(MOVIES_KEY), []);
  }

  function hasPro() {
    return Boolean(getProStatus()?.active);
  }

  function hasMovie(movieId) {
    return getUnlockedMovies().includes(Number(movieId));
  }

  function getSavedKeys() {
    return readStorage(KEYS_KEY, { publicKey: '', privateKey: '', algo: 'sha3-256' });
  }

  function saveKeys(keys) {
    writeStorage(KEYS_KEY, keys);
  }

  function syncTierBadge() {
    const badgeEl = document.querySelector('#accountTierBadge');
    const pro = getProStatus();
    if (!badgeEl) return;
    if (pro?.active) {
      badgeEl.hidden = false;
      badgeEl.textContent = pro.badge || 'PRO';
      badgeEl.className = `account-tier-badge ${pro.tierClass || 'tier-pro'}`;
    } else {
      badgeEl.hidden = true;
      badgeEl.textContent = '';
      badgeEl.className = 'account-tier-badge';
    }
  }

  function recordPayment(entry) {
    const list = getPayments();
    list.unshift(entry);
    writeStorage(scoped(PAYMENTS_KEY), list.slice(0, 30));

    if (entry.status === 'sandbox' || entry.status === 'success') {
      if (entry.itemType === 'pro') {
        writeStorage(scoped(PRO_KEY), {
          active: true,
          plan: entry.title,
          tier: entry.tier || 'pro',
          badge: entry.badge || 'PRO',
          tierClass: entry.tierClass || 'tier-pro',
          amount: entry.amount,
          activatedAt: Date.now(),
          orderId: entry.orderId
        });
      } else if (entry.itemType === 'movie' && entry.movieId) {
        const unlocked = getUnlockedMovies();
        if (!unlocked.includes(Number(entry.movieId))) {
          unlocked.push(Number(entry.movieId));
          writeStorage(scoped(MOVIES_KEY), unlocked);
        }
      }
    }

    syncTierBadge();
    window.dispatchEvent(new CustomEvent('liqpaychange', { detail: entry }));
  }

  function clearTestData() {
    localStorage.removeItem(scoped(PAYMENTS_KEY));
    localStorage.removeItem(scoped(PRO_KEY));
    localStorage.removeItem(scoped(MOVIES_KEY));
    syncTierBadge();
    window.dispatchEvent(new CustomEvent('liqpaychange', { detail: { cleared: true } }));
  }

  let currentOrder = null;
  let activeMode = 'local'; // 'local' | 'sandbox_api'
  let pending3dsPayment = null;

  function buildParams(order, publicKey) {
    return {
      version: 3,
      public_key: publicKey || 'sandbox_demo_kinosvit_0000',
      action: 'pay',
      amount: Number(order.amount) || 99,
      currency: order.currency || 'UAH',
      description: order.description || order.title || 'Тестова оплата КіноСвіт',
      order_id: order.orderId,
      sandbox: 1
    };
  }

  async function refreshTechPreview(root) {
    const previewEl = root.querySelector('#liqpayTechPre');
    if (!previewEl || !currentOrder) return;
    const saved = getSavedKeys();
    const pubInput = root.querySelector('#liqpayPubKey');
    const privInput = root.querySelector('#liqpayPrivKey');
    const algoSelect = root.querySelector('#liqpayAlgo');

    const pub = (activeMode === 'sandbox_api' ? pubInput?.value.trim() : '') || saved.publicKey || 'sandbox_demo_kinosvit_0000';
    const priv = (activeMode === 'sandbox_api' ? privInput?.value.trim() : '') || saved.privateKey || 'sandbox_demo_private_key';
    const algo = algoSelect?.value || saved.algo || 'sha3-256';

    const params = buildParams(currentOrder, pub);
    const data = utf8ToBase64(JSON.stringify(params));
    const signature = await buildSignature(priv, data, algo);

    previewEl.textContent = JSON.stringify({
      endpoint: 'https://www.liqpay.ua/api/3/checkout',
      mode: activeMode === 'local' ? 'Локальна симуляція (без реальних даних)' : 'LiqPay Sandbox POST',
      params,
      data,
      signature,
      hashAlgorithm: algo
    }, null, 2);
  }

  function formatCardInput(value) {
    return value.replace(/\D/g, '').slice(0, 16).replace(/(.{4})/g, '$1 ').trim();
  }

  function formatExpiryInput(value) {
    const digits = value.replace(/\D/g, '').slice(0, 4);
    return digits.length > 2 ? `${digits.slice(0, 2)}/${digits.slice(2)}` : digits;
  }

  function finishSimulatedPayment(root, cardNumberDigits, order) {
    const resultBox = root.querySelector('#liqpayResultBox');
    const threeDsBox = root.querySelector('#liqpay3dsBox');
    threeDsBox.hidden = true;
    resultBox.hidden = false;

    const paymentId = Math.floor(100000000 + Math.random() * 900000000);
    const isFail = cardNumberDigits === '4000000000000002';

    if (isFail) {
      resultBox.className = 'liqpay-result-box error';
      resultBox.innerHTML = `
        <h3>✕ Платіж відхилено (тест)</h3>
        <p>LiqPay Sandbox повернув статус <code>failure</code>: <strong>Перевищено ліміт за тестовою карткою</strong> (${esc(cardNumberDigits.slice(-4))}). Кошти не списано.</p>
        <p><small>order_id: <code>${esc(order.orderId)}</code></small></p>
      `;
      recordPayment({
        id: paymentId,
        orderId: order.orderId,
        title: order.title,
        amount: order.amount,
        currency: order.currency,
        itemType: order.itemType,
        movieId: order.movieId || null,
        status: 'failure',
        cardLast4: cardNumberDigits.slice(-4),
        createdAt: Date.now()
      });
      window.KinoNotifications?.showToast?.('✕ Тестовий платіж відхилено', `Симуляція помилки для «${order.title}»`, '💳');
      return;
    }

    resultBox.className = 'liqpay-result-box success';
    resultBox.innerHTML = `
      <h3>✓ Тестова оплата успішна!</h3>
      <p>LiqPay Sandbox повернув статус <code>sandbox</code> для замовлення <strong>«${esc(order.title)}»</strong> на суму <strong>${esc(order.amount)} ${esc(order.currency)}</strong>. Реальні гроші не списувалися.</p>
      <p><small>payment_id: <code>${paymentId}</code> · order_id: <code>${esc(order.orderId)}</code></small></p>
    `;

    recordPayment({
      id: paymentId,
      orderId: order.orderId,
      title: order.title,
      tier: order.tier || 'pro',
      badge: order.badge || 'PRO',
      tierClass: order.tierClass || 'tier-pro',
      amount: order.amount,
      currency: order.currency,
      itemType: order.itemType,
      movieId: order.movieId || null,
      status: 'sandbox',
      cardLast4: cardNumberDigits.slice(-4),
      createdAt: Date.now()
    });

    window.KinoNotifications?.showToast?.(
      '💳 LiqPay Sandbox · Успішно',
      `${order.title} (${order.amount} ${order.currency}) — активовано! Доступні палітри дизайну та сезонний сніг.`,
      '✓'
    );
  }

  function renderDialogContent(dialog) {
    const savedKeys = getSavedKeys();
    const userEmail = window.KinoAuth?.current?.()?.email || 'test-user@kinosvit.demo';

    dialog.innerHTML = `
      <button class="dialog-close" id="liqpayClose" aria-label="Закрити">×</button>
      <div class="liqpay-modal-inner">
        <div class="liqpay-brand-bar">
          <div class="liqpay-logo">
            <span class="liqpay-logo-mark">LP</span>
            Liq<span>Pay</span>
          </div>
          <span class="liqpay-sandbox-pill">SANDBOX · ТЕСТ</span>
        </div>

        <div class="liqpay-order-summary">
          <div>
            <strong id="liqpayOrderTitle">${esc(currentOrder.title)}</strong>
            <small id="liqpayOrderDesc">${esc(currentOrder.description)} · <code>${esc(currentOrder.orderId)}</code></small>
          </div>
          <div class="liqpay-order-total">
            <b id="liqpayOrderAmount">${esc(currentOrder.amount)} ${esc(currentOrder.currency)}</b>
          </div>
        </div>

        <div class="liqpay-mode-tabs" role="tablist">
          <button type="button" class="liqpay-mode-tab ${activeMode === 'local' ? 'active' : ''}" data-liqpay-mode="local">
            🧪 Без реальних даних (симуляція)
          </button>
          <button type="button" class="liqpay-mode-tab ${activeMode === 'sandbox_api' ? 'active' : ''}" data-liqpay-mode="sandbox_api">
            🌐 Реальний LiqPay Sandbox
          </button>
        </div>

        <div id="liqpayLocalPane" ${activeMode === 'local' ? '' : 'hidden'}>
          <div class="liqpay-test-cards">
            <div class="liqpay-test-cards-label">Обери тестову картку LiqPay (дані підставляться самі):</div>
            <div class="liqpay-card-presets">
              ${TEST_CARDS.map((c, idx) => `
                <button type="button" class="liqpay-preset-btn ${idx === 0 ? 'selected' : ''}" data-preset="${esc(c.id)}">
                  <b>${esc(c.label)}</b>
                  <span>•••• ${esc(c.number.slice(-4))}</span>
                </button>
              `).join('')}
            </div>
          </div>

          <form id="liqpayLocalForm" class="liqpay-form">
            <div class="liqpay-locked-price-box">
              <span>🔒 Фіксована ціна (змінити неможливо)</span>
              <strong>${esc(currentOrder.amount)} ${esc(currentOrder.currency)}</strong>
            </div>

            <label>Номер тестової картки
              <input type="text" id="liqpayCardNumber" value="${esc(TEST_CARDS[0].number)}" maxlength="19" required autocomplete="off">
            </label>

            <div class="liqpay-form-row">
              <label>Термін дії (ММ/РР)
                <input type="text" id="liqpayCardExpiry" value="${esc(TEST_CARDS[0].expiry)}" maxlength="5" required autocomplete="off">
              </label>
              <label>CVV2
                <input type="text" id="liqpayCardCvv" value="${esc(TEST_CARDS[0].cvv)}" maxlength="4" required autocomplete="off">
              </label>
            </div>

            <label>Email для тестової квитанції
              <input type="email" id="liqpayPayerEmail" value="${esc(userEmail)}" required>
            </label>

            <button type="submit" class="liqpay-pay-btn" id="liqpaySubmitLocal">
              Оплатити тестово ${esc(currentOrder.amount)} ${esc(currentOrder.currency)}
            </button>
          </form>

          <div id="liqpay3dsBox" class="liqpay-3ds-box" hidden>
            <p><strong>🔐 3D Secure (тестова перевірка):</strong> введіть демо-код підтвердження <code>1234</code>, щоб завершити оплату.</p>
            <div class="liqpay-form-row">
              <input type="text" id="liqpay3dsCode" value="1234" maxlength="6" aria-label="Код 3D Secure">
              <button type="button" class="liqpay-pay-btn" id="liqpay3dsConfirm">Підтвердити 3DS</button>
            </div>
          </div>

          <div id="liqpayResultBox" class="liqpay-result-box" hidden></div>
        </div>

        <div id="liqpaySandboxPane" ${activeMode === 'sandbox_api' ? '' : 'hidden'}>
          <p class="liqpay-sandbox-hint">
            Цей режим відправляє справжній <code>POST</code>-запит на <code>https://www.liqpay.ua/api/3/checkout</code> із параметром <code>"sandbox": 1</code>. Для нього потрібні безкоштовні тестові ключі <code>sandbox_...</code> із кабінету LiqPay (без реальних грошей).
          </p>
          <form id="liqpayRealSandboxForm" class="liqpay-form">
            <label>Public Key (sandbox_...)
              <input type="text" id="liqpayPubKey" value="${esc(savedKeys.publicKey)}" placeholder="sandbox_i0000000000" required>
            </label>
            <label>Private Key (sandbox_...)
              <input type="password" id="liqpayPrivKey" value="${esc(savedKeys.privateKey)}" placeholder="sandbox_xxxxxxxxxxxxxxxx" required>
            </label>
            <label>Алгоритм підпису
              <select id="liqpayAlgo">
                <option value="sha3-256" ${savedKeys.algo !== 'sha1' ? 'selected' : ''}>SHA3-256 (актуальний стандарт LiqPay)</option>
                <option value="sha1" ${savedKeys.algo === 'sha1' ? 'selected' : ''}>SHA-1 (legacy SDK)</option>
              </select>
            </label>
            <button type="submit" class="liqpay-pay-btn">Перейти на сторінку LiqPay Checkout ↗</button>
          </form>
        </div>

        <details class="liqpay-tech-details">
          <summary>Технічний перегляд запиту LiqPay (data + signature)</summary>
          <pre class="liqpay-tech-pre" id="liqpayTechPre"></pre>
        </details>
      </div>
    `;

    bindDialogEvents(dialog);
    refreshTechPreview(dialog);
  }

  function bindDialogEvents(dialog) {
    dialog.querySelector('#liqpayClose')?.addEventListener('click', () => dialog.close());
    dialog.onclick = (e) => {
      if (e.target === dialog) dialog.close();
    };

    dialog.querySelectorAll('[data-liqpay-mode]').forEach(tab => {
      tab.addEventListener('click', () => {
        activeMode = tab.dataset.liqpayMode;
        renderDialogContent(dialog);
      });
    });

    const cardInput = dialog.querySelector('#liqpayCardNumber');
    const expiryInput = dialog.querySelector('#liqpayCardExpiry');
    const cvvInput = dialog.querySelector('#liqpayCardCvv');
    const submitBtn = dialog.querySelector('#liqpaySubmitLocal');
    const totalEl = dialog.querySelector('#liqpayOrderAmount');

    const syncAmountUI = () => {
      // Ціна закріплена на рівні тарифу й не може змінюватися користувачем
      const lockedOrder = resolveLockedOrder(currentOrder);
      currentOrder.amount = lockedOrder.amount;
      currentOrder.currency = lockedOrder.currency;
      if (totalEl) totalEl.textContent = `${lockedOrder.amount} ${lockedOrder.currency}`;
      if (submitBtn) submitBtn.textContent = `Оплатити тестово ${lockedOrder.amount} ${lockedOrder.currency}`;
      refreshTechPreview(dialog);
    };

    cardInput?.addEventListener('input', () => {
      cardInput.value = formatCardInput(cardInput.value);
    });
    expiryInput?.addEventListener('input', () => {
      expiryInput.value = formatExpiryInput(expiryInput.value);
    });

    dialog.querySelectorAll('[data-preset]').forEach(btn => {
      btn.addEventListener('click', () => {
        const card = TEST_CARDS.find(c => c.id === btn.dataset.preset);
        if (!card) return;
        dialog.querySelectorAll('[data-preset]').forEach(b => b.classList.toggle('selected', b === btn));
        if (cardInput) cardInput.value = card.number;
        if (expiryInput) expiryInput.value = card.expiry;
        if (cvvInput) cvvInput.value = card.cvv;
        const resultBox = dialog.querySelector('#liqpayResultBox');
        const threeDsBox = dialog.querySelector('#liqpay3dsBox');
        if (resultBox) resultBox.hidden = true;
        if (threeDsBox) threeDsBox.hidden = true;
      });
    });

    const localForm = dialog.querySelector('#liqpayLocalForm');
    localForm?.addEventListener('submit', (e) => {
      e.preventDefault();
      syncAmountUI();
      const digits = (cardInput?.value || '').replace(/\D/g, '');
      if (digits.length < 13) {
        cardInput?.focus();
        return;
      }

      const resultBox = dialog.querySelector('#liqpayResultBox');
      const threeDsBox = dialog.querySelector('#liqpay3dsBox');
      resultBox.hidden = true;

      if (digits === '4000000000003063') {
        pending3dsPayment = { digits, order: { ...currentOrder } };
        threeDsBox.hidden = false;
        dialog.querySelector('#liqpay3dsCode')?.focus();
        return;
      }

      submitBtn.disabled = true;
      submitBtn.textContent = 'Обробка платежу...';
      window.setTimeout(() => {
        submitBtn.disabled = false;
        syncAmountUI();
        finishSimulatedPayment(dialog, digits, { ...currentOrder });
      }, 450);
    });

    dialog.querySelector('#liqpay3dsConfirm')?.addEventListener('click', () => {
      const code = dialog.querySelector('#liqpay3dsCode')?.value.trim();
      if (!pending3dsPayment) return;
      if (code !== '1234') {
        const resultBox = dialog.querySelector('#liqpayResultBox');
        resultBox.hidden = false;
        resultBox.className = 'liqpay-result-box error';
        resultBox.innerHTML = '<h3>✕ Невірний 3DS-код</h3><p>Для тестової картки <code>...3063</code> введіть код <code>1234</code>.</p>';
        return;
      }
      const { digits, order } = pending3dsPayment;
      pending3dsPayment = null;
      finishSimulatedPayment(dialog, digits, order);
    });

    const pubInput = dialog.querySelector('#liqpayPubKey');
    const privInput = dialog.querySelector('#liqpayPrivKey');
    const algoSelect = dialog.querySelector('#liqpayAlgo');

    [pubInput, privInput, algoSelect].forEach(el => {
      el?.addEventListener('input', () => refreshTechPreview(dialog));
      el?.addEventListener('change', () => refreshTechPreview(dialog));
    });

    dialog.querySelector('#liqpayRealSandboxForm')?.addEventListener('submit', async (e) => {
      e.preventDefault();
      const publicKey = pubInput.value.trim();
      const privateKey = privInput.value.trim();
      const algo = algoSelect.value;
      saveKeys({ publicKey, privateKey, algo });

      const params = buildParams(currentOrder, publicKey);
      const data = utf8ToBase64(JSON.stringify(params));
      const signature = await buildSignature(privateKey, data, algo);

      const postForm = document.createElement('form');
      postForm.method = 'POST';
      postForm.action = 'https://www.liqpay.ua/api/3/checkout';
      postForm.target = '_blank';
      postForm.acceptCharset = 'utf-8';
      postForm.hidden = true;

      const dataField = document.createElement('input');
      dataField.type = 'hidden';
      dataField.name = 'data';
      dataField.value = data;

      const sigField = document.createElement('input');
      sigField.type = 'hidden';
      sigField.name = 'signature';
      sigField.value = signature;

      postForm.append(dataField, sigField);
      document.body.append(postForm);
      postForm.submit();
      postForm.remove();
    });
  }

  function resolveLockedOrder(order) {
    if (order?.itemType === 'movie') {
      return {
        ...order,
        amount: MOVIE_PRICE_UAH,
        currency: 'UAH'
      };
    }
    const tier = SUBSCRIPTION_TIERS[order?.tier] || SUBSCRIPTION_TIERS.pro;
    return {
      ...order,
      tier: tier.id,
      badge: tier.badge,
      tierClass: tier.tierClass,
      title: tier.title,
      description: tier.description,
      amount: tier.amount,
      currency: tier.currency
    };
  }

  function openPlan(planId = 'pro') {
    const tier = SUBSCRIPTION_TIERS[planId] || SUBSCRIPTION_TIERS.pro;
    openCheckout({
      itemType: 'pro',
      tier: tier.id
    });
  }

  function openCheckout(options = {}) {
    const dialog = document.querySelector('#liqpayDialog');
    if (!dialog) return;

    const base = {
      orderId: `ks_${Date.now()}_${Math.floor(Math.random() * 1000)}`,
      itemType: options.itemType || 'pro',
      tier: options.tier || options.planId || 'pro',
      movieId: options.movieId ? Number(options.movieId) : null,
      title: options.title || '',
      description: options.description || ''
    };
    currentOrder = resolveLockedOrder(base);

    pending3dsPayment = null;
    renderDialogContent(dialog);
    if (!dialog.open) dialog.showModal();
  }

  function renderProfileBox(container) {
    if (!container) return;
    container.querySelectorAll('.profile-liqpay-box').forEach(el => el.remove());

    const pro = getProStatus();
    const payments = getPayments();

    const box = document.createElement('section');
    box.className = 'profile-liqpay-box';
    box.innerHTML = `
      <div class="profile-liqpay-head">
        <div>
          <strong>💳 Підписка КіноСвіт</strong>
        </div>
        <span class="profile-tier-badge ${pro?.active ? (pro.tierClass || 'tier-pro') : ''}" style="${pro?.active ? '' : 'background:rgba(255,255,255,0.08);color:#b0b2bc;'}">
          ${pro?.active ? `✓ ${esc(pro.badge || 'PRO')} · ${esc(pro.plan)}` : 'Безкоштовний тариф'}
        </span>
      </div>
      <div style="display:flex;gap:8px;flex-wrap:wrap;">
        <button type="button" class="liqpay-pay-btn liqpay-inline-btn" data-open-liqpay-tier="pro">
          PRO · 100 ₴/міс
        </button>
        <button type="button" class="liqpay-pay-btn liqpay-inline-btn secondary" data-open-liqpay-tier="vip">
          VIP · 200 ₴/міс
        </button>
        <button type="button" class="liqpay-pay-btn liqpay-inline-btn secondary" data-open-liqpay-tier="ultra">
          ULTRA · 960 ₴/рік
        </button>
        ${payments.length ? '<button type="button" class="button button-quiet" data-clear-liqpay>Скинути тест-дані</button>' : ''}
      </div>
      <div class="profile-studio"></div>
      ${payments.length ? `
        <div class="profile-liqpay-history">
          ${payments.slice(0, 5).map(p => `
            <div class="profile-liqpay-item">
              <div>
                <strong>${esc(p.title)}</strong>
                <small>${p.status === 'failure' ? '✕ Відхилено' : '✓ Тест успішний'} · •••• ${esc(p.cardLast4 || '4242')}</small>
              </div>
              <strong>${esc(p.amount)} ${esc(p.currency)}</strong>
            </div>
          `).join('')}
        </div>
      ` : '<small style="color:#9a9ca7;font-size:11px;">Тестових платежів ще не було.</small>'}
    `;

    box.querySelectorAll('[data-open-liqpay-tier]').forEach(btn => {
      btn.addEventListener('click', () => openPlan(btn.dataset.openLiqpayTier));
    });

    box.querySelector('[data-clear-liqpay]')?.addEventListener('click', () => {
      clearTestData();
      renderProfileBox(container);
    });

    const studioEl = box.querySelector('.profile-studio');
    if (studioEl) {
      window.KinoThemes?.renderStudio?.(studioEl, { compact: true });
    }

    container.append(box);
  }

  function renderMovieAction(movie, actionsContainer) {
    if (!movie || !actionsContainer) return;
    actionsContainer.querySelectorAll('[data-liqpay-movie-btn], .movie-purchased-pill').forEach(el => el.remove());

    if (hasMovie(movie.id) || hasPro()) {
      const pro = getProStatus();
      const pill = document.createElement('span');
      pill.className = 'movie-purchased-pill';
      pill.textContent = hasPro() ? `✓ Доступно з ${pro?.badge || 'PRO'}` : '✓ Куплено тестово (LiqPay)';
      actionsContainer.append(pill);
      return;
    }

    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'liqpay-pay-btn liqpay-inline-btn secondary';
    btn.dataset.liqpayMovieBtn = String(movie.id);
    btn.textContent = `💳 Тест-оплата ${MOVIE_PRICE_UAH} ₴ (LiqPay)`;
    btn.addEventListener('click', () => {
      openCheckout({
        itemType: 'movie',
        movieId: movie.id,
        title: `Доступ до «${movie.title}»`,
        description: `Тестова покупка фільму (${movie.year}) · фіксована ціна`
      });
    });
    actionsContainer.append(btn);
  }

  function initHomeBindings() {
    syncTierBadge();

    document.querySelector('#heroLiqpayBtn')?.addEventListener('click', () => {
      openPlan('pro');
    });

    document.querySelectorAll('[data-liqpay-plan]').forEach(btn => {
      btn.addEventListener('click', () => {
        const plan = btn.dataset.liqpayPlan;
        if (plan === 'pro' || plan === 'pro-month') {
          openPlan('pro');
        } else if (plan === 'vip') {
          openPlan('vip');
        } else if (plan === 'ultra' || plan === 'pro-year') {
          openPlan('ultra');
        }
      });
    });
  }

  window.addEventListener('authchange', syncTierBadge);

  window.KinoLiqPay = {
    SUBSCRIPTION_TIERS,
    openCheckout,
    openPlan,
    hasPro,
    getProStatus,
    hasMovie,
    getPayments,
    clearTestData,
    syncTierBadge,
    renderProfileBox,
    renderMovieAction,
    _sha3_256Hex: (str) => Array.from(sha3_256Bytes(str)).map(b => b.toString(16).padStart(2, '0')).join('')
  };

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initHomeBindings);
  } else {
    initHomeBindings();
  }
})();
