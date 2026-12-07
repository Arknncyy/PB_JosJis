// Key penyimpanan di localStorage
const STORAGE_KEYS = {
  THEME: 'fkh_theme',
  DRAFT_SELECTION: 'fkh_selected_ids',
  FINAL_SUBMISSION: 'fkh_saved_selection',
  ACTIVE_FOLDER: 'fkh_active_folder'
};

// State aplikasi
const state = {
  allPhotos: [],
  selectedIds: new Set(),
  activeEvent: 'Selebrasi FCH 2025',
  category: 'Semua',
  photographer: 'Semua',
  sortOrder: 'asc',
  activePreviewPhoto: null
};

// Referensi elemen DOM
const heroEventTitle = document.getElementById('hero-event-title');
const currentFolderLabel = document.getElementById('current-folder-label');
const galleryGrid = document.getElementById('gallery-grid');
const selectedCounter = document.getElementById('selected-counter');
const selectedSummaryText = document.getElementById('selected-summary-text');
const themeToggleBtn = document.getElementById('theme-toggle');

const categoryLabel = document.getElementById('category-label');
const photographerLabel = document.getElementById('photographer-label');
const photographerMenu = document.getElementById('photographer-menu');
const resetFilterBtn = document.getElementById('reset-filter-btn');
const sortNameBtn = document.getElementById('sort-name-btn');
const sortArrow = document.getElementById('sort-arrow');

const selectionForm = document.getElementById('selection-form');
const selectorNameInput = document.getElementById('selector-name');
const nameError = document.getElementById('name-error');
const clearSelectionBtn = document.getElementById('clear-selection-btn');
const statusBanner = document.getElementById('status-banner');

// Referensi Modal Preview & Back to Top
const previewModal = document.getElementById('preview-modal');
const closeModalBtn = document.getElementById('close-modal-btn');
const modalImage = document.getElementById('modal-image');
const modalFilename = document.getElementById('modal-filename');
const modalMeta = document.getElementById('modal-meta');
const modalSelectBtn = document.getElementById('modal-select-btn');
const backToTopBtn = document.getElementById('back-to-top-btn');

// 1. Inisialisasi Tema (Dark / Light Mode) + Shortcut Keyboard 'D'
function toggleDarkMode() {
  const current = document.documentElement.getAttribute('data-theme');
  const next = current === 'dark' ? 'light' : 'dark';
  document.documentElement.setAttribute('data-theme', next);
  localStorage.setItem(STORAGE_KEYS.THEME, next);
  updateThemeButton(next);
}

function initTheme() {
  const savedTheme = localStorage.getItem(STORAGE_KEYS.THEME) || 'light';
  document.documentElement.setAttribute('data-theme', savedTheme);
  updateThemeButton(savedTheme);

  themeToggleBtn.addEventListener('click', toggleDarkMode);

  document.addEventListener('keydown', (e) => {
    const tag = document.activeElement?.tagName;
    if (tag === 'INPUT' || tag === 'TEXTAREA') return;

    if (e.key === 'd' || e.key === 'D') {
      toggleDarkMode();
    } else if (e.key === 'Escape' && !previewModal.classList.contains('hidden')) {
      closePreviewModal();
    }
  });
}

function updateThemeButton(theme) {
  themeToggleBtn.textContent = theme === 'dark' ? 'Mode Terang' : 'Mode Gelap';
}

// 2. Muat State Tersimpan dari localStorage (Input Nama Selalu Kosong Saat Refresh)
function loadSavedState() {
  selectorNameInput.setAttribute('autocomplete', 'off');
  selectorNameInput.value = '';

  try {
    const savedFolder = localStorage.getItem(STORAGE_KEYS.ACTIVE_FOLDER);
    if (savedFolder) {
      state.activeEvent = savedFolder;
    }

    const draftIds = JSON.parse(localStorage.getItem(STORAGE_KEYS.DRAFT_SELECTION));
    if (Array.isArray(draftIds)) {
      state.selectedIds = new Set(draftIds);
    } else {
      state.selectedIds.clear();
    }
  } catch (err) {
    console.warn('Gagal membaca data dari localStorage:', err);
    state.selectedIds.clear();
  }
}

