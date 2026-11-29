const $ = (id) => document.getElementById(id);

// УКАЖИ СВОЙ НИК В TELEGRAM БЕЗ @ (например: "bo1_dev")
const TELEGRAM_USERNAME = "@boburbekpazilov";

const PORTFOLIO_DATA = {
  profile: {
    name: "БОБУРБЕК",
    status: "Открыт к заказам • Dev",
    bio: "Разрабатываю Telegram-ботов, скрипты автоматизации, десктоп-приложения и стильные сайты. Работаю на Python, Java, HTML и CSS.",
    avatar: "https://api.dicebear.com/7.x/adventurer/svg?seed=Boburbek",
  },
  services: [
    {
      title: "Telegram-бот под ключ",
      stack: "Python",
      price: "от 30$",
      description: "Боты для магазинов, заявок, автоответов и интеграции с базами данных.",
    },
    {
      title: "Скрипты и автоматизация",
      stack: "Python",
      price: "от 20$",
      description: "Парсеры данных, автоматизация рутины, работа с API и файлами.",
    },
    {
      title: "Приложения и бэкенд",
      stack: "Java",
      price: "от 45$",
      description: "Надёжные программы, алгоритмы, серверная логика и учебные/рабочие проекты на Java.",
    },
    {
      title: "Адаптивный сайт / Лендинг",
      stack: "HTML / CSS",
      price: "от 35$",
      description: "Современная вёрстка с плавными анимациями, адаптацией под телефоны и чистым кодом.",
    },
  ],
};

function showToast(msg) {
  const t = $("toast");
  if (!t) return;
  t.textContent = msg;
  t.classList.remove("hidden");
  clearTimeout(showToast._timer);
  showToast._timer = setTimeout(() => t.classList.add("hidden"), 3000);
}

function openModal(id) {
  const el = $(id);
  if (el) el.classList.remove("hidden");
}

function closeModal(id) {
  const el = $(id);
  if (el) el.classList.add("hidden");
}

document.querySelectorAll("[data-close]").forEach((btn) => {
  btn.addEventListener("click", () => closeModal(btn.dataset.close));
});

/* ================= ИНТРО-ВИДЕО ================= */
function initIntro() {
  const overlay = $("introOverlay");
  const video = $("introVideo");
  const unmuteBtn = $("unmuteBtn");
  const fallback = $("introFallback");
  if (!overlay) return;

  const closeIntro = () => {
    if (video && typeof video.pause === "function") video.pause();
    overlay.classList.add("fade-out");
    setTimeout(() => overlay.classList.add("hidden"), 600);
  };

  if ($("skipIntroBtn")) $("skipIntroBtn").addEventListener("click", closeIntro);
  if ($("enterSiteBtn")) $("enterSiteBtn").addEventListener("click", closeIntro);

  if (video) {
    video.addEventListener("ended", closeIntro);
    video.addEventListener("error", () => {
      video.classList.add("hidden");
      if (unmuteBtn) unmuteBtn.classList.add("hidden");
      if (fallback) fallback.classList.remove("hidden");
    });

    video.play().catch(() => {
      video.muted = true;
      video.play().catch(() => {});
      if (unmuteBtn) unmuteBtn.classList.remove("hidden");
    });

    if (unmuteBtn) {
      unmuteBtn.addEventListener("click", () => {
        video.muted = false;
        video.play().catch(() => {});
        unmuteBtn.classList.add("hidden");
      });
    }
  }
}

/* ================= ОТРИСОВКА ПОРТФОЛИО ================= */
function renderPortfolio() {
  const { profile, services } = PORTFOLIO_DATA;

  if ($("profileName")) $("profileName").textContent = profile.name;
  if ($("profileStatus")) $("profileStatus").textContent = profile.status;
  if ($("profileBio")) $("profileBio").textContent = profile.bio;
  if ($("ownerAvatar")) $("ownerAvatar").src = profile.avatar;

  const tg = TELEGRAM_USERNAME.replace(/^@/, "");
  const tgBtn = $("telegramBtn");
  if (tgBtn && tg) {
    tgBtn.href = `https://t.me/${encodeURIComponent(tg)}`;
    tgBtn.textContent = `✈ @${tg}`;
  }

  const grid = $("servicesGrid");
  if (grid) {
    grid.innerHTML = services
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
}

/* ================= ЗАЯВКА В TELEGRAM ================= */
window.openOrderFor = (title) => {
  if ($("orderService")) $("orderService").value = title;
  openModal("orderModal");
};

if ($("openOrderModalBtn")) {
  $("openOrderModalBtn").addEventListener("click", () => window.openOrderFor("Индивидуальный проект"));
}

if ($("orderForm")) {
  $("orderForm").addEventListener("submit", (e) => {
    e.preventDefault();
    const service = ($("orderService")?.value || "Индивидуальный проект").trim();
    const name = ($("orderName")?.value || "").trim();
    const details = ($("orderDetails")?.value || "").trim();

    const message = [
      `Привет! Хочу заказать разработку:`,
      `• Услуга: ${service}`,
      name ? `• Имя: ${name}` : "",
      details ? `• Задача: ${details}` : "",
    ]
      .filter(Boolean)
      .join("\n");

    const tg = TELEGRAM_USERNAME.replace(/^@/, "");
    const url = `https://t.me/${encodeURIComponent(tg)}?text=${encodeURIComponent(message)}`;

    closeModal("orderModal");
    e.target.reset();
    showToast("Открываю Telegram с готовой заявкой...");
    window.open(url, "_blank", "noopener");
  });
}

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

    const glow = ctx.createRadialGradient(mouse.x, mouse.y, 10, mouse.x, mouse.y, 260);
    glow.addColorStop(0, "rgba(181, 33, 43, 0.14)");
    glow.addColorStop(1, "rgba(0, 0, 0, 0)");
    ctx.fillStyle = glow;
    ctx.fillRect(0, 0, w, h);

    ctx.strokeStyle = "#b7c4d9";
    ctx.lineWidth = 1.1;
    for (const d of drops) {
      d.x -= 1.8;
      d.y += d.speed;
      if (d.y > h) {
        d.y = -20;
        d.x = Math.random() * (w + 150);
      }
      ctx.globalAlpha = d.alpha;
      ctx.beginPath();
      ctx.moveTo(d.x, d.y);
      ctx.lineTo(d.x - 4, d.y + d.len);
      ctx.stroke();
    }

    for (const e of embers) {
      e.x += e.vx + Math.sin(e.y * 0.02) * 0.3;
      e.y += e.vy;
      if (e.y < -10) {
        e.y = h + 10;
        e.x = Math.random() * w;
      }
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

/* ================= СТАРТ ================= */
initIntro();
renderPortfolio();
initBgAnimation();
