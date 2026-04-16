const API_URL = 'https://jsonplaceholder.typicode.com/users';

let allContacts = [];        // master list from API
let filteredContacts = [];   // what's currently visible
let currentFilter = 'all';   // letter filter
let searchQuery = '';        // search string
let pendingDeleteId = null;  // for delete confirmation

const contactsGrid   = document.getElementById('contactsGrid');
const loader         = document.getElementById('loader');
const emptyState     = document.getElementById('emptyState');
const contactCount   = document.getElementById('contactCount');
const searchInput    = document.getElementById('searchInput');
const clearSearchBtn = document.getElementById('clearSearch');
const openModalBtn   = document.getElementById('openModalBtn');
const closeModalBtn  = document.getElementById('closeModalBtn');
const cancelBtn      = document.getElementById('cancelBtn');
const modalOverlay   = document.getElementById('modalOverlay');
const deleteOverlay  = document.getElementById('deleteOverlay');
const cancelDeleteBtn  = document.getElementById('cancelDeleteBtn');
const confirmDeleteBtn = document.getElementById('confirmDeleteBtn');
const contactForm    = document.getElementById('contactForm');
const modalTitle     = document.getElementById('modalTitle');
const submitBtn      = document.getElementById('submitBtn');
const toast          = document.getElementById('toast');
const filterBtns     = document.querySelectorAll('.filter-btn');

// Form fields
const contactIdField = document.getElementById('contactId');
const nameInput      = document.getElementById('nameInput');
const phoneInput     = document.getElementById('phoneInput');
const emailInput     = document.getElementById('emailInput');
const nameError      = document.getElementById('nameError');
const phoneError     = document.getElementById('phoneError');
const emailError     = document.getElementById('emailError');

let toastTimer = null;

function showToast(message, type = 'info') {
  toast.textContent = message;
  toast.className = `toast ${type} show`;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => {
    toast.classList.remove('show');
  }, 3000);
}

function showLoader() {
  loader.classList.remove('hidden');
  contactsGrid.innerHTML = '';
  contactsGrid.appendChild(loader);
}

function hideLoader() {
  loader.classList.add('hidden');
}

function getAvatarClass(name) {
  const code = name.charCodeAt(0) % 6;
  return `av-${code}`;
}

function getInitials(name) {
  const parts = name.trim().split(' ');
  if (parts.length === 1) return parts[0][0] || '?';
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
}

async function fetchContacts() {
  showLoader();
  try {
    const response = await fetch(API_URL);
    if (!response.ok) throw new Error(`Server error: ${response.status}`);
    const data = await response.json();

    // Normalise JSONPlaceholder user shape → contact shape
    allContacts = data.map(user => ({
      id: user.id,
      name: user.name,
      phone: user.phone,
      email: user.email,
    }));

    applyFilters();
    updateCount();
  } catch (error) {
    hideLoader();
    renderError(error.message);
    showToast('Failed to load contacts. Check your connection.', 'error');
  }
}

async function createContact(contactData) {
  const response = await fetch(API_URL, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(contactData),
  });

  if (!response.ok) throw new Error(`Failed to create contact (${response.status})`);
  const created = await response.json();

  // JSONPlaceholder returns id=11 always; generate unique local id
  created.id = Date.now();
  created.name  = contactData.name;
  created.phone = contactData.phone;
  created.email = contactData.email;

  allContacts.unshift(created);
  applyFilters();
  updateCount();
  return created;
}

async function updateContact(id, contactData) {
  const response = await fetch(`${API_URL}/${id}`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(contactData),
  });

  if (!response.ok) throw new Error(`Failed to update contact (${response.status})`);

  // Update locally (JSONPlaceholder doesn't persist)
  const idx = allContacts.findIndex(c => c.id === id);
  if (idx !== -1) {
    allContacts[idx] = { id, ...contactData };
  }

  applyFilters();
  updateCount();
}

async function deleteContact(id) {
  const response = await fetch(`${API_URL}/${id}`, { method: 'DELETE' });

  // JSONPlaceholder returns 200 for DELETE
  if (!response.ok) throw new Error(`Failed to delete contact (${response.status})`);

  allContacts = allContacts.filter(c => c.id !== id);
  applyFilters();
  updateCount();
}

