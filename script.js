// Configuration
const API_URL = 'api.php';
const MAX_IMAGE_SIZE = 5 * 1024 * 1024; // 5MB
const ALLOWED_IMAGE_TYPES = ['image/jpeg', 'image/png', 'image/webp'];

// Data
const categories = [
    'Electronics', 'Computer Equipment', 'Lab Equipment', 'Engineering Tools',
    'Books & Manuals', 'Student ID & Cards', 'Keys & Access Cards', 'Bags & Backpacks',
    'Clothing & Accessories', 'Mobile & Tablets', 'Calculators', 'USB Drives & Storage',
    'Chargers & Cables', 'Stationery', 'Sports Equipment', 'Documents', 'Other'
];

const locations = [
    'Main yard', 'Electronics Lab', 'Computer Labs',
    'Mechanical Workshop', 'Electrical Workshop', 'Chemistry Lab', 'Physics Lab',
    'Library', 'Cafeteria',
    'Administration Office', 'Sports yard', 'Parking Lot', 'Other'
];

// State
let currentUser = null;
let currentTab = 'browse';
let allItems = [];
let authMode = 'login';
let editingItemId = null;
let selectedType = 'lost';
let selectedImage = null;
let selectedImageBase64 = null;
let currentTheme = 'light';

// Initialize
if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', () => {
        setTimeout(() => {
            initializeApp();
            setupEventListeners();
            loadCurrentUser();
            loadItems();
            loadTheme();
        }, 100);
    });
} else {
    setTimeout(() => {
        initializeApp();
        setupEventListeners();
        loadCurrentUser();
        loadItems();
        loadTheme();
    }, 100);
}

function initializeApp() {
    const categoryFilter = document.getElementById('categoryFilter');
    categories.forEach(cat => {
        const option = document.createElement('option');
        option.value = cat;
        option.textContent = cat;
        categoryFilter.appendChild(option);
    });

    const locationFilter = document.getElementById('locationFilter');
    locations.forEach(loc => {
        const option = document.createElement('option');
        option.value = loc;
        option.textContent = loc;
        locationFilter.appendChild(option);
    });

    const itemCategory = document.getElementById('itemCategory');
    categories.forEach(cat => {
        const option = document.createElement('option');
        option.value = cat;
        option.textContent = cat;
        itemCategory.appendChild(option);
    });

    const itemLocation = document.getElementById('itemLocation');
    locations.forEach(loc => {
        const option = document.createElement('option');
        option.value = loc;
        option.textContent = loc;
        itemLocation.appendChild(option);
    });
}

function setupEventListeners() {
    const authBtn = document.getElementById('authBtn');
    const closeAuthModalBtn = document.getElementById('closeAuthModal');
    const toggleAuthModeBtn = document.getElementById('toggleAuthMode');
    const authForm = document.getElementById('authForm');
    
    if (authBtn) authBtn.onclick = () => openAuthModal();
    if (closeAuthModalBtn) closeAuthModalBtn.onclick = () => closeAuthModal();
    if (toggleAuthModeBtn) toggleAuthModeBtn.onclick = () => toggleAuthMode();
    if (authForm) authForm.onsubmit = (e) => handleAuth(e);

    const postBtn = document.getElementById('postBtn');
    const emptyPostBtn = document.getElementById('emptyPostBtn');
    const closePostModalBtn = document.getElementById('closePostModal');
    const cancelPostBtn = document.getElementById('cancelPostBtn');
    const postForm = document.getElementById('postForm');
    
    if (postBtn) postBtn.onclick = () => openPostModal();
    if (emptyPostBtn) emptyPostBtn.onclick = () => openPostModal();
    if (closePostModalBtn) closePostModalBtn.onclick = () => closePostModal();
    if (cancelPostBtn) cancelPostBtn.onclick = () => closePostModal();
    if (postForm) postForm.onsubmit = (e) => handlePostSubmit(e);

    const itemImage = document.getElementById('itemImage');
    const uploadPlaceholder = document.getElementById('uploadPlaceholder');
    const removeImageBtn = document.getElementById('removeImageBtn');
    
    if (itemImage) itemImage.onchange = (e) => handleImageSelect(e);
    if (uploadPlaceholder) uploadPlaceholder.onclick = () => {
        if (itemImage) itemImage.click();
    };
    if (removeImageBtn) removeImageBtn.onclick = (e) => removeImage(e);

    document.querySelectorAll('.type-btn').forEach(btn => {
        btn.onclick = () => selectType(btn.dataset.type);
    });

    const logoutBtn = document.getElementById('logoutBtn');
    if (logoutBtn) logoutBtn.onclick = () => logout();

    document.querySelectorAll('.tab').forEach(tab => {
        tab.onclick = () => switchTab(tab.dataset.tab);
    });

    const searchInput = document.getElementById('searchInput');
    const categoryFilter = document.getElementById('categoryFilter');
    const locationFilter = document.getElementById('locationFilter');
    
    if (searchInput) searchInput.oninput = () => filterItems();
    if (categoryFilter) categoryFilter.onchange = () => filterItems();
    if (locationFilter) locationFilter.onchange = () => filterItems();

    const themeToggle = document.getElementById('themeToggle');
    if (themeToggle) themeToggle.onclick = () => toggleTheme();

    window.onclick = (e) => {
        if (e.target.classList.contains('modal')) {
            e.target.classList.remove('active');
        }
    };
}