// 3. Ambil Data Foto dari photos.json menggunakan Fetch API
async function fetchPhotos() {
  try {
    const response = await fetch('photos.json');
    if (!response.ok) {
      throw new Error(`HTTP error! status: ${response.status}`);
    }
    const data = await response.json();
    state.allPhotos = data;

    // Bersihkan ID terpilih yang tidak valid / tidak ada di photos.json
    const validIds = new Set(data.map((p) => p.id));
    state.selectedIds = new Set([...state.selectedIds].filter((id) => validIds.has(id)));
    localStorage.setItem(STORAGE_KEYS.DRAFT_SELECTION, JSON.stringify([...state.selectedIds]));

    const availableEvents = [...new Set(data.map((p) => p.event))];
    if (availableEvents.length > 0 && !availableEvents.includes(state.activeEvent)) {
      state.activeEvent = availableEvents[0];
    }

    syncFolderUI();
    populatePhotographerFilter();
    renderGallery();
    updateSelectionSummary();
  } catch (error) {
    console.error('Gagal memuat photos.json:', error);
    galleryGrid.innerHTML = `
      <p style="grid-column: 1 / -1; color: var(--danger-color);">
        Gagal memuat daftar foto. Pastikan proyek dijalankan menggunakan <strong>Live Server</strong> di VS Code.
      </p>
    `;
  }
}

// Sinkronkan tampilan judul folder & isi dropdown fotografer
function syncFolderUI() {
  heroEventTitle.textContent = state.activeEvent;
  currentFolderLabel.textContent = state.activeEvent;

  document.querySelectorAll('#folder-menu li').forEach((li) => {
    li.classList.toggle('active', li.getAttribute('data-value') === state.activeEvent);
  });
}

function populatePhotographerFilter() {
  const folderPhotos = state.allPhotos.filter((p) => p.event === state.activeEvent);
  const photographers = [...new Set(folderPhotos.map((p) => p.photographer))].sort();

  photographerMenu.innerHTML = `<li data-value="Semua" class="active">Semua Fotografer</li>`;
  photographers.forEach((name) => {
    const li = document.createElement('li');
    li.setAttribute('data-value', name);
    li.textContent = name;
    photographerMenu.appendChild(li);
  });

  photographerMenu.querySelectorAll('li').forEach((item) => {
    item.addEventListener('click', () => {
      state.photographer = item.getAttribute('data-value');
      updateDropdownUI('photographer-menu', 'photographer-label', 'Fotografer', state.photographer);
      updateResetButtonVisibility();
      renderGallery();
    });
  });
}

// 4. Filter & Urutkan Foto berdasarkan Folder Aktif
function getFilteredAndSortedPhotos() {
  return state.allPhotos
    .filter((photo) => {
      const matchEvent = photo.event === state.activeEvent;
      const matchCategory =
        state.category === 'Semua' || photo.category === state.category;
      const matchPhotographer =
        state.photographer === 'Semua' || photo.photographer === state.photographer;
      return matchEvent && matchCategory && matchPhotographer;
    })
    .sort((a, b) => {
      const comparison = a.filename.localeCompare(b.filename, undefined, {
        numeric: true,
        sensitivity: 'base'
      });
      return state.sortOrder === 'asc' ? comparison : -comparison;
    });
}

// 5. Render Kartu Foto ke Galeri
function renderGallery() {
  const photos = getFilteredAndSortedPhotos();
  galleryGrid.innerHTML = '';

  if (photos.length === 0) {
    galleryGrid.innerHTML = `
      <p style="grid-column: 1 / -1; color: var(--text-secondary);">
        Tidak ada foto yang ditemukan di folder <strong>${state.activeEvent}</strong> dengan filter saat ini.
      </p>
    `;
    return;
  }

  const fragment = document.createDocumentFragment();

  photos.forEach((photo) => {
    const card = document.createElement('photo-card');
    card.dataset.id = photo.id;
    card.photoData = photo;
    if (state.selectedIds.has(photo.id)) {
      card.setAttribute('selected', '');
    }
    fragment.appendChild(card);
  });

  galleryGrid.appendChild(fragment);
}

// 6. Helper Toggle Pilih Foto
function togglePhotoSelection(photoId) {
  const cardEl = galleryGrid.querySelector(`photo-card[data-id="${photoId}"]`);

  if (state.selectedIds.has(photoId)) {
    state.selectedIds.delete(photoId);
    if (cardEl) cardEl.removeAttribute('selected');
  } else {
    state.selectedIds.add(photoId);
    if (cardEl) cardEl.setAttribute('selected', '');
  }

  localStorage.setItem(
    STORAGE_KEYS.DRAFT_SELECTION,
    JSON.stringify([...state.selectedIds])
  );

  statusBanner.classList.add('hidden');
  updateSelectionSummary();
  updateModalSelectButton();
}

galleryGrid.addEventListener('toggle-select', (e) => {
  togglePhotoSelection(e.detail.photo.id);
});

// 7. Modal Preview Foto (Perbesar + Tombol Silang)
galleryGrid.addEventListener('preview-photo', (e) => {
  openPreviewModal(e.detail.photo);
});

