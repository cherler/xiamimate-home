/* Word cloud adapted from the original homepage. All content is local. */
(() => {
    const cv = document.querySelector(".mp-mist"), board = cv?.parentElement;
    if (!cv || !board)
        return;
    const ctx = cv.getContext("2d");
    if (!ctx)
        return;
    const motion = matchMedia("(prefers-reduced-motion: reduce)");
    let reduce = motion.matches;
    const vocab = window.XIAMI_VOCAB;
    const FACE = '"PingFang SC","Hiragino Sans GB","Microsoft YaHei",system-ui,sans-serif';
    let boxes = [], ws = [], CW = 0, CH = 0, dpr = 1, raf = 0, last = 0, hot = -1, clock = 0;
    let band = { top: 0, bot: 0 };
    const layout = () => {
        dpr = Math.min(devicePixelRatio || 1, 2);
        CW = board.clientWidth;
        CH = board.clientHeight;
        cv.width = CW * dpr;
        cv.height = CH * dpr;
        cv.style.width = CW + "px";
        cv.style.height = CH + "px";
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
        const base = board.getBoundingClientRect();
        const grid = board.querySelector(".mp-grid");
        if (grid) {
            const g = grid.getBoundingClientRect();
            band = { top: g.top - base.top - 74, bot: g.bottom - base.top + 74 };
        }
        else
            band = { top: 0, bot: CH };
        boxes = [];
        board.querySelectorAll(".mp-card:not([hidden])").forEach((d, i) => {
            const r = d.getBoundingClientRect();
            boxes.push({ key: d.dataset.key ?? "", x: r.left - base.left, y: r.top - base.top, w: r.width, h: r.height,
                tint: getComputedStyle(d).getPropertyValue("--tint").trim() || "12,148,136", acc: 0, seq: i * 5, wind: 1 });
        });
        ws = [];
        for (let k = 0; k < 7; k++)
            boxes.forEach((b) => spawn(b, Math.random() * 5));
        if (reduce) {
            for (let q = 0; q < 6; q++)
                step(0.4);
            draw();
        }
    };
    const spawn = (b, age) => {
        const v = vocab[b.key];
        if (!v || CW < 760 || ws.length > 84)
            return;
        const big = Math.random() < 0.3;
        const pool = big ? v.big : v.small;
        const side = Math.random();
        let x, y, vx, vy;
        if (side < 0.42) {
            x = b.x + Math.random() * b.w;
            y = b.y;
            vx = (x - (b.x + b.w / 2)) / b.w * 16;
            vy = -13 - Math.random() * 9;
        }
        else if (side < 0.84) {
            x = b.x + Math.random() * b.w;
            y = b.y + b.h;
            vx = (x - (b.x + b.w / 2)) / b.w * 16;
            vy = 9 + Math.random() * 7;
        }
        else if (side < 0.92) {
            x = b.x;
            y = b.y + Math.random() * b.h;
            vx = -11 - Math.random() * 7;
            vy = -5 - Math.random() * 6;
        }
        else {
            x = b.x + b.w;
            y = b.y + Math.random() * b.h;
            vx = 11 + Math.random() * 7;
            vy = -5 - Math.random() * 6;
        }
        ws.push({ b, t: pool[b.seq++ % pool.length], size: big ? 14.5 : 11.5, wt: big ? 650 : 600,
            alpha: big ? 0.46 : 0.32, x, y, vx, vy, age, life: (big ? 7 : 5.5) * (0.85 + Math.random() * 0.3) });
    };
    const step = (dt) => {
        clock += dt;
        const breath = 0.8 + 0.2 * Math.sin(clock * 0.8);
        boxes.forEach((b, i) => {
            b.acc += (hot === i ? 3.4 : hot === -1 ? 1.5 : 0.6) * breath * dt;
            while (b.acc >= 1) {
                b.acc -= 1;
                spawn(b, 0);
            }
            const want = hot === i ? 2.1 : 1;
            b.wind += (want - b.wind) * Math.min(1, dt * (want > b.wind ? 6 : 2.5));
        });
        for (let j = ws.length - 1; j >= 0; j--) {
            const w = ws[j], wind = w.b.wind;
            w.age += dt + dt * (wind - 1) * 0.5;
            if (w.age > w.life || w.y < band.top || w.y > band.bot) {
                ws.splice(j, 1);
                continue;
            }
            w.vx *= (1 - 0.55 * dt);
            w.vy *= (1 - 0.55 * dt);
            w.x += w.vx * dt * wind;
            w.y += w.vy * dt * wind;
        }
    };
    const draw = () => {
        ctx.clearRect(0, 0, CW, CH);
        ctx.textBaseline = "middle";
        ctx.textAlign = "center";
        for (const w of ws) {
            const k = w.age / w.life;
            const f = k < 0.15 ? k / 0.15 : k > 0.55 ? 1 - (k - 0.55) / 0.45 : 1;
            const bi = boxes.indexOf(w.b);
            const lit = hot === bi ? 1.7 : hot === -1 ? 1 : 0.45;
            const a = w.alpha * f * lit;
            if (a <= 0.004)
                continue;
            ctx.font = `${w.wt} ${w.size}px ${FACE}`;
            ctx.letterSpacing = (w.size * 0.05).toFixed(1) + "px";
            ctx.fillStyle = `rgba(${w.b.tint},${a.toFixed(4)})`;
            ctx.fillText(w.t, w.x, w.y);
        }
    };
    const frame = (now) => {
        const dt = Math.min((now - last) / 1000, 0.05);
        last = now;
        step(dt);
        draw();
        raf = requestAnimationFrame(frame);
    };
    const start = () => { if (!raf) {
        last = performance.now();
        raf = requestAnimationFrame(frame);
    } };
    const stop = () => { if (raf) {
        cancelAnimationFrame(raf);
        raf = 0;
    } };
    const over = (e) => {
        const d = e.target.closest?.(".mp-card");
        if (!d)
            return;
        hot = Array.from(board.querySelectorAll(".mp-card:not([hidden])")).indexOf(d);
    };
    const out = () => { hot = -1; };
    const onVis = () => { document.hidden ? stop() : (reduce ? draw() : start()); };
    motion.addEventListener("change", () => { reduce = motion.matches; stop(); layout(); if (!reduce && !document.hidden)
        start(); });
    board.addEventListener("focusin", over);
    board.addEventListener("focusout", out);
    layout();
    if (reduce) {
        for (let q = 0; q < 6; q++)
            step(0.4);
        draw();
    }
    else
        start();
    board.addEventListener("pointerover", over);
    board.addEventListener("pointerleave", out);
    addEventListener("resize", layout);
    document.addEventListener("visibilitychange", onVis);
})();
document.addEventListener("click", (event) => {
    for (const menu of document.querySelectorAll(".module-menu[open]")) {
        if (!menu.contains(event.target))
            menu.open = false;
    }
});
document.addEventListener("keydown", (event) => {
    if (event.key !== "Escape")
        return;
    for (const menu of document.querySelectorAll(".module-menu[open]")) {
        menu.open = false;
        menu.querySelector("summary").focus();
    }
});