// Theme Functions
function loadTheme() {
    const savedTheme = localStorage.getItem('theme') || 'light';
    currentTheme = savedTheme;
    document.body.setAttribute('data-theme', savedTheme);
    updateThemeIcon();
}

function toggleTheme() {
    currentTheme = currentTheme === 'light' ? 'dark' : 'light';
    document.body.setAttribute('data-theme', currentTheme);
    localStorage.setItem('theme', currentTheme);
    updateThemeIcon();
}

function updateThemeIcon() {
    const themeIcon = document.querySelector('.theme-icon');
    if (themeIcon) {
        themeIcon.textContent = currentTheme === 'light' ? '🌙' : '☀️';
    }
}

function handleImageSelect(e) {
    const file = e.target.files[0];
    if (!file) return;

    if (!ALLOWED_IMAGE_TYPES.includes(file.type)) {
        showMessage('error', 'Please select a valid image file (JPG, PNG, WebP)');
        return;
    }

    if (file.size > MAX_IMAGE_SIZE) {
        showMessage('error', 'Image size must be less than 5MB');
        return;
    }

    selectedImage = file;

    const reader = new FileReader();
    reader.onload = (e) => {
        selectedImageBase64 = e.target.result;
        displayImagePreview(e.target.result);
    };
    reader.readAsDataURL(file);
}

function displayImagePreview(base64) {
    const preview = document.getElementById('uploadPreview');
    const placeholder = document.getElementById('uploadPlaceholder');
    const previewImg = document.getElementById('previewImage');

    previewImg.src = base64;
    preview.style.display = 'flex';
    placeholder.style.display = 'none';
}

function removeImage(e) {
    e.preventDefault();
    selectedImage = null;
    selectedImageBase64 = null;
    document.getElementById('itemImage').value = '';
    document.getElementById('uploadPreview').style.display = 'none';
    document.getElementById('uploadPlaceholder').style.display = 'flex';
}

function openAuthModal() {
    document.getElementById('authModal').classList.add('active');
}

function closeAuthModal() {
    document.getElementById('authModal').classList.remove('active');
    document.getElementById('authForm').reset();
    authMode = 'login';
    updateAuthUI();
}

function toggleAuthMode() {
    authMode = authMode === 'login' ? 'signup' : 'login';
    updateAuthUI();
}

function updateAuthUI() {
    const isSignup = authMode === 'signup';
    
    document.getElementById('authTitle').textContent = isSignup ? '📝 Sign Up' : '🔐 Login';
    document.getElementById('authSubmitBtn').textContent = isSignup ? 'Sign Up' : 'Login';
    document.getElementById('toggleAuthMode').textContent = isSignup 
        ? 'Already have an account? Login' 
        : "Don't have an account? Sign Up";
    document.getElementById('signupFields').style.display = isSignup ? 'block' : 'none';
}

async function handleAuth(e) {
    e.preventDefault();
    
    const email = document.getElementById('authEmail').value.trim();
    const password = document.getElementById('authPassword').value;
    
    if (!email || !password) {
        showMessage('error', 'Please fill in all required fields');
        return;
    }
    
    if (!email.endsWith('@hns-re2sd.dz')) {
        showMessage('error', 'Please use your school email (@hns-re2sd.dz)');
        return;
    }
    
    if (authMode === 'signup') {
        const name = document.getElementById('authName').value.trim();
        const phone = document.getElementById('authPhone').value.trim();
        
        if (!name) {
            showMessage('error', 'Please enter your name');
            return;
        }
        
        await signup(email, password, name, phone);
    } else {
        await login(email, password);
    }
}

