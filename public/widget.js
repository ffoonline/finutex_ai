/*!
 * FINUTEX live chat widget — talks to the FINUTEX AI Business Agent.
 * Embed:  <script src="https://<agent-host>/widget.js" defer></script>
 * Options (data- attributes on the script tag):
 *   data-api          Agent base URL (default: where this file is served from)
 *   data-lang         en | fa | ps (default: browser language)
 *   data-position     right | left (default: right)
 *   data-mode         float | page (page = full-size chat, no launcher)
 *   data-privacy-url  Privacy policy link (default: https://www.finutex.com/privacy-policy)
 * API: window.FinutexChat.open() / .close(); .enabled is true/false once the config has loaded,
 *      announced by the window event "finutex-chat:ready" (detail: { enabled }).
 * No API keys live here: all AI work happens on the FINUTEX server.
 */
(function () {
  "use strict";
  if (window.__finutexChatLoaded) return;
  window.__finutexChatLoaded = true;

  var script = document.currentScript || document.querySelector('script[src*="widget.js"]');
  var data = (script && script.dataset) || {};
  var API = (data.api || (script && script.src ? new URL(script.src, location.href).origin : location.origin)).replace(/\/$/, "");
  var MODE = data.mode === "page" ? "page" : "float";
  var SIDE = data.position === "left" ? "left" : "right";
  var PRIVACY = data.privacyUrl || "https://www.finutex.com/privacy-policy";
  var STORE_KEY = "finutex-chat:" + API;

  var T = {
    en: {
      launcher: "Chat with FINUTEX", title: "FINUTEX Assistant", subtitle: "AI assistant · usually replies in seconds",
      disclosure: "You're chatting with FINUTEX's AI assistant. A team member can join when needed. Please don't share passwords or card numbers.",
      privacy: "Privacy policy", placeholder: "Write a message…", send: "Send", menu: "Options", close: "Close chat",
      human: "Talk to a person", humanTitle: "Talk to a FINUTEX team member",
      humanIntro: "Leave your name or email if you'd like us to follow up outside this chat (optional).",
      name: "Name (optional)", email: "Email (optional)", note: "What do you need help with? (optional)",
      submit: "Request a person", cancel: "Cancel", rate: "Rate this chat", rateSubmit: "Send rating",
      comment: "Anything we could do better? (optional)", rateThanks: "Thanks for your feedback!", newChat: "Start a new chat",
      error: "Something went wrong. Please try again.", rateLimited: "You're sending messages too quickly. Please wait a moment.",
      offline: "Chat is unavailable right now. Please contact us at finutex.com/contact.", badEmail: "Please enter a valid email or leave it empty.",
      team: "FINUTEX team", you: "You", ai: "AI assistant", typing: "FINUTEX Assistant is typing",
      humanActive: "A FINUTEX team member has joined.", needsHuman: "Your request is with the FINUTEX team.",
      greeting: "Hello! I'm the FINUTEX AI assistant. How can I help you today? You can write in Dari, Pashto or English.",
      stars: "stars"
    },
    fa: {
      launcher: "گفتگو با فینوتکس", title: "دستیار فینوتکس", subtitle: "دستیار هوش مصنوعی · معمولاً در چند ثانیه پاسخ می‌دهد",
      disclosure: "شما با دستیار هوش مصنوعی فینوتکس گفتگو می‌کنید. در صورت نیاز یکی از همکاران ما به گفتگو می‌پیوندد. لطفاً رمز عبور یا شماره کارت بانکی خود را ارسال نکنید.",
      privacy: "پالیسی حریم خصوصی", placeholder: "پیام خود را بنویسید…", send: "ارسال", menu: "گزینه‌ها", close: "بستن گفتگو",
      human: "صحبت با یک شخص", humanTitle: "صحبت با یکی از همکاران فینوتکس",
      humanIntro: "اگر می‌خواهید خارج از این گفتگو با شما تماس بگیریم، نام یا ایمیل خود را بنویسید (اختیاری).",
      name: "نام (اختیاری)", email: "ایمیل (اختیاری)", note: "در چه موردی کمک می‌خواهید؟ (اختیاری)",
      submit: "درخواست صحبت با شخص", cancel: "لغو", rate: "به این گفتگو امتیاز دهید", rateSubmit: "ثبت امتیاز",
      comment: "چه چیزی را می‌توانیم بهتر کنیم؟ (اختیاری)", rateThanks: "از نظر شما تشکر!", newChat: "شروع گفتگوی جدید",
      error: "مشکلی پیش آمد. لطفاً دوباره امتحان کنید.", rateLimited: "پیام‌ها را خیلی سریع می‌فرستید. لطفاً کمی صبر کنید.",
      offline: "گفتگو فعلاً در دسترس نیست. لطفاً از طریق finutex.com/contact با ما تماس بگیرید.", badEmail: "لطفاً یک ایمیل درست بنویسید یا آن را خالی بگذارید.",
      team: "تیم فینوتکس", you: "شما", ai: "دستیار هوش مصنوعی", typing: "دستیار فینوتکس در حال نوشتن است",
      humanActive: "یکی از همکاران فینوتکس به گفتگو پیوست.", needsHuman: "درخواست شما به تیم فینوتکس رسیده است.",
      greeting: "سلام! من دستیار هوش مصنوعی فینوتکس هستم. چطور می‌توانم کمک کنم؟ می‌توانید به دری، پشتو یا انگلیسی بنویسید.",
      stars: "ستاره"
    },
    ps: {
      launcher: "له فینوتکس سره خبرې", title: "د فینوتکس مرستیال", subtitle: "د مصنوعي ځیرکتیا مرستیال · معمولاً په څو ثانیو کې ځواب ورکوي",
      disclosure: "تاسو د فینوتکس د مصنوعي ځیرکتیا له مرستیال سره خبرې کوئ. د اړتیا په صورت کې زموږ یو همکار خبرو ته ورګډېږي. مهرباني وکړئ خپل پټنوم یا د بانکي کارت شمېره مه لېږئ.",
      privacy: "د محرمیت پالیسي", placeholder: "خپل پیغام ولیکئ…", send: "ولېږئ", menu: "انتخابونه", close: "خبرې وتړئ",
      human: "له یو کس سره خبرې", humanTitle: "د فینوتکس له یوه همکار سره خبرې",
      humanIntro: "که غواړئ له دې خبرو بهر له تاسو سره اړیکه ونیسو، خپل نوم یا برېښنالیک ولیکئ (اختیاري).",
      name: "نوم (اختیاري)", email: "برېښنالیک (اختیاري)", note: "په کوم کار کې مرسته غواړئ؟ (اختیاري)",
      submit: "له کس سره د خبرو غوښتنه", cancel: "لغوه", rate: "دې خبرو ته نمره ورکړئ", rateSubmit: "نمره ثبت کړئ",
      comment: "څه شی ښه کولی شو؟ (اختیاري)", rateThanks: "ستاسو د نظر مننه!", newChat: "نوې خبرې پیل کړئ",
      error: "یوه ستونزه رامنځته شوه. مهرباني وکړئ بیا هڅه وکړئ.", rateLimited: "تاسو پیغامونه ډېر ژر لېږئ. مهرباني وکړئ لږ صبر وکړئ.",
      offline: "خبرې اوس مهال شتون نه لري. مهرباني وکړئ د finutex.com/contact له لارې له موږ سره اړیکه ونیسئ.", badEmail: "مهرباني وکړئ سم برېښنالیک ولیکئ یا یې خالي پرېږدئ.",
      team: "د فینوتکس ټیم", you: "تاسو", ai: "د مصنوعي ځیرکتیا مرستیال", typing: "د فینوتکس مرستیال لیکي",
      humanActive: "د فینوتکس یو همکار خبرو ته ورګډ شو.", needsHuman: "ستاسو غوښتنه د فینوتکس ټیم ته رسېدلې ده.",
      greeting: "سلام! زه د فینوتکس د مصنوعي ځیرکتیا مرستیال یم. څنګه مرسته درسره وکړم؟ په دري، پښتو یا انګلیسي لیکلی شئ.",
      stars: "ستوري"
    }
  };
  var nav = (navigator.language || "en").toLowerCase();
  var LANG = T[data.lang] ? data.lang : nav.indexOf("fa") === 0 ? "fa" : nav.indexOf("ps") === 0 ? "ps" : "en";
  var t = T[LANG];
  var RTL = LANG !== "en";

  // ── storage (never throws) ──────────────────────────────────────────────
  var memory = {};
  function load() {
    try { return JSON.parse(localStorage.getItem(STORE_KEY) || "{}") || {}; } catch { return memory; }
  }
  function save(value) {
    memory = value;
    try { localStorage.setItem(STORE_KEY, JSON.stringify(value)); } catch { /* private mode */ }
  }

  // ── network ──────────────────────────────────────────────────────────────
  function api(path, options) {
    options = options || {};
    var headers = { "Content-Type": "application/json" };
    var token = load().token;
    if (options.auth !== false && token) headers.Authorization = "Bearer " + token;
    return fetch(API + path, {
      method: options.method || "GET",
      headers: headers,
      body: options.body ? JSON.stringify(options.body) : undefined,
      credentials: "omit",
      mode: "cors"
    }).then(function (res) {
      return res.json().catch(function () { return {}; }).then(function (json) {
        if (!res.ok) { var err = new Error(json.error || "http_" + res.status); err.status = res.status; err.code = json.error; throw err; }
        return json;
      });
    });
  }
  function uuid() {
    if (window.crypto && crypto.randomUUID) return crypto.randomUUID();
    return "xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx".replace(/[xy]/g, function (c) {
      var r = (Math.random() * 16) | 0;
      return (c === "x" ? r : (r & 0x3) | 0x8).toString(16);
    });
  }

  // ── DOM ─────────────────────────────────────────────────────────────────
  var host = document.createElement("div");
  host.id = "finutex-chat";
  host.setAttribute("data-mode", MODE);
  if (MODE === "page") host.style.cssText = "position:fixed;inset:0;display:block;";
  var root = host.attachShadow ? host.attachShadow({ mode: "open" }) : host;

  var css = [
    ":host{all:initial;--fx-navy:#0b1d36;--fx-navy-2:#071422;--fx-blue:#0077b6;--fx-blue-ink:#016da7;--fx-cyan:#00c4e0;--fx-cyan-l:#7de3f4;--fx-bg:#f8fbfc;--fx-surface:#fff;--fx-border:#e2ebf0;--fx-text:#0d1b2a;--fx-muted:#3d5a73;--fx-soft:#e6f7fb;--fx-danger:#b42318;",
    "font-family:var(--font-inter,'Inter Variable',Inter),'Vazirmatn Variable',Vazirmatn,Tahoma,system-ui,-apple-system,'Segoe UI',sans-serif;font-size:14px;line-height:1.5;color:var(--fx-text)}",
    ":host([data-theme=dark]){--fx-bg:#071422;--fx-surface:#0b1d36;--fx-border:#1f3a56;--fx-text:#eef5f8;--fx-muted:#a9c1d2;--fx-soft:#0f2e47;--fx-blue-ink:#7de3f4}",
    "*{box-sizing:border-box}button,input,textarea{font:inherit;color:inherit}",
    ".launcher{position:fixed;bottom:20px;" + SIDE + ":20px;z-index:60;width:58px;height:58px;border-radius:999px;border:0;background:var(--fx-navy);color:#fff;cursor:pointer;display:grid;place-items:center;box-shadow:0 14px 30px -12px rgba(11,29,54,.55),0 0 0 1px rgba(0,196,224,.18);transition:transform .18s ease}",
    ".launcher:hover{transform:translateY(-2px)}.launcher:focus-visible{outline:3px solid var(--fx-cyan);outline-offset:3px}.launcher svg{width:26px;height:26px}",
    ".launcher .dot{position:absolute;top:9px;right:9px;width:10px;height:10px;border-radius:99px;background:var(--fx-cyan);box-shadow:0 0 0 2px var(--fx-navy)}",
    ".panel{position:fixed;bottom:92px;" + SIDE + ":20px;z-index:60;width:380px;max-width:calc(100vw - 32px);height:min(620px,calc(100vh - 120px));display:flex;flex-direction:column;background:var(--fx-bg);border:1px solid var(--fx-border);border-radius:22px;overflow:hidden;box-shadow:0 24px 60px -24px rgba(11,29,54,.45)}",
    ":host([data-mode=page]) .panel{position:relative;inset:auto;width:100%;max-width:none;height:100%;min-height:480px;border-radius:0;border:0;box-shadow:none}",
    ".panel[hidden],[hidden]{display:none!important}",
    "header{display:flex;align-items:center;gap:10px;padding:14px 14px 14px 16px;background:var(--fx-navy);color:#fff}",
    ".brand{flex:1;min-width:0}.word{font-family:Georgia,'Times New Roman',serif;font-weight:600;letter-spacing:-.03em;font-size:17px}.word b{color:var(--fx-cyan-l);font-weight:600}",
    ".brand small{display:block;color:rgba(255,255,255,.7);font-size:11.5px;margin-top:1px}.live{display:inline-block;width:7px;height:7px;border-radius:9px;background:var(--fx-cyan);margin-inline-end:6px;vertical-align:1px}",
    ".icon{width:34px;height:34px;border-radius:999px;border:0;background:transparent;color:#fff;display:grid;place-items:center;cursor:pointer}.icon:hover{background:rgba(255,255,255,.1)}.icon svg{width:18px;height:18px}.icon:focus-visible{outline:2px solid var(--fx-cyan)}",
    ".menu{position:absolute;top:58px;" + (RTL ? "left" : "right") + ":12px;z-index:3;min-width:210px;background:var(--fx-surface);border:1px solid var(--fx-border);border-radius:14px;padding:6px;box-shadow:0 18px 40px -20px rgba(11,29,54,.5)}",
    ".menu button{display:block;width:100%;text-align:start;border:0;background:none;padding:9px 10px;border-radius:9px;cursor:pointer;font-size:13.5px}.menu button:hover{background:var(--fx-soft)}",
    ".notice{padding:10px 16px;font-size:12px;color:var(--fx-muted);background:var(--fx-surface);border-bottom:1px solid var(--fx-border)}.notice a{color:var(--fx-blue-ink)}",
    ".banner{margin:10px 14px 0;padding:8px 12px;border-radius:12px;font-size:12.5px;background:var(--fx-soft);border:1px solid rgba(0,119,182,.2)}",
    ".log{flex:1;overflow-y:auto;list-style:none;margin:0;padding:14px;display:flex;flex-direction:column;gap:10px;overscroll-behavior:contain}",
    ".msg{display:flex;flex-direction:column;max-width:86%}.msg.you{align-self:flex-end;align-items:flex-end}.msg.assistant,.msg.team{align-self:flex-start}.msg.system{align-self:center;max-width:94%}",
    ".bubble{padding:9px 13px;border-radius:16px;white-space:pre-wrap;word-wrap:break-word;overflow-wrap:anywhere}",
    ".you .bubble{background:var(--fx-navy);color:#fff;border-end-end-radius:5px}:host([data-theme=dark]) .you .bubble{background:var(--fx-blue)}",
    ".assistant .bubble{background:var(--fx-surface);border:1px solid var(--fx-border);border-end-start-radius:5px}",
    ".team .bubble{background:var(--fx-soft);border:1px solid rgba(0,119,182,.25);border-end-start-radius:5px}",
    ".system .bubble{background:transparent;border:1px dashed var(--fx-border);color:var(--fx-muted);font-size:12.5px;text-align:center}",
    ".bubble a{color:inherit;text-decoration:underline;text-underline-offset:2px}.assistant .bubble a,.team .bubble a{color:var(--fx-blue-ink)}",
    ".who{font-size:11px;color:var(--fx-muted);margin:2px 6px 0}.pending .bubble{opacity:.65}.failed .bubble{outline:1px solid var(--fx-danger)}",
    ".typing{align-self:flex-start;margin:0 14px 8px;padding:10px 14px;background:var(--fx-surface);border:1px solid var(--fx-border);border-radius:16px;display:flex;gap:4px}",
    ".typing span{width:6px;height:6px;border-radius:9px;background:var(--fx-muted);animation:fxb 1.2s infinite ease-in-out}.typing span:nth-child(2){animation-delay:.15s}.typing span:nth-child(3){animation-delay:.3s}",
    "@keyframes fxb{0%,80%,100%{opacity:.25;transform:translateY(0)}40%{opacity:1;transform:translateY(-3px)}}",
    "@media (prefers-reduced-motion:reduce){.typing span{animation:none}.launcher{transition:none}}",
    ".error{margin:0 14px 8px;font-size:12.5px;color:var(--fx-danger)}",
    ".composer{display:flex;align-items:flex-end;gap:8px;padding:10px 12px 12px;border-top:1px solid var(--fx-border);background:var(--fx-surface)}",
    "textarea{flex:1;resize:none;max-height:120px;min-height:42px;padding:10px 12px;border:1px solid var(--fx-border);border-radius:14px;background:var(--fx-bg);outline:none}textarea:focus{border-color:var(--fx-blue);box-shadow:0 0 0 3px rgba(0,119,182,.15)}",
    ".send{width:42px;height:42px;flex:none;border-radius:999px;border:0;background:var(--fx-navy);color:#fff;display:grid;place-items:center;cursor:pointer}.send:disabled{opacity:.45;cursor:default}.send svg{width:18px;height:18px;color:var(--fx-cyan-l)}",
    ":host([data-theme=dark]) .send{background:var(--fx-blue)}",
    ".panel[dir=rtl] .send svg{transform:scaleX(-1)}",
    ".hp{position:absolute!important;left:-9999px!important;width:1px;height:1px;opacity:0}",
    ".sheet{padding:14px 16px 16px;border-top:1px solid var(--fx-border);background:var(--fx-surface);display:grid;gap:9px}.sheet h3{margin:0;font-size:14.5px}.sheet p{margin:0;font-size:12.5px;color:var(--fx-muted)}",
    ".sheet input,.sheet textarea{width:100%;padding:9px 11px;border:1px solid var(--fx-border);border-radius:11px;background:var(--fx-bg);outline:none;min-height:0}.sheet textarea{min-height:64px}",
    ".row{display:flex;gap:8px;justify-content:flex-end}.btn{border:1px solid var(--fx-navy);background:var(--fx-navy);color:#fff;border-radius:999px;padding:8px 16px;cursor:pointer;font-weight:600;font-size:13px}.btn.ghost{background:transparent;color:var(--fx-text);border-color:var(--fx-border)}.btn:disabled{opacity:.5}",
    ".stars{display:flex;gap:4px;justify-content:center}.stars button{border:0;background:none;font-size:26px;line-height:1;cursor:pointer;color:var(--fx-border);padding:2px}.stars button.on{color:#f5b301}",
    "@media (max-width:640px){:host([data-mode=float]) .panel{inset:0;width:100%;max-width:none;height:100%;border-radius:0;border:0}:host([data-mode=float][data-open=true]) .launcher{display:none}}"
  ].join("");

  var ICON = {
    chat: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M21 12a8 8 0 0 1-11.6 7.1L4 20.5l1.4-4.7A8 8 0 1 1 21 12Z"/><path d="M8.5 11.5h.01M12 11.5h.01M15.5 11.5h.01"/></svg>',
    close: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18"/></svg>',
    more: '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><circle cx="5" cy="12" r="1.8"/><circle cx="12" cy="12" r="1.8"/><circle cx="19" cy="12" r="1.8"/></svg>',
    send: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 12h13M13 6l6 6-6 6"/></svg>'
  };

  function el(tag, attrs, children) {
    var node = document.createElement(tag);
    if (attrs) for (var k in attrs) {
      if (k === "text") node.textContent = attrs[k];
      else if (k === "html") node.innerHTML = attrs[k]; // only used with the static ICON strings above
      else if (attrs[k] !== null && attrs[k] !== undefined) node.setAttribute(k, attrs[k]);
    }
    (children || []).forEach(function (c) { if (c) node.appendChild(c); });
    return node;
  }

  var style = el("style", { text: css });
  var launcher = el("button", { class: "launcher", type: "button", "aria-label": t.launcher, "aria-expanded": "false", html: ICON.chat + '<span class="dot"></span>' });
  var word = el("div", { class: "word" });
  word.appendChild(document.createTextNode("Finu"));
  word.appendChild(el("b", { text: "T" }));
  word.appendChild(document.createTextNode("ex"));
  var subtitle = el("small");
  subtitle.appendChild(el("span", { class: "live" }));
  subtitle.appendChild(document.createTextNode(t.subtitle));
  var menuBtn = el("button", { class: "icon", type: "button", "aria-label": t.menu, "aria-haspopup": "true", "aria-expanded": "false", html: ICON.more });
  var closeBtn = el("button", { class: "icon", type: "button", "aria-label": t.close, html: ICON.close });
  var header = el("header", null, [el("div", { class: "brand" }, [word, subtitle]), menuBtn, MODE === "float" ? closeBtn : null]);

  var mHuman = el("button", { type: "button", text: t.human });
  var mRate = el("button", { type: "button", text: t.rate });
  var mNew = el("button", { type: "button", text: t.newChat });
  var menu = el("div", { class: "menu", role: "menu", hidden: "" }, [mHuman, mRate, mNew]);

  var privacyLink = el("a", { href: PRIVACY, target: "_blank", rel: "noopener noreferrer", text: t.privacy });
  var notice = el("div", { class: "notice" }, [document.createTextNode(t.disclosure + " "), privacyLink]);
  var banner = el("div", { class: "banner", role: "status", hidden: "" });
  var log = el("ol", { class: "log", "aria-live": "polite", "aria-label": t.title });
  var typing = el("div", { class: "typing", role: "status", "aria-label": t.typing, hidden: "" }, [el("span"), el("span"), el("span")]);
  var errorBox = el("div", { class: "error", role: "alert", hidden: "" });

  var input = el("textarea", { rows: "1", maxlength: "1000", placeholder: t.placeholder, "aria-label": t.placeholder, dir: "auto" });
  var hp = el("input", { class: "hp", type: "text", name: "website", tabindex: "-1", autocomplete: "off", "aria-hidden": "true" });
  var sendBtn = el("button", { class: "send", type: "submit", "aria-label": t.send, html: ICON.send });
  var composer = el("form", { class: "composer" }, [input, hp, sendBtn]);

  var hName = el("input", { type: "text", maxlength: "80", placeholder: t.name, "aria-label": t.name, autocomplete: "name" });
  var hEmail = el("input", { type: "email", maxlength: "200", placeholder: t.email, "aria-label": t.email, autocomplete: "email" });
  var hNote = el("textarea", { maxlength: "1000", placeholder: t.note, "aria-label": t.note, dir: "auto" });
  var hCancel = el("button", { class: "btn ghost", type: "button", text: t.cancel });
  var hSubmit = el("button", { class: "btn", type: "submit", text: t.submit });
  var humanForm = el("form", { class: "sheet", hidden: "" }, [el("h3", { text: t.humanTitle }), el("p", { text: t.humanIntro }), hName, hEmail, hNote, el("div", { class: "row" }, [hCancel, hSubmit])]);

  var starBox = el("div", { class: "stars", role: "radiogroup", "aria-label": t.rate });
  var stars = [1, 2, 3, 4, 5].map(function (n) {
    var b = el("button", { type: "button", role: "radio", "aria-checked": "false", "aria-label": n + " " + t.stars, text: "★" });
    b.addEventListener("click", function () { setStars(n); });
    starBox.appendChild(b);
    return b;
  });
  var rComment = el("textarea", { maxlength: "500", placeholder: t.comment, "aria-label": t.comment, dir: "auto" });
  var rCancel = el("button", { class: "btn ghost", type: "button", text: t.cancel });
  var rSubmit = el("button", { class: "btn", type: "submit", text: t.rateSubmit, disabled: "" });
  var rateForm = el("form", { class: "sheet", hidden: "" }, [el("h3", { text: t.rate }), starBox, rComment, el("div", { class: "row" }, [rCancel, rSubmit])]);

  var panel = el("section", { class: "panel", role: MODE === "float" ? "dialog" : "region", "aria-label": t.title, dir: RTL ? "rtl" : "ltr", hidden: MODE === "float" ? "" : null },
    [header, menu, notice, banner, log, typing, errorBox, composer, humanForm, rateForm]);

  root.appendChild(style);
  if (MODE === "float") root.appendChild(launcher);
  root.appendChild(panel);

  // ── theme follows the host page (finutex.com toggles a .dark class) ─────
  function syncTheme() {
    var dark = document.documentElement.classList.contains("dark");
    host.setAttribute("data-theme", dark ? "dark" : "light");
  }
  syncTheme();
  if (window.MutationObserver) new MutationObserver(syncTheme).observe(document.documentElement, { attributes: true, attributeFilter: ["class"] });

  // ── rendering ───────────────────────────────────────────────────────────
  var seen = {};
  var lastAt = null;
  var URL_RE = /(https?:\/\/[^\s<>"')]+[^\s<>"').,!?؟،])/g;

  function fillText(node, text) {
    // Links are built as elements (never innerHTML) and only for http(s) URLs.
    var parts = String(text).split(URL_RE);
    parts.forEach(function (part, i) {
      if (i % 2 === 1) node.appendChild(el("a", { href: part, target: "_blank", rel: "noopener noreferrer nofollow", text: part }));
      else if (part) node.appendChild(document.createTextNode(part));
    });
  }

  function addMessage(m, opts) {
    if (m.id && seen[m.id]) return seen[m.id];
    var who = m.from === "team" ? t.team : m.from === "assistant" ? t.ai : null;
    var bubble = el("div", { class: "bubble", dir: "auto" });
    fillText(bubble, m.text);
    var li = el("li", { class: "msg " + m.from + (opts && opts.pending ? " pending" : "") }, [bubble, who ? el("div", { class: "who", text: who }) : null]);
    log.appendChild(li);
    if (m.id) seen[m.id] = li;
    if (m.at && (!lastAt || m.at > lastAt)) lastAt = m.at;
    log.scrollTop = log.scrollHeight;
    return li;
  }

  function merge(messages) {
    (messages || []).forEach(function (m) { addMessage(m); });
  }

  function setState(state) {
    if (!state) { banner.hidden = true; return; }
    if (state.humanActive) { banner.textContent = t.humanActive; banner.hidden = false; }
    else if (state.needsHuman) { banner.textContent = t.needsHuman; banner.hidden = false; }
    else banner.hidden = true;
  }

  function showError(text) {
    errorBox.textContent = text || "";
    errorBox.hidden = !text;
  }

  function errorText(err) {
    if (err && err.status === 429) return t.rateLimited;
    if (err && err.status === 503) return t.offline;
    return t.error;
  }

  // ── session ─────────────────────────────────────────────────────────────
  var started = false;
  var hasConversation = false;
  function start() {
    if (started) return Promise.resolve();
    started = true;
    var stored = load();
    return api("/api/chat/session", { method: "POST", body: { token: stored.token || null }, auth: false })
      .then(function (res) {
        save({ token: res.token });
        log.textContent = "";
        seen = {};
        addMessage({ id: "greeting", from: "assistant", text: t.greeting });
        merge(res.messages);
        hasConversation = (res.messages || []).length > 0;
        setState(res.state);
        schedulePoll();
      })
      .catch(function (err) { started = false; showError(errorText(err)); });
  }

  function resetSession() {
    save({});
    started = false;
    hasConversation = false;
    lastAt = null;
    banner.hidden = true;
    return start();
  }

  // ── sending ─────────────────────────────────────────────────────────────
  var busy = false;
  function send(text, retried) {
    busy = true;
    sendBtn.disabled = true;
    showError("");
    var clientId = uuid();
    var pendingLi = retried ? null : addMessage({ from: "you", text: text }, { pending: true });
    typing.hidden = false;
    log.scrollTop = log.scrollHeight;
    return api("/api/chat/messages", { method: "POST", body: { text: text, clientId: clientId, hp: hp.value } })
      .then(function (res) {
        if (pendingLi && pendingLi.parentNode) pendingLi.parentNode.removeChild(pendingLi);
        merge(res.messages);
        setState(res.state);
        hasConversation = true;
        lastActivity = Date.now();
        schedulePoll();
      })
      .catch(function (err) {
        if (err.status === 401 && !retried) {
          if (pendingLi && pendingLi.parentNode) pendingLi.parentNode.removeChild(pendingLi);
          return resetSession().then(function () { addMessage({ from: "you", text: text }, { pending: true }); return send(text, true); });
        }
        if (pendingLi) pendingLi.className += " failed";
        showError(errorText(err));
      })
      .then(function () {
        busy = false;
        typing.hidden = true;
        sendBtn.disabled = !input.value.trim();
      });
  }

  composer.addEventListener("submit", function (e) {
    e.preventDefault();
    var text = input.value.trim();
    if (!text || busy) return;
    input.value = "";
    autosize();
    start().then(function () { return send(text); });
  });
  input.addEventListener("keydown", function (e) {
    if (e.key === "Enter" && !e.shiftKey && !e.isComposing) {
      e.preventDefault();
      if (composer.requestSubmit) composer.requestSubmit();
      else composer.dispatchEvent(new Event("submit", { cancelable: true }));
    }
  });
  function autosize() {
    input.style.height = "auto";
    input.style.height = Math.min(input.scrollHeight, 120) + "px";
    sendBtn.disabled = busy || !input.value.trim();
  }
  input.addEventListener("input", autosize);
  sendBtn.disabled = true;

  // ── polling for team replies (only while open and visible) ──────────────
  var pollTimer = null;
  var lastActivity = Date.now();
  function schedulePoll() {
    clearTimeout(pollTimer);
    if (!hasConversation || !isOpen()) return;
    var idle = Date.now() - lastActivity > 120000;
    pollTimer = setTimeout(poll, idle ? 15000 : 4000);
  }
  function poll() {
    if (!isOpen() || document.visibilityState !== "visible" || busy) return schedulePoll();
    api("/api/chat/messages" + (lastAt ? "?after=" + encodeURIComponent(lastAt) : ""))
      .then(function (res) {
        var before = Object.keys(seen).length;
        merge(res.messages);
        if (Object.keys(seen).length > before) lastActivity = Date.now();
        setState(res.state);
      })
      .catch(function () { /* keep quiet; next poll retries */ })
      .then(schedulePoll);
  }
  document.addEventListener("visibilitychange", function () { if (document.visibilityState === "visible") schedulePoll(); });

  // ── open / close ─────────────────────────────────────────────────────────
  function isOpen() { return MODE === "page" || !panel.hidden; }
  function open() {
    panel.hidden = false;
    host.setAttribute("data-open", "true");
    launcher.setAttribute("aria-expanded", "true");
    start().then(function () { input.focus(); schedulePoll(); });
  }
  function close() {
    if (MODE === "page") return;
    panel.hidden = true;
    menu.hidden = true;
    host.setAttribute("data-open", "false");
    launcher.setAttribute("aria-expanded", "false");
    launcher.focus();
  }
  launcher.addEventListener("click", function () { if (panel.hidden) open(); else close(); });
  closeBtn.addEventListener("click", close);
  panel.addEventListener("keydown", function (e) {
    if (e.key === "Escape") { if (!menu.hidden) { menu.hidden = true; menuBtn.focus(); } else close(); }
  });

  // ── menu, human request, rating ─────────────────────────────────────────
  menuBtn.addEventListener("click", function () {
    menu.hidden = !menu.hidden;
    menuBtn.setAttribute("aria-expanded", String(!menu.hidden));
  });
  function sheet(which) {
    menu.hidden = true;
    humanForm.hidden = which !== "human";
    rateForm.hidden = which !== "rate";
    composer.hidden = which !== null;
    if (which === "human") hName.focus();
    if (which === "rate") stars[0].focus();
    if (which === null) input.focus();
  }
  mHuman.addEventListener("click", function () { start().then(function () { sheet("human"); }); });
  mRate.addEventListener("click", function () { start().then(function () { sheet("rate"); }); });
  mNew.addEventListener("click", function () { menu.hidden = true; resetSession(); });
  hCancel.addEventListener("click", function () { sheet(null); });
  rCancel.addEventListener("click", function () { sheet(null); });

  humanForm.addEventListener("submit", function (e) {
    e.preventDefault();
    var email = hEmail.value.trim();
    if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) { showError(t.badEmail); return; }
    hSubmit.disabled = true;
    showError("");
    api("/api/chat/human", { method: "POST", body: { name: hName.value.trim(), email: email, note: hNote.value.trim(), lang: LANG, hp: hp.value } })
      .then(function (res) {
        if (hNote.value.trim()) addMessage({ from: "you", text: hNote.value.trim() });
        merge(res.messages);
        setState(res.state);
        hasConversation = true;
        hNote.value = "";
        sheet(null);
        lastActivity = Date.now();
        schedulePoll();
      })
      .catch(function (err) { showError(errorText(err)); })
      .then(function () { hSubmit.disabled = false; });
  });

  var rating = 0;
  function setStars(n) {
    rating = n;
    stars.forEach(function (b, i) { b.className = i < n ? "on" : ""; b.setAttribute("aria-checked", String(i === n - 1)); });
    rSubmit.disabled = false;
  }
  rateForm.addEventListener("submit", function (e) {
    e.preventDefault();
    if (!rating) return;
    rSubmit.disabled = true;
    api("/api/chat/rating", { method: "POST", body: { rating: rating, comment: rComment.value.trim() } })
      .then(function () { sheet(null); addMessage({ id: "rated-" + Date.now(), from: "system", text: t.rateThanks }); })
      .catch(function (err) { showError(err.status === 404 ? t.error : errorText(err)); rSubmit.disabled = false; });
  });

  // ── boot: only show the widget when the chat channel is switched on ─────
  function mount() {
    host.hidden = true;
    document.body.appendChild(host);
    api("/api/chat/config", { auth: false })
      .then(function (res) {
        ready(!!res.enabled);
        if (!res.enabled) return;
        host.hidden = false;
        if (MODE === "page" || data.open === "true") open();
      })
      .catch(function () { ready(false); /* stay hidden: the website is unaffected */ });
  }
  // Lets the host page show or hide its own "Live chat" buttons (window event "finutex-chat:ready").
  function ready(enabled) {
    window.FinutexChat.enabled = enabled;
    try { window.dispatchEvent(new CustomEvent("finutex-chat:ready", { detail: { enabled: enabled } })); } catch { /* old browsers */ }
  }
  window.FinutexChat = { open: open, close: close, enabled: undefined };
  if (document.body) mount();
  else document.addEventListener("DOMContentLoaded", mount);
})();
