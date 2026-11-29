const $ = (id) => document.getElementById(id);
const DEFAULT_AVATAR = "https://api.dicebear.com/7.x/adventurer/svg?seed=AnimeDev";

let state = {
  profile: {},
  services: [],
  user: JSON.parse(localStorage.getItem("dev_user") || "null"),
  isAdmin: false,
  adminData: { orders: [], users: [], messages: [] },
  activeChatUserId: null,
  ownerAvatarDraft: "",
  userAvatarDraft: "",
};

function showToast(msg) {
  const t = $("toast");
  t.textContent = msg;
  t.classList.remove("hidden");
  setTimeout(() => t.classList.add("hidden"), 3000);
}

function openModal(id) { $(id).classList.remove("hidden"); }
function closeModal(id) { $(id).classList.add("hidden"); }

document.querySelectorAll("[data-close]").forEach((btn) => {
  btn.addEventListener("click", () => closeModal(btn.dataset.close));
});

function readFileAsDataURL(file, cb) {
  const reader = new FileReader();
  reader.onload = () => cb(reader.result);
  reader.readAsDataURL(file);
}

/* ================= ИНТРО-ВИДЕО ================= */
function initIntro() {
  const overlay = $("introOverlay");
  const video = $("introVideo");
  const unmuteBtn = $("unmuteBtn");
  const fallback = $("introFallback");

  const closeIntro = () => {
    video.pause();
    overlay.classList.add("fade-out");
    setTimeout(() => overlay.classList.add("hidden"), 600);
  };

  $("skipIntroBtn").addEventListener("click", closeIntro);
  $("enterSiteBtn").addEventListener("click", closeIntro);
  video.addEventListener("ended", closeIntro);

  video.addEventListener("error", () => {
    video.classList.add("hidden");
    unmuteBtn.classList.add("hidden");
    fallback.classList.remove("hidden");
  });

  video.play().catch(() => {
    video.muted = true;
    video.play().catch(() => {});
    unmuteBtn.classList.remove("hidden");
  });

  unmuteBtn.addEventListener("click", () => {
    video.muted = false;
    video.play();
    unmuteBtn.classList.add("hidden");
  });
}

/* ================= ПУБЛИЧНЫЕ ДАННЫЕ ================= */
async function loadPublicData() {
  const res = await fetch("/api/public");
  const data = await res.json();
  state.profile = data.profile;
  state.services = data.services;

  $("profileName").textContent = state.profile.name || "БОБУРБЕК";
  $("profileStatus").textContent = state.profile.status || "Открыт к заказам";
  $("profileBio").textContent = state.profile.bio || "";
  $("ownerAvatar").src = state.profile.avatar || DEFAULT_AVATAR;

  // TELEGRAM (1/3): кнопка на сайте
  const tg = (state.profile.telegram || "").replace(/^@/, "");
  const tgBtn = $("telegramBtn");
  if (tgBtn) {
    if (tg) {
      tgBtn.href = `https://t.me/${tg}`;
      tgBtn.textContent = `✈ @${tg}`;
      tgBtn.classList.remove("hidden");
    } else {
      tgBtn.classList.add("hidden");
    }
  }

  $("servicesGrid").innerHTML = state.services
    .map(
      (s) => `
      <div class="service-card">
        <div class="service-meta">
          <span class="service-stack">${s.stack}</span>
          <span class="service-price">${s.price}</span>
        </div>
        <h3>${s.title}</h3>
        <p class="service-desc">${s.description}</p>
        <button class="btn-anime btn-sm" onclick="openOrderFor('${s.title.replace(/'/g, "")}')">⚡ Заказать</button>
      </div>
    `
    )
    .join("");
}

/* ================= ЗАЯВКИ ================= */
window.openOrderFor = (title) => {
  $("orderService").value = title;
  if (state.user) $("orderName").value = state.user.display_name || "";
  openModal("orderModal");
};

$("openOrderModalBtn").addEventListener("click", () => window.openOrderFor("Индивидуальный проект"));

