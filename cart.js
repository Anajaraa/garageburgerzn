// Menu data (carregado dinamicamente da API /api/menu)
let menuItems = [];

async function loadMenuItems() {
    try {
        const res = await fetch('/api/menu', { cache: 'no-store' });
        if (!res.ok) throw new Error('Falha ao buscar /api/menu');
        menuItems = await res.json();
    } catch (err) {
        console.error('Não foi possível carregar o cardápio da API, usando dados locais.', err);
        try {
            const fallbackRes = await fetch('/data/menu-seed.json', { cache: 'no-store' });
            menuItems = await fallbackRes.json();
        } catch (fallbackErr) {
            console.error('Falha também ao carregar o cardápio local.', fallbackErr);
            menuItems = [];
        }
    }
}

// Cart array to store selected items
let cart = [];

// Contador de pedidos do dia (armazenado no localStorage)
let orderCounter = 0;

// Current active category (pode ser forçada por uma página específica, ex: adicionais.html)
let activeCategory = window.forcedCategory || 'all';

// DOM Elements
const menuItemsContainer = document.getElementById('menu-items');
const cartModal = document.getElementById('cart-modal');
const cartIcon = document.getElementById('cart-icon');
const closeCart = document.getElementById('close-cart');
const cartItemsContainer = document.getElementById('cart-items');
const cartTotalElement = document.getElementById('cart-total');
const cartCountElement = document.getElementById('cart-count');
const checkoutBtn = document.getElementById('checkout-btn');
const paymentOptions = document.querySelectorAll('input[name="payment"]');
const changeContainer = document.getElementById('change-container');
const changeAmount = document.getElementById('change-amount');
const categoryTabs = document.querySelectorAll('.category-tab');

// Initialize the menu
async function initializeMenu() {
    // Adiciona event listeners para as abas de categoria
    if (categoryTabs) {
        categoryTabs.forEach(tab => {
            tab.addEventListener('click', () => {
                // Remove a classe active de todas as abas
                categoryTabs.forEach(t => t.classList.remove('active'));
                // Adiciona a classe active à aba clicada
                tab.classList.add('active');
                // Atualiza a categoria ativa
                activeCategory = tab.getAttribute('data-category');
                // Atualiza a exibição do menu
                displayMenuItems();
            });
        });
    }

    menuItemsContainer.innerHTML = '<p style="color: white; text-align: center;">Carregando cardápio...</p>';

    // Busca os itens do cardápio
    await loadMenuItems();

    // Exibe os itens do menu
    displayMenuItems();

    // Inicializa o contador de pedidos
    initializeOrderCounter();
}

// Exibe os itens do menu com base na categoria ativa
function displayMenuItems() {
    // Limpa o container do menu
    menuItemsContainer.innerHTML = '';

    // Filtra os itens com base na categoria ativa
    const filteredItems = activeCategory === 'all'
        ? menuItems
        : menuItems.filter(item => item.category === activeCategory);

    if (filteredItems.length === 0) {
        menuItemsContainer.innerHTML = '<p style="color: white; text-align: center;">Nenhum item encontrado.</p>';
        return;
    }

    // Exibe os itens filtrados
    filteredItems.forEach(item => {
        const menuItemElement = document.createElement('div');
        menuItemElement.className = 'menu-item';
        menuItemElement.innerHTML = `
            <div class="menu-image">
                <img src="${item.image}" alt="${item.name}">
            </div>
            <h3>${item.name}</h3>
            <p>${item.description}</p>
            <p class="menu-item-price">R$ ${item.price.toFixed(2)}</p>
            <button class="add-to-cart" data-id="${item.id}">Adicionar ao Pedido</button>
        `;
        menuItemsContainer.appendChild(menuItemElement);
    });

    // Adiciona event listeners aos botões "Adicionar ao Pedido"
    const addToCartButtons = document.querySelectorAll('.add-to-cart');
    addToCartButtons.forEach(button => {
        button.addEventListener('click', addToCart);
    });
}

// Inicializa o contador de pedidos do dia
function initializeOrderCounter() {
    const today = new Date().toLocaleDateString('pt-BR');
    const savedDate = localStorage.getItem('orderDate');

    if (savedDate === today) {
        // Se for o mesmo dia, continua a contagem
        orderCounter = parseInt(localStorage.getItem('orderCounter') || '0');
    } else {
        // Se for um novo dia, reinicia a contagem
        orderCounter = 0;
        localStorage.setItem('orderDate', today);
        localStorage.setItem('orderCounter', orderCounter.toString());
    }
}

