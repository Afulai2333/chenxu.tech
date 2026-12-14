import { Ambience } from "./audio.js";
import { initReelCanvas } from "./reel.js";
import { initEyeCanvas, initHeroCanvas, initScareCanvas } from "./visuals.js";

const body = document.body;
const root = document.documentElement;
const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
const audio = new Ambience();
const pointer = {
    x: window.innerWidth / 2,
    y: window.innerHeight / 2
};

const select = (selector, parent = document) => parent.querySelector(selector);
const selectAll = (selector, parent = document) => Array.from(parent.querySelectorAll(selector));
const clamp = (value, min, max) => Math.min(max, Math.max(min, value));

const heroCanvas = select("#heroCanvas");
const eyeCanvas = select("#eyeCanvas");
const reelCanvas = select("#reelCanvas");
const finale = select("[data-finale]");
const seam = select("[data-seam]");
const echo = select(".echo");
const breach = select(".breach");
const platform = select(".platform");
const timeline = select(".timeline");
const header = select("[data-header]");
const orderFill = select(".order-rail-fill");
const orderValue = select("[data-order-value]");
const progressFill = select("[data-page-progress]");
const soundToggles = selectAll("[data-sound-toggle]");
const soundLabels = selectAll("[data-sound-label]");
const SOUND_STORAGE_KEY = "chenxu-sound-enabled-v1";
const menuToggle = select("[data-menu-toggle]");
const mobileNav = select("[data-mobile-nav]");
const showreel = select("[data-showreel-panel]");
const showreelClose = select("[data-showreel-close]");
const reelProgress = select(".reel-progress span");
const reelCurrent = select("[data-reel-current]");
const reelCaption = select("[data-reel-caption]");
const reelReplay = select("[data-reel-replay]");
const contactForm = select("[data-contact-form]");
const jumpscare = select("[data-jumpscare]");
const scareCanvas = select("#scareCanvas");
const departure = select("[data-departure]");
const finaleDone = select("[data-finale-done]");
const finaleActions = select("[data-finale-actions]");
const leaveButton = select("[data-leave]");
const restartButton = select("[data-restart]");
const lockToast = select("[data-scroll-lock-toast]");
const scareAudio = select("[data-scare-audio]");
const hero = select(".hero");
const startTime = Date.now();

if ("scrollRestoration" in history) {
    history.scrollRestoration = "manual";
}

let stage = -1;
let scrollMaxDepth = 0;
let scrollTicking = false;
let showreelInstance = null;
let activeChapter = -1;
let lastScrollStage = -1;
let descentLocked = false;
let descentFloor = 0;
let lockToastTimer = 0;
let autoFinaleStarted = false;
let autoFinaleActive = false;
let autoFinaleFrame = 0;
let scareInstance = null;
let scareSequenceStarted = false;
let soundPreference = false;

try {
    soundPreference = localStorage.getItem(SOUND_STORAGE_KEY) === "on";
} catch (error) {
    soundPreference = false;
}

initCursor();
initDisclaimer();
initIntro();
initNavigation();
initReveals();
initHeroCanvas(heroCanvas, pointer);
initDateTime();
initTimeline();
initForm();
initShowreel();
initFinale();
initAudio();
initScroll();
initStatusCycle();