$("orderForm").addEventListener("submit", async (e) => {
  e.preventDefault();
  const res = await fetch("/api/orders", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      user_id: state.user ? state.user.id : null,
      service_title: $("orderService").value,
      client_name: $("orderName").value,
      contact: $("orderContact").value,
      details: $("orderDetails").value,
    }),
  });
  const data = await res.json();
  if (data.ok) {
    closeModal("orderModal");
    e.target.reset();
    showToast(`Заявка ${data.order_id} отправлена!`);
  }
});

/* ================= ПОЛЬЗОВАТЕЛИ И ПРОФИЛЬ ================= */
function openUserArea() {
  if (!state.user) {
    openModal("authModal");
  } else {
    loadUserDashboard();
    openModal("userModal");
  }
}

$("userPanelBtn").addEventListener("click", openUserArea);
$("heroChatBtn").addEventListener("click", openUserArea);

document.querySelectorAll("[data-auth]").forEach((btn) => {
  btn.addEventListener("click", () => {
    document.querySelectorAll("[data-auth]").forEach((b) => b.classList.remove("active"));
    btn.classList.add("active");
    $("loginForm").classList.toggle("hidden", btn.dataset.auth !== "loginForm");
    $("registerForm").classList.toggle("hidden", btn.dataset.auth !== "registerForm");
  });
});

$("registerForm").addEventListener("submit", async (e) => {
  e.preventDefault();
  const res = await fetch("/api/auth/register", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      display_name: $("regName").value,
      username: $("regUser").value,
      password: $("regPass").value,
    }),
  });
  const data = await res.json();
  if (data.ok) {
    state.user = data.user;
    localStorage.setItem("dev_user", JSON.stringify(state.user));
    closeModal("authModal");
    e.target.reset();
    openUserArea();
    showToast("Профиль создан!");
  } else {
    showToast(data.error || "Ошибка регистрации");
  }
});

$("loginForm").addEventListener("submit", async (e) => {
  e.preventDefault();
  const res = await fetch("/api/auth/login", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      username: $("loginUser").value,
      password: $("loginPass").value,
    }),
  });
  const data = await res.json();
  if (data.ok) {
    state.user = data.user;
    localStorage.setItem("dev_user", JSON.stringify(state.user));
    closeModal("authModal");
    e.target.reset();
    openUserArea();
    showToast(`С возвращением, ${state.user.display_name}!`);
  } else {
    showToast(data.error || "Ошибка входа");
  }
});

$("logoutBtn").addEventListener("click", () => {
  state.user = null;
  localStorage.removeItem("dev_user");
  closeModal("userModal");
  showToast("Ты вышел из аккаунта");
});

document.querySelectorAll("[data-utab]").forEach((btn) => {
  btn.addEventListener("click", () => {
    document.querySelectorAll("[data-utab]").forEach((b) => b.classList.remove("active"));
    document.querySelectorAll(".utab-content").forEach((c) => c.classList.add("hidden"));
    btn.classList.add("active");
    $(btn.dataset.utab).classList.remove("hidden");
  });
});

async function loadUserDashboard() {
  if (!state.user) return;
  const res = await fetch(`/api/user/data?user_id=${state.user.id}`);
  const data = await res.json();
  if (data.user) {
    state.user = data.user;
    localStorage.setItem("dev_user", JSON.stringify(state.user));
  }
  state.userAvatarDraft = state.user.avatar || "";
  $("uAvatarPreview").src = state.userAvatarDraft || DEFAULT_AVATAR;
  $("uEditName").value = state.user.display_name || "";
  $("uEditBio").value = state.user.bio || "";

  const chatBox = $("userChatBox");
  chatBox.innerHTML = data.messages.length
    ? data.messages
        .map((m) => `<div class="chat-msg ${m.sender === "user" ? "me" : "them"}">${m.text}</div>`)
        .join("")
    : `<p style="color:#888">Напиши первое сообщение — я отвечу прямо здесь.</p>`;
  chatBox.scrollTop = chatBox.scrollHeight;

  $("userOrdersList").innerHTML = data.orders.length
    ? data.orders
        .map((o) => `<div class="admin-item"><div><strong>${o.id}</strong> — ${o.service_title}</div><span>${o.status}</span></div>`)
        .join("")
    : `<p>У тебя пока нет заявок.</p>`;
}

