{
  const ZEN = "import this. Beautiful is better than ugly. ";
  const GLYPHS = "{}[]()<>:;=+-*/_|&@#!?.01";
  const START_LENGTH = 12;
  const GROWTH = 3;
  const MAX_BERRIES = 12;
  const STEP_MS = 100;
  const REST_MS = 3000;

  const canvas = document.getElementById("field");
  const ctx = canvas.getContext("2d");
  const reducedMotion = matchMedia("(prefers-reduced-motion: reduce)");
  const theme = getComputedStyle(document.documentElement);
  const [NIGHT, FAINT, JACKET] = ["--night", "--faint", "--jacket"].map((name) =>
    theme.getPropertyValue(name).trim(),
  );

  let width, height, scale, cellW, cellH, lightRadius;
  let cols, rows, glyphs, ambient, blocked, area, maxLength;
  let snake = [];
  let length = START_LENGTH;
  let berries = new Set();
  let light = null;
  let restUntil = 0;
  let paused = false;
  let timer = null;

  // Browsers that block site data throw on any localStorage access.
  try {
    paused = localStorage.getItem("paused") === "true";
  } catch {}

  function neighbours(cell) {
    const col = cell % cols;
    const found = [];
    if (col > 0) found.push(cell - 1);
    if (col < cols - 1) found.push(cell + 1);
    if (cell >= cols) found.push(cell - cols);
    if (cell < cols * (rows - 1)) found.push(cell + cols);
    return found;
  }

  // Breadth-first search: the first step towards the nearest berry, or every cell in reach when there is none.
  function explore(start, body) {
    const cameFrom = new Map([[start, null]]);
    const queue = [start];

    for (const cell of queue) {
      if (cell !== start && berries.has(cell)) {
        let step = cell;
        while (cameFrom.get(step) !== start) step = cameFrom.get(step);
        return { step, reachable: queue };
      }
      for (const next of neighbours(cell)) {
        if (cameFrom.has(next) || blocked[next] || body.has(next)) continue;
        cameFrom.set(next, cell);
        queue.push(next);
      }
    }

    return { step: null, reachable: queue };
  }

  function build() {
    width = document.body.clientWidth;
    height = document.body.clientHeight;
    scale = parseFloat(getComputedStyle(document.documentElement).fontSize) / 16;
    cellW = 14 * scale;
    cellH = 22 * scale;
    lightRadius = 130 * scale;
    cols = Math.floor(width / cellW);
    rows = Math.floor(height / cellH);
    blocked = new Uint8Array(cols * rows);

    glyphs = Array.from({ length: cols * rows }, () =>
      Math.random() < 0.3 ? GLYPHS[Math.floor(Math.random() * GLYPHS.length)] : "",
    );

    const range = document.createRange();
    const origin = document.body.getBoundingClientRect();
    for (const element of document.querySelectorAll("main :is(h1, h2, p, a, time, .event, .photo), .motion")) {
      if (element.matches(".photo, .motion")) range.selectNode(element);
      else range.selectNodeContents(element);

      for (const rect of range.getClientRects()) {
        const left = Math.max(0, Math.floor((rect.left - origin.left - 12 * scale) / cellW));
        const right = Math.min(cols - 1, Math.floor((rect.right - origin.left + 12 * scale) / cellW));
        const top = Math.max(0, Math.floor((rect.top - origin.top - 4 * scale) / cellH));
        const bottom = Math.min(rows - 1, Math.floor((rect.bottom - origin.top + 4 * scale) / cellH));
        for (let row = top; row <= bottom; row++) {
          blocked.fill(1, row * cols + left, row * cols + right + 1);
        }
      }
    }

    ambient = [...glyphs.keys()].filter(
      (cell) => glyphs[cell] && !blocked[cell] && Math.random() < 0.08,
    );

    // Text can fence off pockets, so the snake lives in the roomiest area.
    berries = new Set();
    const seen = new Set();
    let roomiest = [];
    for (let cell = 0; cell < blocked.length; cell++) {
      if (blocked[cell] || seen.has(cell)) continue;
      const { reachable } = explore(cell, new Set());
      for (const reached of reachable) seen.add(reached);
      if (reachable.length > roomiest.length) roomiest = reachable;
    }
    area = new Set(roomiest);
    snake = roomiest.length ? [roomiest[Math.floor(Math.random() * roomiest.length)]] : [];
    maxLength = Math.min(ZEN.length, Math.floor(roomiest.length / 5));

    const ratio = devicePixelRatio;
    canvas.width = width * ratio;
    canvas.height = height * ratio;
    ctx.scale(ratio, ratio);
    ctx.font = `500 ${15 * scale}px "Overpass Mono", Menlo, Consolas, monospace`;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    draw();
  }

  function drawAt(text, cell) {
    const x = ((cell % cols) + 0.5) * cellW;
    const y = (Math.floor(cell / cols) + 0.5) * cellH;
    ctx.fillText(text, x, y);
  }

  function draw() {
    if (!area) return;
    ctx.clearRect(0, 0, width, height);
    const taken = new Set([...snake, ...berries]);

    ctx.fillStyle = FAINT;
    for (const cell of ambient) {
      if (!taken.has(cell)) drawAt(glyphs[cell], cell);
    }

    ctx.fillStyle = JACKET;
    if (light) {
      const firstCol = Math.max(0, Math.floor((light.x - lightRadius) / cellW));
      const lastCol = Math.min(cols - 1, Math.floor((light.x + lightRadius) / cellW));
      const firstRow = Math.max(0, Math.floor((light.y - lightRadius) / cellH));
      const lastRow = Math.min(rows - 1, Math.floor((light.y + lightRadius) / cellH));

      for (let row = firstRow; row <= lastRow; row++) {
        for (let col = firstCol; col <= lastCol; col++) {
          const cell = row * cols + col;
          const distance = Math.hypot((col + 0.5) * cellW - light.x, (row + 0.5) * cellH - light.y);
          if (!glyphs[cell] || blocked[cell] || taken.has(cell) || distance > lightRadius) continue;
          ctx.globalAlpha = (1 - distance / lightRadius) * 0.55;
          drawAt(glyphs[cell], cell);
        }
      }
      ctx.globalAlpha = 1;
    }

    for (const cell of berries) drawAt("🍓", cell);

    snake.forEach((cell, i) => {
      if (i === 0) {
        ctx.fillRect((cell % cols) * cellW, Math.floor(cell / cols) * cellH, cellW, cellH);
        ctx.fillStyle = NIGHT;
      }
      drawAt(ZEN[snake.length - 1 - i], cell);
      ctx.fillStyle = JACKET;
    });
  }

  function step() {
    if (document.hidden || !snake.length) return;
    if (!berries.size && performance.now() < restUntil) return draw();

    const head = snake[0];
    const body = new Set(snake);
    let { step: next, reachable } = explore(head, body);

    if (next === null) {
      if (reachable.length > 1 && berries.size < MAX_BERRIES) {
        berries.add(reachable[1 + Math.floor(Math.random() * (reachable.length - 1))]);
      }
      const free = (cell) => neighbours(cell).filter((near) => !blocked[near] && !body.has(near));
      const options = free(head);
      if (!options.length) {
        // Boxed in: back out tail first, or start over if both ends are stuck.
        snake.reverse();
        if (!free(snake[0]).length) snake.length = 1;
        return draw();
      }
      next = options[Math.floor(Math.random() * options.length)];
    }

    snake.unshift(next);
    if (berries.delete(next)) {
      length += GROWTH;
      restUntil = performance.now() + REST_MS;
    }
    if (length > maxLength) length = START_LENGTH;
    snake.length = Math.min(snake.length, length);
    draw();
  }

  addEventListener("pointermove", (event) => {
    if (event.pointerType === "touch") return;
    light = { x: event.pageX, y: event.pageY };
    if (!timer) draw();
  });
  document.documentElement.addEventListener("pointerleave", () => {
    light = null;
    draw();
  });

  // iOS Safari sends no click for taps on plain page background.
  addEventListener("pointerup", (event) => {
    if (!timer || !area || event.button !== 0 || event.target.closest("a, button")) return;
    const col = Math.floor(event.pageX / cellW);
    const cell = Math.floor(event.pageY / cellH) * cols + col;
    if (col >= cols || !area.has(cell) || berries.size >= MAX_BERRIES) return;
    berries.add(cell);
    draw();
  });

  const motion = document.createElement("button");
  motion.type = "button";
  motion.className = "motion";
  motion.addEventListener("click", () => {
    paused = !paused;
    start();
    try {
      localStorage.setItem("paused", paused);
    } catch {}
  });

  function start() {
    clearInterval(timer);
    timer = paused || reducedMotion.matches ? null : setInterval(step, STEP_MS);
    motion.hidden = reducedMotion.matches;
    motion.ariaLabel = paused ? "Play background animation" : "Pause background animation";
    motion.innerHTML = `<svg viewBox="0 0 16 16" aria-hidden="true"><path d="${
      paused ? "M3 1l11 7-11 7z" : "M2 1h4v14H2zM10 1h4v14h-4z"
    }"/></svg>`;
  }

  function watchDensity() {
    matchMedia(`(resolution: ${devicePixelRatio}dppx)`).addEventListener(
      "change",
      () => {
        build();
        watchDensity();
      },
      { once: true },
    );
  }

  // Text is measured to find the snake's free space, so the fonts have to be in first.
  Promise.allSettled([
    document.fonts.load("800 16px Overpass"),
    document.fonts.load('500 15px "Overpass Mono"'),
  ]).then(() => {
    document.body.append(motion);
    new ResizeObserver(() => {
      if (document.body.clientWidth !== width || document.body.clientHeight !== height) build();
    }).observe(document.body);
    reducedMotion.addEventListener("change", () => {
      start();
      build();
    });
    watchDensity();
    start();
  });
}