function applyFilters() {
  let results = [...allContacts];

  // Letter filter
  if (currentFilter !== 'all') {
    const ranges = {
      'A-G': /^[A-Ga-g]/,
      'H-N': /^[H-Nh-n]/,
      'O-Z': /^[O-Zo-z]/,
    };
    const re = ranges[currentFilter];
    if (re) results = results.filter(c => re.test(c.name.trim()));
  }

  // Search filter
  if (searchQuery) {
    const q = searchQuery.toLowerCase();
    results = results.filter(c =>
      c.name.toLowerCase().includes(q) ||
      (c.phone && c.phone.toLowerCase().includes(q)) ||
      (c.email && c.email.toLowerCase().includes(q))
    );
  }

  filteredContacts = results;
  renderContacts();
}

function updateCount() {
  const total = allContacts.length;
  const shown = filteredContacts.length;
  if (searchQuery || currentFilter !== 'all') {
    contactCount.textContent = `${shown} of ${total} contact${total !== 1 ? 's' : ''}`;
  } else {
    contactCount.textContent = `${total} contact${total !== 1 ? 's' : ''}`;
  }
}

function renderContacts() {
  hideLoader();
  contactsGrid.innerHTML = '';

  if (filteredContacts.length === 0) {
    emptyState.classList.remove('hidden');
    updateCount();
    return;
  }

  emptyState.classList.add('hidden');

  filteredContacts.forEach((contact, i) => {
    const card = document.createElement('div');
    card.className = 'contact-card';
    card.style.animationDelay = `${i * 40}ms`;
    card.dataset.id = contact.id;

    const avClass = getAvatarClass(contact.name);
    const initials = getInitials(contact.name);
    const emailHtml = contact.email
      ? `<div class="contact-email">${escapeHtml(contact.email)}</div>`
      : '';

    card.innerHTML = `
      <div class="avatar ${avClass}">${initials}</div>
      <div class="contact-info">
        <div class="contact-name">${escapeHtml(contact.name)}</div>
        <div class="contact-phone">${escapeHtml(contact.phone || '—')}</div>
        ${emailHtml}
      </div>
      <div class="card-actions">
        <button class="btn-icon edit" title="Edit" data-id="${contact.id}">✎</button>
        <button class="btn-icon delete" title="Delete" data-id="${contact.id}">✕</button>
      </div>
    `;

    contactsGrid.appendChild(card);
  });

  updateCount();
}

function renderError(message) {
  contactsGrid.innerHTML = `
    <div class="empty-state">
      <div class="empty-icon">⚠️</div>
      <p class="empty-title">Something went wrong</p>
      <p class="empty-sub">${escapeHtml(message)}</p>
    </div>
  `;
}

function escapeHtml(str) {
  if (!str) return '';
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function validateForm() {
  let valid = true;

  // Clear previous errors
  nameError.textContent = '';
  phoneError.textContent = '';
  emailError.textContent = '';
  nameInput.classList.remove('invalid');
  phoneInput.classList.remove('invalid');
  emailInput.classList.remove('invalid');

  // Name validation
  const name = nameInput.value.trim();
  if (!name) {
    nameError.textContent = 'Name is required.';
    nameInput.classList.add('invalid');
    valid = false;
  } else if (name.length < 2) {
    nameError.textContent = 'Name must be at least 2 characters.';
    nameInput.classList.add('invalid');
    valid = false;
  } else if (!/^[A-Za-z\s'\-\.]+$/.test(name)) {
    nameError.textContent = 'Name can only contain letters, spaces, hyphens, or dots.';
    nameInput.classList.add('invalid');
    valid = false;
  }

  // Phone validation
  const phone = phoneInput.value.trim();
  if (!phone) {
    phoneError.textContent = 'Phone number is required.';
    phoneInput.classList.add('invalid');
    valid = false;
  } else if (!/^[\+\d][\d\s\-\(\)\.]{6,19}$/.test(phone)) {
    phoneError.textContent = 'Enter a valid phone number (7–20 digits).';
    phoneInput.classList.add('invalid');
    valid = false;
  }

  // Email validation (optional field)
  const email = emailInput.value.trim();
  if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    emailError.textContent = 'Enter a valid email address.';
    emailInput.classList.add('invalid');
    valid = false;
  }

  return valid;
}

function openModal(mode = 'add', contact = null) {
  resetForm();
  if (mode === 'edit' && contact) {
    modalTitle.textContent = 'Edit Contact';
    submitBtn.textContent = 'Update Contact';
    contactIdField.value = contact.id;
    nameInput.value  = contact.name  || '';
    phoneInput.value = contact.phone || '';
    emailInput.value = contact.email || '';
  } else {
    modalTitle.textContent = 'New Contact';
    submitBtn.textContent = 'Save Contact';
    contactIdField.value = '';
  }
  modalOverlay.classList.remove('hidden');
  document.body.classList.add('modal-open');
  setTimeout(() => nameInput.focus(), 100);
}

function closeModal() {
  modalOverlay.classList.add('hidden');
  document.body.classList.remove('modal-open');
  resetForm();
}

function resetForm() {
  contactForm.reset();
  contactIdField.value = '';
  nameError.textContent = '';
  phoneError.textContent = '';
  emailError.textContent = '';
  nameInput.classList.remove('invalid');
  phoneInput.classList.remove('invalid');
  emailInput.classList.remove('invalid');
}

function openDeleteModal(id, name) {
  pendingDeleteId = id;
  document.getElementById('deleteContactName').textContent =
    `"${name}" will be permanently removed.`;
  deleteOverlay.classList.remove('hidden');
  document.body.classList.add('modal-open');
}

function closeDeleteModal() {
  deleteOverlay.classList.add('hidden');
  document.body.classList.remove('modal-open');
  pendingDeleteId = null;
}

openModalBtn.addEventListener('click', () => openModal('add'));
closeModalBtn.addEventListener('click', closeModal);
cancelBtn.addEventListener('click', closeModal);

// Close modal on overlay click
modalOverlay.addEventListener('click', (e) => {
  if (e.target === modalOverlay) closeModal();
});

// Close delete modal
cancelDeleteBtn.addEventListener('click', closeDeleteModal);
deleteOverlay.addEventListener('click', (e) => {
  if (e.target === deleteOverlay) closeDeleteModal();
});

// Keyboard: Escape closes modals
document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape') {
    if (!modalOverlay.classList.contains('hidden')) closeModal();
    if (!deleteOverlay.classList.contains('hidden')) closeDeleteModal();
  }
});

