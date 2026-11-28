const cartKey = "cafeZoneCart";
const serviceKey = "cafeZoneServiceType";
const accountsKey = "cafeZoneAccounts";
const currentUserKey = "cafeZoneCurrentUser";
const orderKey = "cafeZoneLastOrder";
let temporaryCart = [];

function getAccounts() {
  try {
    return JSON.parse(localStorage.getItem(accountsKey)) || [];
  } catch {
    return [];
  }
}

function getCurrentUser() {
  try {
    return JSON.parse(sessionStorage.getItem(currentUserKey));
  } catch {
    return null;
  }
}

async function hashPassword(password, salt) {
  const bytes = new TextEncoder().encode(`${salt}:${password}`);
  const result = await crypto.subtle.digest("SHA-256", bytes);
  return Array.from(new Uint8Array(result), (byte) => byte.toString(16).padStart(2, "0")).join("");
}

function updateUserGreeting() {
  const user = getCurrentUser();
  if (user) {
    document.querySelectorAll(".login-link").forEach((link) => {
      link.textContent = user.name;
      link.removeAttribute("href");
      link.classList.add("user-name");
    });
    document.querySelectorAll(".create-account-link").forEach((link) => {
      link.hidden = true;
    });
  }
}

function getServiceType() {
  try {
    return localStorage.getItem(serviceKey) || "";
  } catch {
    return "";
  }
}

function getCart() {
  try {
    return JSON.parse(localStorage.getItem(cartKey)) || [];
  } catch {
    return temporaryCart;
  }
}

function saveCart(cart) {
  temporaryCart = cart;
  try {
    localStorage.setItem(cartKey, JSON.stringify(cart));
  } catch {}
  updateCartCount();
  renderCart();
}

function updateCartCount() {
  const count = getCart().reduce((total, item) => total + item.quantity, 0);
  document.querySelectorAll("#cart-count").forEach((element) => {
    element.textContent = count;
  });
}

function addToCart(name, price) {
  const cart = getCart();
  const item = cart.find((product) => product.name === name);
  if (item) item.quantity += 1;
  else cart.push({ name, price, quantity: 1 });
  saveCart(cart);
}

document.querySelectorAll(".product-card").forEach((card) => {
  const name = card.querySelector("h3").textContent.trim();
  const price = Number(card.querySelector("strong").textContent.replace(/[^0-9]/g, ""));
  const button = document.createElement("button");
  button.className = "add-button";
  button.type = "button";
  button.textContent = "Add to cart";
  button.addEventListener("click", () => addToCart(name, price));
  card.querySelector(".item-info").append(button);
});

function renderCart() {
  const list = document.querySelector("#cart-items");
  if (!list) return;

  const cart = getCart();
  const emptyMessage = document.querySelector("#cart-empty");
  const totalElement = document.querySelector("#cart-total");
  const checkoutButton = document.querySelector("#checkout-button");
  list.replaceChildren();
  emptyMessage.hidden = cart.length > 0;
  if (checkoutButton) checkoutButton.disabled = cart.length === 0 || !getServiceType();

  document.querySelectorAll('input[name="serviceType"]').forEach((radio) => {
    radio.checked = radio.value === getServiceType();
    radio.closest(".service-option").classList.toggle("selected", radio.checked);
  });

  cart.forEach((item) => {
    const row = document.createElement("div");
    row.className = "cart-row";

    const name = document.createElement("strong");
    name.textContent = item.name;
    const price = document.createElement("span");
    price.textContent = `₹${item.price * item.quantity}`;

    const controls = document.createElement("div");
    controls.className = "cart-controls";
    controls.innerHTML = `
      <button type="button" data-action="minus" data-name="${item.name}" aria-label="Remove one ${item.name}">−</button>
      <span>${item.quantity}</span>
      <button type="button" data-action="plus" data-name="${item.name}" aria-label="Add one ${item.name}">+</button>
      <button type="button" class="remove-button" data-action="remove" data-name="${item.name}">Remove</button>`;

    row.append(name, price, controls);
    list.append(row);
  });

  const total = cart.reduce((sum, item) => sum + item.price * item.quantity, 0);
  totalElement.textContent = `₹${total}`;
}

document.querySelector("#cart-items")?.addEventListener("click", (event) => {
  const button = event.target.closest("button[data-action]");
  if (!button) return;

  const cart = getCart();
  const item = cart.find((product) => product.name === button.dataset.name);
  if (!item) return;

  if (button.dataset.action === "plus") item.quantity += 1;
  if (button.dataset.action === "minus") item.quantity -= 1;
  const updatedCart = button.dataset.action === "remove" || item.quantity < 1
    ? cart.filter((product) => product.name !== item.name)
    : cart;
  saveCart(updatedCart);
});