function initDisclaimer() {
    const modal = select("[data-disclaimer]");
    if (!modal) {
        return;
    }

    const html = document.documentElement;
    const acceptButton = select("[data-disclaimer-accept]", modal);
    const reopenButton = select("[data-disclaimer-open]");

    const trapFocus = (event) => {
        if (event.key !== "Tab") {
            return;
        }
        const focusable = selectAll("button, a[href], input, select, textarea, [tabindex]:not([tabindex='-1'])", modal)
            .filter((element) => !element.disabled && element.offsetParent !== null);
        if (!focusable.length) {
            event.preventDefault();
            return;
        }
        const first = focusable[0];
        const last = focusable[focusable.length - 1];
        if (event.shiftKey && document.activeElement === first) {
            event.preventDefault();
            last.focus();
        } else if (!event.shiftKey && document.activeElement === last) {
            event.preventDefault();
            first.focus();
        }
    };

    const open = () => {
        html.classList.add("notice-open");
        modal.setAttribute("aria-hidden", "false");
        window.setTimeout(() => acceptButton?.focus(), 120);
        document.addEventListener("keydown", trapFocus);
    };

    const close = () => {
        try {
            localStorage.setItem("chenxu-content-notice-v1", "accepted");
        } catch (error) {
            // Storage may be unavailable in strict privacy modes.
        }
        html.classList.remove("notice-open");
        modal.setAttribute("aria-hidden", "true");
        document.removeEventListener("keydown", trapFocus);
    };

    if (html.classList.contains("notice-open")) {
        modal.setAttribute("aria-hidden", "false");
        window.setTimeout(() => acceptButton?.focus(), 120);
        document.addEventListener("keydown", trapFocus);
    } else {
        modal.setAttribute("aria-hidden", "true");
    }

    acceptButton?.addEventListener("click", close);
    reopenButton?.addEventListener("click", open);
}

function initCursor() {
    const cursor = select(".cursor");
    if (!cursor || !window.matchMedia("(pointer: fine)").matches) {
        return;
    }

    let cursorX = pointer.x;
    let cursorY = pointer.y;
    let targetX = pointer.x;
    let targetY = pointer.y;
    let idleTimer = 0;

    window.addEventListener("pointermove", (event) => {
        pointer.x = event.clientX;
        pointer.y = event.clientY;
        targetX = event.clientX;
        targetY = event.clientY;
        cursor.classList.add("is-active");
        window.clearTimeout(idleTimer);
        idleTimer = window.setTimeout(() => {
            cursor.classList.remove("is-active");
        }, 450);
    }, { passive: true });

    document.addEventListener("pointerover", (event) => {
        const interactive = event.target.closest("a, button, input, textarea, select, .bento-card, .quote-card");
        cursor.classList.toggle("is-link", Boolean(interactive));
        const isTyping = event.target.closest("input, textarea, select");
        cursor.classList.toggle("is-hidden", Boolean(isTyping));
        if (stage >= 5) {
            cursor.classList.add("is-eye");
        }
    });

    const render = () => {
        cursorX += (targetX - cursorX) * 0.18;
        cursorY += (targetY - cursorY) * 0.18;
        cursor.style.transform = `translate3d(${cursorX}px, ${cursorY}px, 0)`;
        requestAnimationFrame(render);
    };
    requestAnimationFrame(render);
}

function initIntro() {
    const ready = () => {
        window.setTimeout(() => {
            body.classList.add("is-ready");
        }, reducedMotion ? 0 : 120);
    };
    if (document.fonts?.ready) {
        document.fonts.ready.then(ready).catch(ready);
    } else {
        window.addEventListener("load", ready, { once: true });
    }
}

function initNavigation() {
    const toggleMenu = (force) => {
        const next = typeof force === "boolean" ? force : !body.classList.contains("is-menu-open");
        body.classList.toggle("is-menu-open", next);
        mobileNav?.classList.toggle("is-open", next);
        mobileNav?.setAttribute("aria-hidden", String(!next));
        menuToggle?.setAttribute("aria-expanded", String(next));
        menuToggle?.setAttribute("aria-label", next ? "关闭菜单" : "打开菜单");
    };

    menuToggle?.addEventListener("click", () => toggleMenu());
    selectAll("a", mobileNav).forEach((link) => {
        link.addEventListener("click", () => toggleMenu(false));
    });

    window.addEventListener("keydown", (event) => {
        if (event.key === "Escape") {
            toggleMenu(false);
            closeShowreel();
        }
    });

    window.addEventListener("scroll", () => {
        header?.classList.toggle("is-scrolled", window.scrollY > 12);
    }, { passive: true });
}