function openPreviewModal(photo) {
  state.activePreviewPhoto = photo;
  const match = photo.url.match(/[?&]id=([^&]+)/) || photo.url.match(/\/d\/([^/]+)/);
  modalImage.referrerPolicy = 'no-referrer';
  modalImage.src = match && match[1]
    ? `https://lh3.googleusercontent.com/d/${match[1]}=w1600`
    : photo.url;
  modalImage.alt = photo.filename;
  modalFilename.textContent = photo.filename;
  modalMeta.textContent = `${photo.event} • ${photo.category} • Oleh: ${photo.photographer}`;
  updateModalSelectButton();

  previewModal.classList.remove('hidden');
  document.body.style.overflow = 'hidden';
}

function closePreviewModal() {
  previewModal.classList.add('hidden');
  document.body.style.overflow = '';
  state.activePreviewPhoto = null;
}

function updateModalSelectButton() {
  if (!state.activePreviewPhoto) return;
  const isSelected = state.selectedIds.has(state.activePreviewPhoto.id);
  modalSelectBtn.textContent = isSelected ? '✕ Batal Pilih Foto' : '✓ Pilih Foto Ini';
}

function initPreviewModal() {
  closeModalBtn.addEventListener('click', closePreviewModal);

  previewModal.addEventListener('click', (e) => {
    if (e.target === previewModal) {
      closePreviewModal();
    }
  });

  modalSelectBtn.addEventListener('click', () => {
    if (state.activePreviewPhoto) {
      togglePhotoSelection(state.activePreviewPhoto.id);
    }
  });
}

// 8. Tombol Kembali ke Atas
function initBackToTop() {
  window.addEventListener('scroll', () => {
    if (window.scrollY > 350) {
      backToTopBtn.classList.remove('hidden');
    } else {
      backToTopBtn.classList.add('hidden');
    }
  });

  backToTopBtn.addEventListener('click', () => {
    window.scrollTo({ top: 0, behavior: 'smooth' });
  });
}

function updateSelectionSummary() {
  const count = state.selectedIds.size;
  selectedCounter.textContent = `${count} foto dipilih`;

  if (count === 0) {
    selectedSummaryText.textContent =
      'Belum ada foto yang dipilih. Klik pada area teks kartu atau ikon centang untuk memilih (bisa lebih dari satu).';
    return;
  }

  const selectedItems = state.allPhotos
    .filter((p) => state.selectedIds.has(p.id))
    .map((p) => `${p.filename} (${p.event})`);

  selectedSummaryText.innerHTML = `
    <strong>${count} foto terpilih untuk tahap editing:</strong> ${selectedItems.join(', ')}
  `;
}

// 9. Kontrol Dropdown Folder, Filter Chips & Sortir ala Google Drive
function initDriveToolbar() {
  const dropdownTriggers = document.querySelectorAll('[data-dropdown]');
  const dropdownMenus = document.querySelectorAll('.dropdown-menu');

  dropdownTriggers.forEach((btn) => {
    btn.addEventListener('click', (e) => {
      e.stopPropagation();
      const targetId = btn.getAttribute('data-dropdown');
      const targetMenu = document.getElementById(targetId);

      dropdownMenus.forEach((menu) => {
        if (menu.id !== targetId) menu.classList.add('hidden');
      });

      targetMenu.classList.toggle('hidden');
    });
  });

  document.addEventListener('click', () => {
    dropdownMenus.forEach((menu) => menu.classList.add('hidden'));
  });

  // Pindah Folder Acara
  document.querySelectorAll('#folder-menu li').forEach((item) => {
    item.addEventListener('click', () => {
      state.activeEvent = item.getAttribute('data-value');
      localStorage.setItem(STORAGE_KEYS.ACTIVE_FOLDER, state.activeEvent);

      state.category = 'Semua';
      state.photographer = 'Semua';
      updateDropdownUI('category-menu', 'category-label', 'Kategori', 'Semua');
      updateDropdownUI('photographer-menu', 'photographer-label', 'Fotografer', 'Semua');
      updateResetButtonVisibility();

      syncFolderUI();
      populatePhotographerFilter();
      renderGallery();
    });
  });

  // Filter Kategori
  document.querySelectorAll('#category-menu li').forEach((item) => {
    item.addEventListener('click', () => {
      state.category = item.getAttribute('data-value');
      updateDropdownUI('category-menu', 'category-label', 'Kategori', state.category);
      updateResetButtonVisibility();
      renderGallery();
    });
  });

  // Reset Filter
  resetFilterBtn.addEventListener('click', () => {
    state.category = 'Semua';
    state.photographer = 'Semua';
    updateDropdownUI('category-menu', 'category-label', 'Kategori', 'Semua');
    updateDropdownUI('photographer-menu', 'photographer-label', 'Fotografer', 'Semua');
    updateResetButtonVisibility();
    renderGallery();
  });

  // Sortir Nama (↑ / ↓)
  sortNameBtn.addEventListener('click', () => {
    state.sortOrder = state.sortOrder === 'asc' ? 'desc' : 'asc';
    sortNameBtn.setAttribute('data-order', state.sortOrder);
    sortArrow.textContent = state.sortOrder === 'asc' ? '↑' : '↓';
    renderGallery();
  });
}