// Add item to cart
function addToCart(event) {
    const itemId = parseInt(event.target.getAttribute('data-id'));
    const selectedItem = menuItems.find(item => item.id === itemId);

    // Check if item is already in cart
    const existingItemIndex = cart.findIndex(item => item.id === itemId);

    if (existingItemIndex !== -1) {
        // Item already in cart, increase quantity
        cart[existingItemIndex].quantity += 1;
    } else {
        // Add new item to cart
        cart.push({
            ...selectedItem,
            quantity: 1
        });
    }

    updateCart();
    showNotification(`${selectedItem.name} adicionado ao pedido!`);
}

function updateCart() {
    // Update cart count
    const totalItems = cart.reduce((total, item) => total + item.quantity, 0);
    cartCountElement.textContent = totalItems;

    // Update cart items
    cartItemsContainer.innerHTML = '';

    if (cart.length === 0) {
        cartItemsContainer.innerHTML = '<p style="color: white; text-align: center;">Seu carrinho está vazio</p>';
    } else {
        cart.forEach(item => {
            const cartItemElement = document.createElement('div');
            cartItemElement.className = 'cart-item';
            cartItemElement.innerHTML = `
                <div class="cart-item-info">
                    <h4 class="cart-item-title">${item.name}</h4>
                    <p class="cart-item-price">R$ ${item.price.toFixed(2)}</p>
                </div>
                <div class="cart-item-quantity">
                    <button class="quantity-btn decrease" data-id="${item.id}">-</button>
                    <span>${item.quantity}</span>
                    <button class="quantity-btn increase" data-id="${item.id}">+</button>
                    <button class="quantity-btn remove" data-id="${item.id}">🗑️</button>
                </div>
            `;
            cartItemsContainer.appendChild(cartItemElement);
        });

        // Add event listeners to quantity buttons
        document.querySelectorAll('.quantity-btn.decrease').forEach(button => {
            button.addEventListener('click', decreaseQuantity);
        });

        document.querySelectorAll('.quantity-btn.increase').forEach(button => {
            button.addEventListener('click', increaseQuantity);
        });

        document.querySelectorAll('.quantity-btn.remove').forEach(button => {
            button.addEventListener('click', removeItem);
        });
    }

    // Update cart total
    const total = cart.reduce((sum, item) => sum + (item.price * item.quantity), 0);
    cartTotalElement.textContent = total.toFixed(2);
}

// Decrease item quantity
function decreaseQuantity(event) {
    const itemId = parseInt(event.target.getAttribute('data-id'));
    const itemIndex = cart.findIndex(item => item.id === itemId);

    if (cart[itemIndex].quantity > 1) {
        cart[itemIndex].quantity -= 1;
    } else {
        cart.splice(itemIndex, 1);
    }

    updateCart();
}

// Increase item quantity
function increaseQuantity(event) {
    const itemId = parseInt(event.target.getAttribute('data-id'));
    const itemIndex = cart.findIndex(item => item.id === itemId);

    cart[itemIndex].quantity += 1;
    updateCart();
}

// Remove item from cart
function removeItem(event) {
    const itemId = parseInt(event.target.getAttribute('data-id'));
    const itemIndex = cart.findIndex(item => item.id === itemId);

    cart.splice(itemIndex, 1);
    updateCart();
}

// Show notification
function showNotification(message) {
    // Check if notification already exists
    let notification = document.querySelector('.notification');

    if (!notification) {
        notification = document.createElement('div');
        notification.className = 'notification';
        document.body.appendChild(notification);
    }

    notification.textContent = message;
    notification.classList.add('show');

    setTimeout(() => {
        notification.classList.remove('show');
    }, 3000);
}

// Event Listeners
cartIcon.addEventListener('click', () => {
    cartModal.style.display = 'flex';
    updateCartModal(); // Chama a função que inclui adicionais e observações
});

closeCart.addEventListener('click', () => {
    cartModal.style.display = 'none';
});

// Close modal when clicking outside
cartModal.addEventListener('click', (event) => {
    if (event.target === cartModal) {
        cartModal.style.display = 'none';
    }
});

// Toggle change amount input based on payment method
paymentOptions.forEach(option => {
    option.addEventListener('change', () => {
        if (option.value === 'cash') {
            changeContainer.style.display = 'flex';
        } else {
            changeContainer.style.display = 'none';
        }
    });
});