$("uAvatarFile").addEventListener("change", (e) => {
  if (e.target.files[0]) {
    readFileAsDataURL(e.target.files[0], (url) => {
      state.userAvatarDraft = url;
      $("uAvatarPreview").src = url;
    });
  }
});

$("userProfileForm").addEventListener("submit", async (e) => {
  e.preventDefault();
  const res = await fetch("/api/user/profile", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      user_id: state.user.id,
      display_name: $("uEditName").value,
      bio: $("uEditBio").value,
      avatar: state.userAvatarDraft,
    }),
  });
  const data = await res.json();
  if (data.ok) {
    state.user = data.user;
    localStorage.setItem("dev_user", JSON.stringify(state.user));
    showToast("Профиль обновлён!");
  }
});

$("userChatForm").addEventListener("submit", async (e) => {
  e.preventDefault();
  const text = $("userChatInput").value.trim();
  if (!text) return;
  await fetch("/api/messages", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ user_id: state.user.id, sender: "user", text }),
  });
  $("userChatInput").value = "";
  loadUserDashboard();
});

/* ================= СКРЫТЫЙ КАБИНЕТ ВЛАДЕЛЬЦА ================= */
let logoClicks = 0;
let clickTimer = null;

function triggerAdminLogin() {
  if (state.isAdmin) openAdminPanel();
  else openModal("pinModal");
}

$("secretLogo").addEventListener("click", () => {
  logoClicks++;
  clearTimeout(clickTimer);
  if (logoClicks >= 5) {
    logoClicks = 0;
    triggerAdminLogin();
  } else {
    clickTimer = setTimeout(() => (logoClicks = 0), 1200);
  }
});

document.addEventListener("keydown", (e) => {
  if ((e.ctrlKey || e.metaKey) && e.shiftKey && e.key.toLowerCase() === "l") {
    e.preventDefault();
    triggerAdminLogin();
  }
});

$("pinForm").addEventListener("submit", async (e) => {
  e.preventDefault();
  const res = await fetch("/api/admin/login", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ pin: $("pinInput").value }),
  });
  const data = await res.json();
  if (data.ok) {
    state.isAdmin = true;
    closeModal("pinModal");
    $("pinInput").value = "";
    openAdminPanel();
  } else {
    showToast("Неверный PIN!");
  }
});

document.querySelectorAll("[data-atab]").forEach((btn) => {
  btn.addEventListener("click", () => {
    document.querySelectorAll("[data-atab]").forEach((b) => b.classList.remove("active"));
    document.querySelectorAll(".atab-content").forEach((c) => c.classList.add("hidden"));
    btn.classList.add("active");
    $(btn.dataset.atab).classList.remove("hidden");
  });
});

async function openAdminPanel() {
  const res = await fetch("/api/admin/data");
  state.adminData = await res.json();

  state.ownerAvatarDraft = state.profile.avatar || "";
  $("ownerAvatarPreview").src = state.ownerAvatarDraft || DEFAULT_AVATAR;
  $("editOwnerName").value = state.profile.name || "";
  $("editOwnerStatus").value = state.profile.status || "";
  $("editOwnerBio").value = state.profile.bio || "";
  // TELEGRAM (2/3): поле в панели владельца
  $("editOwnerTelegram").value = state.profile.telegram
    ? `@${state.profile.telegram.replace(/^@/, "")}`
    : "";

  renderAdminOrders();
  renderAdminServices();
  renderAdminChats();
  openModal("adminModal");
}

