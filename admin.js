const loginSection = document.getElementById('login-section');
const panelSection = document.getElementById('panel-section');
const loginForm = document.getElementById('login-form');
const loginBtn = document.getElementById('login-btn');
const errorMessage = document.getElementById('error-message');
const logoutBtn = document.getElementById('logout-btn');
const searchInput = document.getElementById('search-input');
const itemsList = document.getElementById('items-list');
const emptyMessage = document.getElementById('empty-message');
const newItemBtn = document.getElementById('new-item-btn');

const formOverlay = document.getElementById('form-overlay');
const itemForm = document.getElementById('item-form');
const formTitle = document.getElementById('form-title');
const formError = document.getElementById('form-error');
const cancelFormBtn = document.getElementById('cancel-form-btn');
const saveItemBtn = document.getElementById('save-item-btn');
const photoRequiredHint = document.getElementById('photo-required-hint');

const itemIdInput = document.getElementById('item-id');
const itemImageUrlInput = document.getElementById('item-image-url');
const itemNameInput = document.getElementById('item-name');
const itemCategoryInput = document.getElementById('item-category');
const itemPriceInput = document.getElementById('item-price');
const itemDescriptionInput = document.getElementById('item-description');
const itemPhotoInput = document.getElementById('item-photo');
const imagePreview = document.getElementById('image-preview');

let allItems = [];

async function checkSession() {
    try {
        const res = await fetch('/api/session');
        const data = await res.json();
        if (data.authenticated) {
            showPanel();
        }
    } catch (err) {
        console.error('Erro ao verificar sessão', err);
    }
}

function showPanel() {
    loginSection.style.display = 'none';
    panelSection.style.display = 'block';
    loadItems();
}

function showLogin() {
    loginSection.style.display = 'block';
    panelSection.style.display = 'none';
}

loginForm.addEventListener('submit', async (event) => {
    event.preventDefault();
    errorMessage.textContent = '';
    loginBtn.disabled = true;
    loginBtn.textContent = 'Entrando...';

    try {
        const res = await fetch('/api/login', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
                username: document.getElementById('login-username').value,
                password: document.getElementById('login-password').value,
            }),
        });
        const data = await res.json();
        if (!res.ok) {
            errorMessage.textContent = data.error || 'Erro ao entrar';
            return;
        }
        loginForm.reset();
        showPanel();
    } catch (err) {
        errorMessage.textContent = 'Erro de conexão. Tente novamente.';
    } finally {
        loginBtn.disabled = false;
        loginBtn.textContent = 'Entrar';
    }
});

logoutBtn.addEventListener('click', async () => {
    await fetch('/api/logout', { method: 'POST' });
    showLogin();
});

async function loadItems() {
    itemsList.innerHTML = '<p style="text-align:center;color:#999;">Carregando...</p>';
    try {
        const res = await fetch('/api/menu', { cache: 'no-store' });
        allItems = await res.json();
        renderItems();
    } catch (err) {
        itemsList.innerHTML = '<p style="text-align:center;color:#ff6b6b;">Erro ao carregar os itens.</p>';
    }
}

function renderItems() {
    const query = searchInput.value.trim().toLowerCase();
    const filtered = query
        ? allItems.filter((item) => item.name.toLowerCase().includes(query))
        : allItems;

    itemsList.innerHTML = '';
    emptyMessage.style.display = filtered.length === 0 ? 'block' : 'none';

    filtered
        .slice()
        .sort((a, b) => a.name.localeCompare(b.name))
        .forEach((item) => {
            const card = document.createElement('div');
            card.className = 'item-card';
            card.innerHTML = `
                <img src="${item.image}" alt="${item.name}">
                <div class="item-info">
                    <h3>${item.name}</h3>
                    <p>${item.description || ''}</p>
                    <span class="item-category-tag">${item.category}</span>
                </div>
                <div class="item-price">R$ ${Number(item.price).toFixed(2)}</div>
                <div class="item-actions">
                    <button class="btn-secondary edit-btn" data-id="${item.id}">Editar</button>
                    <button class="btn-danger delete-btn" data-id="${item.id}">Excluir</button>
                </div>
            `;
            itemsList.appendChild(card);
        });

    itemsList.querySelectorAll('.edit-btn').forEach((btn) => {
        btn.addEventListener('click', () => openForm(Number(btn.dataset.id)));
    });
    itemsList.querySelectorAll('.delete-btn').forEach((btn) => {
        btn.addEventListener('click', () => deleteItem(Number(btn.dataset.id)));
    });
}

