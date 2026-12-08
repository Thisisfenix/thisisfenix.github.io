// repos.js — Carga, búsqueda, ordenamiento y renderizado de repositorios de GitHub
(function () {
  'use strict';

  const GITHUB_USER = 'thisisfenix';
  const REPOS_PER_PAGE = 6;
  const CACHE_KEY = 'fenix-repos-cache';
  const CACHE_DURATION = 5 * 60 * 1000; // 5 minutos
  const PAGES_CACHE_KEY = 'fenix-pages-detection';
  const PAGES_CACHE_DURATION = 10 * 60 * 1000; // 10 minutos
  const CURRENT_REPO_NAMES = new Set(['thisisfenix.github.io', 'fenixlaboratory']);
  const FALLBACK_AVATAR = 'Assets/images/AnkushCat.png';

  // Imágenes locales de respaldo si el repo no tiene preview.png en su carpeta principal
  const KNOWN_REPO_MEDIA = {
    'funkymakerplayer': {
      src: 'Assets/images/FunkyMakerPlayer1.png',
      alt: 'Vista previa de FunkyMakerPlayer'
    },
    'funkymakerplayersourcecode': {
      src: 'Assets/images/FunkyMakerPlayer1.png',
      alt: 'Vista previa de FunkyMakerPlayer'
    },
    'deadlypursuer': {
      src: 'Experimentos/public/assets/loading-screen.png',
      alt: 'Arte de Deadly Pursuer'
    },
    'deadly-pursuer': {
      src: 'Experimentos/public/assets/loading-screen.png',
      alt: 'Arte de Deadly Pursuer'
    },
    'fncengine': {
      src: 'Experimentos/FNCengine/preview.png',
      alt: 'Vista previa de Friday Night Cooking'
    },
    'guestbook': {
      src: 'guessbook/Assets/images/guestbook-v1-preview.png',
      alt: 'Vista previa del Guestbook'
    }
  };

  // Banner que cada repo tiene en su carpeta principal (preview.png en la rama por defecto)
  function getRepoBannerUrl(repo) {
    const branch = encodeURIComponent(repo.default_branch || 'main');
    const owner = encodeURIComponent((repo.owner && repo.owner.login) || GITHUB_USER);
    return `https://raw.githubusercontent.com/${owner}/${encodeURIComponent(repo.name)}/${branch}/preview.png`;
  }

  let allRepos = [];
  let filteredRepos = [];
  let currentPage = 1;
  let currentLanguage = 'all';
  let currentQuery = '';
  let currentSort = 'updated';

  function isValidHttpUrl(value) {
    if (!value || typeof value !== 'string') return false;
    try {
      const parsed = new URL(value.trim());
      return parsed.protocol === 'https:' || parsed.protocol === 'http:';
    } catch {
      return false;
    }
  }

  function isCurrentRepo(repoName) {
    return typeof repoName === 'string' && CURRENT_REPO_NAMES.has(repoName.toLowerCase());
  }

  function formatRelativeUpdate(isoDate) {
    if (!isoDate) return 'Fecha desconocida';
    const commitDate = new Date(isoDate);
    if (Number.isNaN(commitDate.getTime())) return 'Fecha desconocida';

    const diffMs = Math.max(0, Date.now() - commitDate.getTime());
    const daysSince = Math.floor(diffMs / (1000 * 60 * 60 * 24));

    if (daysSince === 0) return 'Actualizado hoy';
    if (daysSince === 1) return 'Actualizado ayer';
    if (daysSince < 30) return `Actualizado hace ${daysSince} días`;
    const months = Math.floor(daysSince / 30);
    if (months === 1) return 'Actualizado hace 1 mes';
    if (months < 12) return `Actualizado hace ${months} meses`;
    const years = Math.floor(daysSince / 365);
    return years === 1 ? 'Actualizado hace 1 año' : `Actualizado hace ${years} años`;
  }

  function resolveDemoUrl(repo) {
    if (!repo) return null;
    if (isValidHttpUrl(repo.homepage)) {
      return repo.homepage.trim();
    }
    if (repo.has_pages) {
      return `https://${GITHUB_USER}.github.io/${encodeURIComponent(repo.name)}`;
    }
    return null;
  }

  // Conservada por compatibilidad con llamadas externas; prioriza metadatos del repo sin gastar cuota extra
  async function hasWebFiles(repoName, repoObj) {
    if (isCurrentRepo(repoName)) return true;

    if (repoObj) {
      if (repoObj.has_pages || isValidHttpUrl(repoObj.homepage)) {
        return true;
      }
      return false;
    }

    try {
      const cached = localStorage.getItem(PAGES_CACHE_KEY);
      if (cached) {
        const parsed = JSON.parse(cached);
        if (Date.now() - parsed.timestamp < PAGES_CACHE_DURATION && parsed.data && parsed.data[repoName] !== undefined) {
          return parsed.data[repoName];
        }
      }
    } catch {
      // Ignorar cache corrupto
    }

    const match = allRepos.find((r) => r.name === repoName);
    if (match) {
      return Boolean(match.has_pages || isValidHttpUrl(match.homepage));
    }

    return false;
  }

  function createFallbackMedia(repo) {
    const fallback = document.createElement('div');
    fallback.className = 'repo-card-fallback';

    const icon = document.createElement('img');
    icon.src = FALLBACK_AVATAR;
    icon.alt = `Ícono de ${repo.name}`;
    icon.loading = 'lazy';
    icon.width = 48;
    icon.height = 48;
    icon.onerror = () => {
      icon.onerror = null;
      icon.remove();
      const glyph = document.createElement('i');
      glyph.className = 'bi bi-code-square';
      glyph.setAttribute('aria-hidden', 'true');
      fallback.prepend(glyph);
    };

    const label = document.createElement('span');
    label.textContent = repo.language || 'Repositorio';

    fallback.appendChild(icon);
    fallback.appendChild(label);
    return fallback;
  }

  function createMediaSection(repo) {
    const media = document.createElement('div');
    media.className = 'repo-card-media';

    const known = KNOWN_REPO_MEDIA[repo.name.toLowerCase()];
    const sources = [getRepoBannerUrl(repo)];
    if (known) sources.push(known.src);

    const img = document.createElement('img');
    img.className = 'card-img-top repo-card-img';
    img.alt = known ? known.alt : `Vista previa de ${repo.name}`;
    img.loading = 'lazy';

    let index = 0;
    img.onerror = () => {
      index += 1;
      if (index < sources.length) {
        img.src = sources[index];
        return;
      }
      img.onerror = null;
      media.innerHTML = '';
      media.classList.add('is-fallback');
      media.appendChild(createFallbackMedia(repo));
    };
    img.src = sources[0];
    media.appendChild(img);

    return media;
  }

  function createRepoCard(repo) {
    const card = document.createElement('article');
    card.className = 'card repo-card';
    card.setAttribute('data-language', repo.language ? repo.language.toLowerCase() : 'other');

    const media = createMediaSection(repo);

    const body = document.createElement('div');
    body.className = 'card-body';

    // Encabezado: título + badges de lenguaje y estrellas
    const head = document.createElement('div');
    head.className = 'repo-card-head';

    const title = document.createElement('h3');
    title.className = 'card-title';
    title.textContent = repo.name.replace(/[-_]+/g, ' ');

    const badges = document.createElement('div');
    badges.className = 'repo-meta-badges';

    if (repo.language) {
      const langTag = document.createElement('span');
      langTag.className = 'lab-tag repo-lang-tag';
      langTag.textContent = repo.language;
      badges.appendChild(langTag);
    }

    if (typeof repo.stargazers_count === 'number' && repo.stargazers_count > 0) {
      const stars = document.createElement('span');
      stars.className = 'repo-stars';
      stars.title = `${repo.stargazers_count} ${repo.stargazers_count === 1 ? 'estrella' : 'estrellas'}`;
      stars.innerHTML = `<i class="bi bi-star-fill" aria-hidden="true"></i> ${repo.stargazers_count}`;
      badges.appendChild(stars);
    }

    head.appendChild(title);
    if (badges.childElementCount > 0) {
      head.appendChild(badges);
    }

    // Timeline de última actualización
    const timeline = document.createElement('div');
    timeline.className = 'card-timeline';
    const dot = document.createElement('div');
    dot.className = 'commit-dot';
    dot.setAttribute('aria-hidden', 'true');
    const timeText = document.createElement('span');
    timeText.textContent = formatRelativeUpdate(repo.updated_at);
    timeline.appendChild(dot);
    timeline.appendChild(timeText);

    // Descripción
    const desc = document.createElement('p');
    desc.className = 'card-text repo-card-desc';
    desc.textContent = repo.description || 'Sin descripción disponible.';

    // Acciones
    const actions = document.createElement('div');
    actions.className = 'btn-group repo-card-actions';

    const btnCode = document.createElement('a');
    btnCode.className = 'btn btn-outline-neon';
    btnCode.href = isValidHttpUrl(repo.html_url) ? repo.html_url : `https://github.com/${GITHUB_USER}`;
    btnCode.target = '_blank';
    btnCode.rel = 'noopener noreferrer';
    btnCode.innerHTML = '<i class="bi bi-code-slash" aria-hidden="true"></i> Código';
    btnCode.addEventListener('click', (e) => {
      e.stopPropagation();
      if (typeof window.trackCodeView === 'function') {
        window.trackCodeView(repo.name);
      }
    });
    actions.appendChild(btnCode);

    if (isCurrentRepo(repo.name)) {
      const currentBadge = document.createElement('span');
      currentBadge.className = 'repo-status-pill is-current';
      currentBadge.innerHTML = '<i class="bi bi-check-circle-fill" aria-hidden="true"></i> Estás aquí';
      actions.appendChild(currentBadge);
    } else {
      const demoUrl = resolveDemoUrl(repo);
      if (demoUrl) {
        const btnDemo = document.createElement('a');
        btnDemo.className = 'btn btn-neon';
        btnDemo.href = demoUrl;
        btnDemo.target = '_blank';
        btnDemo.rel = 'noopener noreferrer';
        btnDemo.innerHTML = '<i class="bi bi-box-arrow-up-right" aria-hidden="true"></i> Demo';
        btnDemo.addEventListener('click', (e) => {
          e.stopPropagation();
          if (typeof window.trackDemo === 'function') {
            window.trackDemo(repo.name);
          }
        });
        actions.appendChild(btnDemo);
      } else {
        const noDemo = document.createElement('span');
        noDemo.className = 'repo-status-pill is-muted';
        noDemo.innerHTML = '<i class="bi bi-dash-circle" aria-hidden="true"></i> Sin demo';
        actions.appendChild(noDemo);
      }
    }

    body.appendChild(head);
    body.appendChild(timeline);
    body.appendChild(desc);
    body.appendChild(actions);

    card.appendChild(media);
    card.appendChild(body);
    return card;
  }

  function renderEmptyState(container) {
    const card = document.createElement('div');
    card.className = 'card repo-state-card';

    const body = document.createElement('div');
    body.className = 'card-body';

    const icon = document.createElement('i');
    icon.className = 'bi bi-search';
    icon.setAttribute('aria-hidden', 'true');

    const heading = document.createElement('h3');
    heading.className = 'card-title mt-3';
    heading.textContent = 'No se encontraron repositorios';

    const text = document.createElement('p');
    text.className = 'card-text';
    text.textContent = currentQuery
      ? `No hay coincidencias para "${currentQuery}".`
      : 'No hay proyectos disponibles con el filtro actual.';

    const resetBtn = document.createElement('button');
    resetBtn.type = 'button';
    resetBtn.className = 'btn btn-outline-neon btn-sm';
    resetBtn.innerHTML = '<i class="bi bi-arrow-counterclockwise" aria-hidden="true"></i> Mostrar todos';
    resetBtn.addEventListener('click', () => {
      const searchInput = document.getElementById('search-input');
      if (searchInput) searchInput.value = '';
      currentQuery = '';
      currentLanguage = 'all';
      document.querySelectorAll('.filter-btn').forEach((btn) => {
        btn.classList.toggle('active', btn.dataset.filter === 'all');
      });
      applyFiltersAndSort(true);
    });

    body.appendChild(icon);
    body.appendChild(heading);
    body.appendChild(text);
    body.appendChild(resetBtn);
    card.appendChild(body);
    container.appendChild(card);
  }

  function renderErrorState(container) {
    container.innerHTML = '';

    const card = document.createElement('div');
    card.className = 'card repo-state-card';

    const body = document.createElement('div');
    body.className = 'card-body';

    const icon = document.createElement('i');
    icon.className = 'bi bi-cloud-slash';
    icon.setAttribute('aria-hidden', 'true');

    const heading = document.createElement('h3');
    heading.className = 'card-title mt-3';
    heading.textContent = 'No se pudieron cargar los repositorios';

    const text = document.createElement('p');
    text.className = 'card-text';
    text.textContent = 'La API de GitHub no respondió o alcanzó su límite temporal. Puedes reintentar o verlos directo en GitHub.';

    const actions = document.createElement('div');
    actions.className = 'btn-group repo-card-actions';

    const retryBtn = document.createElement('button');
    retryBtn.type = 'button';
    retryBtn.className = 'btn btn-outline-neon btn-sm';
    retryBtn.innerHTML = '<i class="bi bi-arrow-clockwise" aria-hidden="true"></i> Reintentar';
    retryBtn.addEventListener('click', () => {
      try {
        localStorage.removeItem(CACHE_KEY);
      } catch {
        // Ignorar si storage está bloqueado
      }
      fetchRepos();
    });

    const ghLink = document.createElement('a');
    ghLink.className = 'btn btn-neon btn-sm';
    ghLink.href = `https://github.com/${GITHUB_USER}?tab=repositories`;
    ghLink.target = '_blank';
    ghLink.rel = 'noopener noreferrer';
    ghLink.innerHTML = '<i class="bi bi-github" aria-hidden="true"></i> Abrir GitHub';

    actions.appendChild(retryBtn);
    actions.appendChild(ghLink);

    body.appendChild(icon);
    body.appendChild(heading);
    body.appendChild(text);
    body.appendChild(actions);
    card.appendChild(body);
    container.appendChild(card);

    const pagination = document.getElementById('pagination');
    if (pagination) pagination.innerHTML = '';
  }

  async function displayRepos(repos, page = 1) {
    const container = document.getElementById('repos-container');
    if (!container) return;

    container.innerHTML = '';

    if (!Array.isArray(repos) || repos.length === 0) {
      renderEmptyState(container);
      updatePagination(0, 1);
      return;
    }

    const totalPages = Math.max(1, Math.ceil(repos.length / REPOS_PER_PAGE));
    const safePage = Math.min(Math.max(1, page), totalPages);
    currentPage = safePage;

    const startIndex = (safePage - 1) * REPOS_PER_PAGE;
    const paginatedRepos = repos.slice(startIndex, startIndex + REPOS_PER_PAGE);

    const fragment = document.createDocumentFragment();
    paginatedRepos.forEach((repo) => {
      fragment.appendChild(createRepoCard(repo));
    });

    container.appendChild(fragment);
    updatePagination(repos.length, safePage);
  }

  function updatePagination(totalRepos, activePage) {
    const pagination = document.getElementById('pagination');
    if (!pagination) return;

    const totalPages = Math.ceil(totalRepos / REPOS_PER_PAGE);
    if (totalPages <= 1) {
      pagination.innerHTML = '';
      return;
    }

    let paginationHTML = '';

    if (activePage > 1) {
      paginationHTML += `<button type="button" class="page-btn" onclick="changePage(${activePage - 1})" aria-label="Página anterior"><i class="bi bi-chevron-left" aria-hidden="true"></i> Anterior</button>`;
    }

    const maxVisiblePages = 5;
    let startPage = Math.max(1, activePage - Math.floor(maxVisiblePages / 2));
    let endPage = Math.min(totalPages, startPage + maxVisiblePages - 1);

    if (endPage - startPage < maxVisiblePages - 1) {
      startPage = Math.max(1, endPage - maxVisiblePages + 1);
    }

    if (startPage > 1) {
      paginationHTML += `<button type="button" class="page-btn" onclick="changePage(1)" aria-label="Página 1">1</button>`;
      if (startPage > 2) {
        paginationHTML += '<span class="page-ellipsis" aria-hidden="true">…</span>';
      }
    }

    for (let i = startPage; i <= endPage; i++) {
      const isCurrent = i === activePage;
      paginationHTML += `<button type="button" class="page-btn${isCurrent ? ' active' : ''}" onclick="changePage(${i})" aria-label="Página ${i}"${isCurrent ? ' aria-current="page"' : ''}>${i}</button>`;
    }

    if (endPage < totalPages) {
      if (endPage < totalPages - 1) {
        paginationHTML += '<span class="page-ellipsis" aria-hidden="true">…</span>';
      }
      paginationHTML += `<button type="button" class="page-btn" onclick="changePage(${totalPages})" aria-label="Página ${totalPages}">${totalPages}</button>`;
    }

    if (activePage < totalPages) {
      paginationHTML += `<button type="button" class="page-btn" onclick="changePage(${activePage + 1})" aria-label="Página siguiente">Siguiente <i class="bi bi-chevron-right" aria-hidden="true"></i></button>`;
    }

    pagination.innerHTML = paginationHTML;
  }

  function applyFiltersAndSort(resetPage = true) {
    const query = currentQuery.trim().toLowerCase();

    filteredRepos = allRepos.filter((repo) => {
      if (currentLanguage !== 'all') {
        const repoLang = (repo.language || 'other').toLowerCase();
        if (repoLang !== currentLanguage) return false;
      }

      if (query) {
        const inName = repo.name && repo.name.toLowerCase().includes(query);
        const inDesc = repo.description && repo.description.toLowerCase().includes(query);
        const inLang = repo.language && repo.language.toLowerCase().includes(query);
        if (!inName && !inDesc && !inLang) return false;
      }

      return true;
    });

    filteredRepos.sort((a, b) => {
      switch (currentSort) {
        case 'stars':
          return (b.stargazers_count || 0) - (a.stargazers_count || 0) || new Date(b.updated_at) - new Date(a.updated_at);
        case 'name':
          return (a.name || '').localeCompare(b.name || '', 'es', { sensitivity: 'base' });
        case 'created':
          return new Date(a.created_at) - new Date(b.created_at);
        case 'updated':
        default:
          return new Date(b.updated_at) - new Date(a.updated_at);
      }
    });

    if (resetPage) currentPage = 1;
    displayRepos(filteredRepos, currentPage);
  }

  function changePage(page) {
    currentPage = page;
    displayRepos(filteredRepos, page);
    const section = document.getElementById('proyectos');
    if (section) section.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }

  function filterRepos(language) {
    currentLanguage = (language || 'all').toLowerCase();
    applyFiltersAndSort(true);
  }

  function searchRepos(query) {
    currentQuery = typeof query === 'string' ? query : '';
    applyFiltersAndSort(true);
  }

  function sortRepos(sortBy) {
    currentSort = sortBy || 'updated';
    applyFiltersAndSort(true);
  }

  function updateHeroRepoCount(count) {
    const heroRepos = document.getElementById('hero-repos');
    if (heroRepos && typeof count === 'number' && count > 0) {
      heroRepos.textContent = `${count}+`;
    }
  }

  async function fetchRepos() {
    const container = document.getElementById('repos-container');

    try {
      const cached = localStorage.getItem(CACHE_KEY);
      if (cached) {
        const parsed = JSON.parse(cached);
        if (Array.isArray(parsed.data) && Date.now() - parsed.timestamp < CACHE_DURATION) {
          allRepos = parsed.data;
          updateHeroRepoCount(allRepos.length);
          applyFiltersAndSort(true);
          return;
        }
      }
    } catch {
      // Cache inválido; continuar con fetch
    }

    try {
      const response = await fetch(`https://api.github.com/users/${GITHUB_USER}/repos?sort=updated&per_page=100`);
      if (!response.ok) {
        throw new Error(`GitHub API ${response.status}`);
      }

      const repos = await response.json();
      if (!Array.isArray(repos)) {
        throw new Error('Respuesta inesperada de GitHub API');
      }

      try {
        localStorage.setItem(CACHE_KEY, JSON.stringify({
          data: repos,
          timestamp: Date.now()
        }));
      } catch {
        // Ignorar si localStorage está lleno o restringido
      }

      allRepos = repos;
      updateHeroRepoCount(allRepos.length);
      applyFiltersAndSort(true);
    } catch (error) {
      // Si falla red/rate-limit, usar cache expirado si existe
      try {
        const stale = localStorage.getItem(CACHE_KEY);
        if (stale) {
          const parsed = JSON.parse(stale);
          if (Array.isArray(parsed.data) && parsed.data.length > 0) {
            allRepos = parsed.data;
            updateHeroRepoCount(allRepos.length);
            applyFiltersAndSort(true);
            return;
          }
        }
      } catch {
        // Sin cache de respaldo
      }

      console.warn('Error al cargar repositorios:', error.message || error);
      if (container) {
        renderErrorState(container);
      }
    }
  }

  // Exponer funciones globales esperadas por main.js, event-listeners.js y paginación
  window.hasWebFiles = hasWebFiles;
  window.displayRepos = displayRepos;
  window.changePage = changePage;
  window.filterRepos = filterRepos;
  window.searchRepos = searchRepos;
  window.sortRepos = sortRepos;
  window.fetchRepos = fetchRepos;
})();