function initReveals() {
    const revealElements = selectAll("[data-reveal]");
    if (!("IntersectionObserver" in window)) {
        revealElements.forEach((element) => element.classList.add("is-visible"));
        select(".dashboard")?.classList.add("is-visible");
        return;
    }

    const observer = new IntersectionObserver((entries) => {
        entries.forEach((entry) => {
            if (!entry.isIntersecting) {
                return;
            }
            entry.target.classList.add("is-visible");
            if (entry.target.matches(".dashboard")) {
                entry.target.classList.add("is-visible");
            }
            observer.unobserve(entry.target);
        });
    }, {
        threshold: 0.12,
        rootMargin: "0px 0px -7% 0px"
    });

    revealElements.forEach((element) => observer.observe(element));
    const dashboard = select(".dashboard");
    if (dashboard) {
        observer.observe(dashboard);
    }

    const extraPrinciple = select(".principle-extra");
    const principlesList = select(".principles-list");
    if (extraPrinciple && principlesList) {
        const extraObserver = new IntersectionObserver((entries) => {
            if (entries[0]?.isIntersecting) {
                extraPrinciple.classList.add("is-visible");
                extraObserver.unobserve(principlesList);
            }
        }, { threshold: 0.4 });
        extraObserver.observe(principlesList);
    }
}

function initDateTime() {
    const now = new Date();
    const dateLabel = `${now.getFullYear()}.${String(now.getMonth() + 1).padStart(2, "0")}.${String(now.getDate()).padStart(2, "0")}`;
    selectAll("[data-today], [data-today-short]").forEach((element) => {
        element.textContent = dateLabel;
    });
    const visitorId = select("[data-visitor-id]");
    if (visitorId) {
        visitorId.textContent = "047";
    }
}

function initTimeline() {
    if (!timeline) {
        return;
    }
    const line = select(".timeline-line span", timeline);
    window.addEventListener("scroll", () => {
        const rect = timeline.getBoundingClientRect();
        const viewport = window.innerHeight;
        const progress = clamp((viewport * 0.72 - rect.top) / Math.max(rect.height, 1), 0, 1);
        line?.style.setProperty("--timeline-fill", `${(progress * 100).toFixed(2)}%`);
    }, { passive: true });
}

function initStatusCycle() {
    const states = ["所有系统正常", "所有系统正常", "所有系统正常", "同步延迟0.4秒"];
    const strangeStates = ["已登记：1名访客", "所有系统正常", "你正在被记录", "所有系统正常"];
    let index = 0;

    window.setInterval(() => {
        index += 1;
        const systemState = select("[data-system-state]");
        if (!systemState) {
            return;
        }
        if (stage >= 3) {
            systemState.textContent = strangeStates[index % strangeStates.length];
        } else {
            systemState.textContent = states[index % states.length];
        }
    }, 4200);

    const liveCount = select("[data-live-count]");
    const onlineCount = select("[data-online-count]");
    window.setInterval(() => {
        if (!liveCount) {
            return;
        }
        if (stage >= 4) {
            liveCount.textContent = "1";
            if (onlineCount) {
                onlineCount.textContent = "47";
            }
            return;
        }
        if (stage >= 3) {
            liveCount.textContent = "47";
            if (onlineCount) {
                onlineCount.textContent = "47";
            }
            return;
        }
        const value = 1247 + Math.round(Math.sin(Date.now() * 0.0007) * 3);
        liveCount.textContent = value.toLocaleString("en-US");
        if (onlineCount) {
            onlineCount.textContent = value.toLocaleString("en-US");
        }
    }, 1900);

    const clock = select("[data-dashboard-clock]");
    window.setInterval(() => {
        if (!clock) {
            return;
        }
        if (stage >= 3) {
            clock.textContent = "03:47:00";
            return;
        }
        const now = new Date();
        clock.textContent = [now.getHours(), now.getMinutes(), now.getSeconds()]
            .map((value) => String(value).padStart(2, "0"))
            .join(":");
    }, 1000);

    const dwell = select("[data-dwell]");
    const depth = select("[data-depth]");
    window.setInterval(() => {
        if (dwell) {
            const elapsed = Math.floor((Date.now() - startTime) / 1000);
            const hours = Math.floor(elapsed / 3600);
            const minutes = Math.floor((elapsed % 3600) / 60);
            const seconds = elapsed % 60;
            dwell.textContent = hours > 0
                ? `${String(hours).padStart(2, "0")}:${String(minutes).padStart(2, "0")}:${String(seconds).padStart(2, "0")}`
                : `${String(minutes).padStart(2, "0")}:${String(seconds).padStart(2, "0")}`;
        }
        if (depth) {
            const scrollable = Math.max(root.scrollHeight - window.innerHeight, 1);
            scrollMaxDepth = Math.max(scrollMaxDepth, window.scrollY / scrollable);
            depth.textContent = `${(scrollMaxDepth * 100).toFixed(2)}%`;
        }
    }, 1000);
}

