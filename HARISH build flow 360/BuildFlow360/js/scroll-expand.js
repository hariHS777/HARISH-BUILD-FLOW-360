/**
 * BUILDFLOW 360 — ScrollExpand Component (Vanilla ES6+ JavaScript)
 * Faithful port of React Bits <ScrollExpand /> with full prop support.
 */
(function () {
  const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);

  const smoothstep = (edge0, edge1, x) => {
    const t = clamp((x - edge0) / (edge1 - edge0 || 1e-6), 0, 1);
    return t * t * (3 - 2 * t);
  };

  class ScrollExpand {
    constructor(root, options = {}) {
      this.root = root;
      this.track = root.querySelector('.scroll-expand__track');
      this.stage = root.querySelector('.scroll-expand__stage');
      this.frame = root.querySelector('.scroll-expand__frame');
      this.media = root.querySelector('.scroll-expand__media');
      this.title = root.querySelector('.scroll-expand__title');
      this.overlay = root.querySelector('.scroll-expand__overlay');
      this.scrim = root.querySelector('.scroll-expand__scrim');
      this.hint = root.querySelector('.scroll-expand__hint');

      const ds = root.dataset || {};
      this.config = {
        startWidth: Number(options.startWidth ?? ds.startWidth ?? 46),
        startHeight: Number(options.startHeight ?? ds.startHeight ?? 58),
        startRadius: Number(options.startRadius ?? ds.startRadius ?? 24),
        endRadius: Number(options.endRadius ?? ds.endRadius ?? 0),
        mediaZoom: Number(options.mediaZoom ?? ds.mediaZoom ?? 1.35),
        scrollDistance: Number(options.scrollDistance ?? ds.scrollDistance ?? 1.05),
        holdDistance: Number(options.holdDistance ?? ds.holdDistance ?? 0.25),
        smoothing: Number(options.smoothing ?? ds.smoothing ?? 0.1),
        overlayScrim: Number(options.overlayScrim ?? ds.overlayScrim ?? 0.52),
        useWindowScroll:
          options.useWindowScroll !== undefined
            ? Boolean(options.useWindowScroll)
            : ds.useWindowScroll === 'true',
        enabled:
          options.enabled !== undefined
            ? Boolean(options.enabled)
            : ds.enabled !== 'false'
      };

      this.reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
      this.raf = 0;
      this.current = 0;
      this.target = 0;
      this.stageH = 0;
      this.running = false;

      if (this.root && this.track && this.stage && this.frame && this.media) {
        this.init();
      }
    }

    getEffectiveBounds() {
      const mobile = window.innerWidth <= 640;
      return {
        startWidth: mobile ? Math.max(this.config.startWidth, 82) : this.config.startWidth,
        startHeight: mobile ? Math.min(this.config.startHeight, 52) : this.config.startHeight
      };
    }

    applyProgress(p) {
      const c = this.config;
      const { startWidth, startHeight } = this.getEffectiveBounds();
      const e = smoothstep(0, 1, p);

      const w = startWidth + (100 - startWidth) * e;
      const h = startHeight + (100 - startHeight) * e;
      const ix = Math.max(0, (100 - w) / 2);
      const iy = Math.max(0, (100 - h) / 2);
      const r = c.startRadius + (c.endRadius - c.startRadius) * e;

      this.frame.style.clipPath = `inset(${iy}% ${ix}% ${iy}% ${ix}% round ${r}px)`;
      this.media.style.transform = `scale(${c.mediaZoom + (1 - c.mediaZoom) * e})`;

      if (this.scrim) {
        this.scrim.style.opacity = `${c.overlayScrim * e}`;
      }

      if (this.title) {
        const out = smoothstep(0.35, 0.84, p);
        this.title.style.opacity = `${1 - out}`;
        this.title.style.transform = `translate3d(0, ${-28 * out}px, 0) scale(${1 + 0.06 * out})`;
      }

      if (this.hint) {
        const gone = smoothstep(0, 0.14, p);
        this.hint.style.opacity = `${1 - gone}`;
        this.hint.style.transform = `translate3d(-50%, ${8 * gone}px, 0)`;
      }

      if (this.overlay) {
        const inn = smoothstep(0.64, 1, p);
        this.overlay.style.opacity = `${inn}`;
        this.overlay.style.transform = `translate3d(0, ${18 * (1 - inn)}px, 0)`;
        this.overlay.classList.toggle('is-interactive', inn > 0.35);
      }
    }

    measure() {
      const c = this.config;
      this.stageH = c.useWindowScroll ? window.innerHeight : this.root.clientHeight;
      if (this.stageH <= 0) return;

      this.stage.style.height = `${this.stageH}px`;
      this.track.style.height = `${
        this.stageH * (1 + Math.max(0, c.scrollDistance) + Math.max(0, c.holdDistance))
      }px`;

      const w = this.root.clientWidth || this.stageH;
      this.stage.style.setProperty('--se-title-size', `${clamp(w * 0.062, 28, 76)}px`);
    }

    readProgress() {
      const c = this.config;
      if (!c.enabled || this.reduceMotion) return 1;
      const span = this.stageH * Math.max(0.01, c.scrollDistance);
      if (c.useWindowScroll) {
        const top = this.track.getBoundingClientRect().top;
        return clamp(-top / span, 0, 1);
      }
      return clamp(this.root.scrollTop / span, 0, 1);
    }

    tick() {
      const c = this.config;
      const k = c.smoothing <= 0 ? 1 : 1 - Math.exp(-1 / (60 * c.smoothing));
      this.current += (this.target - this.current) * k;
      if (Math.abs(this.target - this.current) < 0.0004) {
        this.current = this.target;
        this.running = false;
      }
      this.applyProgress(this.current);
      this.raf = this.running ? requestAnimationFrame(() => this.tick()) : 0;
    }

    kick() {
      if (this.running) return;
      this.running = true;
      if (!this.raf) {
        this.raf = requestAnimationFrame(() => this.tick());
      }
    }

    init() {
      const onScroll = () => {
        this.target = this.readProgress();
        if (this.config.smoothing <= 0 || this.reduceMotion) {
          this.current = this.target;
          this.applyProgress(this.current);
          return;
        }
        this.kick();
      };

      const onResize = () => {
        this.measure();
        this.target = this.readProgress();
        this.current = this.target;
        this.applyProgress(this.current);
      };

      this.measure();
      this.target = this.readProgress();
      this.current = this.target;
      this.applyProgress(this.current);

      const scroller = this.config.useWindowScroll ? window : this.root;
      scroller.addEventListener('scroll', onScroll, { passive: true });
      window.addEventListener('resize', onResize);

      if ('ResizeObserver' in window) {
        this.ro = new ResizeObserver(onResize);
        this.ro.observe(this.root);
      }
    }
  }

  document.addEventListener('DOMContentLoaded', () => {
    document.querySelectorAll('[data-scroll-expand]').forEach((el) => {
      new ScrollExpand(el);
    });
  });

  window.ScrollExpand = ScrollExpand;
})();