function renderAdminOrders() {
  const list = state.adminData.orders;
  $("adminOrdersList").innerHTML = list.length
    ? list
        .map(
          (o) => `
          <div class="admin-item">
            <div>
              <strong>${o.id} — ${o.service_title}</strong>
              <div>${o.client_name} (${o.contact})</div>
              <small>${o.details || ""}</small>
            </div>
            <select onchange="updateOrderStatus('${o.id}', this.value)">
              ${["Новая", "В работе", "Выполнено", "Отменено"]
                .map((st) => `<option value="${st}" ${o.status === st ? "selected" : ""}>${st}</option>`)
                .join("")}
            </select>
          </div>
        `
        )
        .join("")
    : "<p>Заявок пока нет.</p>";
}

window.updateOrderStatus = async (id, status) => {
  await fetch("/api/admin/order-status", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ id, status }),
  });
  showToast(`Статус ${id} обновлён`);
};

function renderAdminServices() {
  $("adminServicesList").innerHTML = state.services
    .map(
      (s) => `
      <div class="admin-item">
        <div><strong>${s.title}</strong> (${s.stack} • ${s.price})</div>
        <button class="btn-danger" onclick="deleteService(${s.id})">Удалить</button>
      </div>
    `
    )
    .join("");
}

window.deleteService = async (id) => {
  await fetch(`/api/admin/services/${id}`, { method: "DELETE" });
  await loadPublicData();
  renderAdminServices();
  showToast("Услуга удалена");
};

$("addServiceForm").addEventListener("submit", async (e) => {
  e.preventDefault();
  await fetch("/api/admin/services", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      title: $("newSrvTitle").value,
      stack: $("newSrvStack").value,
      price: $("newSrvPrice").value,
      description: $("newSrvDesc").value,
    }),
  });
  e.target.reset();
  await loadPublicData();
  renderAdminServices();
  showToast("Услуга добавлена!");
});

function renderAdminChats() {
  const users = state.adminData.users;
  $("adminUsersList").innerHTML = users.length
    ? users
        .map(
          (u) => `
          <button class="chat-user-btn ${state.activeChatUserId === u.id ? "active" : ""}" onclick="selectAdminChat(${u.id})">
            <img src="${u.avatar || DEFAULT_AVATAR}" alt="" />
            <span>${u.display_name}</span>
          </button>
        `
        )
        .join("")
    : "<p>Пользователей пока нет</p>";

  if (state.activeChatUserId) {
    const msgs = state.adminData.messages.filter((m) => m.user_id === state.activeChatUserId);
    const box = $("adminChatBox");
    box.innerHTML = msgs.length
      ? msgs.map((m) => `<div class="chat-msg ${m.sender === "owner" ? "me" : "them"}">${m.text}</div>`).join("")
      : "<p style='color:#888'>Сообщений пока нет</p>";
    box.scrollTop = box.scrollHeight;
    $("adminChatForm").classList.remove("hidden");
  }
}

window.selectAdminChat = (uid) => {
  state.activeChatUserId = uid;
  renderAdminChats();
};

$("adminChatForm").addEventListener("submit", async (e) => {
  e.preventDefault();
  const text = $("adminChatInput").value.trim();
  if (!text || !state.activeChatUserId) return;
  await fetch("/api/messages", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ user_id: state.activeChatUserId, sender: "owner", text }),
  });
  $("adminChatInput").value = "";
  const res = await fetch("/api/admin/data");
  state.adminData = await res.json();
  renderAdminChats();
});

$("ownerAvatarFile").addEventListener("change", (e) => {
  if (e.target.files[0]) {
    readFileAsDataURL(e.target.files[0], (url) => {
      state.ownerAvatarDraft = url;
      $("ownerAvatarPreview").src = url;
    });
  }
});

$("ownerProfileForm").addEventListener("submit", async (e) => {
  e.preventDefault();
  await fetch("/api/admin/profile", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      name: $("editOwnerName").value,
      status: $("editOwnerStatus").value,
      bio: $("editOwnerBio").value,
      // TELEGRAM (3/3): отправка на сервер
      telegram: $("editOwnerTelegram").value.trim().replace(/^@/, ""),
      avatar: state.ownerAvatarDraft,
      pin: $("editOwnerPin").value,
    }),
  });
  $("editOwnerPin").value = "";
  await loadPublicData();
  showToast("Профиль и фото сохранены!");
});