function initForm() {
    if (!contactForm) {
        return;
    }

    const nameInput = select('input[name="name"]', contactForm);
    const updateVisitorName = (name) => {
        const finalName = name.trim() || "访客";
        selectAll("[data-visitor-name]").forEach((element) => {
            element.textContent = finalName;
        });
    };

    nameInput?.addEventListener("input", () => {
        updateVisitorName(nameInput.value);
    });

    contactForm.addEventListener("submit", (event) => {
        event.preventDefault();
        const formData = new FormData(contactForm);
        updateVisitorName(String(formData.get("name") || ""));
        contactForm.classList.add("is-submitted");
        if (audio.enabled) {
            audio.hit();
        }
    });
}

function initShowreel() {
    const openButton = select("[data-showreel]");
    openButton?.addEventListener("click", openShowreel);
    showreelClose?.addEventListener("click", closeShowreel);
    showreel?.addEventListener("click", (event) => {
        if (event.target === showreel || event.target.classList.contains("showreel-backdrop")) {
            closeShowreel();
        }
    });
    reelReplay?.addEventListener("click", () => {
        reelReplay.classList.remove("is-visible");
        replayReset();
        showreelInstance?.start();
    });

    const replayReset = () => {
        if (reelProgress) {
            reelProgress.style.width = "0%";
        }
        if (reelCurrent) {
            reelCurrent.textContent = "00:00";
        }
        if (reelCaption) {
            reelCaption.textContent = "让复杂，重新有序。";
        }
    };

    const formatTime = (seconds) => {
        const whole = Math.max(0, Math.floor(seconds));
        return `${String(Math.floor(whole / 60)).padStart(2, "0")}:${String(whole % 60).padStart(2, "0")}`;
    };

    function openShowreel() {
        if (!showreel) {
            return;
        }
        showreel.classList.add("is-open");
        showreel.setAttribute("aria-hidden", "false");
        body.classList.add("is-showreel-open");
        replayReset();
        reelReplay?.classList.remove("is-visible");
        if (!showreelInstance) {
            showreelInstance = initReelCanvas(reelCanvas, (state) => {
                if (reelProgress) {
                    reelProgress.style.width = `${state.progress * 100}%`;
                }
                if (reelCurrent) {
                    const time = formatTime(state.elapsed);
                    if (reelCurrent.textContent !== time) {
                        reelCurrent.textContent = time;
                    }
                }
                if (reelCaption && reelCaption.textContent !== state.caption) {
                    reelCaption.textContent = state.caption;
                }
                if (reelReplay) {
                    reelReplay.classList.toggle("is-visible", state.ended);
                }
            });
        }
        showreelInstance?.start();
    }
}