// Form Submit (Add / Update)
contactForm.addEventListener('submit', async (e) => {
  e.preventDefault();

  if (!validateForm()) return;

  const id = contactIdField.value ? Number(contactIdField.value) : null;
  const contactData = {
    name:  nameInput.value.trim(),
    phone: phoneInput.value.trim(),
    email: emailInput.value.trim(),
  };

  submitBtn.disabled = true;
  submitBtn.textContent = id ? 'Updating…' : 'Saving…';

  try {
    if (id) {
      await updateContact(id, contactData);
      showToast(`"${contactData.name}" updated successfully.`, 'success');
    } else {
      await createContact(contactData);
      showToast(`"${contactData.name}" added to contacts.`, 'success');
    }
    closeModal();
  } catch (error) {
    showToast(error.message || 'An error occurred. Please try again.', 'error');
  } finally {
    submitBtn.disabled = false;
    submitBtn.textContent = id ? 'Update Contact' : 'Save Contact';
  }
});

// Edit & Delete via event delegation on the grid
contactsGrid.addEventListener('click', (e) => {
  const editBtn   = e.target.closest('.btn-icon.edit');
  const deleteBtn = e.target.closest('.btn-icon.delete');

  if (editBtn) {
    const id = Number(editBtn.dataset.id);
    const contact = allContacts.find(c => c.id === id);
    if (contact) openModal('edit', contact);
  }

  if (deleteBtn) {
    const id = Number(deleteBtn.dataset.id);
    const contact = allContacts.find(c => c.id === id);
    if (contact) openDeleteModal(id, contact.name);
  }
});

// Confirm Delete
confirmDeleteBtn.addEventListener('click', async () => {
  if (!pendingDeleteId) return;

  const id = pendingDeleteId;
  const contact = allContacts.find(c => c.id === id);
  const name = contact ? contact.name : 'Contact';

  confirmDeleteBtn.disabled = true;
  confirmDeleteBtn.textContent = 'Deleting…';

  try {
    await deleteContact(id);
    closeDeleteModal();
    showToast(`"${name}" deleted.`, 'success');
  } catch (error) {
    showToast(error.message || 'Delete failed. Try again.', 'error');
  } finally {
    confirmDeleteBtn.disabled = false;
    confirmDeleteBtn.textContent = 'Delete';
  }
});

searchInput.addEventListener('input', () => {
  searchQuery = searchInput.value.trim();
  clearSearchBtn.classList.toggle('visible', searchQuery.length > 0);
  applyFilters();
  updateCount();
});

clearSearchBtn.addEventListener('click', () => {
  searchInput.value = '';
  searchQuery = '';
  clearSearchBtn.classList.remove('visible');
  searchInput.focus();
  applyFilters();
  updateCount();
});

filterBtns.forEach(btn => {
  btn.addEventListener('click', () => {
    filterBtns.forEach(b => b.classList.remove('active'));
    btn.classList.add('active');
    currentFilter = btn.dataset.filter;
    applyFilters();
    updateCount();
  });
});

fetchContacts();