/* ================= СТАРТ ================= */
initIntro();
loadPublicData();
if (window.location.hash === "#admin") triggerAdminLogin();

/* ================= АНИМАЦИЯ MONSTER: ДОЖДЬ, ИСКРЫ, МОЛНИЯ, ПАРАЛЛАКС ================= */
function initBgAnimation() {
  const canvas = $("bgCanvas");
  if (!canvas) return;
  const ctx = canvas.getContext("2d");
  const heroWrap = document.querySelector(".hero-character-wrap");
  const lightning = $("lightning");

  let w = (canvas.width = window.innerWidth);
  let h = (canvas.height = window.innerHeight);
  const mouse = { x: w / 2, y: h / 2 };

  window.addEventListener("resize", () => {
    w = canvas.width = window.innerWidth;
    h = canvas.height = window.innerHeight;
  });

  window.addEventListener("mousemove", (e) => {
    mouse.x = e.clientX;
    mouse.y = e.clientY;
    if (heroWrap) {
      const moveX = (e.clientX / w - 0.5) * -22;
      const moveY = (e.clientY / h - 0.5) * -14;
      heroWrap.style.transform = `translate(${moveX}px, ${moveY}px)`;
    }
  });

  // Редкая атмосферная молния
  setInterval(() => {
    if (lightning && Math.random() < 0.35) {
      lightning.style.opacity = "1";
      setTimeout(() => (lightning.style.opacity = "0"), 110);
      setTimeout(() => {
        lightning.style.opacity = "0.6";
        setTimeout(() => (lightning.style.opacity = "0"), 90);
      }, 180);
    }
  }, 5500);

  // Дождь + красные/пепельные искры
  const drops = Array.from({ length: 75 }, () => ({
    x: Math.random() * w,
    y: Math.random() * h,
    len: Math.random() * 20 + 14,
    speed: Math.random() * 7 + 6,
    alpha: Math.random() * 0.28 + 0.12,
  }));

  const embers = Array.from({ length: 28 }, () => ({
    x: Math.random() * w,
    y: Math.random() * h,
    r: Math.random() * 2.4 + 1,
    vx: (Math.random() - 0.5) * 0.5,
    vy: -(Math.random() * 0.8 + 0.3),
    alpha: Math.random() * 0.65 + 0.25,
    red: Math.random() < 0.55,
  }));

  function draw() {
    ctx.clearRect(0, 0, w, h);

    // Мягкий свет фонаря за курсором
    const glow = ctx.createRadialGradient(mouse.x, mouse.y, 10, mouse.x, mouse.y, 260);
    glow.addColorStop(0, "rgba(181, 33, 43, 0.14)");
    glow.addColorStop(1, "rgba(0, 0, 0, 0)");
    ctx.fillStyle = glow;
    ctx.fillRect(0, 0, w, h);

    // Косой ночной дождь
    ctx.strokeStyle = "#b7c4d9";
    ctx.lineWidth = 1.1;
    for (const d of drops) {
      d.x -= 1.8;
      d.y += d.speed;
      if (d.y > h) { d.y = -20; d.x = Math.random() * (w + 150); }
      ctx.globalAlpha = d.alpha;
      ctx.beginPath();
      ctx.moveTo(d.x, d.y);
      ctx.lineTo(d.x - 4, d.y + d.len);
      ctx.stroke();
    }

    // Медленно поднимающиеся искры / пепел
    for (const e of embers) {
      e.x += e.vx + Math.sin(e.y * 0.02) * 0.3;
      e.y += e.vy;
      if (e.y < -10) { e.y = h + 10; e.x = Math.random() * w; }
      ctx.globalAlpha = e.alpha;
      ctx.fillStyle = e.red ? "#d92b38" : "#dcd6c8";
      ctx.beginPath();
      ctx.arc(e.x, e.y, e.r, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.globalAlpha = 1;
    requestAnimationFrame(draw);
  }

  draw();
}

initBgAnimation();