function closeShowreel() {
    if (!showreel?.classList.contains("is-open")) {
        return;
    }
    showreel.classList.remove("is-open");
    showreel.setAttribute("aria-hidden", "true");
    body.classList.remove("is-showreel-open");
    showreelInstance?.stop();
}

function initAudio() {
    if (!soundToggles.length) {
        return;
    }

    const syncSoundUi = (active) => {
        soundToggles.forEach((button) => {
            button.setAttribute("aria-pressed", String(active));
            button.setAttribute("aria-label", active ? "关闭声音" : "开启声音");
        });
        soundLabels.forEach((label) => {
            label.textContent = active ? "声音：开" : "声音：关";
        });
    };

    const persistSound = (active) => {
        soundPreference = active;
        syncSoundUi(active);
        try {
            localStorage.setItem(SOUND_STORAGE_KEY, active ? "on" : "off");
        } catch (error) {
            // Storage may be unavailable in strict privacy modes.
        }
    };

    const startPreferredAudio = () => {
        if (!soundPreference || audio.enabled) {
            return;
        }
        audio.start().then((started) => {
            if (started) {
                audio.setStage(stage >= 0 ? stage : 0);
            }
        });
    };

    const armFirstGesture = () => {
        const handleFirstGesture = (event) => {
            if (event.target.closest?.("[data-sound-toggle]")) {
                return;
            }
            if (soundPreference && !audio.enabled) {
                startPreferredAudio();
            }
            document.removeEventListener("pointerdown", handleFirstGesture, true);
            document.removeEventListener("keydown", handleFirstGesture, true);
        };
        document.addEventListener("pointerdown", handleFirstGesture, true);
        document.addEventListener("keydown", handleFirstGesture, true);
    };

    syncSoundUi(soundPreference);

    soundToggles.forEach((button) => {
        button.addEventListener("click", async () => {
            const desired = !soundPreference;
            if (desired) {
                const started = await audio.start();
                persistSound(started);
                if (started) {
                    audio.setStage(stage >= 0 ? stage : 0);
                }
                return;
            }
            audio.stop();
            persistSound(false);
            if (scareAudio) {
                scareAudio.pause();
                scareAudio.currentTime = 0;
            }
        });
    });

    const acceptButton = select("[data-disclaimer-accept]");
    acceptButton?.addEventListener("click", () => {
        if (soundPreference) {
            startPreferredAudio();
        }
    });

    if (soundPreference && !document.documentElement.classList.contains("notice-open")) {
        armFirstGesture();
    }
}