// Checkout button
checkoutBtn.addEventListener('click', () => {
    const customerName = document.getElementById('customer-name').value;
    const customerAddress = document.getElementById('customer-address').value;
    const customerPhone = document.getElementById('customer-phone').value;

    if (!customerName || !customerAddress || !customerPhone) {
        showNotification('Por favor, preencha todos os dados para entrega');
        return;
    }

    if (cart.length === 0) {
        showNotification('Seu carrinho está vazio');
        return;
    }

    // Get selected payment method
    const paymentMethod = document.querySelector('input[name="payment"]:checked').value;
    let changeFor = '';

    if (paymentMethod === 'cash') {
        changeFor = changeAmount.value;
        if (!changeFor) {
            showNotification('Por favor, informe o valor para troco');
            return;
        }
    }

    // Incrementa o contador de pedidos
    orderCounter++;
    localStorage.setItem('orderCounter', orderCounter.toString());

    // Obtém a data atual formatada
    const today = new Date().toLocaleDateString('pt-BR');

    // Obtém a observação do pedido
    const observation = document.getElementById('order-observation') ? document.getElementById('order-observation').value : '';

    // Calcula o total incluindo os adicionais
    const itemsTotal = cart.reduce((sum, item) => sum + (item.price * item.quantity), 0);
    const additionalsTotal = selectedAdditionals.reduce((sum, item) => sum + item.price, 0);
    const total = itemsTotal + additionalsTotal;

    let orderMessage = `*Novo Pedido #${orderCounter} - ${today} - Garage's Burguer*\n\n`;
    orderMessage += `*Itens do Pedido:*\n`;

    // Adiciona os itens do carrinho
    cart.forEach(item => {
        orderMessage += `${item.quantity}x ${item.name} - R$ ${(item.price * item.quantity).toFixed(2)}\n`;
    });

    // Adiciona os adicionais selecionados
    if (selectedAdditionals.length > 0) {
        orderMessage += `\n*Adicionais:*\n`;
        selectedAdditionals.forEach(additional => {
            orderMessage += `1x ${additional.name} - R$ ${additional.price.toFixed(2)}\n`;
        });
    }

    orderMessage += `\n*Total: R$ ${total.toFixed(2)}*\n\n`;

    // Adiciona as observações, se houver
    if (observation && observation.trim() !== '') {
        orderMessage += `*Observações:*\n${observation}\n\n`;
    }

    orderMessage += `*Dados para Entrega:*\n`;
    orderMessage += `Nome: ${customerName}\n`;
    orderMessage += `Endereço: ${customerAddress}\n`;
    orderMessage += `Telefone: ${customerPhone}\n\n`;
    orderMessage += `*Forma de Pagamento:* ${paymentMethod === 'pix' ? 'PIX' : paymentMethod === 'card' ? 'Cartão (na entrega)' : 'Dinheiro (na entrega)'}`;

    if (paymentMethod === 'cash' && changeFor) {
        orderMessage += `\nTroco para: R$ ${changeFor}`;
    }

    // Encode the message for WhatsApp URL
    const encodedMessage = encodeURIComponent(orderMessage);
    const whatsappNumber = '5513992104440'; // Substitua pelo seu número
    const whatsappURL = `https://wa.me/${whatsappNumber}?text=${encodedMessage}`;

    // Open WhatsApp with the order
    window.open(whatsappURL, '_blank');

    // Clear cart after order
    cart = [];
    selectedAdditionals = []; // Limpa também os adicionais
    updateCart();
    cartModal.style.display = 'none';
    showNotification('Pedido enviado com sucesso!');
});

// Initialize the menu when the page loads
document.addEventListener('DOMContentLoaded', initializeMenu);

// Adicionais disponíveis
const additionalItems = [
    { id: 'ovo', name: 'Ovo', price: 3.00 },
    { id: 'hamburguerArtesanal', name: 'Hambúrguer Artesanal', price: 6.00 },
    { id: 'hamburguerTradicional', name: 'Hambúrguer Tradicional', price: 3.50 },
    { id: 'catupiry', name: 'Catupiry', price: 5.00 },
    { id: 'queijo', name: 'Queijo', price: 3.00 },
    { id: 'cheddar', name: 'Cheddar', price: 5.00 },
    { id: 'bacon', name: 'Bacon', price: 5.00 },
    { id: 'calabresa', name: 'Calabresa', price: 4.00 },
    { id: 'batataFrita', name: 'Batata Frita', price: 8.00 },
    { id: 'onionRings', name: 'Onion Rings', price: 4.00 },
    { id: 'pastaDeAlho', name: 'Pasta de Alho Pequeno', price: 5.00 }
];

// Array para armazenar adicionais selecionados
let selectedAdditionals = [];