async function login(email, password) {
    try {
        const response = await fetch(API_URL, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ action: 'login', email, password })
        });
        
        const data = await response.json();
        
        if (data.success) {
            currentUser = data.user;
            localStorage.setItem('currentUser', JSON.stringify(currentUser));
            updateUIForUser();
            closeAuthModal();
            showMessage('success', `Welcome back, ${currentUser.name}!`);
            loadItems();
        } else {
            showMessage('error', data.message || 'Login failed');
        }
    } catch (error) {
        showMessage('error', 'An error occurred. Please try again.');
    }
}

async function signup(email, password, name, phone) {
    try {
        const response = await fetch(API_URL, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
                action: 'signup',
                email, password, name, phone
            })
        });
        
        const data = await response.json();
        
        if (data.success) {
            currentUser = data.user;
            localStorage.setItem('currentUser', JSON.stringify(currentUser));
            updateUIForUser();
            closeAuthModal();
            showMessage('success', 'Account created successfully!');
            loadItems();
        } else {
            showMessage('error', data.message || 'Signup failed');
        }
    } catch (error) {
        showMessage('error', 'An error occurred. Please try again.');
    }
}

function logout() {
    currentUser = null;
    localStorage.removeItem('currentUser');
    updateUIForUser();
    showMessage('success', 'Logged out successfully');
    loadItems();
}

function loadCurrentUser() {
    const stored = localStorage.getItem('currentUser');
    if (stored) {
        try {
            currentUser = JSON.parse(stored);
            updateUIForUser();
        } catch (e) {
            localStorage.removeItem('currentUser');
        }
    }
}

function updateUIForUser() {
    if (currentUser) {
        document.getElementById('authBtn').style.display = 'none';
        document.getElementById('postBtn').style.display = 'flex';
        document.getElementById('userInfo').style.display = 'flex';
        document.getElementById('myItemsTab').style.display = 'block';
        document.getElementById('userName').textContent = currentUser.name;
        document.getElementById('userMeta').textContent = currentUser.email;
    } else {
        document.getElementById('authBtn').style.display = 'flex';
        document.getElementById('postBtn').style.display = 'none';
        document.getElementById('userInfo').style.display = 'none';
        document.getElementById('myItemsTab').style.display = 'none';
        if (currentTab === 'myitems') {
            switchTab('browse');
        }
    }
}

function escapeHtml(text) {
    if (!text) return '';
    const div = document.createElement('div');
    div.textContent = text;
    return div.innerHTML;
}

function openPostModal() {
    if (!currentUser) {
        openAuthModal();
        return;
    }
    
    document.getElementById('postModal').classList.add('active');
}

function closePostModal() {
    document.getElementById('postModal').classList.remove('active');
    document.getElementById('postForm').reset();
    removeImage({ preventDefault: () => {} });
    editingItemId = null;
    selectedType = 'lost';
    document.getElementById('postTitle').textContent = '➕ Add New Item';
    updateTypeButtons();
}

function selectType(type) {
    selectedType = type;
    updateTypeButtons();
}

function updateTypeButtons() {
    document.querySelectorAll('.type-btn').forEach(btn => {
        if (btn.dataset.type === selectedType) {
            btn.classList.add('active');
        } else {
            btn.classList.remove('active');
        }
    });
}

async function handlePostSubmit(e) {
    e.preventDefault();
    
    if (!currentUser) {
        showMessage('error', 'Please login first');
        return;
    }

    const title = document.getElementById('itemTitle').value.trim();
    const description = document.getElementById('itemDescription').value.trim();
    const category = document.getElementById('itemCategory').value;
    const location = document.getElementById('itemLocation').value;
    const contact = document.getElementById('itemContact').value.trim();
    
    if (!title || !description || !category || !location) {
        showMessage('error', 'Please fill in all required fields');
        return;
    }
    
    const itemData = {
        action: editingItemId ? 'update_item' : 'create_item',
        id: editingItemId,
        type: selectedType,
        title,
        description,
        category,
        location,
        contact: contact || '',
        image: selectedImageBase64 || '',
        user_id: currentUser.id
    };
    
    try {
        const response = await fetch(API_URL, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(itemData)
        });
        
        const data = await response.json();
        
        if (data.success) {
            showMessage('success', editingItemId ? 'Item updated successfully!' : 'Item posted successfully!');
            closePostModal();
            loadItems();
        } else {
            showMessage('error', data.message || 'Failed to post item');
        }
    } catch (error) {
        showMessage('error', 'An error occurred. Please try again.');
    }
}

