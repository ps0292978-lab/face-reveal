(() => {
  "use strict";

  const canvas = document.getElementById("scene");
  const ctx = canvas.getContext("2d");
  const intro = document.getElementById("intro");
  const startButton = document.getElementById("start");
  const terminal = document.getElementById("terminal");
  const terminalText = document.getElementById("terminalText");
  const caption = document.getElementById("caption");
  const errorBox = document.getElementById("error");

  // Keep photo.jpg in the same folder as index.html.
  const photo = new Image();
  photo.src = "photo.jpg";

  const glyphs = "@#%*+=-:. ";
  const lines = [
    "Loading portrait data...",
    "Sampling image luminance...",
    "Mapping facial details...",
    "Converting pixels to characters...",
    "Building particle field...",
    "Reconstructing portrait...",
    "Render sequence initialized."
  ];

  let W = 0, H = 0, dpr = 1;
  let targets = [];
  let started = false;
  let startTime = 0;
  let raf = 0;
  let resizeTimer = 0;
  let cellW = 6, cellH = 9;

  function setError(message) {
    errorBox.textContent = message;
    startButton.disabled = true;
    startButton.textContent = "PHOTO NOT READY";
  }

  function resizeCanvas() {
    W = window.innerWidth;
    H = window.innerHeight;
    dpr = Math.min(window.devicePixelRatio || 1, 1.5);
    canvas.width = Math.round(W * dpr);
    canvas.height = Math.round(H * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    if (photo.complete && photo.naturalWidth) buildPortrait();
  }

  function buildPortrait() {
    targets = [];
    const mobile = W < 650;
    cellW = mobile ? 5.2 : 6.8;
    cellH = mobile ? 7.5 : 9.5;

    const maxW = W * 0.96;
    const maxH = H * 0.78;
    const scale = Math.min(maxW / photo.naturalWidth, maxH / photo.naturalHeight);
    const iw = Math.max(1, Math.floor(photo.naturalWidth * scale));
    const ih = Math.max(1, Math.floor(photo.naturalHeight * scale));

    const buffer = document.createElement("canvas");
    buffer.width = iw;
    buffer.height = ih;
    const bctx = buffer.getContext("2d", { willReadFrequently: true });
    bctx.drawImage(photo, 0, 0, iw, ih);

    let pixels;
    try {
      pixels = bctx.getImageData(0, 0, iw, ih).data;
    } catch (err) {
      setError("Photo access blocked. Keep photo.jpg beside the website files.");
      return;
    }

    const ox = (W - iw) / 2;
    const oy = (H - ih) / 2;
    const cols = Math.ceil(iw / cellW);
    const rows = Math.ceil(ih / cellH);
    const total = cols * rows;

    for (let row = 0; row < rows; row++) {
      for (let col = 0; col < cols; col++) {
        const sx = Math.min(iw - 1, Math.floor(col * cellW));
        const sy = Math.min(ih - 1, Math.floor(row * cellH));
        const i = (sy * iw + sx) * 4;
        const a = pixels[i + 3];
        if (a < 32) continue;

        const r = pixels[i], g = pixels[i + 1], b = pixels[i + 2];
        const lum = 0.2126 * r + 0.7152 * g + 0.0722 * b;
        // Use denser glyphs for darker pixels, lighter glyphs for bright pixels.
        const glyphIndex = Math.round((1 - lum / 255) * (glyphs.length - 1));
        const glyph = glyphs[Math.max(0, Math.min(glyphs.length - 1, glyphIndex))];
        if (glyph === " ") continue;

        const tx = ox + col * cellW;
        const ty = oy + row * cellH;
        const delay = (row / rows) * 1.6 + Math.random() * 1.15;
        const angle = Math.random() * Math.PI * 2;
        const radius = Math.max(W, H) * (0.35 + Math.random() * 0.45);

        targets.push({
          x: W / 2 + Math.cos(angle) * radius,
          y: H / 2 + Math.sin(angle) * radius,
          tx, ty, glyph, lum, delay,
          size: cellH,
          seed: Math.random() * 10
        });
      }
    }

    if (!targets.length) {
      setError("Could not create portrait from this photo.");
      return;
    }
    startButton.disabled = false;
    startButton.textContent = "REVEAL THE PORTRAIT";
    errorBox.textContent = "";
  }

  function typeTerminal() {
    let index = 0;
    terminalText.textContent = "";
    const timer = setInterval(() => {
      if (index >= lines.length) return clearInterval(timer);
      terminalText.textContent += "> " + lines[index++] + "\n";
    }, 360);
  }

  function render(now) {
    if (!started) return;
    ctx.fillStyle = "rgba(5, 6, 8, 0.32)";
    ctx.fillRect(0, 0, W, H);

    const elapsed = (now - startTime) / 1000;
    ctx.textBaseline = "top";
    ctx.textAlign = "left";

    for (const p of targets) {
      const t = elapsed - p.delay;
      if (t < 0) continue;

      const ease = Math.min(1, t / 1.25);
      const eased = 1 - Math.pow(1 - ease, 3);
      const jitter = (1 - eased) * 10;
      const x = p.x + (p.tx - p.x) * eased + Math.sin(now * .002 + p.seed) * jitter;
      const y = p.y + (p.ty - p.y) * eased + Math.cos(now * .002 + p.seed) * jitter;

      ctx.globalAlpha = Math.min(1, t / .3);
      const shade = Math.max(135, Math.min(255, Math.round(145 + p.lum * .43)));
      ctx.fillStyle = `rgb(${shade},${shade},${shade})`;
      ctx.font = `${p.size}px monospace`;
      ctx.shadowColor = "#ffffff";
      ctx.shadowBlur = ease < 1 ? 4 : 0;
      ctx.fillText(p.glyph, x, y);
    }

    ctx.globalAlpha = 1;
    ctx.shadowBlur = 0;

    if (elapsed > 6.5) caption.style.opacity = "1";
    raf = requestAnimationFrame(render);
  }

  photo.onload = () => {
    resizeCanvas();
    if (targets.length) {
      startButton.disabled = false;
      startButton.textContent = "REVEAL THE PORTRAIT";
    }
  };
  photo.onerror = () => setError("photo.jpg could not be loaded. Check the filename and folder.");

  startButton.addEventListener("click", () => {
    if (started || !targets.length) return;
    started = true;
    intro.classList.add("hide");
    terminal.style.opacity = "1";
    typeTerminal();
    setTimeout(() => {
      ctx.clearRect(0, 0, W, H);
      startTime = performance.now();
      raf = requestAnimationFrame(render);
    }, 2200);
  });

  window.addEventListener("resize", () => {
    clearTimeout(resizeTimer);
    resizeTimer = setTimeout(() => {
      resizeCanvas();
      if (started && targets.length) {
        cancelAnimationFrame(raf);
        ctx.clearRect(0, 0, W, H);
        startTime = performance.now();
        raf = requestAnimationFrame(render);
      }
    }, 180);
  });

  resizeCanvas();
})();