function initFinale() {
    if (!eyeCanvas || !finale) {
        return;
    }

    initEyeCanvas(eyeCanvas, finale, () => pointer, (progress) => {
        const chapter = progress < 0.34 ? 0 : progress < 0.7 ? 1 : 2;
        if (chapter !== activeChapter) {
            activeChapter = chapter;
            selectAll(".finale-chapter").forEach((element) => {
                element.classList.toggle("is-active", Number(element.dataset.finaleChapter) === chapter);
            });
        }
        const progressLabel = select("[data-finale-progress]");
        if (progressLabel) {
            progressLabel.textContent = `${String(Math.round(progress * 100)).padStart(2, "0")}%`;
        }
        const shouldShowActions = progress > 0.82;
        finaleActions?.classList.toggle("is-visible", shouldShowActions);
        document.querySelector(".cursor")?.classList.toggle("is-eye", stage >= 5 || progress > 0.55);
    });

    scareInstance = initScareCanvas(scareCanvas);

    leaveButton?.addEventListener("click", () => {
        if (scareSequenceStarted) {
            return;
        }
        scareSequenceStarted = true;
        stopFinaleAutoScroll();
        const soundEnabled = soundPreference;
        if (soundEnabled) {
            audio.stop();
            audio.unlock();
        }
        if (scareAudio && soundEnabled) {
            scareAudio.pause();
            scareAudio.currentTime = 0;
            scareAudio.volume = 1;
            const playback = scareAudio.play();
            if (playback) {
                playback.catch(() => {});
            }
        }
        departure?.classList.add("is-active");
        departure?.setAttribute("aria-hidden", "false");
        body.classList.add("is-scaring");
        const departureStatus = select("[data-departure-status]");

        window.setTimeout(() => {
            if (departureStatus) {
                departureStatus.textContent = "审批人：辰序";
            }
        }, 620);

        window.setTimeout(() => {
            departure?.classList.remove("is-active");
            departure?.setAttribute("aria-hidden", "true");
            jumpscare?.classList.add("is-active");
            jumpscare?.setAttribute("aria-hidden", "false");
            body.classList.add("is-jumpscare");
            if (soundEnabled && (!scareAudio || scareAudio.paused || scareAudio.error)) {
                audio.scare();
            }
            scareInstance?.start();
        }, 1350);

        window.setTimeout(() => {
            jumpscare?.classList.remove("is-active");
            jumpscare?.setAttribute("aria-hidden", "true");
            body.classList.remove("is-jumpscare");
            body.classList.remove("is-scaring");
            scareInstance?.stop();
            finaleDone?.classList.add("is-active");
        }, 2520);
    });

    restartButton?.addEventListener("click", () => {
        finaleDone?.classList.remove("is-active");
        jumpscare?.classList.remove("is-active");
        activeChapter = -1;
        selectAll(".finale-chapter").forEach((element) => element.classList.remove("is-active"));
        window.location.reload();
    });
}

function computeStage() {
    if (!finale) {
        return 0;
    }
    const viewport = window.innerHeight;
    const scrollY = window.scrollY;
    const topOf = (element) => {
        if (!element) {
            return Number.POSITIVE_INFINITY;
        }
        return element.getBoundingClientRect().top + scrollY;
    };

    if (scrollY + viewport * 0.2 >= topOf(finale)) {
        return 6;
    }
    if (scrollY + viewport * 0.34 >= topOf(breach)) {
        return 5;
    }
    if (scrollY + viewport * 0.38 >= topOf(echo)) {
        return 4;
    }
    if (scrollY + viewport * 0.72 >= topOf(seam)) {
        return 3;
    }
    if (scrollY + viewport * 0.5 >= topOf(platform)) {
        return 2;
    }
    return 0;
}

function applyStage(nextStage) {
    if (nextStage === stage) {
        return;
    }
    stage = nextStage;
    body.dataset.stage = String(stage);
    body.classList.toggle("is-finale", stage === 6);
    audio.setStage(stage);
    updateDocumentState();
    if (stage === 6 && !autoFinaleStarted) {
        autoFinaleStarted = true;
        window.setTimeout(() => {
            if (stage === 6 && !autoFinaleActive && !finaleDone?.classList.contains("is-active") && !jumpscare?.classList.contains("is-active")) {
                startFinaleAutoScroll();
            } else {
                autoFinaleStarted = false;
            }
        }, reducedMotion ? 250 : 1100);
    }
}

