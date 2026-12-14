const clamp = (value, min, max) => Math.min(max, Math.max(min, value));
const smoothstep = (edge0, edge1, value) => {
    const x = clamp((value - edge0) / Math.max(edge1 - edge0, 0.0001), 0, 1);
    return x * x * (3 - 2 * x);
};

function mulberry32(seed) {
    return function random() {
        let t = (seed += 0x6d2b79f5);
        t = Math.imul(t ^ (t >>> 15), t | 1);
        t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
        return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
}

const DURATION = 26;
const CAPTIONS = [
    { at: 0, text: "让复杂，重新有序。" },
    { at: 5.1, text: "把散落的系统，接回同一条时间线。" },
    { at: 10.7, text: "让每一次运转，都有迹可循。" },
    { at: 16.8, text: "秩序，正在生成。" },
    { at: 22.1, text: "让复杂，重新有序。" }
];

export function initReelCanvas(canvas, onTick) {
    if (!canvas) {
        return null;
    }

    const ctx = canvas.getContext("2d");
    const random = mulberry32(471047);
    let width = 0;
    let height = 0;
    let dpr = 1;
    let frameId = 0;
    let active = false;
    let startedAt = 0;

    const stars = Array.from({ length: 150 }, () => ({
        x: random(),
        y: random(),
        size: 0.4 + random() * 1.8,
        phase: random() * Math.PI * 2,
        speed: 0.2 + random() * 0.7
    }));

    const nodes = Array.from({ length: 38 }, () => ({
        x: 0.1 + random() * 0.8,
        y: 0.14 + random() * 0.68,
        size: 1 + random() * 2.4,
        phase: random() * Math.PI * 2
    }));

    const links = [];
    for (let first = 0; first < nodes.length; first += 1) {
        for (let second = first + 1; second < nodes.length; second += 1) {
            const dx = nodes[first].x - nodes[second].x;
            const dy = nodes[first].y - nodes[second].y;
            if (Math.hypot(dx, dy) < 0.21) {
                links.push([first, second]);
            }
        }
    }

    const resize = () => {
        const rect = canvas.getBoundingClientRect();
        dpr = Math.min(window.devicePixelRatio || 1, 2);
        width = Math.max(1, Math.round(rect.width));
        height = Math.max(1, Math.round(rect.height));
        canvas.width = Math.round(width * dpr);
        canvas.height = Math.round(height * dpr);
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };

    const sceneAlpha = (time, start, end, fadeIn = 0.8, fadeOut = 0.8) => {
        return smoothstep(start, start + fadeIn, time) * (1 - smoothstep(end - fadeOut, end, time));
    };

    const drawBackground = (time, warm) => {
        const base = ctx.createRadialGradient(width * 0.52, height * 0.47, 0, width * 0.5, height * 0.5, Math.max(width, height) * 0.8);
        base.addColorStop(0, `rgba(${Math.round(51 + warm * 18)}, ${Math.round(17 + warm * 6)}, 9, 1)`);
        base.addColorStop(0.34, "#100403");
        base.addColorStop(0.78, "#060202");
        base.addColorStop(1, "#000");
        ctx.fillStyle = base;
        ctx.fillRect(0, 0, width, height);

        ctx.strokeStyle = "rgba(244, 241, 234, 0.035)";
        ctx.lineWidth = 1;
        for (let column = 1; column < 8; column += 1) {
            const x = (width / 8) * column;
            ctx.beginPath();
            ctx.moveTo(x, 0);
            ctx.lineTo(x, height);
            ctx.stroke();
        }
        for (let row = 1; row < 6; row += 1) {
            const y = (height / 6) * row;
            ctx.beginPath();
            ctx.moveTo(0, y);
            ctx.lineTo(width, y);
            ctx.stroke();
        }

        stars.forEach((star) => {
            const pulse = 0.35 + 0.65 * (Math.sin(time * star.speed + star.phase) * 0.5 + 0.5);
            ctx.fillStyle = `rgba(244, 241, 234, ${0.08 + pulse * 0.18})`;
            ctx.beginPath();
            ctx.arc(star.x * width, star.y * height, star.size, 0, Math.PI * 2);
            ctx.fill();
        });
    };

    const drawSceneIntro = (time) => {
        const alpha = sceneAlpha(time, -0.2, 5.8, 1.2, 1);
        if (alpha <= 0) {
            return;
        }
        ctx.save();
        ctx.globalAlpha = alpha;

        const ringRadius = Math.min(width, height) * (0.16 + Math.min(time * 0.012, 0.06));
        ctx.strokeStyle = "rgba(255, 79, 31, 0.24)";
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.arc(width * 0.5, height * 0.47, ringRadius, 0, Math.PI * 2);
        ctx.stroke();
        ctx.strokeStyle = "rgba(216, 255, 69, 0.2)";
        ctx.beginPath();
        ctx.ellipse(width * 0.5, height * 0.47, ringRadius * 1.75, ringRadius * 0.52, -0.18, 0, Math.PI * 2);
        ctx.stroke();

        const titleFade = smoothstep(0.4, 1.8, time) * (1 - smoothstep(4.62, 5.72, time));
        ctx.globalAlpha = alpha * titleFade;
        ctx.textAlign = "center";
        ctx.fillStyle = "#f4f1ea";
        ctx.font = `${Math.round(Math.min(width * 0.15, height * 0.25))}px "Archivo Black", sans-serif`;
        ctx.fillText("CHENXU", width * 0.5, height * 0.5);
        ctx.font = "10px 'DM Mono', monospace";
        ctx.fillStyle = "rgba(216, 255, 69, 0.78)";
        ctx.fillText("ORDER SYSTEMS / EST. 2016", width * 0.5, height * 0.56);
        ctx.fillStyle = "rgba(244, 241, 234, 0.45)";
        ctx.fillText("SHANGHAI / 31.2304 N", width * 0.5, height * 0.59);
        ctx.restore();
    };

    const drawSceneNetwork = (time) => {
        const alpha = sceneAlpha(time, 4.9, 11.4, 1.2, 1);
        if (alpha <= 0) {
            return;
        }
        ctx.save();
        ctx.globalAlpha = alpha;

        const centerX = width * 0.5;
        const centerY = height * 0.47;
        const appear = smoothstep(5.2, 7.2, time) * (1 - smoothstep(10.4, 11.3, time));
        nodes.forEach((node, index) => {
            const nodeAppear = clamp(appear * (0.2 + index / nodes.length), 0, 1);
            const x = node.x * width;
            const y = node.y * height;
            if (!nodeAppear) {
                return;
            }
            ctx.fillStyle = `rgba(244, 241, 234, ${0.15 + nodeAppear * 0.65})`;
            ctx.beginPath();
            ctx.arc(x, y, node.size, 0, Math.PI * 2);
            ctx.fill();
            if (index % 7 === 0) {
                ctx.strokeStyle = `rgba(255, 79, 31, ${nodeAppear * 0.6})`;
                ctx.beginPath();
                ctx.arc(x, y, node.size * 4.2, 0, Math.PI * 2);
                ctx.stroke();
            }
        });

        links.forEach(([first, second], index) => {
            const a = nodes[first];
            const b = nodes[second];
            const linkAlpha = appear * (0.08 + ((index * 37) % 20) / 180);
            ctx.strokeStyle = `rgba(173, 156, 136, ${linkAlpha})`;
            ctx.lineWidth = 0.7;
            ctx.beginPath();
            ctx.moveTo(a.x * width, a.y * height);
            ctx.lineTo(b.x * width, b.y * height);
            ctx.stroke();
        });

        const pulse = (Math.sin(time * 1.6) * 0.5 + 0.5);
        const glow = ctx.createRadialGradient(centerX, centerY, 0, centerX, centerY, width * 0.23);
        glow.addColorStop(0, `rgba(255, 79, 31, ${0.16 + pulse * 0.1})`);
        glow.addColorStop(1, "rgba(255, 79, 31, 0)");
        ctx.fillStyle = glow;
        ctx.fillRect(0, 0, width, height);
        ctx.strokeStyle = "rgba(244, 241, 234, 0.14)";
        ctx.beginPath();
        ctx.arc(centerX, centerY, width * 0.12, 0, Math.PI * 2);
        ctx.stroke();
        ctx.strokeStyle = "rgba(216, 255, 69, 0.22)";
        ctx.setLineDash([4, 9]);
        ctx.beginPath();
        ctx.ellipse(centerX, centerY, width * 0.25, height * 0.1, -0.28, 0, Math.PI * 2);
        ctx.stroke();
        ctx.setLineDash([]);

        ctx.font = "9px 'DM Mono', monospace";
        ctx.fillStyle = "rgba(244, 241, 234, 0.32)";
        ctx.textAlign = "left";
        ctx.fillText("CONNECTED SYSTEMS / 46", width * 0.1, height * 0.84);
        ctx.textAlign = "right";
        ctx.fillText("LATENCY / 0.8S", width * 0.9, height * 0.84);
        ctx.restore();
    };

    const drawSceneFlow = (time) => {
        const alpha = sceneAlpha(time, 10.5, 17.4, 1, 1);
        if (alpha <= 0) {
            return;
        }
        ctx.save();
        ctx.globalAlpha = alpha;

        ctx.strokeStyle = "rgba(244, 241, 234, 0.06)";
        ctx.lineWidth = 1;
        for (let row = 1; row < 5; row += 1) {
            const y = height * (0.32 + row * 0.11);
            ctx.beginPath();
            ctx.moveTo(width * 0.08, y);
            ctx.lineTo(width * 0.92, y);
            ctx.stroke();
        }

        const waves = [
            { color: "rgba(244, 241, 234, 0.44)", amplitude: 0.045, offset: 0.47, speed: 0.7 },
            { color: "rgba(255, 79, 31, 0.65)", amplitude: 0.08, offset: 0.56, speed: 1.1 },
            { color: "rgba(216, 255, 69, 0.5)", amplitude: 0.035, offset: 0.6, speed: 1.8 }
        ];
        waves.forEach((wave) => {
            ctx.beginPath();
            for (let point = 0; point <= 120; point += 1) {
                const x = width * (0.08 + point / 120 * 0.84);
                const y = height * wave.offset + Math.sin(point * 0.14 + time * wave.speed + wave.offset * 13) * height * wave.amplitude;
                if (point === 0) {
                    ctx.moveTo(x, y);
                } else {
                    ctx.lineTo(x, y);
                }
            }
            ctx.strokeStyle = wave.color;
            ctx.lineWidth = 1.4;
            ctx.stroke();
        });

        const scan = (time * 0.16) % 1;
        const scanX = width * (0.08 + scan * 0.84);
        ctx.strokeStyle = "rgba(244, 241, 234, 0.26)";
        ctx.beginPath();
        ctx.moveTo(scanX, height * 0.27);
        ctx.lineTo(scanX, height * 0.8);
        ctx.stroke();
        ctx.fillStyle = "rgba(255, 79, 31, 0.9)";
        ctx.beginPath();
        ctx.arc(scanX, height * 0.56, 3, 0, Math.PI * 2);
        ctx.fill();

        ctx.font = `${Math.round(height * 0.055)}px 'Archivo Black', sans-serif`;
        ctx.fillStyle = "rgba(244, 241, 234, 0.9)";
        ctx.textAlign = "left";
        ctx.fillText("12,480", width * 0.08, height * 0.28);
        ctx.font = "9px 'DM Mono', monospace";
        ctx.fillStyle = "rgba(244, 241, 234, 0.35)";
        ctx.fillText("PROCESSES / DAY", width * 0.08, height * 0.31);
        ctx.textAlign = "right";
        ctx.fillText("DATA IN MOTION", width * 0.92, height * 0.84);
        ctx.restore();
    };

    const drawSceneOrder = (time) => {
        const alpha = sceneAlpha(time, 16.4, 22.4, 1, 1);
        if (alpha <= 0) {
            return;
        }
        ctx.save();
        ctx.globalAlpha = alpha;
        const centerX = width * 0.5;
        const centerY = height * 0.5;
        const pulse = 0.65 + Math.sin(time * 2.1) * 0.15;
        for (let index = 0; index < 9; index += 1) {
            const progress = ((time * 0.07 + index * 0.09) % 1);
            const radius = Math.min(width, height) * (0.08 + progress * 0.48);
            ctx.strokeStyle = `rgba(255, 79, 31, ${(1 - progress) * 0.35})`;
            ctx.lineWidth = 1;
            ctx.beginPath();
            ctx.ellipse(centerX, centerY, radius * 1.75, radius * (0.5 + progress * 0.3), -0.15, 0, Math.PI * 2);
            ctx.stroke();
        }
        const core = ctx.createRadialGradient(centerX, centerY, 0, centerX, centerY, width * 0.18);
        core.addColorStop(0, `rgba(255, 189, 116, ${pulse * 0.7})`);
        core.addColorStop(0.22, `rgba(255, 79, 31, ${pulse * 0.38})`);
        core.addColorStop(1, "rgba(255, 79, 31, 0)");
        ctx.fillStyle = core;
        ctx.fillRect(0, 0, width, height);
        ctx.strokeStyle = "rgba(216, 255, 69, 0.42)";
        ctx.beginPath();
        ctx.arc(centerX, centerY, Math.min(width, height) * 0.075, 0, Math.PI * 2);
        ctx.stroke();
        ctx.fillStyle = "rgba(7, 6, 5, 0.9)";
        ctx.beginPath();
        ctx.arc(centerX, centerY, Math.min(width, height) * 0.035, 0, Math.PI * 2);
        ctx.fill();
        ctx.font = "9px 'DM Mono', monospace";
        ctx.fillStyle = "rgba(244, 241, 234, 0.35)";
        ctx.textAlign = "center";
        ctx.fillText("SYSTEM ORDER / STABLE", width * 0.5, height * 0.84);
        ctx.restore();
    };

    const drawLogoMark = (x, y, size, color) => {
        ctx.save();
        ctx.translate(x, y);
        ctx.strokeStyle = color;
        ctx.fillStyle = color;
        ctx.lineWidth = size * 0.1;
        ctx.beginPath();
        ctx.moveTo(-size * 0.38, -size * 0.42);
        ctx.lineTo(size * 0.08, -size * 0.42);
        ctx.bezierCurveTo(size * 0.56, -size * 0.42, size * 0.56, size * 0.42, size * 0.08, size * 0.42);
        ctx.lineTo(-size * 0.38, size * 0.42);
        ctx.closePath();
        ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(-size * 0.14, -size * 0.22);
        ctx.lineTo(size * 0.08, -size * 0.22);
        ctx.bezierCurveTo(size * 0.28, -size * 0.22, size * 0.28, size * 0.22, size * 0.08, size * 0.22);
        ctx.lineTo(-size * 0.14, size * 0.22);
        ctx.closePath();
        ctx.fill();
        ctx.restore();
    };

    const drawSceneEnd = (time) => {
        const alpha = sceneAlpha(time, 21.7, 26.2, 1.2, 0.3);
        if (alpha <= 0) {
            return;
        }
        ctx.save();
        ctx.globalAlpha = alpha;
        const lockupY = height * 0.44;
        drawLogoMark(width * 0.5 - Math.min(width * 0.19, height * 0.13), lockupY, Math.min(width * 0.1, height * 0.1), "#ff4f1f");
        ctx.textAlign = "left";
        ctx.fillStyle = "#f4f1ea";
        ctx.font = `${Math.round(Math.min(width * 0.075, height * 0.15))}px "Noto Sans SC", sans-serif`;
        ctx.fillText("辰序科技", width * 0.5 - Math.min(width * 0.08, height * 0.055), lockupY + height * 0.012);
        ctx.fillStyle = "rgba(244, 241, 234, 0.36)";
        ctx.font = `${Math.round(height * 0.023)}px "DM Mono", monospace`;
        ctx.fillText("CHENXU / 2016—2026", width * 0.5 - Math.min(width * 0.08, height * 0.055), lockupY + height * 0.055);
        ctx.fillStyle = "rgba(255, 79, 31, 0.8)";
        ctx.font = "9px 'DM Mono', monospace";
        ctx.textAlign = "center";
        ctx.fillText("A CHENXU SYSTEMS FILM / 00:26", width * 0.5, height * 0.7);
        ctx.restore();
    };

    const drawOverlay = (time) => {
        const topBar = height * 0.045;
        const bottomBar = height * 0.045;
        ctx.fillStyle = "#000";
        ctx.fillRect(0, 0, width, topBar);
        ctx.fillRect(0, height - bottomBar, width, bottomBar);
        ctx.fillStyle = "rgba(244, 241, 234, 0.07)";
        ctx.font = "8px 'DM Mono', monospace";
        ctx.textAlign = "left";
        ctx.fillText("CHENXU / FILM 001", width * 0.03, topBar * 0.65);
        ctx.textAlign = "right";
        ctx.fillText("16:9 / COLOR", width * 0.97, topBar * 0.65);
        ctx.strokeStyle = "rgba(244, 241, 234, 0.06)";
        ctx.strokeRect(width * 0.03, height * 0.08, width * 0.94, height * 0.84);

        if (Math.random() > 0.94) {
            ctx.fillStyle = "rgba(244, 241, 234, 0.045)";
            ctx.fillRect(0, Math.random() * height, width, 1);
        }
    };

    const render = (elapsed) => {
        const time = elapsed;
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
        ctx.clearRect(0, 0, width, height);
        drawBackground(time, Math.sin(time * 0.25) * 0.5 + 0.5);
        drawSceneIntro(time);
        drawSceneNetwork(time);
        drawSceneFlow(time);
        drawSceneOrder(time);
        drawSceneEnd(time);
        drawOverlay(time);
    };

    const getCaption = (time) => {
        let caption = CAPTIONS[0].text;
        CAPTIONS.forEach((entry) => {
            if (time >= entry.at) {
                caption = entry.text;
            }
        });
        return caption;
    };

    const draw = (now) => {
        if (!active) {
            return;
        }
        const elapsed = Math.min((now - startedAt) / 1000, DURATION);
        render(elapsed);
        onTick?.({
            progress: elapsed / DURATION,
            elapsed,
            caption: getCaption(elapsed),
            ended: elapsed >= DURATION
        });
        if (elapsed >= DURATION) {
            active = false;
            return;
        }
        frameId = requestAnimationFrame(draw);
    };

    resize();
    window.addEventListener("resize", resize);

    return {
        duration: DURATION,
        start: () => {
            resize();
            startedAt = performance.now();
            active = true;
            cancelAnimationFrame(frameId);
            frameId = requestAnimationFrame(draw);
        },
        stop: () => {
            active = false;
            cancelAnimationFrame(frameId);
        }
    };
}