function updateDropdownUI(menuId, labelId, defaultText, selectedValue) {
  const menu = document.getElementById(menuId);
  const label = document.getElementById(labelId);
  const chipBtn = menu.previousElementSibling;

  menu.querySelectorAll('li').forEach((li) => {
    li.classList.toggle('active', li.getAttribute('data-value') === selectedValue);
  });

  if (selectedValue === 'Semua') {
    label.textContent = defaultText;
    chipBtn.classList.remove('active-filter');
  } else {
    label.textContent = `${defaultText}: ${selectedValue}`;
    chipBtn.classList.add('active-filter');
  }
}

function updateResetButtonVisibility() {
  const hasActiveFilter = state.category !== 'Semua' || state.photographer !== 'Semua';
  resetFilterBtn.classList.toggle('hidden', !hasActiveFilter);
}

// 10. Validasi Form & Simpan Riwayat Pilihan ke localStorage
let statusBannerTimer = null;

function initFormHandling() {
  selectionForm.addEventListener('submit', (e) => {
    e.preventDefault();
    nameError.textContent = '';

    const selectorName = selectorNameInput.value.trim();

    if (!selectorName) {
      nameError.textContent = 'Nama pemilih wajib diisi sebelum menyimpan foto.';
      selectorNameInput.scrollIntoView({ behavior: 'smooth', block: 'center' });
      selectorNameInput.focus();
      return;
    }

    if (selectorName.length < 5) {
      nameError.textContent = 'Nama pemilih minimal 5 karakter.';
      selectorNameInput.scrollIntoView({ behavior: 'smooth', block: 'center' });
      selectorNameInput.focus();
      return;
    }

    if (state.selectedIds.size === 0) {
      nameError.textContent = 'Pilih minimal 1 foto pada galeri terlebih dahulu.';
      nameError.scrollIntoView({ behavior: 'smooth', block: 'center' });
      return;
    }

    const selectedPhotos = state.allPhotos.filter((p) => state.selectedIds.has(p.id));
    const newEntry = {
      submissionId: 'SUB-' + Date.now(),
      selectorName,
      totalSelected: selectedPhotos.length,
      submittedAt: new Date().toLocaleString('id-ID'),
      photos: selectedPhotos.map((p) => ({
        id: p.id,
        event: p.event,
        filename: p.filename,
        category: p.category,
        photographer: p.photographer
      }))
    };

    let historyList = [];
    try {
      const existing = JSON.parse(localStorage.getItem(STORAGE_KEYS.FINAL_SUBMISSION));
      if (Array.isArray(existing)) {
        historyList = existing;
      } else if (existing && typeof existing === 'object') {
        historyList = [existing];
      }
    } catch (err) {
      historyList = [];
    }

    historyList.unshift(newEntry);
    localStorage.setItem(STORAGE_KEYS.FINAL_SUBMISSION, JSON.stringify(historyList));

    // Reset pilihan aktif & kosongkan nama agar bersih untuk pemilih berikutnya
    state.selectedIds.clear();
    localStorage.setItem(STORAGE_KEYS.DRAFT_SELECTION, JSON.stringify([]));
    selectorNameInput.value = '';
    renderGallery();
    updateSelectionSummary();

    // Tampilkan notifikasi tanpa total riwayat & hilangkan otomatis setelah 3 detik
    statusBanner.innerHTML = `
      <strong>Terkirim!</strong> ${selectedPhotos.length} foto atas nama <strong>${selectorName}</strong> berhasil disimpan.
    `;
    statusBanner.classList.remove('hidden');

    clearTimeout(statusBannerTimer);
    statusBannerTimer = setTimeout(() => {
      statusBanner.classList.add('hidden');
    }, 3000);
  });

  // Tombol Reset Pilihan
  clearSelectionBtn.addEventListener('click', () => {
    state.selectedIds.clear();
    localStorage.setItem(STORAGE_KEYS.DRAFT_SELECTION, JSON.stringify([]));
    nameError.textContent = '';
    clearTimeout(statusBannerTimer);
    statusBanner.classList.add('hidden');

    galleryGrid.querySelectorAll('photo-card[selected]').forEach((card) => {
      card.removeAttribute('selected');
    });

    renderGallery();
    updateSelectionSummary();
  });
}

// Jalankan aplikasi saat DOM siap
document.addEventListener('DOMContentLoaded', () => {
  initTheme();
  loadSavedState();
  initDriveToolbar();
  initPreviewModal();
  initBackToTop();
  initFormHandling();
  fetchPhotos();
});