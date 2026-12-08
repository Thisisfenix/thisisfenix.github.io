// main.js — Inicialización, navegación, filtros de experimentos, temas y logros
(function () {
  'use strict';

  const SUBVIEWS = new Set(['credits', 'updates', 'leaderboard']);

  function escapeHtml(value) {
    return String(value ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function isAchievementUnlocked(entry) {
    if (!entry) return false;
    return entry === true || entry.unlocked === true || typeof entry === 'number' || typeof entry === 'string';
  }

  // Manejo de errores global (silencia errores de extensiones y recursos ya manejados)
  window.addEventListener('error', function (e) {
    if (e.target && (e.target.tagName === 'IMG' || e.target.tagName === 'LINK')) {
      return true;
    }
    if (e.filename && !e.filename.includes('extension')) {
      console.error('Error:', e.error?.message || e.message);
    }
    return true;
  }, true);

  window.addEventListener('unhandledrejection', function (e) {
    if (
      e.reason?.message?.includes('extension') ||
      e.reason?.message?.includes('M_ID') ||
      e.reason?.stack?.includes('200.js')
    ) {
      e.preventDefault();
      return;
    }
    console.error('Promise rechazada:', e.reason);
    e.preventDefault();
  });

  // Inicialización principal
  document.addEventListener('DOMContentLoaded', () => {
    updateCurrentYear();
    initializeSystems();
    setupNavigation();
    setupExperimentFilters();
  });

  function updateCurrentYear() {
    const yearElement = document.getElementById('current-year');
    if (yearElement) {
      yearElement.textContent = String(new Date().getFullYear());
    }
  }

  // Colapsar menú móvil de Bootstrap cuando esté abierto
  window.collapseMobileNavbar = function () {
    const navCollapse = document.getElementById('navbarNav');
    if (!navCollapse || !navCollapse.classList.contains('show')) return;

    if (window.bootstrap && window.bootstrap.Collapse) {
      const instance = window.bootstrap.Collapse.getOrCreateInstance(navCollapse, { toggle: false });
      instance.hide();
    } else {
      navCollapse.classList.remove('show');
      const toggler = document.querySelector('.navbar-toggler');
      if (toggler) toggler.setAttribute('aria-expanded', 'false');
    }
  };

  // Actualizar estado activo del navbar
  window.setActiveNav = function (target) {
    document.querySelectorAll('.navbar-nav .nav-link').forEach((el) => {
      el.classList.remove('active');
    });

    if (!target) return;

    if (target === 'leaderboard') {
      const lbBtn = document.getElementById('leaderboard-btn-nav');
      if (lbBtn) lbBtn.classList.add('active');
      return;
    }

    const href = target.startsWith('#') ? target : `#${target}`;
    const activeLink = document.querySelector(`.navbar-nav a.nav-link[href="${href}"]`);
    if (activeLink) {
      activeLink.classList.add('active');
    }
  };

  function initializeSystems() {
    loadVersionNumber();

    // Sistema de logros
    if (window.AchievementSystem) {
      try {
        window.achievementSystem = new AchievementSystem('fenix-lab-game');
        window.achievements = window.achievementSystem.achievements;
        window.dailyChallenges = window.achievementSystem.dailyChallenges;
        window.weeklyChallenges = window.achievementSystem.weeklyChallenges;
        window.gameData = window.achievementSystem.gameData;

        window.addEventListener('achievement-unlocked', (e) => {
          window.showAchievementNotification(e.detail);
          window.updatePointsDisplay();

          const achievementsPanel = document.getElementById('achievements-panel');
          if (achievementsPanel && achievementsPanel.classList.contains('show')) {
            if (typeof window.loadAchievementsPanel === 'function') {
              window.loadAchievementsPanel();
            }
          }
        });

        window.achievementSystem.load();
        window.achievementSystem.checkDailyVisit();
        window.updatePointsDisplay();

        // Verificar logros automáticos tras sincronización inicial con Firebase
        setTimeout(() => {
          if (!window.achievementSystem) return;
          window.gameData = window.achievementSystem.gameData;
          const unlocked = window.gameData?.achievements || {};

          if (!unlocked['first-visit']) {
            window.achievementSystem.checkAchievement('first-visit');
          }

          const isMobileDevice = /Android|webOS|iPhone|iPad|iPod|BlackBerry|IEMobile|Opera Mini/i.test(navigator.userAgent);
          if (isMobileDevice && !unlocked['mobile-user']) {
            window.achievementSystem.checkAchievement('mobile-user');
          } else if (!isMobileDevice && !unlocked['desktop-power']) {
            window.achievementSystem.checkAchievement('desktop-power');
          }

          if (window.matchMedia('(display-mode: standalone)').matches && !unlocked['pwa-user']) {
            window.achievementSystem.checkAchievement('pwa-user');
          }
        }, 3000);

        if (typeof window.setupAchievements === 'function') {
          window.setupAchievements();
        }
      } catch (error) {
        console.error('Error inicializando logros:', error);
        window.gameData = {
          points: 0,
          unlockedThemes: new Set(['dark', 'light']),
          achievements: {},
          streak: 0,
          level: 1
        };
        window.updatePointsDisplay();
      }
    } else {
      window.gameData = {
        points: 0,
        unlockedThemes: new Set(['dark', 'light']),
        achievements: {},
        streak: 0,
        level: 1
      };
      window.updatePointsDisplay();
    }

    // Cargar tema guardado
    if (typeof window.loadTheme === 'function') {
      window.loadTheme();
    }

    // Sincronización segura de puntos con Firebase
    if (window.firebasePoints && typeof window.firebasePoints.syncPointsSafe === 'function') {
      setTimeout(async () => {
        try {
          const firebasePoints = await window.firebasePoints.syncPointsSafe();
          if (firebasePoints > 0 && window.gameData) {
            window.gameData.points = firebasePoints;
            if (window.achievementSystem) {
              window.achievementSystem.gameData.points = firebasePoints;
              window.achievementSystem.save();
            }
            window.updatePointsDisplay();
          }
        } catch (error) {
          console.warn('No se pudieron sincronizar puntos con Firebase:', error);
        }
      }, 2500);
    }

    // Delegación de clicks en tarjetas de temas
    document.addEventListener('click', (e) => {
      const themeCard = e.target.closest('.theme-card');
      if (!themeCard || !themeCard.dataset.theme) return;

      const themeName = themeCard.dataset.theme;

      if (themeCard.classList.contains('locked') && window.achievementSystem) {
        const cost = parseInt(themeCard.dataset.cost, 10) || 0;
        if (window.gameData.points >= cost) {
          if (confirm(`¿Desbloquear tema por ${cost} puntos?`)) {
            window.gameData.points -= cost;
            window.gameData.unlockedThemes = window.gameData.unlockedThemes || new Set();
            window.gameData.unlockedThemes.add(themeName);
            window.achievementSystem.save();
            themeCard.classList.remove('locked');
            if (typeof window.setTheme === 'function') window.setTheme(themeName);
            window.updatePointsDisplay();
            window.loadThemesGrid();

            if (window.firebaseThemes && typeof window.firebaseThemes.syncUnlockedThemes === 'function') {
              window.firebaseThemes.syncUnlockedThemes(Array.from(window.gameData.unlockedThemes));
            }
            if (window.firebasePoints && typeof window.firebasePoints.updatePoints === 'function') {
              window.firebasePoints.updatePoints(window.gameData.points);
            }
          }
        } else {
          alert(`Necesitas ${cost} puntos. Tienes ${window.gameData.points}.`);
        }
      } else if (typeof window.setTheme === 'function') {
        window.setTheme(themeName);
        window.loadThemesGrid();
      }
    });

    document.addEventListener('keydown', (e) => {
      if (e.key !== 'Enter' && e.key !== ' ') return;
      const themeCard = e.target.closest && e.target.closest('.theme-card');
      if (!themeCard) return;
      e.preventDefault();
      themeCard.click();
    });

    // Cargar repositorios de GitHub
    setTimeout(() => {
      if (typeof window.fetchRepos === 'function') {
        window.fetchRepos();
      }
    }, 100);
  }

  function setupExperimentFilters() {
    const filterContainer = document.getElementById('experiments-filters');
    const grid = document.getElementById('experiments-grid');
    if (!filterContainer || !grid) return;

    const buttons = Array.from(filterContainer.querySelectorAll('.exp-filter-btn[data-category]'));
    const cards = Array.from(grid.querySelectorAll('.experiment-card[data-category]'));
    const countEl = document.getElementById('experiments-count');
    const emptyEl = document.getElementById('experiments-empty');

    if (buttons.length === 0 || cards.length === 0) return;

    function applyCategory(category) {
      const selected = (category || 'all').toLowerCase();
      let visibleCount = 0;

      buttons.forEach((btn) => {
        const isActive = (btn.dataset.category || '').toLowerCase() === selected;
        btn.classList.toggle('active', isActive);
        btn.setAttribute('aria-pressed', String(isActive));
      });

      cards.forEach((card) => {
        const cardCategories = (card.dataset.category || '')
          .toLowerCase()
          .split(/\s+/)
          .filter(Boolean);
        const matches = selected === 'all' || cardCategories.includes(selected);
        card.classList.toggle('is-hidden', !matches);
        card.hidden = !matches;
        if (matches) visibleCount += 1;
      });

      if (countEl) {
        countEl.textContent = `${visibleCount} ${visibleCount === 1 ? 'experimento' : 'experimentos'}`;
      }

      if (emptyEl) {
        emptyEl.hidden = visibleCount > 0;
      }
    }

    filterContainer.addEventListener('click', (e) => {
      const btn = e.target.closest('.exp-filter-btn[data-category]');
      if (!btn) return;
      applyCategory(btn.dataset.category);
      if (typeof window.trackFilter === 'function') {
        window.trackFilter();
      }
    });

    const initialBtn = buttons.find((b) => b.classList.contains('active')) || buttons[0];
    applyCategory(initialBtn ? initialBtn.dataset.category : 'all');
  }

  function setupNavigation() {
    // Auto-cerrar navbar móvil al pulsar links o botones dentro del menú
    const navbarNav = document.getElementById('navbarNav');
    if (navbarNav) {
      navbarNav.addEventListener('click', (e) => {
        if (e.target.closest('.nav-link, .nav-pill-btn')) {
          window.collapseMobileNavbar();
        }
      });
    }

    // Navegación suave entre anclas y retorno desde sub-vistas
    document.addEventListener('click', (e) => {
      const link = e.target.closest('a[href^="#"]');
      if (!link) return;

      const href = link.getAttribute('href') || '#';
      const targetId = href.slice(1);
      e.preventDefault();

      if (SUBVIEWS.has(targetId)) {
        if (targetId === 'credits' && typeof window.showCredits === 'function') window.showCredits();
        else if (targetId === 'updates' && typeof window.showUpdates === 'function') window.showUpdates();
        else if (targetId === 'leaderboard' && typeof window.showLeaderboard === 'function') window.showLeaderboard();
        return;
      }

      if (typeof window.showMainSections === 'function') {
        window.showMainSections(targetId || undefined);
      } else {
        document.querySelectorAll('.main-content > section').forEach((section) => {
          section.style.display = SUBVIEWS.has(section.id) ? 'none' : 'block';
        });
        window.collapseMobileNavbar();
        if (targetId) {
          const targetElement = document.getElementById(targetId);
          if (targetElement) targetElement.scrollIntoView({ behavior: 'smooth', block: 'start' });
        } else {
          window.scrollTo({ top: 0, behavior: 'smooth' });
        }
      }
    });

    // Scroll spy ligero para marcar sección activa en navbar
    const trackedSectionIds = ['destacados', 'experimentos', 'proyectos', 'guestbook'];
    let scrollTicking = false;

    function updateNavOnScroll() {
      scrollTicking = false;
      const hero = document.getElementById('hero');
      if (hero && hero.style.display === 'none') return;

      const offset = window.scrollY + 140;
      let activeId = '';

      for (const id of trackedSectionIds) {
        const el = document.getElementById(id);
        if (el && el.offsetTop <= offset) {
          activeId = `#${id}`;
        }
      }

      window.setActiveNav(activeId);
    }

    const btnTop = document.getElementById('btn-top');
    window.addEventListener('scroll', () => {
      if (btnTop) {
        btnTop.classList.toggle('visible', window.scrollY > 300);
      }
      if (!scrollTicking) {
        scrollTicking = true;
        window.requestAnimationFrame(updateNavOnScroll);
      }
    }, { passive: true });

    if (btnTop) {
      btnTop.addEventListener('click', () => {
        window.scrollTo({ top: 0, behavior: 'smooth' });
      });
    }

    // Paneles laterales (Temas y Logros) con cierre unificado y tecla Escape
    const themeBtn = document.getElementById('theme-btn');
    const themePanel = document.getElementById('theme-panel');
    const closeThemePanel = document.getElementById('close-theme-panel');
    const themeOverlay = document.getElementById('theme-overlay');

    const achievementsBtn = document.getElementById('achievements-btn-nav');
    const achievementsPanel = document.getElementById('achievements-panel');
    const closeAchievementsPanel = document.getElementById('close-achievements-panel');

    function closeSidePanels() {
      if (themePanel) themePanel.classList.remove('show');
      if (achievementsPanel) achievementsPanel.classList.remove('show');
      if (themeOverlay) themeOverlay.classList.remove('show');
    }

    if (themeBtn && themePanel) {
      themeBtn.addEventListener('click', () => {
        window.collapseMobileNavbar();
        if (achievementsPanel) achievementsPanel.classList.remove('show');
        themePanel.classList.add('show');
        if (themeOverlay) themeOverlay.classList.add('show');
        if (typeof window.loadThemesGrid === 'function') window.loadThemesGrid();
      });
    }

    if (closeThemePanel) {
      closeThemePanel.addEventListener('click', closeSidePanels);
    }

    if (achievementsBtn && achievementsPanel) {
      achievementsBtn.addEventListener('click', () => {
        window.collapseMobileNavbar();
        if (themePanel) themePanel.classList.remove('show');
        achievementsPanel.classList.add('show');
        if (themeOverlay) themeOverlay.classList.add('show');
        if (typeof window.loadAchievementsPanel === 'function') window.loadAchievementsPanel();
      });
    }

    if (closeAchievementsPanel) {
      closeAchievementsPanel.addEventListener('click', closeSidePanels);
    }

    if (themeOverlay) {
      themeOverlay.addEventListener('click', closeSidePanels);
    }

    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') {
        closeSidePanels();
      }
    });
  }

  async function loadVersionNumber() {
    try {
      const response = await fetch('Assets/json/updates.json');
      if (!response.ok) return;
      const data = await response.json();
      if (!data?.version) return;

      const formatted = `v${data.version}`;
      const versionSpan = document.getElementById('version-number');
      if (versionSpan) versionSpan.textContent = data.version;

      const navVersion = document.getElementById('nav-version');
      if (navVersion) navVersion.textContent = formatted;

      const footerVersion = document.getElementById('footer-version');
      if (footerVersion) footerVersion.textContent = formatted;

      document.title = `FenixLaboratory ${formatted}`;
    } catch (error) {
      console.warn('Error cargando versión:', error);
    }
  }

  // Funciones globales necesarias para temas y logros
  window.updatePointsDisplay = function () {
    if (!window.gameData) return;

    const points = window.gameData.points || 0;
    const pointsIds = ['points-display', 'points-nav', 'total-points', 'theme-points-display', 'achievements-points-display'];
    pointsIds.forEach((id) => {
      const el = document.getElementById(id);
      if (el) el.textContent = String(points);
    });

    const streakDisplay = document.getElementById('streak-display');
    if (streakDisplay) streakDisplay.textContent = String(window.gameData.streak || 0);

    const levelDisplay = document.getElementById('level-display');
    if (levelDisplay) levelDisplay.textContent = String(window.gameData.level || 1);

    const panelLevel = document.getElementById('panel-level');
    if (panelLevel) panelLevel.textContent = String(window.gameData.level || 1);

    const panelStreak = document.getElementById('panel-streak');
    if (panelStreak) panelStreak.textContent = String(window.gameData.streak || 0);
  };

  window.showAchievementNotification = function (achievement) {
    if (!achievement) return;

    const notification = document.createElement('div');
    notification.className = 'achievement-notification';
    notification.innerHTML = `
      <div class="achievement-notification-icon">${escapeHtml(achievement.icon || '★')}</div>
      <div class="achievement-notification-content">
        <div class="achievement-notification-title">Logro desbloqueado</div>
        <div class="achievement-notification-name">${escapeHtml(achievement.name || 'Logro')}</div>
        <div class="achievement-notification-points">+${escapeHtml(achievement.points || 0)} pts</div>
      </div>
    `;

    document.body.appendChild(notification);

    setTimeout(() => notification.classList.add('show'), 50);
    setTimeout(() => {
      notification.classList.remove('show');
      setTimeout(() => notification.remove(), 300);
    }, 4000);
  };

  window.addPoints = function (points) {
    if (window.achievementSystem) {
      window.achievementSystem.addPoints(points);
      window.updatePointsDisplay();
    }
  };

  window.checkAchievement = function (id) {
    if (window.achievementSystem) {
      window.achievementSystem.checkAchievement(id);
    }
  };

  window.saveGameData = function () {
    if (window.achievementSystem) {
      window.achievementSystem.save();
    }
  };

  window.loadThemesGrid = function () {
    const container = document.getElementById('themes-container');
    if (!container) return;

    const themes = [
      // Gratis
      { id: 'dark', name: 'Dark', color: '#1a1a1a', free: true },
      { id: 'light', name: 'Light', color: '#f8fafc', free: true },

      // Básicos (50-100)
      { id: 'neon', name: 'Neon', color: '#00ff41', cost: 50 },
      { id: 'ocean', name: 'Ocean', color: '#0f3460', cost: 75 },
      { id: 'forest', name: 'Forest', color: '#1a3d2e', cost: 75 },
      { id: 'sunset', name: 'Sunset', color: '#7c2d12', cost: 100 },
      { id: 'cyberpunk', name: 'Cyberpunk', color: '#ff0080', cost: 100 },

      // Temporadas (100)
      { id: 'christmas', name: 'Christmas', color: '#dc2626', cost: 100 },
      { id: 'halloween', name: 'Halloween', color: '#f97316', cost: 100 },
      { id: 'valentine', name: 'Valentine', color: '#ec4899', cost: 100 },
      { id: 'easter', name: 'Easter', color: '#a855f7', cost: 100 },
      { id: 'summer', name: 'Summer', color: '#06b6d4', cost: 100 },
      { id: 'autumn', name: 'Autumn', color: '#ea580c', cost: 100 },

      // Premium (150-200)
      { id: 'matrix', name: 'Matrix', color: '#00ff00', cost: 150 },
      { id: 'vaporwave', name: 'Vaporwave', color: '#ff006e', cost: 150 },
      { id: 'synthwave', name: 'Synthwave', color: '#ff6b9d', cost: 200 },
      { id: 'galaxy', name: 'Galaxy', color: '#7c3aed', cost: 200 },
      { id: 'space', name: 'Space', color: '#6666ff', cost: 200 },

      // Avanzados (200-300)
      { id: 'hacker', name: 'Hacker', color: '#00ff00', cost: 200 },
      { id: 'neon-city', name: 'Neon City', color: '#ff8000', cost: 200 },
      { id: 'fire', name: 'Fire', color: '#ff4500', cost: 250 },
      { id: 'ice', name: 'Ice', color: '#4682b4', cost: 250 },
      { id: 'toxic', name: 'Toxic', color: '#32cd32', cost: 250 },
      { id: 'royal', name: 'Royal', color: '#9932cc', cost: 300 },
      { id: 'steampunk', name: 'Steampunk', color: '#b8860b', cost: 300 },
      { id: 'hologram', name: 'Hologram', color: '#00ffff', cost: 300 },
      { id: 'gold', name: 'Gold', color: '#f59e0b', cost: 300 },

      // Especiales (400-500)
      { id: 'funkyatlas', name: 'FunkyAtlas', color: '#ff4444', cost: 400 },
      { id: 'funkyatlas-christmas', name: 'FunkyAtlas Xmas', color: '#dc2626', cost: 400 },
      { id: 'diamond', name: 'Diamond', color: '#f8fafc', cost: 400 },
      { id: 'rainbow', name: 'Rainbow', color: 'linear-gradient(90deg, #ff0000, #ff7f00, #ffff00, #00ff00, #0000ff, #4b0082, #9400d3)', cost: 500 },
      { id: 'legendary', name: 'Legendary', color: 'linear-gradient(45deg, #ffd700, #ffff00, #ff8c00)', cost: 500 },

      // Ultra Premium (600-1000)
      { id: 'plushie-rain', name: 'Plushie Rain', color: '#ff0000', cost: 600 },
      { id: 'valentines-love', name: 'Valentine Love', color: '#ff1493', cost: 600 },
      { id: 'cyberpunk2077', name: 'Cyberpunk 2077', color: '#ffff00', cost: 750 },
      { id: 'retro-synthwave', name: 'Retro Synthwave', color: '#ff0080', cost: 750 },
      { id: 'glassmorphism', name: 'Glassmorphism', color: '#00d4ff', cost: 800 },
      { id: 'terminal-hacker', name: 'Terminal', color: '#00ff00', cost: 800 },
      { id: 'pastel-kawaii', name: 'Pastel Kawaii', color: '#ec4899', cost: 1000 },

      // Custom
      { id: 'custom', name: 'Custom', color: 'linear-gradient(135deg, #667eea 0%, #764ba2 100%)', cost: 2000 }
    ];

    const currentTheme = localStorage.getItem('theme') || 'dark';

    container.innerHTML = '<div class="theme-grid">' + themes.map((theme) => {
      const isUnlocked = theme.free || Boolean(window.gameData?.unlockedThemes?.has(theme.id));
      const isActive = currentTheme === theme.id;

      return `
        <div class="theme-card ${isActive ? 'active' : ''} ${!isUnlocked ? 'locked' : ''}"
             data-theme="${escapeHtml(theme.id)}"
             data-cost="${theme.cost || 0}"
             role="button"
             tabindex="0"
             aria-pressed="${isActive ? 'true' : 'false'}">
          <div class="theme-preview" style="background: ${theme.color};"></div>
          <div class="theme-info">
            <div class="theme-name">${escapeHtml(theme.name)}</div>
            ${!isUnlocked ? `<div class="theme-cost">${theme.cost} pts</div>` : isActive ? '<div class="theme-cost">Activo</div>' : ''}
          </div>
        </div>
      `;
    }).join('') + '</div>';
  };

  window.loadAchievements = function () {
    const list = document.getElementById('achievements-list');
    if (!list) return;

    if (!window.achievements) {
      list.innerHTML = '<p class="text-center">No hay logros disponibles.</p>';
      return;
    }

    const entries = Object.entries(window.achievements);
    if (entries.length === 0) {
      list.innerHTML = '<p class="text-center">No hay logros configurados.</p>';
      return;
    }

    list.innerHTML = '<div class="achievements-grid">' + entries.map(([id, ach]) => {
      const isUnlocked = isAchievementUnlocked(window.gameData?.achievements?.[id]);
      return `
        <div class="achievement-card ${isUnlocked ? 'unlocked' : 'locked'}">
          <div class="achievement-icon">${escapeHtml(ach.icon || '★')}</div>
          <div class="achievement-info">
            <div class="achievement-name">${escapeHtml(ach.name || 'Logro')}</div>
            <div class="achievement-desc">${escapeHtml(ach.desc || ach.description || 'Sin descripción')}</div>
            <div class="achievement-points">+${escapeHtml(ach.points || 0)} pts</div>
          </div>
          ${isUnlocked ? '<div class="achievement-badge" aria-label="Desbloqueado">✓</div>' : ''}
        </div>
      `;
    }).join('') + '</div>';
  };

  window.loadAchievementsPanel = function () {
    if (!window.achievements || !window.gameData) return;

    const pointsDisplay = document.getElementById('achievements-points-display');
    if (pointsDisplay) pointsDisplay.textContent = String(window.gameData.points || 0);

    const levelDisplay = document.getElementById('panel-level');
    if (levelDisplay) levelDisplay.textContent = String(window.gameData.level || 1);

    const streakDisplay = document.getElementById('panel-streak');
    if (streakDisplay) streakDisplay.textContent = String(window.gameData.streak || 0);

    const allEntries = Object.entries(window.achievements);
    const unlockedCount = allEntries.filter(([id]) => isAchievementUnlocked(window.gameData.achievements?.[id])).length;
    const unlockedDisplay = document.getElementById('panel-unlocked');
    if (unlockedDisplay) unlockedDisplay.textContent = `${unlockedCount}/${allEntries.length}`;

    const container = document.getElementById('achievements-container');
    if (!container) return;

    container.innerHTML = '<div class="achievements-grid">' + allEntries.map(([id, ach]) => {
      const isUnlocked = isAchievementUnlocked(window.gameData.achievements?.[id]);
      return `
        <div class="achievement-card ${isUnlocked ? 'unlocked' : 'locked'}">
          <div class="achievement-icon">${escapeHtml(ach.icon || '★')}</div>
          <div class="achievement-info">
            <div class="achievement-name">${escapeHtml(ach.name || 'Logro')}</div>
            <div class="achievement-desc">${escapeHtml(ach.desc || ach.description || 'Sin descripción')}</div>
            <div class="achievement-points">+${escapeHtml(ach.points || 0)} pts</div>
          </div>
          ${isUnlocked ? '<div class="achievement-badge" aria-label="Desbloqueado">✓</div>' : ''}
        </div>
      `;
    }).join('') + '</div>';
  };
})();
