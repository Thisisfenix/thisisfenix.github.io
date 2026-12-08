// page-views.js — Sub-vistas (Créditos, Updates, Ranking) y utilidades de avatar
(function () {
  'use strict';

  const SUBVIEWS = new Set(['credits', 'updates', 'leaderboard']);
  const DEFAULT_AVATAR = 'Assets/images/AnkushCat.png';

  let isLoadingCredits = false;
  let isLoadingUpdates = false;
  let isLoadingLeaderboard = false;

  // Sincronizado con event-listeners.js (que lee window.uploadedAvatarBase64)
  window.uploadedAvatarBase64 = window.uploadedAvatarBase64 || null;

  function escapeHtml(value) {
    return String(value ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function safeHref(url) {
    if (!url || typeof url !== 'string') return '#';
    try {
      const parsed = new URL(url.trim(), window.location.origin);
      if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
        return escapeHtml(parsed.href);
      }
    } catch {
      // URL no válida
    }
    return '#';
  }

  function buildAutoAvatarUrl(name) {
    return `https://ui-avatars.com/api/?name=${encodeURIComponent(name || 'User')}&background=272b30&color=ededed&size=128`;
  }

  function sanitizeAvatarUrl(url, fallbackName) {
    if (typeof url === 'string') {
      const trimmed = url.trim();
      if (/^data:image\/(png|jpe?g|webp|gif);base64,[a-z0-9+/=\s]+$/i.test(trimmed)) {
        return trimmed;
      }
      if (/^Assets\/[a-z0-9/_ .-]+\.(png|jpe?g|webp|gif|svg)$/i.test(trimmed)) {
        return trimmed;
      }
      if (/^https?:\/\//i.test(trimmed)) {
        try {
          const parsed = new URL(trimmed);
          if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
            return parsed.href;
          }
        } catch {
          // Usar fallback seguro
        }
      }
    }
    return fallbackName ? buildAutoAvatarUrl(fallbackName) : DEFAULT_AVATAR;
  }

  function bindAvatarFallbacks(root) {
    if (!root) return;
    root.querySelectorAll('img[data-avatar-fallback]').forEach((img) => {
      img.addEventListener('error', function onError() {
        img.removeEventListener('error', onError);
        const fallback = img.getAttribute('data-avatar-fallback') || DEFAULT_AVATAR;
        if (!img.src.endsWith(fallback)) {
          img.src = fallback;
        }
      });
    });
  }

  function formatDateES(dateStr) {
    if (!dateStr) return 'Fecha no disponible';
    const normalized = /^\d{4}-\d{2}-\d{2}$/.test(dateStr) ? `${dateStr}T12:00:00` : dateStr;
    const parsed = new Date(normalized);
    if (Number.isNaN(parsed.getTime())) return 'Fecha no disponible';
    return parsed.toLocaleDateString('es-ES', {
      year: 'numeric',
      month: 'long',
      day: 'numeric'
    });
  }

  function formatPoints(value) {
    const num = Number(value) || 0;
    return num.toLocaleString('es-ES');
  }

  function getCurrentUserId() {
    if (typeof window.getUserId === 'function') {
      return window.getUserId();
    }
    return localStorage.getItem('userId') || (window.Utils ? window.Utils.getUserId() : null);
  }

  function collapseNavIfOpen() {
    if (typeof window.collapseMobileNavbar === 'function') {
      window.collapseMobileNavbar();
    }
  }

  // Mostrar secciones principales y ocultar sub-vistas
  window.showMainSections = function (scrollToId) {
    document.querySelectorAll('.main-content > section').forEach((section) => {
      section.style.display = SUBVIEWS.has(section.id) ? 'none' : 'block';
    });

    collapseNavIfOpen();

    if (typeof window.setActiveNav === 'function') {
      window.setActiveNav(scrollToId ? `#${scrollToId}` : '');
    }

    if (scrollToId) {
      const target = document.getElementById(scrollToId);
      if (target) {
        target.scrollIntoView({ behavior: 'smooth', block: 'start' });
        return;
      }
    }
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  function openSubview(sectionId) {
    document.querySelectorAll('.main-content > section').forEach((section) => {
      section.style.display = section.id === sectionId ? 'block' : 'none';
    });

    collapseNavIfOpen();

    if (typeof window.setActiveNav === 'function') {
      window.setActiveNav(sectionId);
    }

    window.scrollTo({ top: 0, behavior: 'smooth' });
    return document.getElementById(sectionId);
  }

  // Preview de avatar al subir archivo
  window.previewAvatar = function (input) {
    const file = input?.files?.[0];
    if (!file) return;

    if (file.size > 500 * 1024) {
      alert('La imagen es muy grande. Máximo 500KB.');
      input.value = '';
      return;
    }

    if (!file.type.startsWith('image/')) {
      alert('Solo se permiten imágenes.');
      input.value = '';
      return;
    }

    const reader = new FileReader();
    reader.onload = function (e) {
      const img = new Image();
      img.onload = function () {
        const canvas = document.createElement('canvas');
        let width = img.width;
        let height = img.height;
        const maxSize = 200;

        if (width > height && width > maxSize) {
          height = Math.round(height * (maxSize / width));
          width = maxSize;
        } else if (height > maxSize) {
          width = Math.round(width * (maxSize / height));
          height = maxSize;
        }

        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        ctx.drawImage(img, 0, 0, width, height);

        window.uploadedAvatarBase64 = canvas.toDataURL('image/jpeg', 0.72);
        const preview = document.getElementById('avatar-preview');
        if (preview) preview.src = window.uploadedAvatarBase64;
      };
      img.src = e.target.result;
    };
    reader.readAsDataURL(file);
  };

  window.updateAvatarPreview = function (name) {
    const urlInput = document.getElementById('avatar-url-input');
    if (!window.uploadedAvatarBase64 && (!urlInput || !urlInput.value.trim())) {
      const preview = document.getElementById('avatar-preview');
      if (preview) {
        preview.onerror = () => {
          preview.onerror = null;
          preview.src = DEFAULT_AVATAR;
        };
        preview.src = name && name.trim() ? buildAutoAvatarUrl(name.trim()) : DEFAULT_AVATAR;
      }
    }
  };

  window.updateAvatarFromUrl = function (url) {
    if (url && url.trim()) {
      const preview = document.getElementById('avatar-preview');
      if (preview) {
        preview.onerror = () => {
          preview.onerror = null;
          preview.src = DEFAULT_AVATAR;
        };
        preview.src = sanitizeAvatarUrl(url.trim());
      }
      window.uploadedAvatarBase64 = null;
    }
  };

  window.toggleAvatarInput = function (type) {
    const urlInput = document.getElementById('avatar-url-input');
    const fileInput = document.getElementById('avatar-file-input');
    const nameInput = document.getElementById('leaderboard-name-input');
    const preview = document.getElementById('avatar-preview');
    const name = nameInput ? nameInput.value.trim() : '';

    if (type === 'url') {
      if (urlInput) urlInput.style.display = 'block';
      window.uploadedAvatarBase64 = null;
      if (fileInput) fileInput.value = '';
    } else if (type === 'auto') {
      if (urlInput) {
        urlInput.style.display = 'none';
        urlInput.value = '';
      }
      window.uploadedAvatarBase64 = null;
      if (fileInput) fileInput.value = '';
      if (preview) {
        preview.onerror = () => {
          preview.onerror = null;
          preview.src = DEFAULT_AVATAR;
        };
        preview.src = buildAutoAvatarUrl(name || 'User');
      }
    } else {
      if (urlInput) urlInput.style.display = 'none';
    }
  };

  window.showDeadlyPursuerWarning = function () {
    if (confirm('Deadly Pursuer es multijugador y requiere conexión.\n\n¿Continuar?')) {
      window.location.href = 'Experimentos/public/index.html';
    }
  };

  // Créditos
  window.showCredits = async function () {
    const creditsSection = openSubview('credits');
    if (!creditsSection || creditsSection.dataset.loaded === 'true' || isLoadingCredits) return;

    isLoadingCredits = true;
    try {
      const module = await import('./json-display.js');
      await module.displayCredits('credits-content');
      creditsSection.dataset.loaded = 'true';
    } catch (error) {
      console.warn('Fallback a carga clásica de créditos:', error);
      await loadCreditsLegacy();
      creditsSection.dataset.loaded = 'true';
    } finally {
      isLoadingCredits = false;
    }
  };

  async function loadCreditsLegacy() {
    const container = document.getElementById('credits-content');
    if (!container) return;

    try {
      const response = await fetch('Assets/json/credits.json');
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      const data = await response.json();

      const parts = ['<div class="credits-stack">'];

      if (data.el_wey_que_hizo_esto) {
        const creator = data.el_wey_que_hizo_esto;
        const redes = creator.redes && typeof creator.redes === 'object' ? Object.entries(creator.redes) : [];
        parts.push(`
          <article class="card credit-card">
            <div class="card-body">
              <div class="credit-section-title">
                <i class="bi bi-code-slash" aria-hidden="true"></i>
                <span>Creador</span>
              </div>
              <div class="credit-person">
                <img src="${escapeHtml(sanitizeAvatarUrl(creator.foto_perfil))}"
                     data-avatar-fallback="${DEFAULT_AVATAR}"
                     alt="${escapeHtml(creator.quien_soy || 'Creador')}"
                     class="credit-avatar"
                     loading="lazy"
                     width="72"
                     height="72">
                <div class="credit-person-body">
                  <h4 class="credit-name">${escapeHtml(creator.quien_soy)}</h4>
                  <p class="card-text">${escapeHtml(creator.descripcion_personal)}</p>
                  ${redes.length > 0 ? `
                    <div class="credit-links">
                      ${redes.map(([red, url]) => {
                        const icon = red === 'github' ? 'bi-github' : red === 'twitter' ? 'bi-twitter-x' : 'bi-music-note-beamed';
                        return `
                          <a href="${safeHref(url)}" target="_blank" rel="noopener noreferrer" class="credit-link-pill">
                            <i class="bi ${icon}" aria-hidden="true"></i>
                            <span>${escapeHtml(red.charAt(0).toUpperCase() + red.slice(1))}</span>
                          </a>
                        `;
                      }).join('')}
                    </div>
                  ` : ''}
                </div>
              </div>
            </div>
          </article>
        `);
      }

      if (data.creditos?.inspiracion) {
        const insp = data.creditos.inspiracion;
        parts.push(`
          <article class="card credit-card">
            <div class="card-body">
              <div class="credit-section-title">
                <i class="bi bi-lightbulb" aria-hidden="true"></i>
                <span>Inspiración</span>
              </div>
              <div class="credit-person">
                <img src="${escapeHtml(sanitizeAvatarUrl(insp.imagen))}"
                     data-avatar-fallback="${DEFAULT_AVATAR}"
                     alt="${escapeHtml(insp.autor || 'Inspiración')}"
                     class="credit-avatar"
                     loading="lazy"
                     width="72"
                     height="72">
                <div class="credit-person-body">
                  <h4 class="credit-name">${escapeHtml(insp.autor)}</h4>
                  <p class="card-text">${escapeHtml(insp.texto)}</p>
                  ${insp.url ? `
                    <div class="credit-links">
                      <a href="${safeHref(insp.url)}" target="_blank" rel="noopener noreferrer" class="credit-link-pill">
                        <i class="bi bi-box-arrow-up-right" aria-hidden="true"></i>
                        <span>Funky Atlas</span>
                      </a>
                    </div>
                  ` : ''}
                </div>
              </div>
            </div>
          </article>
        `);
      }

      if (data.creditos?.tecnologias) {
        const tech = data.creditos.tecnologias;
        const groups = [
          { title: 'Frontend', items: Array.isArray(tech.frontend) ? tech.frontend : [] },
          { title: 'Frameworks', items: Array.isArray(tech.frameworks) ? tech.frameworks : [] },
          { title: 'APIs', items: Array.isArray(tech.apis) ? tech.apis : [] }
        ].filter((g) => g.items.length > 0);

        if (groups.length > 0) {
          parts.push(`
            <article class="card credit-card">
              <div class="card-body">
                <div class="credit-section-title">
                  <i class="bi bi-tools" aria-hidden="true"></i>
                  <span>Tecnologías</span>
                </div>
                <div class="credit-tech-grid">
                  ${groups.map((group) => `
                    <div class="credit-tech-group">
                      <h4>${escapeHtml(group.title)}</h4>
                      <ul class="credit-tech-list">
                        ${group.items.map((item) => `<li>${escapeHtml(item)}</li>`).join('')}
                      </ul>
                    </div>
                  `).join('')}
                </div>
              </div>
            </article>
          `);
        }
      }

      if (data.mensaje_final) {
        parts.push(`
          <article class="card credit-card credit-farewell">
            <div class="card-body">
              <p class="card-text">${escapeHtml(data.mensaje_final)}</p>
            </div>
          </article>
        `);
      }

      parts.push('</div>');
      container.innerHTML = parts.join('');
      bindAvatarFallbacks(container);
    } catch (error) {
      console.error('Error cargando créditos:', error);
      container.innerHTML = `
        <div class="subview-state">
          <i class="bi bi-exclamation-triangle" aria-hidden="true"></i>
          <p class="mt-2 mb-0">No se pudieron cargar los créditos.</p>
        </div>
      `;
    }
  }

  // Updates
  window.showUpdates = async function () {
    const updatesSection = openSubview('updates');
    if (!updatesSection || updatesSection.dataset.loaded === 'true' || isLoadingUpdates) return;

    const container = document.getElementById('updates-content');
    if (!container) return;

    isLoadingUpdates = true;
    try {
      const response = await fetch('Assets/json/updates.json');
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      const data = await response.json();

      container.innerHTML = '';

      const sortedUpdates = Array.isArray(data.updates)
        ? [...data.updates].sort((a, b) => new Date(b.fecha || b.date) - new Date(a.fecha || a.date))
        : [];

      if (sortedUpdates.length === 0) {
        container.innerHTML = `
          <div class="subview-state">
            <p class="mb-0">No hay actualizaciones registradas todavía.</p>
          </div>
        `;
        updatesSection.dataset.loaded = 'true';
        return;
      }

      const oldCount = Math.max(0, sortedUpdates.length - 3);
      if (oldCount > 0) {
        const toolbar = document.createElement('div');
        toolbar.className = 'updates-toolbar';

        const countHint = document.createElement('span');
        countHint.className = 'section-count';
        countHint.textContent = `${sortedUpdates.length} versiones registradas`;

        const toggleButton = document.createElement('button');
        toggleButton.type = 'button';
        toggleButton.id = 'toggle-old-versions';
        toggleButton.className = 'btn btn-outline-neon btn-sm';
        toggleButton.setAttribute('aria-expanded', 'false');
        toggleButton.innerHTML = `<i class="bi bi-clock-history" aria-hidden="true"></i> Mostrar versiones antiguas (${oldCount})`;

        toggleButton.addEventListener('click', () => {
          const oldCards = container.querySelectorAll('.update-card.old-version');
          const shouldShow = toggleButton.getAttribute('aria-expanded') !== 'true';

          oldCards.forEach((card) => {
            card.classList.toggle('is-hidden', !shouldShow);
            card.hidden = !shouldShow;
          });

          toggleButton.setAttribute('aria-expanded', String(shouldShow));
          toggleButton.innerHTML = shouldShow
            ? '<i class="bi bi-clock-history" aria-hidden="true"></i> Ocultar versiones antiguas'
            : `<i class="bi bi-clock-history" aria-hidden="true"></i> Mostrar versiones antiguas (${oldCount})`;
        });

        toolbar.appendChild(countHint);
        toolbar.appendChild(toggleButton);
        container.appendChild(toolbar);
      }

      const stack = document.createElement('div');
      stack.className = 'updates-stack';

      sortedUpdates.forEach((update, index) => {
        const fecha = update.fecha || update.date;
        const rawType = String(update.tipo || update.type || 'patch').toLowerCase();
        const safeType = /^(major|minor|patch|hotfix)$/.test(rawType) ? rawType : 'patch';
        const headingText = update.title ? `v${update.version} — ${update.title}` : `v${update.version}`;

        const card = document.createElement('article');
        card.className = 'card update-card';

        if (index >= 3) {
          card.classList.add('old-version', 'is-hidden');
          card.hidden = true;
        }

        const groups = [
          { title: 'Nuevo', items: [...(update.nuevo || []), ...(update.features || [])] },
          { title: 'Mejoras', items: update.mejoras || [] },
          { title: 'Correcciones', items: [...(update.correcciones || []), ...(update.fixes || [])] },
          { title: 'Eliminado', items: update.eliminado || [] }
        ].filter((g) => Array.isArray(g.items) && g.items.length > 0);

        const groupsHtml = groups.map((group) => `
          <div class="update-group">
            <h4 class="update-group-title">${escapeHtml(group.title)}</h4>
            <ul class="update-list">
              ${group.items.map((item) => `<li>${escapeHtml(item)}</li>`).join('')}
            </ul>
          </div>
        `).join('');

        card.innerHTML = `
          <div class="card-body">
            <div class="update-card-head">
              <div>
                <h3 class="update-version">${escapeHtml(headingText)}</h3>
                <span class="update-date">${escapeHtml(formatDateES(fecha))}</span>
              </div>
              <span class="lab-tag update-type type-${safeType}">${escapeHtml(rawType)}</span>
            </div>
            ${groupsHtml}
          </div>
        `;

        stack.appendChild(card);
      });

      container.appendChild(stack);
      updatesSection.dataset.loaded = 'true';
    } catch (error) {
      console.error('Error cargando updates:', error);
      container.innerHTML = `
        <div class="subview-state">
          <i class="bi bi-exclamation-triangle" aria-hidden="true"></i>
          <p class="mt-2 mb-0">No se pudieron cargar las actualizaciones.</p>
        </div>
      `;
    } finally {
      isLoadingUpdates = false;
    }
  };

  // Leaderboard
  window.showLeaderboard = async function () {
    const leaderboardSection = openSubview('leaderboard');
    if (!leaderboardSection || leaderboardSection.dataset.loaded === 'true' || isLoadingLeaderboard) return;

    isLoadingLeaderboard = true;
    try {
      await window.loadLeaderboardPage();
      leaderboardSection.dataset.loaded = 'true';
    } finally {
      isLoadingLeaderboard = false;
    }
  };

  window.loadLeaderboardPage = async function () {
    const container = document.getElementById('leaderboard-content');
    if (!container) return;

    try {
      let leaderboardData = [];

      if (window.firebasePoints && typeof window.firebasePoints.getLeaderboard === 'function') {
        try {
          const remote = await window.firebasePoints.getLeaderboard();
          if (Array.isArray(remote)) leaderboardData = remote;
        } catch (error) {
          console.warn('Error obteniendo leaderboard:', error);
        }
      }

      if (leaderboardData.length === 0) {
        try {
          const localGlobal = JSON.parse(localStorage.getItem('fenix-global-leaderboard') || '[]');
          const localLegacy = JSON.parse(localStorage.getItem('fenix-leaderboard') || '[]');
          leaderboardData = localGlobal.length > 0 ? localGlobal : localLegacy;
        } catch {
          leaderboardData = [];
        }
      }

      if (leaderboardData.length === 0) {
        const hasName = Boolean(window.gameData?.leaderboardName);
        container.innerHTML = `
          <div class="card lb-empty-card">
            <div class="card-body">
              <i class="bi bi-trophy" aria-hidden="true"></i>
              <h3 class="card-title mt-3">Aún no hay registros</h3>
              <p class="card-text">Sé el primero en registrar tu nombre en el ranking global.</p>
              ${!hasName ? `
                <button type="button" onclick="showNamePanel()" class="btn btn-neon">
                  <i class="bi bi-person-plus" aria-hidden="true"></i> Registrar nombre
                </button>
              ` : ''}
            </div>
          </div>
        `;
        return;
      }

      const currentUserId = getCurrentUserId();
      const currentUserName = window.gameData?.leaderboardName || localStorage.getItem('leaderboardName') || '';
      const currentUserPoints = window.gameData?.points || 0;
      const currentUserAvatar = window.gameData?.avatar || localStorage.getItem('avatar') || '';

      let placeholderCounter = 1;
      const normalized = leaderboardData.map((user) => {
        const rawName = typeof user.name === 'string' ? user.name.trim() : '';
        return {
          ...user,
          name: rawName || `Usuario ${placeholderCounter++}`,
          points: Number(user.points) || 0,
          isPlaceholder: !rawName
        };
      });

      const parts = [];

      // Banner del usuario actual
      if (!currentUserName) {
        parts.push(`
          <div class="card lb-banner">
            <div class="card-body lb-user-row">
              <div>
                <h3 class="card-title mb-1">No estás en el ranking</h3>
                <p class="card-text mb-0">Registra tu nombre para guardar tus puntos en el ranking global.</p>
              </div>
              <button type="button" onclick="showNamePanel()" class="btn btn-neon">
                <i class="bi bi-person-plus" aria-hidden="true"></i> Registrar nombre
              </button>
            </div>
          </div>
        `);
      } else {
        const userIndex = normalized.findIndex((u) => (currentUserId && u.userId === currentUserId) || u.name === currentUserName);
        const position = userIndex + 1;
        const avatarSrc = sanitizeAvatarUrl(currentUserAvatar, currentUserName);

        parts.push(`
          <div class="card lb-user-card">
            <div class="card-body lb-user-row">
              <div class="lb-user-identity">
                <img src="${escapeHtml(avatarSrc)}"
                     data-avatar-fallback="${DEFAULT_AVATAR}"
                     class="lb-avatar"
                     alt="${escapeHtml(currentUserName)}"
                     loading="lazy"
                     width="50"
                     height="50">
                <div class="lb-user-meta">
                  <div class="lb-name-line">
                    <h4 class="lb-name">${escapeHtml(currentUserName)}</h4>
                    ${position > 0 ? `<span class="lab-tag">#${position}</span>` : ''}
                  </div>
                  <div class="lb-points">${escapeHtml(formatPoints(currentUserPoints))} pts</div>
                </div>
              </div>
              <button type="button" onclick="showNamePanel()" class="btn btn-outline-neon btn-sm" title="Editar perfil">
                <i class="bi bi-pencil" aria-hidden="true"></i> Editar
              </button>
            </div>
          </div>
        `);
      }

      // Top 3
      const top3 = normalized.slice(0, 3);
      if (top3.length > 0) {
        parts.push('<div class="lb-podium-grid">');
        top3.forEach((user, idx) => {
          const rank = idx + 1;
          const avatarSrc = sanitizeAvatarUrl(user.avatar, user.name);
          const isMe = Boolean((currentUserId && user.userId === currentUserId) || (currentUserName && user.name === currentUserName));

          parts.push(`
            <article class="card lb-podium-card rank-${rank}${isMe ? ' current-user' : ''}">
              <div class="card-body">
                <span class="lb-rank">#${rank}</span>
                <img src="${escapeHtml(avatarSrc)}"
                     data-avatar-fallback="${DEFAULT_AVATAR}"
                     class="lb-avatar"
                     alt="${escapeHtml(user.name)}"
                     loading="lazy"
                     width="50"
                     height="50">
                <div class="lb-user-meta">
                  <h4 class="lb-name">${escapeHtml(user.name)}${isMe ? '<span class="lb-you-badge">(Tú)</span>' : ''}</h4>
                  <div class="lb-points">${escapeHtml(formatPoints(user.points))} pts</div>
                </div>
              </div>
            </article>
          `);
        });
        parts.push('</div>');
      }

      // Resto del ranking
      const rest = normalized.slice(3);
      if (rest.length > 0) {
        parts.push('<div class="lb-list">');
        rest.forEach((user, idx) => {
          const position = idx + 4;
          const avatarSrc = sanitizeAvatarUrl(user.avatar, user.name);
          const isMe = Boolean((currentUserId && user.userId === currentUserId) || (currentUserName && user.name === currentUserName));

          parts.push(`
            <article class="card lb-row-card${isMe ? ' current-user' : ''}">
              <div class="card-body">
                <span class="lb-rank">#${position}</span>
                <img src="${escapeHtml(avatarSrc)}"
                     data-avatar-fallback="${DEFAULT_AVATAR}"
                     class="lb-avatar-sm"
                     alt="${escapeHtml(user.name)}"
                     loading="lazy"
                     width="36"
                     height="36">
                <div class="lb-user-meta">
                  <div class="lb-name">${escapeHtml(user.name)}${isMe ? '<span class="lb-you-badge">(Tú)</span>' : ''}</div>
                </div>
                <span class="lb-points">${escapeHtml(formatPoints(user.points))} pts</span>
              </div>
            </article>
          `);
        });
        parts.push('</div>');
      }

      container.innerHTML = parts.join('');
      bindAvatarFallbacks(container);
    } catch (error) {
      console.error('Error cargando leaderboard:', error);
      container.innerHTML = `
        <div class="subview-state">
          <i class="bi bi-exclamation-triangle" aria-hidden="true"></i>
          <p class="mt-2 mb-0">Error al cargar el ranking.</p>
        </div>
      `;
    }
  };
})();