// Modifique a função updateCartModal para incluir os adicionais e campo de observação
function updateCartModal() {
    cartItemsContainer.innerHTML = '';
    let total = 0;

    if (cart.length === 0) {
        cartItemsContainer.innerHTML = '<p class="empty-cart">Seu carrinho está vazio</p>';
        cartTotalElement.textContent = 'R$ 0.00';
        return;
    }

    // Adiciona os itens do carrinho
    cart.forEach((item, index) => {
        const cartItemElement = document.createElement('div');
        cartItemElement.className = 'cart-item';
        cartItemElement.innerHTML = `
            <div class="cart-item-info">
                <h3 class="cart-item-title">${item.name}</h3>
                <p class="cart-item-price">R$ ${item.price.toFixed(2)}</p>
            </div>
            <div class="cart-item-quantity">
                <button class="quantity-btn decrease" data-id="${item.id}">-</button>
                <span>${item.quantity}</span>
                <button class="quantity-btn increase" data-id="${item.id}">+</button>
                <button class="remove-btn" data-id="${item.id}">
                    <i class="fas fa-trash"></i>
                </button>
            </div>
        `;
        cartItemsContainer.appendChild(cartItemElement);

        total += item.price * item.quantity;
    });

    // Adiciona os adicionais selecionados
    selectedAdditionals.forEach((additional, index) => {
        const additionalElement = document.createElement('div');
        additionalElement.className = 'cart-item additional-item';
        additionalElement.innerHTML = `
            <div class="cart-item-info">
                <h3 class="cart-item-title">${additional.name} (Adicional)</h3>
                <p class="cart-item-price">R$ ${additional.price.toFixed(2)}</p>
            </div>
            <div class="cart-item-quantity">
                <button class="remove-additional-btn" data-index="${index}">
                    <i class="fas fa-trash"></i>
                </button>
            </div>
        `;
        cartItemsContainer.appendChild(additionalElement);

        total += additional.price;
    });

    // Adiciona o campo de observação
    const observationSection = document.createElement('div');
    observationSection.className = 'observation-section';
    observationSection.innerHTML = `
        <h3>Observações</h3>
        <textarea id="order-observation" placeholder="Alguma observação para o seu pedido? Ex: Sem cebola, bem passado, etc."></textarea>
    `;
    cartItemsContainer.appendChild(observationSection);

    // Atualiza o total
    total = calculateTotal();
    cartTotalElement.textContent = `R$ ${total.toFixed(2)}`;

    // Adiciona event listeners para os botões de quantidade
    const decreaseButtons = document.querySelectorAll('.quantity-btn.decrease');
    const increaseButtons = document.querySelectorAll('.quantity-btn.increase');
    const removeButtons = document.querySelectorAll('.remove-btn');
    const removeAdditionalButtons = document.querySelectorAll('.remove-additional-btn');
    const additionalCheckboxes = document.querySelectorAll('.additional-checkbox');

    decreaseButtons.forEach(button => {
        button.addEventListener('click', decreaseQuantity);
    });

    increaseButtons.forEach(button => {
        button.addEventListener('click', increaseQuantity);
    });

    removeButtons.forEach(button => {
        button.addEventListener('click', removeItem);
    });

    removeAdditionalButtons.forEach(button => {
        button.addEventListener('click', removeAdditional);
    });

    additionalCheckboxes.forEach(checkbox => {
        checkbox.addEventListener('change', toggleAdditional);
    });

    // Marca os checkboxes dos adicionais já selecionados
    selectedAdditionals.forEach(additional => {
        const checkbox = document.getElementById(additional.id);
        if (checkbox) checkbox.checked = true;
    });
}

// Função para calcular o total (itens + adicionais)
function calculateTotal() {
    let total = 0;

    // Soma os itens do carrinho
    cart.forEach(item => {
        total += item.price * item.quantity;
    });

    // Soma os adicionais
    selectedAdditionals.forEach(additional => {
        total += additional.price;
    });

    return total;
}

// Função para adicionar/remover adicionais
function toggleAdditional(event) {
    const checkbox = event.target;
    const id = checkbox.id;
    const name = checkbox.getAttribute('data-name');
    const price = parseFloat(checkbox.getAttribute('data-price'));

    if (checkbox.checked) {
        // Adiciona o adicional à lista
        selectedAdditionals.push({ id, name, price });
    } else {
        // Remove o adicional da lista
        const index = selectedAdditionals.findIndex(item => item.id === id);
        if (index !== -1) {
            selectedAdditionals.splice(index, 1);
        }
    }

    updateCartModal();
}

// Função para remover um adicional
function removeAdditional(event) {
    const button = event.target.closest('.remove-additional-btn');
    const index = parseInt(button.getAttribute('data-index'));
    selectedAdditionals.splice(index, 1);
    updateCartModal();
}

// Função para obter o nome do método de pagamento
function getPaymentMethodName(method) {
    switch (method) {
        case 'credit':
            return 'Cartão de Crédito';
        case 'debit':
            return 'Cartão de Débito';
        case 'pix':
            return 'PIX';
        case 'money':
            return 'Dinheiro';
        default:
            return method;
    }
}
