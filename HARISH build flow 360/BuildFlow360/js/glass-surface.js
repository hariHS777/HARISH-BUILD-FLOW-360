/**
 * BUILDFLOW 360 — GlassSurface Component (Vanilla ES6+ JavaScript)
 * Faithful port of React Bits <GlassSurface /> with SVG chromatic refraction,
 * WebGL2 shader renderer, Safari/Firefox live DOM Mirror, shape tracing,
 * and frosted CSS fallback.
 */
(function () {
  const FAR = 1e20;
  const CHANNELS = { R: 0, G: 1, B: 2, A: 3 };
  const SVG_NS = 'http://www.w3.org/2000/svg';

  let instanceCounter = 0;

  const GLASS_VERTEX = `#version 300 es
in vec2 aPosition;
void main() {
  gl_Position = vec4(aPosition, 0.0, 1.0);
}`;

  const GLASS_FRAGMENT = `#version 300 es
precision highp float;
uniform sampler2D uBackdrop;
uniform sampler2D uMap;
uniform vec2 uCanvas;
uniform vec2 uSize;
uniform vec2 uOrigin;
uniform vec2 uStep;
uniform vec3 uScale;
uniform float uSpread;
uniform float uLod;
uniform float uSaturation;
out vec4 outColor;

vec4 take(vec2 p, vec2 shift, float scale) {
  vec2 q = clamp(p + shift * scale, vec2(0.0), uSize);
  return textureLod(uBackdrop, uOrigin + q * uStep, uLod);
}

vec4 bend(vec2 p) {
  vec2 shift = texture(uMap, clamp(p / uSize, 0.0, 1.0)).rg - 0.5;
  vec4 red = take(p, shift, uScale.r);
  vec4 green = take(p, shift, uScale.g);
  vec4 blue = take(p, shift, uScale.b);
  return vec4(red.r, green.g, blue.b, 1.0 - (1.0 - red.a) * (1.0 - green.a) * (1.0 - blue.a));
}

void main() {
  vec2 p = vec2(gl_FragCoord.x, uCanvas.y - gl_FragCoord.y) / uCanvas * uSize;
  vec4 color = vec4(0.0);
  if (uSpread < 0.05) {
    color = bend(p);
  } else {
    float total = 0.0;
    for (int j = -2; j <= 2; j++) {
      for (int i = -2; i <= 2; i++) {
        vec2 offset = vec2(float(i), float(j)) * uSpread * 0.8;
        float weight = exp(-dot(offset, offset) / (2.0 * uSpread * uSpread));
        color += bend(p + offset) * weight;
        total += weight;
      }
    }
    color /= total;
  }
  vec3 rgb = color.a > 0.0 ? color.rgb / color.a : vec3(0.0);
  float s = uSaturation;
  mat3 tone = mat3(
    0.213 + 0.787 * s, 0.213 - 0.213 * s, 0.213 - 0.213 * s,
    0.715 - 0.715 * s, 0.715 + 0.285 * s, 0.715 - 0.715 * s,
    0.072 - 0.072 * s, 0.072 - 0.072 * s, 0.072 + 0.928 * s
  );
  rgb = clamp(tone * rgb, 0.0, 1.0);
  outColor = vec4(rgb * color.a, color.a);
}`;

  const compileGlass = gl => {
    const make = (type, source) => {
      const shader = gl.createShader(type);
      if (!shader) return null;
      gl.shaderSource(shader, source);
      gl.compileShader(shader);
      if (gl.getShaderParameter(shader, gl.COMPILE_STATUS)) return shader;
      gl.deleteShader(shader);
      return null;
    };
    const vertex = make(gl.VERTEX_SHADER, GLASS_VERTEX);
    const fragment = make(gl.FRAGMENT_SHADER, GLASS_FRAGMENT);
    const program = gl.createProgram();
    if (!vertex || !fragment || !program) return null;
    gl.attachShader(program, vertex);
    gl.attachShader(program, fragment);
    gl.bindAttribLocation(program, 0, 'aPosition');
    gl.linkProgram(program);
    gl.deleteShader(vertex);
    gl.deleteShader(fragment);
    if (gl.getProgramParameter(program, gl.LINK_STATUS)) return program;
    gl.deleteProgram(program);
    return null;
  };

  const backdropNode = backdrop => {
    if (!backdrop) return null;
    if (typeof backdrop === 'string') return document.querySelector(backdrop);
    return backdrop instanceof Element ? backdrop : null;
  };

  const isMedia = node =>
    node instanceof HTMLImageElement || node instanceof HTMLVideoElement || node instanceof HTMLCanvasElement;

  const resolveBackdrop = backdrop => {
    const node = backdropNode(backdrop);
    return node && isMedia(node) ? node : null;
  };

  const readEngine = () => {
    const agent = navigator.userAgent;
    const webkit = /AppleWebKit/.test(agent) && !/Chrome|Chromium|Edg\//.test(agent);
    let backdrop = false;
    if (!webkit && !/Firefox\//.test(agent)) {
      const probe = document.createElement('div');
      probe.style.backdropFilter = 'url(#glass)';
      backdrop = probe.style.backdropFilter !== '';
    }
    const mirror =
      typeof CSSStyleSheet === 'function' &&
      'replaceSync' in CSSStyleSheet.prototype &&
      'adoptedStyleSheets' in document &&
      typeof Element.prototype.attachShadow === 'function' &&
      typeof MessageChannel === 'function';
    return { webkit, backdrop, mirror };
  };

  const sourceSize = node => {
    if (node instanceof HTMLImageElement) return [node.naturalWidth, node.naturalHeight];
    if (node instanceof HTMLVideoElement) return [node.videoWidth, node.videoHeight];
    return [node.width, node.height];
  };

  const placeAxis = (value, free) => {
    if (!value) return free / 2;
    if (value.endsWith('%')) return (parseFloat(value) / 100) * free;
    const px = parseFloat(value);
    return Number.isFinite(px) ? px : free / 2;
  };

  const contentBox = node => {
    const rect = node.getBoundingClientRect();
    const [naturalWidth, naturalHeight] = sourceSize(node);
    const style = getComputedStyle(node);
    const fit = style.objectFit || 'fill';
    if (!naturalWidth || !naturalHeight || fit === 'fill') {
      return { x: rect.left, y: rect.top, width: rect.width, height: rect.height };
    }
    const contain = Math.min(rect.width / naturalWidth, rect.height / naturalHeight);
    const cover = Math.max(rect.width / naturalWidth, rect.height / naturalHeight);
    const scale = fit === 'cover' ? cover : fit === 'contain' ? contain : fit === 'none' ? 1 : Math.min(1, contain);
    const width = naturalWidth * scale;
    const height = naturalHeight * scale;
    const [px, py] = (style.objectPosition || '50% 50%').split(' ');
    return {
      x: rect.left + placeAxis(px, rect.width - width),
      y: rect.top + placeAxis(py ?? px, rect.height - height),
      width,
      height
    };
  };

  const distanceLine = (f, d, v, z, n) => {
    let k = 0;
    v[0] = 0;
    z[0] = -FAR;
    z[1] = FAR;
    for (let q = 1; q < n; q++) {
      let s = (f[q] + q * q - (f[v[k]] + v[k] * v[k])) / (2 * q - 2 * v[k]);
      while (s <= z[k]) {
        k--;
        s = (f[q] + q * q - (f[v[k]] + v[k] * v[k])) / (2 * q - 2 * v[k]);
      }
      k++;
      v[k] = q;
      z[k] = s;
      z[k + 1] = FAR;
    }
    k = 0;
    for (let q = 0; q < n; q++) {
      while (z[k + 1] < q) k++;
      d[q] = (q - v[k]) * (q - v[k]) + f[v[k]];
    }
  };

  const distanceGrid = (grid, w, h) => {
    const n = Math.max(w, h);
    const f = new Float64Array(n);
    const d = new Float64Array(n);
    const v = new Int32Array(n);
    const z = new Float64Array(n + 1);
    for (let x = 0; x < w; x++) {
      for (let y = 0; y < h; y++) f[y] = grid[y * w + x];
      distanceLine(f, d, v, z, h);
      for (let y = 0; y < h; y++) grid[y * w + x] = d[y];
    }
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) f[x] = grid[y * w + x];
      distanceLine(f, d, v, z, w);
      for (let x = 0; x < w; x++) grid[y * w + x] = d[x];
    }
  };

  const blurLine = (src, dst, offset, stride, n, r) => {
    const scale = 1 / (2 * r + 1);
    let sum = src[offset] * (r + 1);
    for (let i = 1; i <= r; i++) sum += src[offset + Math.min(i, n - 1) * stride];
    for (let i = 0; i < n; i++) {
      dst[offset + i * stride] = sum * scale;
      sum += src[offset + Math.min(i + r + 1, n - 1) * stride] - src[offset + Math.max(i - r, 0) * stride];
    }
  };

  const blurGrid = (grid, w, h, r) => {
    const tmp = new Float32Array(w * h);
    for (let pass = 0; pass < 3; pass++) {
      for (let y = 0; y < h; y++) blurLine(grid, tmp, y * w, 1, w, r);
      for (let x = 0; x < w; x++) blurLine(tmp, grid, x, w, h, r);
    }
  };

  const settle = x => 1 / (1 + Math.exp(-1.702 * x));

  const paintDataUrl = (w, h, fill) => {
    const canvas = document.createElement('canvas');
    canvas.width = w;
    canvas.height = h;
    const context = canvas.getContext('2d');
    const image = context.createImageData(w, h);
    fill(image.data);
    context.putImageData(image, 0, 0);
    return canvas.toDataURL();
  };

  const shade = (depth, w, h, falloff) =>
    paintDataUrl(w, h, data => {
      data.fill(255);
      for (let i = 0; i < w * h; i++) data[i * 4 + 3] = 255 * (1 - falloff(depth[i]));
    });

  const traceShape = (image, width, height, ratio) => {
    const naturalWidth = image.naturalWidth || width;
    const naturalHeight = image.naturalHeight || height;
    const fit = Math.min(width / naturalWidth, height / naturalHeight);
    const box = {
      x: (width - naturalWidth * fit) / 2,
      y: (height - naturalHeight * fit) / 2,
      width: naturalWidth * fit,
      height: naturalHeight * fit
    };
    const w = Math.max(2, Math.round(width * ratio));
    const h = Math.max(2, Math.round(height * ratio));
    const canvas = document.createElement('canvas');
    canvas.width = w;
    canvas.height = h;
    const context = canvas.getContext('2d', { willReadFrequently: true });
    context.drawImage(image, box.x * ratio, box.y * ratio, box.width * ratio, box.height * ratio);
    const pixels = context.getImageData(0, 0, w, h).data;
    const outside = new Float32Array(w * h);
    const inside = new Float32Array(w * h);
    for (let i = 0; i < w * h; i++) {
      const edge = 0.5 - pixels[i * 4 + 3] / 255;
      outside[i] = edge >= 0.5 ? FAR : Math.max(edge, 0) ** 2;
      inside[i] = edge <= -0.5 ? FAR : Math.min(edge, 0) ** 2;
    }
    distanceGrid(outside, w, h);
    distanceGrid(inside, w, h);
    const depth = new Float32Array(w * h);
    for (let i = 0; i < w * h; i++) depth[i] = (Math.sqrt(inside[i]) - Math.sqrt(outside[i])) / ratio;
    return {
      box,
      depth,
      w,
      h,
      ratio,
      line: shade(depth, w, h, t => settle(t - 1)),
      glow: shade(depth, w, h, t => settle((t - 4) / 5))
    };
  };

  const bendShape = (trace, edge, softness, calm, level) => {
    const { depth, w, h, ratio } = trace;
    const reach = edge + softness * 2;
    const field = new Float32Array(w * h);
    for (let i = 0; i < w * h; i++) field[i] = Math.min(Math.max(depth[i], -6), reach);
    blurGrid(field, w, h, Math.max(1, Math.round(Math.max(1.5, softness * 0.35) * ratio)));
    return paintDataUrl(w, h, data => {
      for (let y = 0; y < h; y++) {
        for (let x = 0; x < w; x++) {
          const i = y * w + x;
          const dx = field[i + (x < w - 1 ? 1 : 0)] - field[i - (x > 0 ? 1 : 0)];
          const dy = field[i + (y < h - 1 ? w : 0)] - field[i - (y > 0 ? w : 0)];
          const still = calm * settle((depth[i] - edge) / softness);
          const bend = (1 - still) * ratio * 0.25;
          const shift = still * (level - 0.5);
          data[i * 4] = 255 * (0.5 + dx * bend + shift);
          data[i * 4 + 1] = 255 * (0.5 + dy * bend + shift);
          data[i * 4 + 2] = 255 * (0.5 + shift);
          data[i * 4 + 3] = 255;
        }
      }
    });
  };

  const isOpaque = color => {
    if (!color || color === 'transparent') return false;
    const slash = color.match(/\/\s*([\d.]+)(%?)\s*\)$/);
    if (slash) return parseFloat(slash[1]) / (slash[2] ? 100 : 1) > 0.9;
    const parts = color.match(/^rgba?\(([^)]+)\)$/)?.[1].split(',');
    return !parts || parts.length < 4 || parseFloat(parts[3]) > 0.9;
  };

  const boxLine = (from, to, start, stride, count, lead, size) => {
    let sum = 0;
    for (let k = Math.max(0, -lead); k < Math.min(count, size - lead); k++) sum += from[start + k * stride];
    for (let i = 0; i < count; i++) {
      to[start + i * stride] = sum / size;
      const out = i - lead;
      const into = out + size;
      if (out >= 0 && out < count) sum -= from[start + out * stride];
      if (into >= 0 && into < count) sum += from[start + into * stride];
    }
  };

  const calmField = (w, h, ratio, calm) => {
    const sigma = calm.blur * ratio;
    const size = Math.floor((sigma * 3 * Math.sqrt(2 * Math.PI)) / 4 + 0.5);
    const pad = sigma < 2 ? Math.ceil(sigma * 3) + 1 : Math.ceil(size * 1.5) + 2;
    const gw = w + pad * 2;
    const gh = h + pad * 2;
    const halfW = Math.max(0, w / ratio / 2 - calm.inset);
    const halfH = Math.max(0, h / ratio / 2 - calm.inset);
    const rx = Math.max(0, Math.min(calm.radius, halfW));
    const ry = Math.max(0, Math.min(calm.radius, halfH));
    const field = new Float32Array(gw * gh);
    const spare = new Float32Array(gw * gh);
    for (let j = 0; j < gh; j++) {
      const y = Math.abs((j - pad + 0.5 - h / 2) / ratio);
      for (let i = 0; i < gw; i++) {
        const x = Math.abs((i - pad + 0.5 - w / 2) / ratio);
        const px = x - (halfW - rx);
        const py = y - (halfH - ry);
        const away =
          px > 0 && py > 0 && rx > 0 && ry > 0
            ? (Math.hypot(px / rx, py / ry) - 1) * Math.min(rx, ry)
            : Math.max(x - halfW, y - halfH);
        field[j * gw + i] = Math.min(1, Math.max(0, 0.5 - away * ratio));
      }
    }
    const sweep = (lead, span) => {
      for (let j = 0; j < gh; j++) boxLine(field, spare, j * gw, 1, gw, lead, span);
      for (let i = 0; i < gw; i++) boxLine(spare, field, i, gw, gh, lead, span);
    };
    if (sigma >= 2 && size % 2) {
      for (let pass = 0; pass < 3; pass++) sweep((size - 1) / 2, size);
    } else if (sigma >= 2) {
      sweep(size / 2, size);
      sweep(size / 2 - 1, size);
      sweep(size / 2, size + 1);
    } else if (sigma > 0.05) {
      const reach = Math.ceil(sigma * 3);
      const weights = [];
      let total = 0;
      for (let k = -reach; k <= reach; k++) {
        weights.push(Math.exp(-(k * k) / (2 * sigma * sigma)));
        total += weights[k + reach];
      }
      const smooth = (from, to, dx, dy) => {
        for (let j = 0; j < gh; j++) {
          for (let i = 0; i < gw; i++) {
            let sum = 0;
            for (let k = -reach; k <= reach; k++) {
              const x = i + k * dx;
              const y = j + k * dy;
              if (x >= 0 && y >= 0 && x < gw && y < gh) sum += from[y * gw + x] * weights[k + reach];
            }
            to[j * gw + i] = sum / total;
          }
        }
      };
      smooth(field, spare, 1, 0);
      smooth(spare, field, 0, 1);
    }
    return (i, j) => field[(j + pad) * gw + i + pad];
  };

  const foldAxis = (at, size) => {
    let spot = at % (size * 2);
    if (spot < 0) spot += size * 2;
    if (spot > size) spot = size * 2 - spot;
    return Math.min(size - 0.75, Math.max(0.75, spot));
  };

  const lensMap = (url, width, height, calm, reach, xChannel, yChannel) =>
    new Promise((resolve, reject) => {
      const image = new Image();
      image.onload = () => {
        try {
          const density = window.devicePixelRatio || 1;
          const ratio = Math.min(2, density, Math.sqrt(400000 / (width * height)));
          const w = Math.max(2, Math.round(width * ratio));
          const h = Math.max(2, Math.round(height * ratio));
          const canvas = document.createElement('canvas');
          canvas.width = w;
          canvas.height = h;
          const context = canvas.getContext('2d', { willReadFrequently: true });
          context.drawImage(image, 0, 0, w, h);
          const pixels = context.getImageData(0, 0, w, h);
          const data = pixels.data;
          const still = calm ? calmField(w, h, w / width, calm) : null;
          const span = reach || 1;
          for (let j = 0; j < h; j++) {
            const y = ((j + 0.5) / h) * height;
            for (let i = 0; i < w; i++) {
              const x = ((i + 0.5) / w) * width;
              const at = (j * w + i) * 4;
              let cx = data[at + xChannel];
              let cy = data[at + yChannel];
              if (still) {
                const hold = calm.strength * still(i, j);
                cx = cx * (1 - hold) + calm.level * 255 * hold;
                cy = cy * (1 - hold) + calm.level * 255 * hold;
              }
              const dx = foldAxis(x + span * (cx / 255 - 0.5), width) - x;
              const dy = foldAxis(y + span * (cy / 255 - 0.5), height) - y;
              data[at] = Math.round(255 * Math.min(1, Math.max(0, dx / span + 0.5)));
              data[at + 1] = Math.round(255 * Math.min(1, Math.max(0, dy / span + 0.5)));
              data[at + 2] = 128;
              data[at + 3] = 255;
            }
          }
          context.putImageData(pixels, 0, 0);
          resolve(canvas.toDataURL('image/png'));
        } catch (error) {
          reject(error);
        }
      };
      image.onerror = reject;
      image.src = url;
    });

  const svgEl = (tag, attrs = {}) => {
    const el = document.createElementNS(SVG_NS, tag);
    for (const [k, v] of Object.entries(attrs)) {
      el.setAttribute(k, String(v));
    }
    return el;
  };

  const SKIPPED = new Set([
    'SCRIPT',
    'STYLE',
    'LINK',
    'META',
    'TITLE',
    'BASE',
    'HEAD',
    'NOSCRIPT',
    'TEMPLATE',
    'AUDIO',
    'OBJECT',
    'EMBED'
  ]);

  const STAGE =
    'position:absolute;inset:0;overflow:hidden;contain:strict;visibility:visible;pointer-events:none;user-select:none;-webkit-user-select:none;cursor:default';

  const findBackdrop = glass => {
    const box = glass.getBoundingClientRect();
    const x = box.left + box.width / 2;
    const y = box.top + box.height / 2;
    let node = glass.parentElement;
    while (node && node !== document.body && node !== document.documentElement) {
      const style = getComputedStyle(node);
      if (style.backgroundImage !== 'none' || isOpaque(style.backgroundColor)) return node;
      for (const media of node.querySelectorAll('img, video, canvas, svg')) {
        if (glass.contains(media)) continue;
        const rect = media.getBoundingClientRect();
        if (rect.left <= x && rect.right >= x && rect.top <= y && rect.bottom >= y) return node;
      }
      node = node.parentElement;
    }
    return document.body;
  };

  class GlassSurface {
    constructor(el, options = {}) {
      this.el = el;
      const ds = el.dataset || {};

      this.config = {
        width: options.width ?? ds.width ?? null,
        height: options.height ?? ds.height ?? null,
        borderRadius: Number(options.borderRadius ?? ds.borderRadius ?? 20),
        borderWidth: Number(options.borderWidth ?? ds.borderWidth ?? 0.07),
        brightness: Number(options.brightness ?? ds.brightness ?? 50),
        opacity: Number(options.opacity ?? ds.opacity ?? 0.93),
        blur: Number(options.blur ?? ds.blur ?? 11),
        displace: Number(options.displace ?? ds.displace ?? 0.45),
        backgroundOpacity: Number(options.backgroundOpacity ?? ds.backgroundOpacity ?? 0.12),
        saturation: Number(options.saturation ?? ds.saturation ?? 1.25),
        distortionScale: Number(options.distortionScale ?? ds.distortionScale ?? -180),
        redOffset: Number(options.redOffset ?? ds.redOffset ?? 0),
        greenOffset: Number(options.greenOffset ?? ds.greenOffset ?? 10),
        blueOffset: Number(options.blueOffset ?? ds.blueOffset ?? 20),
        xChannel: options.xChannel ?? ds.xChannel ?? 'R',
        yChannel: options.yChannel ?? ds.yChannel ?? 'G',
        mixBlendMode: options.mixBlendMode ?? ds.mixBlendMode ?? 'difference',
        refraction:
          options.refraction !== undefined ? Boolean(options.refraction) : ds.refraction !== 'false',
        renderer: options.renderer ?? ds.renderer ?? 'auto',
        backdrop: options.backdrop ?? ds.backdrop ?? null,
        shape: options.shape ?? ds.shape ?? '',
        animate:
          options.animate !== undefined ? Boolean(options.animate) : ds.glassAnimate !== 'false'
      };

      this.uid = ++instanceCounter;
      this.filterId = `glass-filter-${this.uid}`;
      this.redGradId = `red-grad-${this.uid}`;
      this.blueGradId = `blue-grad-${this.uid}`;
      this.softId = `soft-${this.uid}`;

      this.engine = readEngine();
      this.webglFailed = false;
      this.mirrorFailed = false;
      this.folded = '';
      this.shapeMap = '';
      this.trace = null;
      this.shapeImage = null;
      this.art = null;
      this.density = window.devicePixelRatio || 1;
      this.cleanupFns = [];
      this.webglCleanup = null;
      this.mirrorCleanup = null;

      this.mount();
    }

    mount() {
      const el = this.el;
      if (el.dataset.glassMounted === 'true') return;
      el.dataset.glassMounted = 'true';

      const c = this.config;
      el.classList.add('glass-surface');
      if (c.animate) el.classList.add('glass-surface--animated');
      if (c.width) el.style.width = typeof c.width === 'number' ? `${c.width}px` : c.width;
      if (c.height) el.style.height = typeof c.height === 'number' ? `${c.height}px` : c.height;
      el.style.borderRadius = `${c.borderRadius}px`;
      el.style.setProperty('--glass-frost', String(c.backgroundOpacity));
      el.style.setProperty('--glass-saturation', String(c.saturation));
      el.style.setProperty('--filter-id', `url(#${this.filterId})`);

      // Wrap existing inner children inside .glass-surface__content
      const content = document.createElement('span');
      content.className = 'glass-surface__content';
      while (el.firstChild) {
        content.appendChild(el.firstChild);
      }

      // Build chromatic SVG filter
      const svg = svgEl('svg', { class: 'glass-surface__filter', 'aria-hidden': 'true' });
      const defs = svgEl('defs');
      const filter = svgEl('filter', {
        id: this.filterId,
        'color-interpolation-filters': 'sRGB',
        x: '0%',
        y: '0%',
        width: '100%',
        height: '100%'
      });

      this.feImage = svgEl('feImage', {
        x: '0',
        y: '0',
        width: '100%',
        height: '100%',
        preserveAspectRatio: 'none',
        result: 'map'
      });

      this.redChannel = svgEl('feDisplacementMap', {
        in: 'SourceGraphic',
        in2: 'map',
        result: 'dispRed',
        xChannelSelector: c.xChannel,
        yChannelSelector: c.yChannel,
        scale: c.distortionScale + c.redOffset
      });
      const redMatrix = svgEl('feColorMatrix', {
        in: 'dispRed',
        type: 'matrix',
        values: '1 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 0 1 0',
        result: 'red'
      });

      this.greenChannel = svgEl('feDisplacementMap', {
        in: 'SourceGraphic',
        in2: 'map',
        result: 'dispGreen',
        xChannelSelector: c.xChannel,
        yChannelSelector: c.yChannel,
        scale: c.distortionScale + c.greenOffset
      });
      const greenMatrix = svgEl('feColorMatrix', {
        in: 'dispGreen',
        type: 'matrix',
        values: '0 0 0 0 0  0 1 0 0 0  0 0 0 0 0  0 0 0 1 0',
        result: 'green'
      });

      this.blueChannel = svgEl('feDisplacementMap', {
        in: 'SourceGraphic',
        in2: 'map',
        result: 'dispBlue',
        xChannelSelector: c.xChannel,
        yChannelSelector: c.yChannel,
        scale: c.distortionScale + c.blueOffset
      });
      const blueMatrix = svgEl('feColorMatrix', {
        in: 'dispBlue',
        type: 'matrix',
        values: '0 0 0 0 0  0 0 0 0 0  0 0 1 0 0  0 0 0 1 0',
        result: 'blue'
      });

      const blendRG = svgEl('feBlend', { in: 'red', in2: 'green', mode: 'screen', result: 'rg' });
      const blendOut = svgEl('feBlend', { in: 'rg', in2: 'blue', mode: 'screen', result: 'output' });
      this.gaussianBlur = svgEl('feGaussianBlur', {
        in: 'output',
        stdDeviation: String(c.displace)
      });

      filter.append(
        this.feImage,
        this.redChannel,
        redMatrix,
        this.greenChannel,
        greenMatrix,
        this.blueChannel,
        blueMatrix,
        blendRG,
        blendOut,
        this.gaussianBlur
      );
      defs.appendChild(filter);
      svg.appendChild(defs);
      this.filterEl = filter;

      this.lensEl = document.createElement('div');
      this.lensEl.className = 'glass-surface__lens';
      this.lensEl.dataset.glassLens = '';
      this.lensEl.setAttribute('aria-hidden', 'true');
      this.lensEl.hidden = true;

      this.canvasEl = document.createElement('canvas');
      this.canvasEl.className = 'glass-surface__canvas';
      this.canvasEl.setAttribute('aria-hidden', 'true');
      this.canvasEl.hidden = true;

      this.frameEl = document.createElement('span');
      this.frameEl.className = 'glass-surface__frame';
      this.frameEl.setAttribute('aria-hidden', 'true');
      this.frameEl.hidden = true;

      this.sheenEl = document.createElement('span');
      this.sheenEl.className = 'glass-surface__sheen';
      this.sheenEl.setAttribute('aria-hidden', 'true');

      this.rimEl = document.createElement('span');
      this.rimEl.className = 'glass-surface__rim';
      this.rimEl.setAttribute('aria-hidden', 'true');

      el.append(svg, this.lensEl, this.canvasEl, this.frameEl, this.sheenEl, this.rimEl, content);

      if (c.shape) {
        const img = new Image();
        img.crossOrigin = 'anonymous';
        img.decoding = 'async';
        img.onload = () => {
          this.shapeImage = img;
          this.updateShape();
        };
        img.src = c.shape;
      }

      const ro = new ResizeObserver(() => this.update());
      ro.observe(el);
      const onResize = () => {
        this.density = window.devicePixelRatio || 1;
        this.update();
      };
      window.addEventListener('resize', onResize, { passive: true });
      this.cleanupFns.push(() => {
        ro.disconnect();
        window.removeEventListener('resize', onResize);
      });

      this.update();
    }

    getMode() {
      const c = this.config;
      const node = backdropNode(c.backdrop);
      const kind = !node
        ? 'none'
        : node instanceof HTMLVideoElement || node instanceof HTMLCanvasElement
          ? 'motion'
          : node instanceof HTMLImageElement
            ? 'still'
            : 'element';
      const canMirror = Boolean(this.engine.mirror) && !this.mirrorFailed;
      const wantsWebgl =
        kind === 'motion' || kind === 'still'
          ? c.renderer === 'webgl' || (c.renderer === 'auto' && !this.engine.backdrop && kind === 'motion')
          : false;

      if (!c.refraction) return 'frosted';
      if (wantsWebgl && !this.webglFailed) return 'webgl';
      if (c.renderer === 'mirror' && canMirror) return 'mirror';
      if (this.engine.backdrop && c.renderer !== 'mirror') return 'svg';
      if (canMirror) return 'mirror';
      return 'frosted';
    }

    generateDisplacementMap(calm = true) {
      const c = this.config;
      const rect = this.el.getBoundingClientRect();
      const actualWidth = Math.max(40, Math.round(rect.width || this.el.offsetWidth || 200));
      const actualHeight = Math.max(24, Math.round(rect.height || this.el.offsetHeight || 80));
      const edgeSize = Math.min(actualWidth, actualHeight) * (c.borderWidth * 0.5);
      const rx = Math.min(c.borderRadius, Math.min(actualWidth, actualHeight) / 2);

      const svgContent = `
        <svg width="${actualWidth}" height="${actualHeight}" viewBox="0 0 ${actualWidth} ${actualHeight}" xmlns="http://www.w3.org/2000/svg">
          <defs>
            <linearGradient id="${this.redGradId}" x1="100%" y1="0%" x2="0%" y2="0%">
              <stop offset="0%" stop-color="#0000"/>
              <stop offset="100%" stop-color="red"/>
            </linearGradient>
            <linearGradient id="${this.blueGradId}" x1="0%" y1="0%" x2="0%" y2="100%">
              <stop offset="0%" stop-color="#0000"/>
              <stop offset="100%" stop-color="blue"/>
            </linearGradient>
            <filter id="${this.softId}" filterUnits="userSpaceOnUse" x="0" y="0" width="${actualWidth}" height="${actualHeight}" color-interpolation-filters="sRGB">
              <feGaussianBlur stdDeviation="${c.blur}" />
            </filter>
          </defs>
          <rect x="0" y="0" width="${actualWidth}" height="${actualHeight}" fill="black"></rect>
          <rect x="0" y="0" width="${actualWidth}" height="${actualHeight}" rx="${rx}" fill="url(#${this.redGradId})" />
          <rect x="0" y="0" width="${actualWidth}" height="${actualHeight}" rx="${rx}" fill="url(#${this.blueGradId})" style="mix-blend-mode: ${c.mixBlendMode}" />
          ${calm ? `<rect x="${edgeSize}" y="${edgeSize}" width="${actualWidth - edgeSize * 2}" height="${actualHeight - edgeSize * 2}" rx="${rx}" fill="hsl(0 0% ${c.brightness}% / ${c.opacity})" filter="url(#${this.softId})" />` : ''}
        </svg>
      `;

      return `data:image/svg+xml,${encodeURIComponent(svgContent)}`;
    }

    updateShape() {
      const c = this.config;
      const w = this.el.offsetWidth || 0;
      const h = this.el.offsetHeight || 0;
      if (this.shapeImage && w && h) {
        const ratio = Math.min(2, this.density, Math.sqrt(400000 / (w * h)));
        try {
          if (!this.trace || this.trace.image !== this.shapeImage || this.trace.width !== w || this.trace.height !== h) {
            this.trace = {
              image: this.shapeImage,
              width: w,
              height: h,
              ...traceShape(this.shapeImage, w, h, ratio)
            };
          }
          this.shapeMap = bendShape(
            this.trace,
            Math.min(w, h) * c.borderWidth * 0.5,
            Math.max(c.blur, 0.5),
            c.opacity,
            c.brightness / 100
          );
          const url = `url("${c.shape.replace(/"/g, '%22')}")`;
          const place = `${this.trace.box.x}px ${this.trace.box.y}px / ${this.trace.box.width}px ${this.trace.box.height}px no-repeat`;
          this.el.style.borderRadius = '0';
          this.el.style.boxShadow = 'none';
          this.el.style.webkitMask = `${url} ${place}`;
          this.el.style.mask = `${url} ${place}`;
        } catch {
          this.shapeMap = '';
          this.trace = null;
        }
      }
      this.update();
    }

    update() {
      const mode = this.getMode();
      const c = this.config;
      const el = this.el;

      el.classList.remove('glass-surface--svg', 'glass-surface--webgl', 'glass-surface--fallback');
      el.classList.add(
        `glass-surface--${mode === 'webgl' || mode === 'mirror' ? 'webgl' : mode === 'svg' ? 'svg' : 'fallback'}`
      );

      this.lensEl.hidden = mode !== 'mirror';
      this.canvasEl.hidden = mode !== 'webgl';
      this.frameEl.hidden = mode !== 'webgl' && mode !== 'mirror';
      this.sheenEl.hidden = mode === 'webgl' || mode === 'mirror';
      this.rimEl.hidden = mode === 'webgl' || mode === 'mirror' || Boolean(this.trace);

      const mapUrl = this.shapeMap || this.generateDisplacementMap(true);
      if (this.feImage) {
        this.feImage.setAttribute('href', mode === 'mirror' && this.folded ? this.folded : mapUrl);
        this.feImage.setAttribute('width', mode === 'mirror' ? `${el.offsetWidth}` : '100%');
        this.feImage.setAttribute('height', mode === 'mirror' ? `${el.offsetHeight}` : '100%');
      }

      if (mode === 'webgl') {
        if (!this.webglCleanup) this.startWebGL();
        this.updateFoldedMap(mapUrl);
      } else if (this.webglCleanup) {
        this.webglCleanup();
        this.webglCleanup = null;
      }

      if (mode === 'mirror') {
        if (!this.mirrorCleanup) this.startMirror();
        this.updateFoldedMap(mapUrl);
      } else if (this.mirrorCleanup) {
        this.mirrorCleanup();
        this.mirrorCleanup = null;
      }
    }

    updateFoldedMap(fallbackUrl) {
      const c = this.config;
      const w = this.el.offsetWidth || 0;
      const h = this.el.offsetHeight || 0;
      if (!w || !h) return;

      const reach = [c.redOffset, c.greenOffset, c.blueOffset]
        .map(o => c.distortionScale + o)
        .reduce((acc, v) => (Math.abs(v) > Math.abs(acc) ? v : acc), 0);

      const calm = this.shapeMap
        ? null
        : {
            inset: Math.min(w, h) * c.borderWidth * 0.5,
            radius: c.borderRadius,
            blur: Math.max(0, c.blur),
            level: c.brightness / 100,
            strength: c.opacity
          };

      lensMap(
        this.shapeMap || this.generateDisplacementMap(false),
        w,
        h,
        calm,
        reach,
        CHANNELS[c.xChannel] ?? 0,
        CHANNELS[c.yChannel] ?? 1
      )
        .then(url => {
          this.folded = url;
          if (this.getMode() === 'mirror' && this.feImage) {
            this.feImage.setAttribute('href', url);
            this.lensEl.style.filter = `url(#${this.filterId}) saturate(${c.saturation})`;
          }
        })
        .catch(() => {
          this.folded = fallbackUrl;
          if (this.getMode() === 'mirror') this.mirrorFailed = true;
          else this.webglFailed = true;
          this.update();
        });
    }

    startMirror() {
      const glass = this.el;
      const host = this.lensEl;
      const shadow = host.shadowRoot || host.attachShadow({ mode: 'open' });
      const stage = document.createElement('div');
      stage.style.cssText = STAGE;
      shadow.replaceChildren(stage);

      let frame = 0;
      const source = (() => {
        const node = backdropNode(this.config.backdrop);
        if (node instanceof HTMLElement && !isMedia(node) && node !== glass && !glass.contains(node)) return node;
        return findBackdrop(glass);
      })();

      const reflect = node => {
        if (node.nodeType === 3) return document.createTextNode(node.data);
        if (node.nodeType !== 1 || SKIPPED.has(node.tagName) || node.hasAttribute('data-glass-lens')) return null;
        if (node === glass) {
          const blank = node.cloneNode(false);
          blank.style.setProperty('visibility', 'hidden', 'important');
          return blank;
        }
        const twin = node.cloneNode(false);
        twin.removeAttribute('autofocus');
        for (let child = node.firstChild; child; child = child.nextSibling) {
          const part = reflect(child);
          if (part) twin.appendChild(part);
        }
        return twin;
      };

      const copy = source ? reflect(source) : null;
      if (copy) {
        copy.style.position = 'absolute';
        copy.style.left = '0';
        copy.style.top = '0';
        copy.style.margin = '0';
        stage.appendChild(copy);
      }

      const place = () => {
        frame = 0;
        if (!copy || !source) return;
        const box = glass.getBoundingClientRect();
        const rect = source.getBoundingClientRect();
        copy.style.width = `${source.offsetWidth}px`;
        copy.style.height = `${source.offsetHeight}px`;
        copy.style.transform = `translate(${rect.left - box.left}px, ${rect.top - box.top}px)`;
      };

      const wake = () => {
        if (!frame) frame = requestAnimationFrame(place);
      };
      window.addEventListener('scroll', wake, { passive: true, capture: true });
      window.addEventListener('resize', wake, { passive: true });
      wake();

      this.mirrorCleanup = () => {
        cancelAnimationFrame(frame);
        window.removeEventListener('scroll', wake, true);
        window.removeEventListener('resize', wake);
        shadow.replaceChildren();
      };
    }

    startWebGL() {
      const canvas = this.canvasEl;
      const element = this.el;
      const gl = canvas.getContext('webgl2', {
        alpha: true,
        premultipliedAlpha: true,
        antialias: false,
        depth: false,
        stencil: false
      });
      const program = gl ? compileGlass(gl) : null;
      if (!gl || !program) {
        this.webglFailed = true;
        this.update();
        return;
      }

      const uniforms = {};
      ['uBackdrop', 'uMap', 'uCanvas', 'uSize', 'uOrigin', 'uStep', 'uScale', 'uSpread', 'uLod', 'uSaturation'].forEach(
        name => {
          uniforms[name] = gl.getUniformLocation(program, name);
        }
      );

      const vao = gl.createVertexArray();
      const buffer = gl.createBuffer();
      gl.bindVertexArray(vao);
      gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
      gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
      gl.enableVertexAttribArray(0);
      gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
      gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);

      const makeTexture = () => {
        const texture = gl.createTexture();
        gl.bindTexture(gl.TEXTURE_2D, texture);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
        return texture;
      };

      const backdropTexture = makeTexture();
      const mapTexture = makeTexture();
      const mapCanvas = document.createElement('canvas');
      const mapContext = mapCanvas.getContext('2d');
      const picture = { node: null, key: '', width: 0, height: 0, mipmapped: false, ready: false };
      const map = { url: '', ready: false };
      let frame = 0;
      let visible = true;
      let drawn = '';

      const loadMap = url => {
        map.url = url;
        const image = new Image();
        image.onload = () => {
          if (map.url !== url || !mapContext) return;
          const ratio = Math.min(2, window.devicePixelRatio || 1);
          mapCanvas.width = Math.max(1, Math.round(element.offsetWidth * ratio));
          mapCanvas.height = Math.max(1, Math.round(element.offsetHeight * ratio));
          mapContext.clearRect(0, 0, mapCanvas.width, mapCanvas.height);
          mapContext.drawImage(image, 0, 0, mapCanvas.width, mapCanvas.height);
          gl.bindTexture(gl.TEXTURE_2D, mapTexture);
          gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, mapCanvas);
          map.ready = true;
          drawn = '';
        };
        image.src = url;
      };

      const upload = node => {
        const still = node instanceof HTMLImageElement;
        gl.bindTexture(gl.TEXTURE_2D, backdropTexture);
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, node);
        if (still) gl.generateMipmap(gl.TEXTURE_2D);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, still ? gl.LINEAR_MIPMAP_LINEAR : gl.LINEAR);
        [picture.width, picture.height] = sourceSize(node);
        picture.mipmapped = still;
        picture.ready = true;
      };

      const tick = () => {
        frame = 0;
        if (!visible || document.hidden) return;
        frame = requestAnimationFrame(tick);
        const s = this.config;
        if (this.folded && this.folded !== map.url) loadMap(this.folded);
        const node = resolveBackdrop(s.backdrop);
        if (!node) return;

        let key = '';
        if (node instanceof HTMLImageElement) key = node.complete && node.naturalWidth ? node.currentSrc || node.src : '';
        else if (node instanceof HTMLVideoElement)
          key = node.readyState >= 2 ? `${node.currentSrc}|${node.currentTime}` : '';
        else key = `${node.width}x${node.height}|${performance.now()}`;

        if (key && (node !== picture.node || key !== picture.key)) {
          try {
            upload(node);
          } catch {
            this.webglFailed = true;
            this.update();
            return;
          }
          picture.node = node;
          picture.key = key;
          drawn = '';
        }
        if (!picture.ready || !map.ready) return;

        const layoutWidth = element.offsetWidth;
        const layoutHeight = element.offsetHeight;
        if (!layoutWidth || !layoutHeight) return;
        const box = element.getBoundingClientRect();
        const content = contentBox(node);
        if (!content.width || !content.height) return;
        const ratio = Math.min(2, window.devicePixelRatio || 1);
        const width = Math.max(1, Math.round(layoutWidth * ratio));
        const height = Math.max(1, Math.round(layoutHeight * ratio));

        const signature = [
          box.left,
          box.top,
          box.width,
          box.height,
          content.x,
          content.y,
          content.width,
          content.height,
          width,
          height,
          picture.key,
          map.url,
          s.displace,
          s.saturation,
          s.distortionScale,
          s.redOffset,
          s.greenOffset,
          s.blueOffset
        ].join('|');
        if (signature === drawn) return;
        drawn = signature;

        if (canvas.width !== width || canvas.height !== height) {
          canvas.width = width;
          canvas.height = height;
        }
        const scaleX = box.width / layoutWidth;
        const scaleY = box.height / layoutHeight;
        const texelsPerPixel = (picture.width / content.width) * (scaleX / ratio);
        const spreadTexels = (picture.width / content.width) * scaleX * Math.max(0, s.displace);
        const lod = picture.mipmapped
          ? Math.max(0, Math.log2(Math.max(texelsPerPixel, spreadTexels * 0.5, 0.000001)))
          : 0;

        gl.viewport(0, 0, width, height);
        gl.useProgram(program);
        gl.bindVertexArray(vao);
        gl.activeTexture(gl.TEXTURE0);
        gl.bindTexture(gl.TEXTURE_2D, backdropTexture);
        gl.uniform1i(uniforms.uBackdrop, 0);
        gl.activeTexture(gl.TEXTURE1);
        gl.bindTexture(gl.TEXTURE_2D, mapTexture);
        gl.uniform1i(uniforms.uMap, 1);
        gl.uniform2f(uniforms.uCanvas, width, height);
        gl.uniform2f(uniforms.uSize, layoutWidth, layoutHeight);
        gl.uniform2f(uniforms.uOrigin, (box.left - content.x) / content.width, (box.top - content.y) / content.height);
        gl.uniform2f(uniforms.uStep, scaleX / content.width, scaleY / content.height);
        gl.uniform3f(
          uniforms.uScale,
          s.distortionScale + s.redOffset,
          s.distortionScale + s.greenOffset,
          s.distortionScale + s.blueOffset
        );
        gl.uniform1f(uniforms.uSpread, Math.max(0, s.displace));
        gl.uniform1f(uniforms.uLod, lod);
        gl.uniform1f(uniforms.uSaturation, s.saturation);
        gl.drawArrays(gl.TRIANGLES, 0, 3);
      };

      const wake = () => {
        if (!frame && visible && !document.hidden) frame = requestAnimationFrame(tick);
      };
      const io = new IntersectionObserver(entries => {
        visible = entries.some(entry => entry.isIntersecting);
        wake();
      });
      io.observe(element);
      document.addEventListener('visibilitychange', wake);
      wake();

      this.webglCleanup = () => {
        cancelAnimationFrame(frame);
        io.disconnect();
        document.removeEventListener('visibilitychange', wake);
        gl.deleteTexture(backdropTexture);
        gl.deleteTexture(mapTexture);
        gl.deleteBuffer(buffer);
        gl.deleteVertexArray(vao);
        gl.deleteProgram(program);
      };
    }

    destroy() {
      this.cleanupFns.forEach(fn => fn());
      this.webglCleanup?.();
      this.mirrorCleanup?.();
    }
  }

  function initGlassSurfaces() {
    document.querySelectorAll('[data-glass-surface]').forEach(el => {
      if (!el.__glassSurface) {
        el.__glassSurface = new GlassSurface(el);
      }
    });
  }

  window.GlassSurface = GlassSurface;
  window.initGlassSurfaces = initGlassSurfaces;

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initGlassSurfaces);
  } else {
    initGlassSurfaces();
  }
})();