searchInput.addEventListener('input', renderItems);

function openForm(id) {
    formError.textContent = '';
    itemForm.reset();
    imagePreview.style.display = 'none';
    itemImageUrlInput.value = '';

    if (id) {
        const item = allItems.find((it) => it.id === id);
        if (!item) return;
        formTitle.textContent = 'Editar item';
        photoRequiredHint.textContent = '';
        itemIdInput.value = item.id;
        itemImageUrlInput.value = item.image;
        itemNameInput.value = item.name;
        itemCategoryInput.value = item.category;
        itemPriceInput.value = item.price;
        itemDescriptionInput.value = item.description || '';
        imagePreview.src = item.image;
        imagePreview.style.display = 'block';
    } else {
        formTitle.textContent = 'Novo item';
        photoRequiredHint.textContent = '(obrigatória)';
        itemIdInput.value = '';
    }

    formOverlay.style.display = 'flex';
}

newItemBtn.addEventListener('click', () => openForm(null));
cancelFormBtn.addEventListener('click', () => {
    formOverlay.style.display = 'none';
});
formOverlay.addEventListener('click', (event) => {
    if (event.target === formOverlay) {
        formOverlay.style.display = 'none';
    }
});

itemPhotoInput.addEventListener('change', () => {
    const file = itemPhotoInput.files[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
        imagePreview.src = reader.result;
        imagePreview.style.display = 'block';
    };
    reader.readAsDataURL(file);
});

function fileToBase64(file) {
    return new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => {
            const result = reader.result;
            const base64 = result.substring(result.indexOf(',') + 1);
            resolve(base64);
        };
        reader.onerror = reject;
        reader.readAsDataURL(file);
    });
}

async function uploadPhotoIfNeeded() {
    const file = itemPhotoInput.files[0];
    if (!file) {
        return itemImageUrlInput.value || '';
    }

    const dataBase64 = await fileToBase64(file);
    const res = await fetch('/api/upload', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
            filename: file.name,
            contentType: file.type,
            dataBase64,
        }),
    });
    const data = await res.json();
    if (!res.ok) {
        throw new Error(data.error || 'Erro ao enviar a foto');
    }
    return data.url;
}

itemForm.addEventListener('submit', async (event) => {
    event.preventDefault();
    formError.textContent = '';
    saveItemBtn.disabled = true;
    saveItemBtn.innerHTML = '<span class="spinner"></span>Salvando...';

    try {
        const isEditing = !!itemIdInput.value;

        if (!isEditing && !itemPhotoInput.files[0]) {
            formError.textContent = 'Selecione uma foto para o novo item.';
            return;
        }

        const imageUrl = await uploadPhotoIfNeeded();

        const payload = {
            name: itemNameInput.value.trim(),
            category: itemCategoryInput.value,
            price: parseFloat(itemPriceInput.value),
            description: itemDescriptionInput.value.trim(),
            image: imageUrl,
        };
        if (isEditing) {
            payload.id = Number(itemIdInput.value);
        }

        const res = await fetch('/api/menu', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(payload),
        });
        const data = await res.json();

        if (!res.ok) {
            if (res.status === 401) {
                formError.textContent = 'Sua sessão expirou. Faça login novamente.';
                formOverlay.style.display = 'none';
                showLogin();
                return;
            }
            formError.textContent = data.error || 'Erro ao salvar item';
            return;
        }

        allItems = data.items;
        renderItems();
        formOverlay.style.display = 'none';
    } catch (err) {
        formError.textContent = err.message || 'Erro ao salvar item';
    } finally {
        saveItemBtn.disabled = false;
        saveItemBtn.textContent = 'Salvar';
    }
});

async function deleteItem(id) {
    const item = allItems.find((it) => it.id === id);
    if (!item) return;
    if (!confirm(`Excluir "${item.name}" do cardápio?`)) return;

    try {
        const res = await fetch('/api/menu', {
            method: 'DELETE',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ id }),
        });
        const data = await res.json();
        if (!res.ok) {
            if (res.status === 401) {
                showLogin();
                return;
            }
            alert(data.error || 'Erro ao excluir item');
            return;
        }
        allItems = data.items;
        renderItems();
    } catch (err) {
        alert('Erro de conexão ao excluir item');
    }
}

checkSession();
