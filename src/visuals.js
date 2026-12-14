const clamp = (value, min, max) => Math.min(max, Math.max(min, value));
const lerp = (a, b, amount) => a + (b - a) * amount;
const smoothstep = (edge0, edge1, value) => {
    const x = clamp((value - edge0) / (edge1 - edge0), 0, 1);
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

function fitCanvas(canvas) {
    const rect = canvas.getBoundingClientRect();
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const width = Math.max(1, Math.round(rect.width));
    const height = Math.max(1, Math.round(rect.height));
    if (canvas.width !== width * dpr || canvas.height !== height * dpr) {
        canvas.width = width * dpr;
        canvas.height = height * dpr;
    }
    const ctx = canvas.getContext("2d");
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    return { width, height, ctx };
}

export function initHeroCanvas(canvas, pointer) {
    if (!canvas) {
        return;
    }

    let running = true;
    let visible = true;
    let frameId = 0;
    const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const start = performance.now();
    const particles = Array.from({ length: 34 }, (_, index) => {
        const random = mulberry32(1400 + index * 17);
        return {
            angle: random() * Math.PI * 2,
            radius: 0.22 + random() * 0.5,
            speed: 0.00002 + random() * 0.00009,
            size: 0.6 + random() * 1.5
        };
    });

    const resize = () => {
        const { width, height } = fitCanvas(canvas);
        canvas.dataset.width = String(width);
        canvas.dataset.height = String(height);
    };

    const project = (x, y, z, width, height, rotationX, rotationY) => {
        const cosY = Math.cos(rotationY);
        const sinY = Math.sin(rotationY);
        const rx = x * cosY - z * sinY;
        const rz = x * sinY + z * cosY;
        const cosX = Math.cos(rotationX);
        const sinX = Math.sin(rotationX);
        const ry = y * cosX - rz * sinX;
        const depthZ = y * sinX + rz * cosX;
        const perspective = 1 + depthZ * 0.24;
        return {
            x: width * 0.5 + rx * perspective,
            y: height * 0.48 + ry * perspective,
            depth: depthZ
        };
    };

    const draw = (now) => {
        frameId = requestAnimationFrame(draw);
        if (!running || !visible) {
            return;
        }

        const width = Number(canvas.dataset.width || 0);
        const height = Number(canvas.dataset.height || 0);
        if (!width || !height) {
            resize();
            return;
        }

        const ctx = canvas.getContext("2d");
        const time = reducedMotion ? 4.2 : (now - start) / 1000;
        const centerX = width * 0.5;
        const centerY = height * 0.48;
        const radius = Math.min(width, height) * 0.31;
        const pointerX = (pointer.x - width / 2) / Math.max(width, 1);
        const pointerY = (pointer.y - height / 2) / Math.max(height, 1);
        const rotationY = time * 0.11 + pointerX * 0.42;
        const rotationX = -0.28 + pointerY * 0.28 + Math.sin(time * 0.22) * 0.04;

        ctx.clearRect(0, 0, width, height);

        const glow = ctx.createRadialGradient(centerX, centerY, 0, centerX, centerY, radius * 1.65);
        glow.addColorStop(0, "rgba(255, 79, 31, 0.18)");
        glow.addColorStop(0.42, "rgba(255, 79, 31, 0.06)");
        glow.addColorStop(1, "rgba(255, 79, 31, 0)");
        ctx.fillStyle = glow;
        ctx.fillRect(0, 0, width, height);

        ctx.save();
        ctx.translate(centerX, centerY);
        ctx.rotate(-0.18 + Math.sin(time * 0.16) * 0.03);
        ctx.strokeStyle = "rgba(18, 18, 16, 0.24)";
        ctx.lineWidth = 1;
        ctx.setLineDash([3, 7]);
        ctx.beginPath();
        ctx.ellipse(0, 0, radius * 1.48, radius * 0.62, 0, 0, Math.PI * 2);
        ctx.stroke();
        ctx.setLineDash([]);
        ctx.strokeStyle = "rgba(18, 18, 16, 0.14)";
        ctx.beginPath();
        ctx.ellipse(0, 0, radius * 1.72, radius * 0.9, -0.36, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();

        const latCount = 9;
        const lonCount = 12;
        const segments = 42;

        for (let lat = 0; lat <= latCount; lat += 1) {
            const phi = (lat / latCount - 0.5) * Math.PI;
            const ringRadius = Math.cos(phi) * radius;
            const y = Math.sin(phi) * radius;
            let previous = null;
            for (let segment = 0; segment <= segments; segment += 1) {
                const theta = (segment / segments) * Math.PI * 2;
                const point = project(
                    Math.cos(theta) * ringRadius,
                    y,
                    Math.sin(theta) * ringRadius,
                    width,
                    height,
                    rotationX,
                    rotationY
                );
                if (previous) {
                    const alpha = 0.06 + clamp((point.depth + 1) / 2, 0, 1) * 0.26;
                    ctx.strokeStyle = `rgba(18, 18, 16, ${alpha.toFixed(3)})`;
                    ctx.lineWidth = lat % 3 === 0 ? 1 : 0.6;
                    ctx.beginPath();
                    ctx.moveTo(previous.x, previous.y);
                    ctx.lineTo(point.x, point.y);
                    ctx.stroke();
                }
                previous = point;
            }
        }

        for (let lon = 0; lon < lonCount; lon += 1) {
            const theta = (lon / lonCount) * Math.PI * 2;
            let previous = null;
            for (let segment = 0; segment <= segments; segment += 1) {
                const phi = (segment / segments - 0.5) * Math.PI;
                const point = project(
                    Math.cos(theta) * Math.cos(phi) * radius,
                    Math.sin(phi) * radius,
                    Math.sin(theta) * Math.cos(phi) * radius,
                    width,
                    height,
                    rotationX,
                    rotationY
                );
                if (previous) {
                    const alpha = 0.07 + clamp((point.depth + 1) / 2, 0, 1) * 0.3;
                    ctx.strokeStyle = lon % 4 === 0
                        ? `rgba(255, 79, 31, ${(alpha * 0.82).toFixed(3)})`
                        : `rgba(18, 18, 16, ${alpha.toFixed(3)})`;
                    ctx.lineWidth = lon % 4 === 0 ? 1 : 0.6;
                    ctx.beginPath();
                    ctx.moveTo(previous.x, previous.y);
                    ctx.lineTo(point.x, point.y);
                    ctx.stroke();
                }
                previous = point;
            }
        }

        for (let lat = 1; lat < latCount; lat += 2) {
            const phi = (lat / latCount - 0.5) * Math.PI;
            for (let lon = 0; lon < lonCount; lon += 3) {
                const theta = (lon / lonCount) * Math.PI * 2;
                const point = project(
                    Math.cos(theta) * Math.cos(phi) * radius,
                    Math.sin(phi) * radius,
                    Math.sin(theta) * Math.cos(phi) * radius,
                    width,
                    height,
                    rotationX,
                    rotationY
                );
                const alpha = 0.16 + clamp((point.depth + 1) / 2, 0, 1) * 0.58;
                ctx.fillStyle = `rgba(18, 18, 16, ${alpha.toFixed(3)})`;
                ctx.beginPath();
                ctx.arc(point.x, point.y, lat % 3 === 0 ? 1.7 : 1, 0, Math.PI * 2);
                ctx.fill();
            }
        }

        const accentPhi = -0.22 + Math.sin(time * 0.5) * 0.12;
        const accentTheta = time * 0.5;
        const accent = project(
            Math.cos(accentTheta) * Math.cos(accentPhi) * radius,
            Math.sin(accentPhi) * radius,
            Math.sin(accentTheta) * Math.cos(accentPhi) * radius,
            width,
            height,
            rotationX,
            rotationY
        );
        ctx.fillStyle = "#ff4f1f";
        ctx.shadowColor = "#ff4f1f";
        ctx.shadowBlur = 18;
        ctx.beginPath();
        ctx.arc(accent.x, accent.y, 3.2, 0, Math.PI * 2);
        ctx.fill();
        ctx.shadowBlur = 0;

        particles.forEach((particle) => {
            const angle = particle.angle + time * particle.speed * 420;
            const x = centerX + Math.cos(angle) * radius * particle.radius * 1.85;
            const y = centerY + Math.sin(angle * 1.2) * radius * particle.radius * 0.85;
            ctx.fillStyle = `rgba(18, 18, 16, ${0.1 + particle.size * 0.08})`;
            ctx.beginPath();
            ctx.arc(x, y, particle.size, 0, Math.PI * 2);
            ctx.fill();
        });

        const scanY = centerY + Math.sin(time * 0.45) * radius * 1.05;
        const scan = ctx.createLinearGradient(0, 0, width, 0);
        scan.addColorStop(0, "rgba(255, 79, 31, 0)");
        scan.addColorStop(0.5, "rgba(255, 79, 31, 0.22)");
        scan.addColorStop(1, "rgba(255, 79, 31, 0)");
        ctx.strokeStyle = scan;
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(width * 0.08, scanY);
        ctx.lineTo(width * 0.92, scanY);
        ctx.stroke();

        ctx.fillStyle = "rgba(18, 18, 16, 0.3)";
        ctx.font = "7px 'DM Mono', monospace";
        ctx.fillText("ROTATION " + (rotationY * 100).toFixed(1), 18, height - 18);
        ctx.textAlign = "right";
        ctx.fillText("DEPTH " + radius.toFixed(0), width - 18, height - 18);
        ctx.textAlign = "left";
    };

    resize();
    window.addEventListener("resize", resize);

    if ("IntersectionObserver" in window) {
        const visibilityObserver = new IntersectionObserver((entries) => {
            visible = entries[0]?.isIntersecting ?? true;
        }, { threshold: 0 });
        visibilityObserver.observe(canvas);
    }

    const pauseObserver = () => {
        running = document.visibilityState === "visible";
    };
    document.addEventListener("visibilitychange", pauseObserver);
    frameId = requestAnimationFrame(draw);
}

export function initEyeCanvas(canvas, finaleElement, getPointer, onProgress) {
    if (!canvas || !finaleElement) {
        return null;
    }

    const ctx = canvas.getContext("2d");
    const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    let width = 0;
    let height = 0;
    let frameId = 0;
    let visible = false;
    let lastProgress = -1;
    let state = { progress: 0 };
    const start = performance.now();
    const random = mulberry32(470047);

    const peripheralEyes = Array.from({ length: 47 }, () => {
        const angle = random() * Math.PI * 2;
        return {
            angle,
            radius: 0.39 + random() * 0.62,
            size: 0.012 + random() * 0.028,
            appear: 0.48 + random() * 0.42,
            blinkOffset: random() * 9
        };
    });

    const veins = Array.from({ length: 42 }, () => {
        const side = random() > 0.5 ? 1 : -1;
        return {
            side,
            y: 0.16 + random() * 0.68,
            length: 0.2 + random() * 0.58,
            lift: -0.32 + random() * 0.64,
            alpha: 0.12 + random() * 0.34,
            width: 0.6 + random() * 1.8
        };
    });

    const tendrils = Array.from({ length: 52 }, () => {
        const angle = random() * Math.PI * 2;
        return {
            angle,
            length: 0.14 + random() * 0.56,
            curve: -0.5 + random(),
            alpha: 0.07 + random() * 0.18,
            width: 0.5 + random() * 1.8
        };
    });

    const innerEyes = [
        { x: -0.58, y: -0.16, size: 0.068, angle: -0.12, appear: 0.49 },
        { x: -0.45, y: 0.3, size: 0.052, angle: 0.2, appear: 0.55 },
        { x: 0.55, y: -0.24, size: 0.074, angle: 0.14, appear: 0.6 },
        { x: 0.64, y: 0.16, size: 0.045, angle: -0.2, appear: 0.66 },
        { x: -0.34, y: -0.36, size: 0.038, angle: 0.28, appear: 0.71 },
        { x: 0.36, y: 0.34, size: 0.058, angle: -0.1, appear: 0.75 }
    ];

    const resize = () => {
        const fitted = fitCanvas(canvas);
        width = fitted.width;
        height = fitted.height;
    };

    const drawEyeShape = (cx, cy, rx, ry) => {
        ctx.beginPath();
        ctx.moveTo(cx - rx, cy);
        ctx.bezierCurveTo(cx - rx * 0.72, cy - ry * 1.1, cx - rx * 0.28, cy - ry * 1.08, cx, cy - ry);
        ctx.bezierCurveTo(cx + rx * 0.25, cy - ry * 0.99, cx + rx * 0.67, cy - ry * 1.1, cx + rx, cy);
        ctx.bezierCurveTo(cx + rx * 0.64, cy + ry * 1.04, cx + rx * 0.28, cy + ry * 1.05, cx, cy + ry * 0.9);
        ctx.bezierCurveTo(cx - rx * 0.34, cy + ry * 0.94, cx - rx * 0.78, cy + ry * 0.92, cx - rx, cy);
        ctx.closePath();
    };

    const drawBackground = (time, progress) => {
        const gradient = ctx.createRadialGradient(
            width * 0.5,
            height * 0.47,
            Math.min(width, height) * 0.02,
            width * 0.5,
            height * 0.5,
            Math.max(width, height) * 0.76
        );
        gradient.addColorStop(0, `rgba(${Math.round(36 + progress * 35)}, ${Math.round(8 + progress * 8)}, 6, 1)`);
        gradient.addColorStop(0.28, "#120403");
        gradient.addColorStop(0.68, "#060101");
        gradient.addColorStop(0.88, "#020000");
        gradient.addColorStop(1, "#000");
        ctx.fillStyle = gradient;
        ctx.fillRect(0, 0, width, height);

        const pulse = 1 + Math.sin(time * 1.15) * 0.035;
        const fleshRadius = Math.max(width, height) * 0.35 * pulse;
        const flesh = ctx.createRadialGradient(
            width * 0.47,
            height * 0.44,
            fleshRadius * 0.2,
            width * 0.5,
            height * 0.5,
            Math.max(width, height) * 0.92
        );
        flesh.addColorStop(0, "rgba(113, 27, 16, 0.26)");
        flesh.addColorStop(0.44, "rgba(48, 9, 6, 0.18)");
        flesh.addColorStop(1, "rgba(0, 0, 0, 0)");
        ctx.fillStyle = flesh;
        ctx.fillRect(0, 0, width, height);

        ctx.save();
        ctx.translate(width * 0.5, height * 0.5);
        for (let index = 0; index < 5; index += 1) {
            const radius = Math.min(width, height) * (0.31 + index * 0.08) * (1 + progress * 0.12);
            ctx.strokeStyle = `rgba(137, 32, 20, ${0.06 + index * 0.015})`;
            ctx.lineWidth = index === 0 ? 1.6 : 1;
            ctx.beginPath();
            ctx.ellipse(
                Math.sin(time * 0.08 + index) * 10,
                Math.cos(time * 0.05 + index) * 8,
                radius * 1.35,
                radius * (0.72 + index * 0.04),
                -0.22 + index * 0.13,
                0,
                Math.PI * 2
            );
            ctx.stroke();
        }
        ctx.restore();

        ctx.save();
        ctx.translate(width * 0.5, height * 0.47);
        tendrils.forEach((tendril) => {
            const reach = Math.min(width, height) * (0.32 + tendril.length) * (1 + progress * 0.32);
            const x = Math.cos(tendril.angle) * reach;
            const y = Math.sin(tendril.angle) * reach * 0.72;
            ctx.strokeStyle = `rgba(124, 30, 19, ${tendril.alpha})`;
            ctx.lineWidth = tendril.width;
            ctx.beginPath();
            ctx.moveTo(Math.cos(tendril.angle) * reach * 0.3, Math.sin(tendril.angle) * reach * 0.22);
            ctx.quadraticCurveTo(
                Math.cos(tendril.angle + tendril.curve) * reach * 0.62,
                Math.sin(tendril.angle + tendril.curve) * reach * 0.5,
                x,
                y
            );
            ctx.stroke();
        });
        ctx.restore();
    };

    const drawPeripheralEyes = (time, progress, aperture) => {
        if (progress < 0.42) {
            return;
        }
        const minDimension = Math.min(width, height);
        peripheralEyes.forEach((eye, index) => {
            const localProgress = smoothstep(eye.appear, eye.appear + 0.16, progress);
            if (localProgress <= 0.01) {
                return;
            }
            const blinkPhase = ((time + eye.blinkOffset) * 0.55) % 6.3;
            const blink = blinkPhase > 5.85 ? 0.18 : 1;
            const eyeW = Math.max(8, eye.size * minDimension * (1 + progress * 0.2));
            const eyeH = eyeW * 0.34 * localProgress * blink * (0.4 + aperture * 0.6);
            const x = width * 0.5 + Math.cos(eye.angle) * eye.radius * width * 0.52;
            const y = height * 0.5 + Math.sin(eye.angle) * eye.radius * height * 0.56;
            if (eyeH < 0.5) {
                return;
            }
            ctx.save();
            ctx.globalAlpha = 0.16 + localProgress * 0.62;
            ctx.translate(x, y);
            ctx.rotate(eye.angle * 0.3);
            ctx.fillStyle = "rgba(222, 201, 177, 0.94)";
            ctx.beginPath();
            ctx.ellipse(0, 0, eyeW, eyeH, 0, 0, Math.PI * 2);
            ctx.fill();
            ctx.strokeStyle = "rgba(57, 12, 8, 0.9)";
            ctx.lineWidth = 0.9;
            ctx.stroke();
            ctx.fillStyle = "rgba(111, 27, 17, 0.8)";
            ctx.beginPath();
            ctx.arc((pointerOffsetX / width) * eyeW, (pointerOffsetY / height) * eyeH, eyeW * 0.28, 0, Math.PI * 2);
            ctx.fill();
            ctx.fillStyle = "#180402";
            ctx.beginPath();
            ctx.ellipse((pointerOffsetX / width) * eyeW, (pointerOffsetY / height) * eyeH, eyeW * 0.13, eyeH * 0.64, 0, 0, Math.PI * 2);
            ctx.fill();
            ctx.fillStyle = "rgba(255, 181, 125, 0.7)";
            ctx.beginPath();
            ctx.arc(eyeW * 0.08, -eyeH * 0.12, Math.max(1, eyeW * 0.028), 0, Math.PI * 2);
            ctx.fill();
            ctx.restore();
        });
    };

    let pointerOffsetX = 0;
    let pointerOffsetY = 0;

    const drawScene = (now) => {
        frameId = requestAnimationFrame(drawScene);
        if (!visible || !width || !height) {
            return;
        }

        const time = reducedMotion ? 3.2 : (now - start) / 1000;
        const rect = finaleElement.getBoundingClientRect();
        const progress = clamp(-rect.top / Math.max(rect.height - window.innerHeight, 1), 0, 1);
        state.progress = progress;
        if (Math.abs(progress - lastProgress) > 0.002) {
            lastProgress = progress;
            onProgress?.(progress);
        }

        const pointer = getPointer();
        pointerOffsetX = (pointer.x / Math.max(width, 1) - 0.5) * width * 0.08;
        pointerOffsetY = (pointer.y / Math.max(height, 1) - 0.5) * height * 0.08;
        ctx.clearRect(0, 0, width, height);
        ctx.globalCompositeOperation = "source-over";
        drawBackground(time, progress);

        const tremorX = Math.sin(time * 13.7) * progress * 1.5;
        const tremorY = Math.cos(time * 11.3) * progress * 0.9;
        const centerX = width * 0.5 + tremorX;
        const centerY = height * 0.5 + tremorY;
        const cycle = reducedMotion ? 2 : (time * 1000) % 7600;
        let blink = 1;
        if (cycle > 7080) {
            const blinkProgress = (cycle - 7080) / 520;
            blink = 1 - Math.sin(blinkProgress * Math.PI);
        }
        const aperture = (0.045 + smoothstep(0.02, 0.36, progress) * 0.955) * blink;
        const portraitLayout = width < 760;
        const eyeWidth = Math.min(width * (portraitLayout ? 1.08 : 0.7), height * 1.24) * (0.72 + progress * 0.4);
        const eyeHeight = eyeWidth * 0.52 * Math.max(0.035, aperture);
        const rx = eyeWidth / 2;
        const ry = Math.max(4, eyeHeight / 2);
        const eyesOpen = smoothstep(0.04, 0.24, progress);

        drawPeripheralEyes(time, progress, aperture);

        ctx.save();
        ctx.translate(centerX, centerY);

        const shadow = ctx.createRadialGradient(0, 0, rx * 0.16, 0, 0, rx * 1.55);
        shadow.addColorStop(0, "rgba(0, 0, 0, 0)");
        shadow.addColorStop(0.44, "rgba(46, 7, 4, 0.28)");
        shadow.addColorStop(0.68, "rgba(24, 3, 2, 0.45)");
        shadow.addColorStop(1, "rgba(0, 0, 0, 0)");
        ctx.fillStyle = shadow;
        ctx.beginPath();
        ctx.ellipse(0, 0, rx * 1.46, Math.max(ry * 2.1, 45), 0, 0, Math.PI * 2);
        ctx.fill();

        ctx.strokeStyle = "rgba(98, 24, 16, 0.52)";
        ctx.lineWidth = Math.max(7, ry * 0.16);
        drawEyeShape(0, 0, rx * 1.035, Math.max(ry * 1.18, 8));
        ctx.stroke();

        drawEyeShape(0, 0, rx, ry);
        ctx.save();
        ctx.clip();

        const sclera = ctx.createRadialGradient(-rx * 0.1, -ry * 0.12, 0, 0, 0, rx);
        sclera.addColorStop(0, "#f0ddc2");
        sclera.addColorStop(0.3, "#dcc4a5");
        sclera.addColorStop(0.64, "#bf987b");
        sclera.addColorStop(0.86, "#825044");
        sclera.addColorStop(1, "#2a0906");
        ctx.fillStyle = sclera;
        ctx.fillRect(-rx, -ry * 1.4, rx * 2, ry * 2.8);

        const scleraGlow = ctx.createRadialGradient(rx * 0.02, 0, 0, 0, 0, rx * 0.78);
        scleraGlow.addColorStop(0, "rgba(255, 180, 120, 0.1)");
        scleraGlow.addColorStop(0.5, "rgba(255, 86, 39, 0.04)");
        scleraGlow.addColorStop(1, "rgba(255, 42, 26, 0)");
        ctx.fillStyle = scleraGlow;
        ctx.fillRect(-rx, -ry * 1.4, rx * 2, ry * 2.8);

        veins.forEach((vein) => {
            const side = vein.side;
            const startX = side * rx;
            const startY = (vein.y - 0.5) * ry * 1.4;
            const endX = side * rx * (0.35 - vein.length * 0.12);
            const endY = startY + vein.lift * ry * 0.7;
            ctx.strokeStyle = `rgba(104, 21, 14, ${vein.alpha})`;
            ctx.lineWidth = vein.width;
            ctx.beginPath();
            ctx.moveTo(startX, startY);
            ctx.quadraticCurveTo(
                side * rx * (0.7 - vein.length * 0.2),
                startY + vein.lift * ry * 1.2,
                endX,
                endY
            );
            ctx.stroke();
        });

        ctx.strokeStyle = "rgba(91, 17, 12, 0.48)";
        ctx.lineWidth = 2.2;
        ctx.beginPath();
        ctx.moveTo(-rx, -ry * 0.06);
        ctx.bezierCurveTo(-rx * 0.56, -ry * 0.34, -rx * 0.32, -ry * 0.12, -rx * 0.06, -ry * 0.24);
        ctx.stroke();
        ctx.strokeStyle = "rgba(91, 17, 12, 0.4)";
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.moveTo(rx, ry * 0.12);
        ctx.bezierCurveTo(rx * 0.56, ry * 0.32, rx * 0.34, ry * 0.08, rx * 0.08, ry * 0.3);
        ctx.stroke();

        const irisRadius = Math.min(ry * 1.72, rx * 0.41);
        const irisX = pointerOffsetX * (0.44 + progress * 0.25);
        const irisY = pointerOffsetY * (0.48 + progress * 0.22) + ry * 0.025;
        const iris = ctx.createRadialGradient(
            irisX - irisRadius * 0.15,
            irisY - irisRadius * 0.18,
            irisRadius * 0.06,
            irisX,
            irisY,
            irisRadius
        );
        iris.addColorStop(0, "#0a0000");
        iris.addColorStop(0.2, "#3b0804");
        iris.addColorStop(0.42, "#9f2f11");
        iris.addColorStop(0.6, "#d85f23");
        iris.addColorStop(0.73, "#ffc07a");
        iris.addColorStop(0.84, "#b64317");
        iris.addColorStop(0.94, "#390804");
        iris.addColorStop(1, "#0a0101");
        ctx.fillStyle = iris;
        ctx.beginPath();
        ctx.arc(irisX, irisY, irisRadius, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = "rgba(16, 2, 1, 0.92)";
        ctx.lineWidth = Math.max(4, irisRadius * 0.045);
        ctx.beginPath();
        ctx.arc(irisX, irisY, irisRadius * 0.985, 0, Math.PI * 2);
        ctx.stroke();

        ctx.save();
        ctx.beginPath();
        ctx.arc(irisX, irisY, irisRadius * 0.98, 0, Math.PI * 2);
        ctx.clip();
        for (let index = 0; index < 104; index += 1) {
            const angle = (index / 104) * Math.PI * 2 + Math.sin(time * 0.16 + index) * 0.03;
            ctx.strokeStyle = index % 3 === 0
                ? "rgba(255, 216, 169, 0.34)"
                : "rgba(25, 4, 2, 0.42)";
            ctx.lineWidth = index % 3 === 0 ? 1.4 : 0.65;
            ctx.beginPath();
            ctx.moveTo(irisX + Math.cos(angle) * irisRadius * 0.28, irisY + Math.sin(angle) * irisRadius * 0.28);
            ctx.lineTo(irisX + Math.cos(angle) * irisRadius, irisY + Math.sin(angle) * irisRadius);
            ctx.stroke();
        }
        ctx.restore();

        const pupilWidth = irisRadius * (0.2 + progress * 0.28);
        const pupilHeight = irisRadius * (0.36 + progress * 0.28);
        ctx.fillStyle = "#020000";
        ctx.beginPath();
        ctx.ellipse(irisX, irisY, pupilWidth, pupilHeight, 0, 0, Math.PI * 2);
        ctx.fill();
        const pupilDepth = ctx.createRadialGradient(
            irisX - pupilWidth * 0.2,
            irisY - pupilHeight * 0.25,
            0,
            irisX,
            irisY,
            Math.max(pupilWidth, pupilHeight)
        );
        pupilDepth.addColorStop(0, "rgba(20, 4, 3, 1)");
        pupilDepth.addColorStop(0.75, "#000");
        pupilDepth.addColorStop(1, "#000");
        ctx.fillStyle = pupilDepth;
        ctx.beginPath();
        ctx.ellipse(irisX, irisY, pupilWidth, pupilHeight, 0, 0, Math.PI * 2);
        ctx.fill();

        const irisGlow = ctx.createRadialGradient(irisX, irisY, irisRadius * 0.2, irisX, irisY, irisRadius * 1.18);
        irisGlow.addColorStop(0, "rgba(255, 147, 82, 0)");
        irisGlow.addColorStop(0.76, "rgba(255, 76, 28, 0.2)");
        irisGlow.addColorStop(1, "rgba(255, 42, 26, 0)");
        ctx.fillStyle = irisGlow;
        ctx.beginPath();
        ctx.arc(irisX, irisY, irisRadius * 1.2, 0, Math.PI * 2);
        ctx.fill();

        ctx.fillStyle = "rgba(255, 248, 235, 0.72)";
        ctx.beginPath();
        ctx.ellipse(
            irisX - irisRadius * 0.31,
            irisY - irisRadius * 0.34,
            irisRadius * 0.12,
            irisRadius * 0.07,
            -0.6,
            0,
            Math.PI * 2
        );
        ctx.fill();
        ctx.fillStyle = "rgba(255, 248, 235, 0.32)";
        ctx.beginPath();
        ctx.arc(irisX + irisRadius * 0.24, irisY + irisRadius * 0.29, irisRadius * 0.045, 0, Math.PI * 2);
        ctx.fill();

        const cornerShade = ctx.createLinearGradient(-rx, 0, rx, 0);
        cornerShade.addColorStop(0, "rgba(59, 10, 7, 0.72)");
        cornerShade.addColorStop(0.16, "rgba(59, 10, 7, 0)");
        cornerShade.addColorStop(0.84, "rgba(59, 10, 7, 0)");
        cornerShade.addColorStop(1, "rgba(59, 10, 7, 0.72)");
        ctx.fillStyle = cornerShade;
        ctx.fillRect(-rx, -ry * 1.3, rx * 2, ry * 2.6);

        innerEyes.forEach((smallEye, index) => {
            const reveal = smoothstep(smallEye.appear, smallEye.appear + 0.12, progress);
            if (reveal <= 0.01) {
                return;
            }
            const smallWidth = rx * smallEye.size;
            const smallHeight = Math.max(2, smallWidth * 0.34 * reveal);
            const smallX = smallEye.x * rx;
            const smallY = smallEye.y * ry;
            const blinkCycle = (time * 0.7 + index * 1.7) % 5.8;
            const smallBlink = blinkCycle > 5.45 ? 0.08 : 1;
            ctx.save();
            ctx.translate(smallX, smallY);
            ctx.rotate(smallEye.angle);
            ctx.globalAlpha = 0.38 + reveal * 0.56;
            ctx.fillStyle = "#cfb294";
            ctx.beginPath();
            ctx.ellipse(0, 0, smallWidth, smallHeight * smallBlink, 0, 0, Math.PI * 2);
            ctx.fill();
            ctx.strokeStyle = "rgba(60, 12, 8, 0.9)";
            ctx.lineWidth = 1;
            ctx.stroke();
            ctx.fillStyle = "#9f2b10";
            ctx.beginPath();
            ctx.arc(pointerOffsetX * 0.06, pointerOffsetY * 0.06, smallWidth * 0.27 * smallBlink, 0, Math.PI * 2);
            ctx.fill();
            ctx.fillStyle = "#080100";
            ctx.beginPath();
            ctx.arc(pointerOffsetX * 0.06, pointerOffsetY * 0.06, smallWidth * 0.12 * smallBlink, 0, Math.PI * 2);
            ctx.fill();
            ctx.fillStyle = "rgba(255, 236, 205, 0.72)";
            ctx.beginPath();
            ctx.arc(-smallWidth * 0.12, -smallHeight * 0.18, Math.max(0.8, smallWidth * 0.035), 0, Math.PI * 2);
            ctx.fill();
            ctx.restore();
        });

        const topWet = ctx.createLinearGradient(0, -ry, 0, ry * 0.1);
        topWet.addColorStop(0, "rgba(0, 0, 0, 0.78)");
        topWet.addColorStop(0.35, "rgba(43, 8, 5, 0.18)");
        topWet.addColorStop(1, "rgba(0, 0, 0, 0)");
        ctx.fillStyle = topWet;
        ctx.fillRect(-rx, -ry * 1.4, rx * 2, ry * 1.5);

        const glare = ctx.createLinearGradient(-rx * 0.5, -ry, rx * 0.35, ry * 0.4);
        glare.addColorStop(0, "rgba(255, 245, 225, 0.22)");
        glare.addColorStop(0.42, "rgba(255, 245, 225, 0.04)");
        glare.addColorStop(1, "rgba(255, 245, 225, 0)");
        ctx.fillStyle = glare;
        ctx.beginPath();
        ctx.ellipse(-rx * 0.16, -ry * 0.48, rx * 0.5, ry * 0.2, -0.12, 0, Math.PI * 2);
        ctx.fill();

        ctx.restore();

        drawEyeShape(0, 0, rx, ry);
        ctx.strokeStyle = "rgba(24, 3, 2, 0.96)";
        ctx.lineWidth = Math.max(3, 4 + progress * 6);
        ctx.shadowColor = "rgba(255, 63, 33, 0.42)";
        ctx.shadowBlur = 26 + progress * 40;
        ctx.stroke();
        ctx.shadowBlur = 0;

        ctx.strokeStyle = `rgba(218, 93, 54, ${0.18 + progress * 0.18})`;
        ctx.lineWidth = Math.max(1, 1 + progress * 1.5);
        drawEyeShape(0, 0, rx * 0.985, ry * 0.94);
        ctx.stroke();

        const lidGradient = ctx.createLinearGradient(0, -ry * 2.1, 0, -ry * 0.5);
        lidGradient.addColorStop(0, "rgba(19, 3, 2, 0)");
        lidGradient.addColorStop(0.45, "rgba(73, 15, 11, 0.55)");
        lidGradient.addColorStop(0.8, "rgba(14, 2, 1, 0.9)");
        lidGradient.addColorStop(1, "rgba(6, 1, 1, 1)");
        ctx.fillStyle = lidGradient;
        ctx.beginPath();
        ctx.ellipse(0, -ry * 0.44, rx * 1.02, ry * 1.18, 0, Math.PI, Math.PI * 2);
        ctx.lineTo(-rx * 1.02, -ry * 0.45);
        ctx.closePath();
        ctx.fill();

        const lowerGradient = ctx.createLinearGradient(0, ry * 0.4, 0, ry * 2.2);
        lowerGradient.addColorStop(0, "rgba(20, 4, 3, 0.76)");
        lowerGradient.addColorStop(0.6, "rgba(88, 20, 14, 0.34)");
        lowerGradient.addColorStop(1, "rgba(15, 3, 2, 0)");
        ctx.fillStyle = lowerGradient;
        ctx.beginPath();
        ctx.ellipse(0, ry * 0.5, rx * 1.02, ry * 0.78, 0, 0, Math.PI);
        ctx.lineTo(rx * 1.02, ry * 0.54);
        ctx.closePath();
        ctx.fill();

        ctx.strokeStyle = `rgba(113, 28, 17, ${0.14 + eyesOpen * 0.1})`;
        ctx.lineWidth = 1;
        for (let crease = 0; crease < 3; crease += 1) {
            ctx.beginPath();
            ctx.ellipse(
                0,
                -ry * (0.38 + crease * 0.16),
                rx * (0.74 + crease * 0.08),
                ry * (0.35 + crease * 0.08),
                0,
                Math.PI * 1.06,
                Math.PI * 1.94
            );
            ctx.stroke();
        }

        ctx.restore();

        if (!reducedMotion) {
            const glitchChance = Math.random();
            if (glitchChance > 0.987 - progress * 0.012) {
                const glitchY = Math.random() * height;
                const glitchHeight = 2 + Math.random() * 24;
                ctx.fillStyle = Math.random() > 0.5 ? "rgba(255, 79, 31, 0.09)" : "rgba(0, 0, 0, 0.35)";
                ctx.fillRect(0, glitchY, width, glitchHeight);
            }
        }

        const edgeShadow = ctx.createRadialGradient(
            width * 0.5,
            height * 0.46,
            Math.min(width, height) * 0.2,
            width * 0.5,
            height * 0.5,
            Math.max(width, height) * 0.68
        );
        edgeShadow.addColorStop(0, "rgba(0, 0, 0, 0)");
        edgeShadow.addColorStop(0.7, "rgba(0, 0, 0, 0.22)");
        edgeShadow.addColorStop(1, "rgba(0, 0, 0, 0.92)");
        ctx.fillStyle = edgeShadow;
        ctx.fillRect(0, 0, width, height);
    };

    resize();
    window.addEventListener("resize", resize);

    let visibilityObserver;
    if ("IntersectionObserver" in window) {
        visibilityObserver = new IntersectionObserver((entries) => {
            visible = entries[0]?.isIntersecting ?? false;
        }, { threshold: 0 });
        visibilityObserver.observe(finaleElement);
    } else {
        visible = true;
    }

    frameId = requestAnimationFrame(drawScene);

    return {
        getProgress: () => state.progress,
        destroy: () => {
            cancelAnimationFrame(frameId);
            visibilityObserver?.disconnect();
        }
    };
}

export function initReelCanvas(canvas) {
    if (!canvas) {
        return null;
    }

    let frameId = 0;
    let active = false;
    let width = 0;
    let height = 0;
    const random = mulberry32(1047);
    const dust = Array.from({ length: 90 }, () => ({
        x: random(),
        y: random(),
        size: random() * 1.8 + 0.3,
        speed: random() * 0.03 + 0.005
    }));
    const start = performance.now();

    const resize = () => {
        const fitted = fitCanvas(canvas);
        width = fitted.width;
        height = fitted.height;
    };

    const draw = (now) => {
        frameId = requestAnimationFrame(draw);
        if (!active || !width || !height) {
            return;
        }
        const time = (now - start) / 1000;
        const ctx = canvas.getContext("2d");
        ctx.fillStyle = "#070605";
        ctx.fillRect(0, 0, width, height);

        const glow = ctx.createRadialGradient(
            width * 0.5,
            height * 0.48,
            0,
            width * 0.5,
            height * 0.48,
            width * 0.48
        );
        glow.addColorStop(0, "rgba(255, 79, 31, 0.18)");
        glow.addColorStop(0.4, "rgba(77, 17, 10, 0.12)");
        glow.addColorStop(1, "rgba(0, 0, 0, 0)");
        ctx.fillStyle = glow;
        ctx.fillRect(0, 0, width, height);

        ctx.save();
        ctx.translate(width * 0.5, height * 0.47);
        ctx.rotate(-0.16 + Math.sin(time * 0.24) * 0.04);
        for (let ring = 0; ring < 8; ring += 1) {
            const ringRadius = Math.min(width, height) * (0.08 + ring * 0.042);
            ctx.strokeStyle = `rgba(255, 79, 31, ${0.42 - ring * 0.035})`;
            ctx.lineWidth = ring === 0 ? 2 : 0.8;
            ctx.beginPath();
            ctx.ellipse(0, 0, ringRadius * 1.72, ringRadius, 0, 0, Math.PI * 2);
            ctx.stroke();
        }
        ctx.beginPath();
        ctx.moveTo(-width * 0.35, 0);
        ctx.lineTo(width * 0.35, 0);
        ctx.strokeStyle = "rgba(216, 255, 69, 0.2)";
        ctx.stroke();
        ctx.restore();

        dust.forEach((particle) => {
            const y = ((particle.y + time * particle.speed) % 1) * height;
            ctx.fillStyle = `rgba(244, 241, 234, ${0.08 + particle.size * 0.08})`;
            ctx.beginPath();
            ctx.arc(particle.x * width, y, particle.size, 0, Math.PI * 2);
            ctx.fill();
        });

        ctx.fillStyle = "rgba(244, 241, 234, 0.9)";
        ctx.font = `${Math.round(width * 0.055)}px 'Archivo Black', sans-serif`;
        ctx.letterSpacing = "0.04em";
        ctx.fillText("ORDER", width * 0.5 - width * 0.134, height * 0.52, width * 0.28);

        ctx.fillStyle = "rgba(255, 79, 31, 0.8)";
        ctx.font = "9px 'DM Mono', monospace";
        ctx.fillText("STILL RUNNING", width * 0.5 - width * 0.064, height * 0.57);

        if (Math.random() > 0.96) {
            ctx.fillStyle = "rgba(255, 255, 255, 0.04)";
            ctx.fillRect(0, Math.random() * height, width, 1 + Math.random() * 3);
        }
    };

    resize();
    window.addEventListener("resize", resize);
    frameId = requestAnimationFrame(draw);

    return {
        start: () => {
            active = true;
            resize();
        },
        stop: () => {
            active = false;
        }
    };
}

export function initScareCanvas(canvas) {
    if (!canvas) {
        return null;
    }

    const ctx = canvas.getContext("2d");
    const offscreen = document.createElement("canvas");
    const offCtx = offscreen.getContext("2d");
    const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const random = mulberry32(470047);
    let width = 0;
    let height = 0;
    let dpr = 1;
    let active = false;
    let frameId = 0;
    let startedAt = 0;

    const pores = Array.from({ length: 170 }, () => ({
        x: (random() - 0.5) * 1.8,
        y: (random() - 0.5) * 2,
        radius: 0.002 + random() * 0.006,
        alpha: 0.04 + random() * 0.12
    }));

    const veins = Array.from({ length: 34 }, () => {
        const side = random() > 0.5 ? 1 : -1;
        return {
            side,
            startX: 0.12 + random() * 0.38,
            startY: -0.4 + random() * 0.86,
            bendX: 0.1 + random() * 0.3,
            bendY: (random() - 0.5) * 0.6,
            endX: 0.65 + random() * 0.28,
            endY: (random() - 0.5) * 0.95,
            width: 0.002 + random() * 0.006,
            alpha: 0.12 + random() * 0.3
        };
    });

    const resize = () => {
        const dprNow = Math.min(window.devicePixelRatio || 1, 2);
        const rect = canvas.getBoundingClientRect();
        width = Math.max(1, Math.round(rect.width));
        height = Math.max(1, Math.round(rect.height));
        dpr = dprNow;
        [
            [canvas, ctx],
            [offscreen, offCtx]
        ].forEach(([target, targetCtx]) => {
            target.width = Math.round(width * dpr);
            target.height = Math.round(height * dpr);
            targetCtx.setTransform(dpr, 0, 0, dpr, 0, 0);
        });
    };

    const headPath = (target) => {
        const base = Math.min(width, height) * 0.5;
        target.beginPath();
        target.moveTo(0, -base * 1.08);
        target.bezierCurveTo(base * 0.62, -base * 1.08, base * 0.96, -base * 0.55, base * 0.9, -base * 0.02);
        target.bezierCurveTo(base * 0.88, base * 0.56, base * 0.52, base * 0.9, base * 0.11, base * 1);
        target.bezierCurveTo(-base * 0.19, base * 1.08, -base * 0.78, base * 0.94, -base * 0.92, base * 0.36);
        target.bezierCurveTo(-base * 1.05, -base * 0.3, -base * 0.64, -base * 1.04, 0, -base * 1.08);
        target.closePath();
    };

    const drawEye = (target, x, y, rx, ry, rotation, pupilWide, accent) => {
        target.save();
        target.translate(x, y);
        target.rotate(rotation);

        const socket = target.createRadialGradient(0, 0, 0, 0, 0, rx * 1.25);
        socket.addColorStop(0, "#000");
        socket.addColorStop(0.64, "rgba(13, 2, 2, 0.98)");
        socket.addColorStop(0.88, "rgba(79, 15, 10, 0.7)");
        socket.addColorStop(1, "rgba(22, 4, 3, 0)");
        target.fillStyle = socket;
        target.beginPath();
        target.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2);
        target.fill();

        target.fillStyle = "rgba(0, 0, 0, 0.92)";
        target.beginPath();
        target.ellipse(0, 0, rx * 0.82, ry * 0.88, 0, 0, Math.PI * 2);
        target.fill();

        target.fillStyle = "rgba(88, 20, 14, 0.34)";
        target.beginPath();
        target.ellipse(0, 0, rx * 0.43, ry * 0.62, 0, 0, Math.PI * 2);
        target.fill();

        const irisRadius = ry * 0.36;
        const iris = target.createRadialGradient(
            -rx * 0.1,
            -ry * 0.1,
            0,
            0,
            0,
            irisRadius * 1.5
        );
        iris.addColorStop(0, "#1b0302");
        iris.addColorStop(0.36, "#6d160a");
        iris.addColorStop(0.62, accent);
        iris.addColorStop(0.84, "#4d0f08");
        iris.addColorStop(1, "rgba(10, 0, 0, 0)");
        target.fillStyle = iris;
        target.beginPath();
        target.arc(0, 0, irisRadius * 1.38, 0, Math.PI * 2);
        target.fill();

        target.fillStyle = "#060000";
        target.beginPath();
        target.ellipse(0, 0, irisRadius * pupilWide * 0.8, irisRadius * 1.18, 0, 0, Math.PI * 2);
        target.fill();

        target.fillStyle = "rgba(255, 236, 210, 0.74)";
        target.beginPath();
        target.arc(-rx * 0.08, -ry * 0.1, Math.max(1.5, rx * 0.025), 0, Math.PI * 2);
        target.fill();

        target.strokeStyle = "rgba(34, 5, 3, 0.9)";
        target.lineWidth = Math.max(1.5, ry * 0.035);
        target.beginPath();
        target.ellipse(0, 0, rx * 0.82, ry * 0.88, 0, 0, Math.PI * 2);
        target.stroke();
        target.restore();
    };

    const drawMouth = (target, x, y, rx, ry, time) => {
        target.save();
        target.translate(x, y);

        const maw = new Path2D();
        maw.moveTo(-rx, 0);
        maw.bezierCurveTo(-rx * 0.78, -ry * 0.9, -rx * 0.22, -ry * 1.04, -rx * 0.04, -ry);
        maw.bezierCurveTo(rx * 0.28, -ry * 1.08, rx * 0.76, -ry * 0.7, rx, 0);
        maw.bezierCurveTo(rx * 0.66, ry * 0.92, rx * 0.22, ry * 1.08, 0, ry);
        maw.bezierCurveTo(-rx * 0.4, ry * 1.02, -rx * 0.82, ry * 0.75, -rx, 0);
        maw.closePath();

        const throat = target.createRadialGradient(0, 0, 0, 0, 0, ry * 1.1);
        throat.addColorStop(0, "#000");
        throat.addColorStop(0.5, "#090000");
        throat.addColorStop(0.84, "#340604");
        throat.addColorStop(1, "#120201");
        target.fillStyle = throat;
        target.fill(maw);
        target.strokeStyle = "rgba(66, 11, 7, 0.94)";
        target.lineWidth = Math.max(2, rx * 0.025);
        target.stroke(maw);

        target.save();
        target.clip(maw);

        const tongue = target.createRadialGradient(0, ry * 0.5, 0, 0, ry * 0.5, rx * 0.72);
        tongue.addColorStop(0, "rgba(117, 18, 13, 0.9)");
        tongue.addColorStop(0.65, "rgba(46, 5, 4, 0.82)");
        tongue.addColorStop(1, "rgba(8, 0, 0, 0)");
        target.fillStyle = tongue;
        target.beginPath();
        target.ellipse(0, ry * 0.55, rx * 0.58, ry * 0.34, 0, 0, Math.PI * 2);
        target.fill();

        const teethTop = 11;
        for (let index = 0; index < teethTop; index += 1) {
            const ratio = (index + 0.5) / teethTop;
            const toothW = (rx * 2 / teethTop) * (0.5 + random() * 0.45);
            const toothH = ry * (0.13 + random() * 0.37);
            const toothX = -rx + ratio * rx * 2;
            target.fillStyle = index % 3 === 0 ? "#d7ccb6" : "#b7a58d";
            target.beginPath();
            target.moveTo(toothX - toothW / 2, -ry * 0.9);
            target.lineTo(toothX + toothW / 2, -ry * 0.9);
            target.lineTo(toothX + (random() - 0.5) * toothW * 0.3, -ry * 0.9 + toothH);
            target.closePath();
            target.fill();
        }

        const teethBottom = 9;
        for (let index = 0; index < teethBottom; index += 1) {
            const ratio = (index + 0.5) / teethBottom;
            const toothW = (rx * 2 / teethBottom) * (0.45 + random() * 0.45);
            const toothH = ry * (0.12 + random() * 0.3);
            const toothX = -rx + ratio * rx * 2;
            target.fillStyle = index % 2 === 0 ? "#cdbfa5" : "#ad9981";
            target.beginPath();
            target.moveTo(toothX - toothW / 2, ry * 0.9);
            target.lineTo(toothX + toothW / 2, ry * 0.9);
            target.lineTo(toothX + (random() - 0.5) * toothW * 0.35, ry * 0.9 - toothH);
            target.closePath();
            target.fill();
        }

        for (let index = 0; index < 3; index += 1) {
            const offset = Math.sin(time * 3 + index * 2) * rx * 0.06;
            target.strokeStyle = "rgba(190, 152, 126, 0.3)";
            target.lineWidth = 1.2;
            target.beginPath();
            target.moveTo(-rx * 0.3 + index * rx * 0.28, -ry * 0.7);
            target.quadraticCurveTo(offset, 0, -rx * 0.1 + index * rx * 0.2, ry * 0.7);
            target.stroke();
        }
        target.restore();
        target.restore();
    };

    const drawFace = (time) => {
        const target = offCtx;
        const base = width < 700
            ? Math.max(width * 0.88, height * 0.43)
            : Math.min(width, height) * 0.65;
        const cx = width * 0.5;
        const cy = height * 0.54;
        const jitter = reducedMotion ? 0 : 1;
        const shakeX = Math.sin(time * 31) * 12 * jitter + (Math.random() - 0.5) * 5 * jitter;
        const shakeY = Math.cos(time * 27) * 9 * jitter + (Math.random() - 0.5) * 4 * jitter;
        const scale = 0.94 + Math.min(time * 4, 1) * 0.12;

        target.setTransform(dpr, 0, 0, dpr, 0, 0);
        target.clearRect(0, 0, width, height);

        const wash = target.createRadialGradient(width * 0.5, height * 0.44, 0, width * 0.5, height * 0.5, Math.max(width, height) * 0.8);
        wash.addColorStop(0, "#160303");
        wash.addColorStop(0.42, "#080101");
        wash.addColorStop(1, "#000");
        target.fillStyle = wash;
        target.fillRect(0, 0, width, height);

        target.save();
        target.translate(cx + shakeX, cy + shakeY);
        target.rotate(Math.sin(time * 23) * 0.018 * jitter);
        target.scale(scale, scale * 1.02);

        target.fillStyle = "rgba(0, 0, 0, 0.7)";
        headPath(target);
        target.save();
        target.scale(1.12, 1.12);
        target.fill();
        target.restore();

        const skin = target.createRadialGradient(-base * 0.32, -base * 0.38, base * 0.04, 0, 0, base * 1.12);
        skin.addColorStop(0, "#bfae96");
        skin.addColorStop(0.26, "#9d816c");
        skin.addColorStop(0.52, "#765044");
        skin.addColorStop(0.78, "#371813");
        skin.addColorStop(1, "#0b0201");
        headPath(target);
        target.fillStyle = skin;
        target.fill();

        target.save();
        headPath(target);
        target.clip();

        const shadow = target.createLinearGradient(0, -base, 0, base);
        shadow.addColorStop(0, "rgba(255, 238, 210, 0.1)");
        shadow.addColorStop(0.38, "rgba(25, 4, 3, 0.14)");
        shadow.addColorStop(0.7, "rgba(8, 1, 1, 0.7)");
        shadow.addColorStop(1, "rgba(0, 0, 0, 0.96)");
        target.fillStyle = shadow;
        target.fillRect(-base, -base, base * 2, base * 2);

        const cheekLight = target.createRadialGradient(-base * 0.34, base * 0.08, 0, -base * 0.34, base * 0.08, base * 0.42);
        cheekLight.addColorStop(0, "rgba(255, 216, 180, 0.13)");
        cheekLight.addColorStop(1, "rgba(255, 228, 197, 0)");
        target.fillStyle = cheekLight;
        target.fillRect(-base, -base, base * 2, base * 2);

        const rim = target.createLinearGradient(-base, 0, base, 0);
        rim.addColorStop(0, "rgba(255, 52, 22, 0.22)");
        rim.addColorStop(0.2, "rgba(255, 52, 22, 0)");
        rim.addColorStop(0.82, "rgba(0, 0, 0, 0.2)");
        rim.addColorStop(1, "rgba(0, 0, 0, 0.7)");
        target.fillStyle = rim;
        target.fillRect(-base, -base, base * 2, base * 2);

        veins.forEach((vein) => {
            const side = vein.side;
            target.strokeStyle = `rgba(54, 8, 6, ${vein.alpha})`;
            target.lineWidth = base * vein.width;
            target.beginPath();
            target.moveTo(side * vein.startX * base, vein.startY * base);
            target.quadraticCurveTo(
                side * (vein.startX + vein.bendX) * base,
                vein.bendY * base,
                side * vein.endX * base,
                vein.endY * base
            );
            target.stroke();
        });

        pores.forEach((pore) => {
            target.fillStyle = `rgba(32, 9, 6, ${pore.alpha})`;
            target.beginPath();
            target.arc(pore.x * base, pore.y * base, base * pore.radius, 0, Math.PI * 2);
            target.fill();
        });

        target.fillStyle = "rgba(22, 4, 3, 0.45)";
        target.beginPath();
        target.ellipse(-base * 0.38, -base * 0.34, base * 0.32, base * 0.13, -0.12, 0, Math.PI * 2);
        target.ellipse(base * 0.38, -base * 0.36, base * 0.29, base * 0.11, 0.1, 0, Math.PI * 2);
        target.fill();

        drawEye(target, -base * 0.4, -base * 0.16, base * 0.28, base * 0.17, -0.16, 0.32, "#d8753c");
        drawEye(target, base * 0.38, -base * 0.2, base * 0.25, base * 0.155, 0.13, 0.28, "#c86537");
        drawEye(target, 0, -base * 0.49, base * 0.115, base * 0.06, 0, 0.45, "#c68b5a");

        target.strokeStyle = "rgba(45, 6, 4, 0.38)";
        target.lineWidth = base * 0.018;
        target.beginPath();
        target.moveTo(-base * 0.34, -base * 0.02);
        target.bezierCurveTo(-base * 0.3, base * 0.16, -base * 0.26, base * 0.28, -base * 0.32, base * 0.4);
        target.moveTo(base * 0.32, -base * 0.05);
        target.bezierCurveTo(base * 0.28, base * 0.12, base * 0.3, base * 0.24, base * 0.35, base * 0.36);
        target.stroke();

        target.fillStyle = "rgba(6, 1, 1, 0.86)";
        target.beginPath();
        target.ellipse(-base * 0.055, base * 0.1, base * 0.035, base * 0.075, 0.16, 0, Math.PI * 2);
        target.ellipse(base * 0.055, base * 0.1, base * 0.035, base * 0.075, -0.16, 0, Math.PI * 2);
        target.fill();

        target.fillStyle = "rgba(25, 4, 3, 0.35)";
        target.beginPath();
        target.ellipse(0, base * 0.09, base * 0.17, base * 0.06, 0, 0, Math.PI * 2);
        target.fill();

        drawMouth(target, 0, base * 0.38, base * 0.44, base * 0.34, time);

        target.strokeStyle = "rgba(20, 3, 2, 0.46)";
        target.lineWidth = base * 0.012;
        for (let index = 0; index < 4; index += 1) {
            target.beginPath();
            target.ellipse(0, -base * 0.54, base * (0.18 + index * 0.015), base * (0.07 + index * 0.04), 0, Math.PI * 1.04, Math.PI * 1.96);
            target.stroke();
        }

        target.restore();

        target.strokeStyle = "rgba(18, 3, 2, 0.72)";
        target.lineWidth = base * 0.02;
        headPath(target);
        target.stroke();
        target.restore();
    };

    const draw = (now) => {
        if (!active) {
            return;
        }
        const time = reducedMotion ? 0.6 : (now - startedAt) / 1000;
        drawFace(time);

        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
        ctx.clearRect(0, 0, width, height);
        ctx.fillStyle = "#000";
        ctx.fillRect(0, 0, width, height);
        ctx.drawImage(offscreen, 0, 0, width, height);

        if (!reducedMotion) {
            for (let slice = 0; slice < 4; slice += 1) {
                const sourceY = (0.12 + slice * 0.23 + Math.sin(time * 31 + slice) * 0.04) * height;
                const sliceHeight = Math.max(8, height * (0.012 + Math.random() * 0.045));
                const offset = (Math.random() - 0.5) * width * 0.08;
                ctx.globalAlpha = 0.6;
                ctx.drawImage(
                    offscreen,
                    0,
                    sourceY * dpr,
                    width * dpr,
                    sliceHeight * dpr,
                    offset,
                    sourceY,
                    width,
                    sliceHeight
                );
                ctx.globalAlpha = 1;
            }

            ctx.globalCompositeOperation = "screen";
            for (let bar = 0; bar < 3; bar += 1) {
                const barY = (Math.sin(time * 19 + bar * 2.7) * 0.5 + 0.5) * height;
                ctx.fillStyle = bar % 2 === 0 ? "rgba(255, 21, 8, 0.11)" : "rgba(10, 194, 255, 0.07)";
                ctx.fillRect(0, barY, width, 2 + Math.random() * 7);
            }
            ctx.globalCompositeOperation = "source-over";

            if (Math.random() > 0.7) {
                ctx.fillStyle = "rgba(255, 255, 255, 0.05)";
                ctx.fillRect(0, Math.random() * height, width, 1 + Math.random() * 3);
            }
        }

        const vignette = ctx.createRadialGradient(width * 0.5, height * 0.47, Math.min(width, height) * 0.22, width * 0.5, height * 0.5, Math.max(width, height) * 0.7);
        vignette.addColorStop(0, "rgba(0, 0, 0, 0)");
        vignette.addColorStop(0.7, "rgba(0, 0, 0, 0.34)");
        vignette.addColorStop(1, "rgba(0, 0, 0, 0.92)");
        ctx.fillStyle = vignette;
        ctx.fillRect(0, 0, width, height);

        frameId = requestAnimationFrame(draw);
    };

    const start = () => {
        active = true;
        resize();
        startedAt = performance.now();
        cancelAnimationFrame(frameId);
        frameId = requestAnimationFrame(draw);
    };

    const stop = () => {
        active = false;
        cancelAnimationFrame(frameId);
        frameId = 0;
    };

    window.addEventListener("resize", () => {
        if (active) {
            resize();
        }
    });

    return { start, stop };
}