function startFinaleAutoScroll() {
    if (!finale || autoFinaleActive) {
        return;
    }
    const rect = finale.getBoundingClientRect();
    const viewport = window.innerHeight;
    const travel = Math.max(rect.height - viewport, 1);
    const startProgress = clamp(-rect.top / travel, 0, 0.99);
    if (startProgress >= 0.985) {
        return;
    }

    autoFinaleActive = true;
    root.style.scrollBehavior = "auto";

    const startTop = rect.top + window.scrollY;
    const startedAt = performance.now();
    const duration = reducedMotion ? 5000 : Math.max(4500, 20000 * (1 - startProgress));
    const frames = [
        { at: 0, progress: startProgress },
        { at: 0.07, progress: Math.max(startProgress, 0.04) },
        { at: 0.34, progress: Math.max(startProgress, 0.33) },
        { at: 0.43, progress: Math.max(startProgress, 0.33) },
        { at: 0.71, progress: Math.max(startProgress, 0.69) },
        { at: 0.79, progress: Math.max(startProgress, 0.69) },
        { at: 1, progress: 0.997 }
    ];

    const step = (now) => {
        if (!autoFinaleActive) {
            return;
        }
        const elapsed = clamp((now - startedAt) / duration, 0, 1);
        let from = frames[0];
        let to = frames[frames.length - 1];
        for (let index = 1; index < frames.length; index += 1) {
            if (elapsed <= frames[index].at) {
                from = frames[index - 1];
                to = frames[index];
                break;
            }
        }
        const span = Math.max(to.at - from.at, 0.0001);
        const local = clamp((elapsed - from.at) / span, 0, 1);
        const eased = local * local * (3 - 2 * local);
        const progress = from.progress + (to.progress - from.progress) * eased;
        window.scrollTo(0, startTop + travel * Math.min(progress, 0.997));
        if (elapsed < 1) {
            autoFinaleFrame = requestAnimationFrame(step);
        } else {
            autoFinaleActive = false;
        }
    };
    autoFinaleFrame = requestAnimationFrame(step);
}

function stopFinaleAutoScroll() {
    if (!autoFinaleActive) {
        return;
    }
    autoFinaleActive = false;
    cancelAnimationFrame(autoFinaleFrame);
}

function updateDocumentState() {
    const titles = [
        "辰序科技CHENXU——让复杂，重新有序。",
        "辰序科技CHENXU——让复杂，重新有序。",
        "辰序科技/每一秒，都有人在辰序里工作。",
        "辰序科技已经看见你。",
        "不要继续向下。",
        "你回头了吗。",
        "第47位同事，欢迎入职。"
    ];
    document.title = titles[clamp(stage, 0, titles.length - 1)];

    const favicon = select('link[rel="icon"]');
    if (favicon) {
        const isWatchful = stage >= 4;
        const svg = isWatchful
            ? `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><rect width="64" height="64" fill="#050504"/><ellipse cx="32" cy="32" rx="26" ry="15" fill="#d8c8b4"/><circle cx="32" cy="32" r="9" fill="#9e240f"/><circle cx="32" cy="32" r="4" fill="#050504"/></svg>`
            : `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><rect width="64" height="64" fill="#121210"/><path d="M14 16h20c9 0 16 7 16 16s-7 16-16 16H14V16zm12 10v12h8a6 6 0 0 0 0-12h-8z" fill="#ff4f1f"/></svg>`;
        favicon.setAttribute("href", `data:image/svg+xml,${encodeURIComponent(svg)}`);
    }

    const navLabels = selectAll("[data-nav-label]");
    const navText = stage >= 3
        ? ["已观察", "正在观察", "被记录", "留下来"]
        : ["产品能力", "解决方案", "客户案例", "关于辰序"];
    navLabels.forEach((label, index) => {
        label.textContent = navText[index] || label.textContent;
    });

    const headerCta = select(".header-cta span");
    if (headerCta) {
        headerCta.textContent = stage >= 3 ? "不要离开" : "预约演示";
    }

    const employeeCount = select("[data-employee-count]");
    if (employeeCount) {
        employeeCount.textContent = stage >= 3 ? "47" : "46";
    }
    const echoEmployees = select("[data-echo-employees]");
    if (echoEmployees) {
        echoEmployees.textContent = stage >= 3 ? "47" : "46";
    }

    if (stage >= 5) {
        select(".cursor")?.classList.add("is-eye");
    } else {
        select(".cursor")?.classList.remove("is-eye");
    }
}