function editItem(item) {
    if (!currentUser || parseInt(item.user_id) !== parseInt(currentUser.id)) {
        showMessage('error', 'You can only edit your own posts');
        return;
    }
    
    editingItemId = item.id;
    selectedType = item.type;
    
    document.getElementById('postTitle').textContent = '✏️ Edit Item';
    document.getElementById('itemTitle').value = item.title;
    document.getElementById('itemDescription').value = item.description;
    document.getElementById('itemCategory').value = item.category;
    document.getElementById('itemLocation').value = item.location;
    document.getElementById('itemContact').value = item.contact || '';
    
    if (item.image) {
        selectedImageBase64 = item.image;
        displayImagePreview(item.image);
    }
    
    updateTypeButtons();
    openPostModal();
}

async function deleteItem(id) {
    if (!currentUser) {
        showMessage('error', 'You must be logged in to delete items');
        return;
    }
    
    const itemId = parseInt(id);
    const item = allItems.find(i => parseInt(i.id) === itemId);
    
    if (!item) {
        showMessage('error', 'Item not found');
        return;
    }
    
    if (parseInt(item.user_id) !== parseInt(currentUser.id)) {
        showMessage('error', 'You can only delete your own posts');
        return;
    }
    
    if (!confirm('Are you sure you want to delete this item?')) {
        return;
    }
    
    try {
        const response = await fetch(API_URL, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ 
                action: 'delete_item', 
                id: itemId, 
                user_id: parseInt(currentUser.id)
            })
        });
        
        const data = await response.json();
        
        if (data.success) {
            showMessage('success', 'Item deleted successfully');
            loadItems();
        } else {
            showMessage('error', data.message || 'Failed to delete item');
        }
    } catch (error) {
        showMessage('error', 'An error occurred. Please try again.');
    }
}

async function tagItem(id) {
    if (!currentUser) {
        showMessage('error', 'Please login to tag items');
        return;
    }
    
    const itemId = parseInt(id);
    
    try {
        const response = await fetch(API_URL, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ 
                action: 'tag_item', 
                item_id: itemId, 
                user_id: parseInt(currentUser.id)
            })
        });
        
        const data = await response.json();
        
        if (data.success) {
            showMessage('success', data.message);
            loadItems();
        } else {
            showMessage('error', data.message || 'Failed to tag item');
        }
    } catch (error) {
        showMessage('error', 'An error occurred. Please try again.');
    }
}

async function loadItems() {
    try {
        const response = await fetch(API_URL + '?action=get_items');
        const data = await response.json();
        
        if (data.success) {
            allItems = data.items;
            updateCounts();
            filterItems();
        }
    } catch (error) {
        console.error('Error loading items:', error);
    }
}

function updateCounts() {
    document.getElementById('countAll').textContent = allItems.length;
    document.getElementById('countLost').textContent = allItems.filter(i => i.type === 'lost').length;
    document.getElementById('countFound').textContent = allItems.filter(i => i.type === 'found').length;
    if (currentUser) {
        document.getElementById('countMy').textContent = allItems.filter(i => parseInt(i.user_id) === parseInt(currentUser.id)).length;
    }
}

function switchTab(tab) {
    currentTab = tab;
    document.querySelectorAll('.tab').forEach(t => {
        if (t.dataset.tab === tab) {
            t.classList.add('active');
        } else {
            t.classList.remove('active');
        }
    });
    filterItems();
}

function filterItems() {
    const searchQuery = document.getElementById('searchInput').value.toLowerCase();
    const categoryFilter = document.getElementById('categoryFilter').value;
    const locationFilter = document.getElementById('locationFilter').value;
    
    let filtered = allItems.filter(item => {
        const matchesSearch = item.title.toLowerCase().includes(searchQuery) ||
                            item.description.toLowerCase().includes(searchQuery) ||
                            item.location.toLowerCase().includes(searchQuery);
        const matchesCategory = categoryFilter === 'all' || item.category === categoryFilter;
        const matchesLocation = !locationFilter || item.location.includes(locationFilter);
        const matchesTab = currentTab === 'browse' || item.type === currentTab;
        const matchesUser = currentTab !== 'myitems' || (currentUser && parseInt(item.user_id) === parseInt(currentUser.id));
        
        return matchesSearch && matchesCategory && matchesLocation && matchesTab && matchesUser;
    });
    
    renderItems(filtered);
}