const savedEmail = document.querySelector("#email");
if (savedEmail) {
  try {
    savedEmail.value = localStorage.getItem("cafeZonePrefillEmail") || "";
    localStorage.removeItem("cafeZonePrefillEmail");
  } catch {
    // Continue without an email filled in.
  }
}

document.querySelector("#signup-form")?.addEventListener("submit", async (event) => {
  event.preventDefault();
  const name = document.querySelector("#signup-name").value.trim();
  const email = document.querySelector("#signup-email").value.trim().toLowerCase();
  const password = document.querySelector("#signup-password").value;
  const message = document.querySelector("#signup-message");

  if (getAccounts().some((account) => account.email === email)) {
    message.textContent = "This email already has an account. Please login.";
    return;
  }

  try {
    const salt = Array.from(crypto.getRandomValues(new Uint8Array(16)), (byte) => byte.toString(16).padStart(2, "0")).join("");
    const passwordHash = await hashPassword(password, salt);
    const accounts = getAccounts();
    accounts.push({ name, email, salt, passwordHash });
    localStorage.setItem(accountsKey, JSON.stringify(accounts));
    localStorage.setItem("cafeZonePrefillEmail", email);
    window.location.href = "login.html";
  } catch {
    message.textContent = "Something went wrong. Please try again.";
  }
});

document.querySelector("#login-form")?.addEventListener("submit", async (event) => {
  event.preventDefault();
  const email = document.querySelector("#email").value.trim().toLowerCase();
  const password = document.querySelector("#password").value;
  const message = document.querySelector("#login-message");
  const account = getAccounts().find((savedAccount) => savedAccount.email === email);

  if (!account) {
    message.textContent = "Create an account first.";
    return;
  }

  try {
    const passwordHash = await hashPassword(password, account.salt);
    if (passwordHash !== account.passwordHash) {
      message.textContent = "Email or password is incorrect.";
      return;
    }
    sessionStorage.setItem(currentUserKey, JSON.stringify({ name: account.name, email: account.email }));
    window.location.href = "index.html";
  } catch {
    message.textContent = "Something went wrong. Please try again.";
  }
});

document.querySelector("#checkout-button")?.addEventListener("click", () => {
  const cart = getCart();
  const service = getServiceType();
  if (!cart.length || !service) return;

  const itemCount = cart.reduce((count, item) => count + item.quantity, 0);
  const longestItem = Math.max(...cart.map((item) => {
    if (/burger/i.test(item.name)) return 18;
    if (/sandwich/i.test(item.name)) return 12;
    if (/tea|chai/i.test(item.name)) return 5;
    if (/coffee|espresso|cappuccino|mocha/i.test(item.name)) return 7;
    return 8;
  }));
  const extraTime = Math.max(0, itemCount - 1) * 4 + (service === "take-away" ? 5 : 3);
  const estimatedMinutes = longestItem + extraTime;
  const total = cart.reduce((sum, item) => sum + item.price * item.quantity, 0);
  const user = getCurrentUser();
  const orderNumber = `CZ-${Math.floor(100000 + Math.random() * 900000)}`;

  try {
    localStorage.setItem(orderKey, JSON.stringify({
      items: cart,
      orderNumber,
      service,
      total,
      name: user ? user.name : "",
      estimatedMinutes
    }));
    localStorage.removeItem(cartKey);
    localStorage.removeItem(serviceKey);
    temporaryCart = [];
    window.location.href = "order-confirmation.html";
  } catch {
    alert("Something went wrong. Please try again.");
  }
});

document.querySelectorAll('input[name="serviceType"]').forEach((radio) => {
  radio.addEventListener("change", () => {
    try {
      localStorage.setItem(serviceKey, radio.value);
    } catch {}
    renderCart();
  });
});

function renderOrderConfirmation() {
  const confirmation = document.querySelector("#order-confirmation");
  if (!confirmation) return;

  let order;
  try {
    order = JSON.parse(localStorage.getItem(orderKey));
  } catch {
    order = null;
  }

  if (!order) {
    document.querySelector("#no-order").hidden = false;
    return;
  }

  confirmation.hidden = false;
  if (order.name) document.querySelector("#thank-you").textContent = `Thank you for ordering, ${order.name}!`;
  document.querySelector("#order-number").textContent = order.orderNumber || "—";
  document.querySelector("#order-type").textContent = order.service === "dine-in" ? "Dine in" : "Take away";
  document.querySelector("#arrival-time").textContent = `${order.estimatedMinutes} min`;
  document.querySelector("#order-total").textContent = `₹${order.total}`;

  const orderItems = document.querySelector("#order-items");
  order.items.forEach((item) => {
    const row = document.createElement("p");
    row.textContent = `${item.name} × ${item.quantity} — ₹${item.price * item.quantity}`;
    orderItems.append(row);
  });
}

updateCartCount();
updateUserGreeting();
renderCart();
renderOrderConfirmation();