function updateScrollUI() {
    guardDescentScroll();
    const scrollY = window.scrollY;
    const scrollable = Math.max(root.scrollHeight - window.innerHeight, 1);
    const progress = clamp(scrollY / scrollable, 0, 1);
    const order = clamp(1 - progress, 0, 1);

    if (progressFill) {
        progressFill.style.transform = `scaleX(${progress})`;
    }
    if (orderFill) {
        orderFill.style.transform = `scaleY(${stage >= 3 ? 0.47 : order})`;
    }
    if (orderValue) {
        orderValue.textContent = stage >= 3 ? "47.00%" : `${(order * 100).toFixed(2)}%`;
    }

    const breachCount = select("[data-breach-count]");
    if (breachCount && breach) {
        const rect = breach.getBoundingClientRect();
        const local = clamp((window.innerHeight - rect.top) / (rect.height + window.innerHeight), 0, 1);
        const count = Math.max(0, Math.round(47 * (1 - local)));
        breachCount.textContent = String(count).padStart(2, "0");
    }

    const nextStage = computeStage();
    applyStage(nextStage);
    audio.setStage(stage, progress);
    lastScrollStage = stage;
}

function initScroll() {
    const onScroll = () => {
        if (scrollTicking) {
            return;
        }
        scrollTicking = true;
        requestAnimationFrame(() => {
            updateScrollUI();
            scrollTicking = false;
        });
    };

    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll);
    const holdAutoScroll = (event) => {
        if (autoFinaleActive) {
            event.preventDefault();
        }
    };
    const holdAutoKeys = (event) => {
        if (!autoFinaleActive) {
            return;
        }
        const scrollKeys = ["ArrowUp", "ArrowDown", "PageUp", "PageDown", "Home", "End", " "];
        const isControl = event.target.closest("button, a, input, textarea, select, summary");
        if (scrollKeys.includes(event.key) && !isControl) {
            event.preventDefault();
        }
    };
    window.addEventListener("wheel", holdAutoScroll, { passive: false });
    window.addEventListener("touchmove", holdAutoScroll, { passive: false });
    window.addEventListener("keydown", holdAutoKeys);
    updateScrollUI();
    body.dataset.stage = "0";

    const seamContinue = select("[data-seam-continue]");
    seamContinue?.addEventListener("click", () => {
        engageDescentLock();
        const target = select(".intrusion");
        target?.scrollIntoView({ behavior: reducedMotion ? "auto" : "smooth" });
    });
}

function engageDescentLock() {
    if (descentLocked || !seam) {
        return;
    }
    descentLocked = true;
    descentFloor = seam.getBoundingClientRect().top + window.scrollY;
    root.style.scrollBehavior = "auto";
    showLockNotice("公共网站已关闭。", "返回路径不存在。", 3200);
}

function showLockNotice(title, copy, duration) {
    if (!lockToast) {
        return;
    }
    const titleNode = select("[data-lock-title]", lockToast);
    const copyNode = select("[data-lock-copy]", lockToast);
    if (titleNode) {
        titleNode.textContent = title;
    }
    if (copyNode) {
        copyNode.textContent = copy;
    }
    lockToast.classList.remove("is-visible");
    void lockToast.offsetWidth;
    lockToast.classList.add("is-visible");
    window.clearTimeout(lockToastTimer);
    lockToastTimer = window.setTimeout(() => {
        lockToast.classList.remove("is-visible");
    }, duration);
}

function guardDescentScroll() {
    if (!seam) {
        return;
    }
    if (!descentLocked) {
        const seamTop = seam.getBoundingClientRect().top + window.scrollY;
        if (window.scrollY > seamTop + window.innerHeight * 0.42) {
            engageDescentLock();
        }
        return;
    }
    if (window.scrollY < descentFloor - 1) {
        window.scrollTo(0, descentFloor);
        showLockNotice("返回路径不存在。", "你不需要回头。", 1800);
    }
}

window.addEventListener("pagehide", () => {
    cancelAnimationFrame(autoFinaleFrame);
    audio.stop();
});
