class PhotoCard extends HTMLElement {
  constructor() {
    super();
    this.attachShadow({ mode: 'open' });
  }

  static get observedAttributes() {
    return ['selected'];
  }

  connectedCallback() {
    this.render();
    this.setupEvents();
  }

  attributeChangedCallback(name, oldValue, newValue) {
    if (name === 'selected' && oldValue !== newValue) {
      this.updateSelectedUI();
    }
  }

  set photoData(data) {
    this._data = data;
    if (this.isConnected) {
      this.render();
      this.setupEvents();
    }
  }

  get photoData() {
    return this._data;
  }

  // Konversi URL Drive menjadi endpoint lh3.googleusercontent.com agar tidak diblokir browser
  resolveImageUrl(rawUrl) {
    const match = rawUrl.match(/[?&]id=([^&]+)/) || rawUrl.match(/\/d\/([^/]+)/);
    if (match && match[1]) {
      return `https://lh3.googleusercontent.com/d/${match[1]}=w800`;
    }
    return rawUrl;
  }

  updateSelectedUI() {
    const card = this.shadowRoot.querySelector('.card');
    if (!card) return;

    const isSelected = this.hasAttribute('selected');
    card.classList.toggle('is-selected', isSelected);
  }

  setupEvents() {
    const imgEl = this.shadowRoot.querySelector('img');
    const checkBtn = this.shadowRoot.querySelector('.check-badge');
    const cardBody = this.shadowRoot.querySelector('.card-body');

    if (!imgEl || !checkBtn || !cardBody) return;

    // Fallback ke URL asli jika lh3 gagal
    imgEl.addEventListener('error', () => {
      if (this._data && imgEl.src !== this._data.url) {
        imgEl.src = this._data.url;
      }
    }, { once: true });

    // Klik foto -> Perbesar (Preview Modal)
    imgEl.addEventListener('click', (e) => {
      e.stopPropagation();
      if (!this._data) return;
      this.dispatchEvent(
        new CustomEvent('preview-photo', {
          bubbles: true,
          composed: true,
          detail: { photo: this._data }
        })
      );
    });

    // Klik lingkaran centang atau area info bawah -> Pilih / Batal pilih foto
    const triggerSelect = (e) => {
      e.stopPropagation();
      if (!this._data) return;
      this.dispatchEvent(
        new CustomEvent('toggle-select', {
          bubbles: true,
          composed: true,
          detail: { photo: this._data }
        })
      );
    };

    checkBtn.addEventListener('click', triggerSelect);
    cardBody.addEventListener('click', triggerSelect);
  }

  render() {
    if (!this._data) return;

    const { filename, category, photographer, url } = this._data;
    const isSelected = this.hasAttribute('selected');
    const displayUrl = this.resolveImageUrl(url);

    this.shadowRoot.innerHTML = `
      <style>
        :host {
          display: block;
        }

        .card {
          position: relative;
          background-color: var(--bg-surface, #ffffff);
          border: 2px solid var(--border-color, #dadce0);
          border-radius: 12px;
          overflow: hidden;
          transition: transform 0.15s ease, border-color 0.15s ease, background-color 0.15s ease, box-shadow 0.15s ease;
          user-select: none;
        }

        .card:hover {
          transform: translateY(-2px);
          box-shadow: var(--shadow-md, 0 4px 12px rgba(0, 0, 0, 0.12));
        }

        .card.is-selected {
          border-color: var(--border-selected, #0b57d0);
          background-color: var(--bg-selected-card, #edf2fa);
        }

        .thumb-wrapper {
          position: relative;
          width: 100%;
          aspect-ratio: 4 / 3;
          background-color: #202124;
          overflow: hidden;
        }

        img {
          width: 100%;
          height: 100%;
          object-fit: cover;
          display: block;
          cursor: zoom-in;
          transition: transform 0.25s ease;
        }

        .card:hover img {
          transform: scale(1.03);
        }

        .check-badge {
          position: absolute;
          top: 10px;
          right: 10px;
          width: 30px;
          height: 30px;
          border-radius: 50%;
          background-color: rgba(0, 0, 0, 0.5);
          border: 2px solid #ffffff;
          color: transparent;
          display: flex;
          align-items: center;
          justify-content: center;
          font-size: 0.95rem;
          font-weight: 700;
          cursor: pointer;
          z-index: 5;
          transition: all 0.15s ease;
        }

        .check-badge:hover {
          transform: scale(1.1);
          background-color: rgba(11, 87, 208, 0.85);
        }

        .card.is-selected .check-badge {
          background-color: var(--accent-blue, #0b57d0);
          border-color: #ffffff;
          color: #ffffff;
        }

        .card-body {
          padding: 0.8rem 0.95rem;
          display: flex;
          flex-direction: column;
          gap: 0.4rem;
          cursor: pointer;
        }

        .filename {
          font-size: 0.9rem;
          font-weight: 600;
          color: var(--text-primary, #1f1f1f);
          white-space: nowrap;
          overflow: hidden;
          text-overflow: ellipsis;
        }

        .meta-row {
          display: flex;
          justify-content: space-between;
          align-items: center;
          font-size: 0.78rem;
          color: var(--text-secondary, #444746);
        }

        .category-pill {
          background-color: var(--bg-chip-active, #c2e7ff);
          color: var(--text-chip-active, #001d35);
          padding: 0.15rem 0.55rem;
          border-radius: 999px;
          font-weight: 600;
        }
      </style>

      <article class="card ${isSelected ? 'is-selected' : ''}">
        <div class="thumb-wrapper">
          <img src="${displayUrl}" alt="${filename}" loading="lazy" referrerpolicy="no-referrer" title="Klik untuk perbesar foto" />
          <button type="button" class="check-badge" title="Pilih / Batal pilih foto" aria-label="Pilih foto">✓</button>
        </div>
        <div class="card-body" title="Klik untuk memilih foto">
          <div class="filename">${filename}</div>
          <div class="meta-row">
            <span class="category-pill">${category}</span>
            <span>Oleh: <strong>${photographer}</strong></span>
          </div>
        </div>
      </article>
    `;
  }
}

customElements.define('photo-card', PhotoCard);