function renderItems(items) {
    const grid = document.getElementById('itemsGrid');
    const emptyState = document.getElementById('emptyState');
    const noResults = document.getElementById('noResults');
    
    if (allItems.length === 0) {
        emptyState.style.display = 'block';
        grid.style.display = 'none';
        noResults.style.display = 'none';
        return;
    }
    
    emptyState.style.display = 'none';
    
    if (items.length === 0) {
        grid.style.display = 'none';
        noResults.style.display = 'block';
        return;
    }
    
    noResults.style.display = 'none';
    grid.style.display = 'grid';
    grid.innerHTML = items.map(item => createItemCard(item)).join('');
}

function createItemCard(item) {
    const canEdit = currentUser && parseInt(item.user_id) === parseInt(currentUser.id);
    const hasContact = item.contact && item.contact.trim() !== '';
    const hasImage = item.image && item.image.trim() !== '';
    const tagCount = item.tag_count || 0;
    const isTagged = currentUser && item.tagged_by && item.tagged_by.split(',').includes(currentUser.id.toString());
    
    const imageSection = hasImage ? `
        <div class="item-image-container">
            <img src="${escapeHtml(item.image)}" alt="${escapeHtml(item.title)}" class="item-image" />
            <div class="item-status ${item.type}"></div>
            <span class="item-badge ${item.type}">
                ${item.type === 'lost' ? '😢 Lost' : '🎉 Found'}
            </span>
        </div>
    ` : `
        <div class="item-no-image">
            <div class="no-image-icon">📦</div>
            <div class="item-status ${item.type}"></div>
            <span class="item-badge ${item.type}">
                ${item.type === 'lost' ? '😢 Lost' : '🎉 Found'}
            </span>
        </div>
    `;
    
    const contactButton = hasContact ? `
        <a href="tel:${escapeHtml(item.contact)}" class="btn-action btn-call">
            <span>📞</span>
            <span>Call</span>
        </a>
    ` : '';
    
    const tagButton = currentUser && !canEdit ? `
        <button class="btn-action btn-tag ${isTagged ? 'tagged' : ''}" onclick="tagItem('${item.id}')" ${isTagged ? 'disabled' : ''}>
            <span>🏷️</span>
            <span>${isTagged ? 'Tagged' : 'Tag Mine'}</span>
        </button>
    ` : '';
    
    return `
        <div class="item-card">
            ${imageSection}
            <div class="item-content">
                <h3 class="item-title">${escapeHtml(item.title)}</h3>
                <p class="item-description">${escapeHtml(item.description)}</p>
                <div class="item-info">
                    <div class="item-info-row">
                        <span class="item-info-icon">📍</span>
                        <span>${escapeHtml(item.location)}</span>
                    </div>
                    <div class="item-info-row">
                        <span class="item-info-icon">📂</span>
                        <span>${escapeHtml(item.category)}</span>
                    </div>
                    <div class="item-info-row">
                        <span class="item-info-icon">📅</span>
                        <span>${item.date}</span>
                    </div>
                    <div class="item-info-row">
                        <span class="item-info-icon">👤</span>
                        <span>${escapeHtml(item.poster_name)}</span>
                    </div>
                    ${tagCount > 0 ? `
                    <div class="item-info-row">
                        <span class="item-info-icon">🏷️</span>
                        <span>${tagCount} Tag${tagCount > 1 ? 's' : ''}</span>
                    </div>
                    ` : ''}
                </div>
                <div class="item-actions">
                    ${tagButton}
                    ${contactButton}
                    <a href="mailto:${escapeHtml(item.email)}" class="btn-action btn-email">
                        <span>✉️</span>
                        <span>Email</span>
                    </a>
                    ${canEdit ? `
                        <button class="btn-action btn-edit" onclick="editItem(${JSON.stringify(item).replace(/"/g, '&quot;')})">
                            <span>✏️</span>
                        </button>
                        <button class="btn-action btn-delete" onclick="deleteItem('${item.id}')">
                            <span>🗑️</span>
                        </button>
                    ` : ''}
                </div>
            </div>
        </div>
    `;
}

function showMessage(type, text) {
    const toast = document.getElementById('messageToast');
    toast.textContent = text;
    toast.className = `message-toast ${type} active`;
    
    setTimeout(() => {
        toast.classList.remove('active');
    }, 4000);
}
