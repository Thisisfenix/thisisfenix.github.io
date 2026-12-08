// json-display.js — Renderizado limpio de Créditos y Updates alineado con redesign.css

const DEFAULT_AVATAR = 'Assets/images/AnkushCat.png';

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
  const trimmed = url.trim();
  try {
    const parsed = new URL(trimmed, window.location.origin);
    if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
      return escapeHtml(parsed.href);
    }
  } catch {
    // URL inválida
  }
  return '#';
}

function safeImageSrc(url) {
  if (!url || typeof url !== 'string') return DEFAULT_AVATAR;
  const trimmed = url.trim();
  if (/^https?:\/\//i.test(trimmed) || /^Assets\//i.test(trimmed)) {
    return escapeHtml(trimmed);
  }
  return DEFAULT_AVATAR;
}

function socialIconClass(network) {
  const key = String(network || '').toLowerCase();
  if (key === 'github') return 'bi-github';
  if (key === 'twitter' || key === 'x') return 'bi-twitter-x';
  if (key === 'tiktok') return 'bi-music-note-beamed';
  return 'bi-link-45deg';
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

function bindImageFallbacks(root) {
  if (!root) return;
  root.querySelectorAll('img[data-fallback]').forEach((img) => {
    const fallbackSrc = img.getAttribute('data-fallback') || DEFAULT_AVATAR;
    img.addEventListener('error', function onError() {
      img.removeEventListener('error', onError);
      if (!img.src.endsWith(fallbackSrc)) {
        img.src = fallbackSrc;
      }
    });
  });
}

export async function displayCredits(containerId) {
  const container = document.getElementById(containerId);
  if (!container) return;

  try {
    const response = await fetch('Assets/json/credits.json');
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    const data = await response.json();

    const parts = ['<div class="credits-stack">'];

    if (data.el_wey_que_hizo_esto) {
      const creator = data.el_wey_que_hizo_esto;
      const redesEntries = creator.redes && typeof creator.redes === 'object'
        ? Object.entries(creator.redes)
        : [];

      parts.push(`
        <article class="card credit-card">
          <div class="card-body">
            <div class="credit-section-title">
              <i class="bi bi-code-slash" aria-hidden="true"></i>
              <span>Creador</span>
            </div>
            <div class="credit-person">
              <img src="${safeImageSrc(creator.foto_perfil)}"
                   data-fallback="${DEFAULT_AVATAR}"
                   alt="${escapeHtml(creator.quien_soy || 'Creador')}"
                   class="credit-avatar"
                   loading="lazy"
                   width="72"
                   height="72">
              <div class="credit-person-body">
                <h4 class="credit-name">${escapeHtml(creator.quien_soy)}</h4>
                <p class="card-text">${escapeHtml(creator.descripcion_personal)}</p>
                ${redesEntries.length > 0 ? `
                  <div class="credit-links">
                    ${redesEntries.map(([red, url]) => `
                      <a href="${safeHref(url)}" target="_blank" rel="noopener noreferrer" class="credit-link-pill">
                        <i class="bi ${socialIconClass(red)}" aria-hidden="true"></i>
                        <span>${escapeHtml(red.charAt(0).toUpperCase() + red.slice(1))}</span>
                      </a>
                    `).join('')}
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
              <img src="${safeImageSrc(insp.imagen)}"
                   data-fallback="${DEFAULT_AVATAR}"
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
      ];

      const platformItems = [tech.hosting, tech.pwa, tech.fuentes].filter(Boolean);
      if (platformItems.length > 0) {
        groups.push({ title: 'Plataforma', items: platformItems });
      }

      const validGroups = groups.filter((g) => g.items.length > 0);
      if (validGroups.length > 0) {
        parts.push(`
          <article class="card credit-card">
            <div class="card-body">
              <div class="credit-section-title">
                <i class="bi bi-tools" aria-hidden="true"></i>
                <span>Tecnologías</span>
              </div>
              <div class="credit-tech-grid">
                ${validGroups.map((group) => `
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
    bindImageFallbacks(container);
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

export async function displayUpdates(containerId) {
  const container = document.getElementById(containerId);
  if (!container) return;

  try {
    const response = await fetch('Assets/json/updates.json');
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    const data = await response.json();

    const updates = Array.isArray(data.updates) ? [...data.updates] : [];
    updates.sort((a, b) => new Date(b.fecha || b.date) - new Date(a.fecha || a.date));

    const parts = ['<div class="updates-stack">'];

    updates.forEach((update) => {
      const fecha = update.fecha || update.date;
      const tipo = String(update.tipo || update.type || 'patch').toLowerCase();
      const safeType = /^(major|minor|patch|hotfix)$/.test(tipo) ? tipo : 'patch';
      const titleText = update.title ? `${update.version} — ${update.title}` : update.version;

      const groups = [
        { title: 'Nuevo', items: [...(update.nuevo || []), ...(update.features || [])] },
        { title: 'Mejoras', items: update.mejoras || [] },
        { title: 'Correcciones', items: [...(update.correcciones || []), ...(update.fixes || [])] },
        { title: 'Eliminado', items: update.eliminado || [] }
      ].filter((g) => Array.isArray(g.items) && g.items.length > 0);

      parts.push(`
        <article class="card update-card">
          <div class="card-body">
            <div class="update-card-head">
              <div>
                <h3 class="update-version">${escapeHtml(titleText)}</h3>
                <span class="update-date">${escapeHtml(formatDateES(fecha))}</span>
              </div>
              <span class="lab-tag update-type type-${safeType}">${escapeHtml(tipo)}</span>
            </div>
            ${groups.map((group) => `
              <div class="update-group">
                <h4 class="update-group-title">${escapeHtml(group.title)}</h4>
                <ul class="update-list">
                  ${group.items.map((item) => `<li>${escapeHtml(item)}</li>`).join('')}
                </ul>
              </div>
            `).join('')}
          </div>
        </article>
      `);
    });

    parts.push('</div>');
    container.innerHTML = parts.join('');
  } catch (error) {
    console.error('Error cargando updates:', error);
    container.innerHTML = `
      <div class="subview-state">
        <i class="bi bi-exclamation-triangle" aria-hidden="true"></i>
        <p class="mt-2 mb-0">No se pudieron cargar las actualizaciones.</p>
      </div>
    `;
  }
}
