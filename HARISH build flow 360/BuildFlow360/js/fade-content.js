/**
 * BUILDFLOW 360 — FadeContent Component (Vanilla ES6+ + GSAP + ScrollTrigger)
 * Faithful port of React Bits <FadeContent /> with SVG turbulence noise masks
 * ('fade', 'focus', 'develop', 'dissolve', 'mist', 'pixel') and IntersectionObserver fallback.
 */
(function () {
  const SVG_NS = 'http://www.w3.org/2000/svg';
  const NOISE_EFFECTS = ['dissolve', 'mist', 'pixel'];
  const LEVELS = Array.from({ length: 33 }, (_, i) => 1 / (1 + Math.exp(-10.8 * (i / 32 - 0.5))));
  let maskCount = 0;

  const toSeconds = (value) => (typeof value === 'number' && value > 10 ? value / 1000 : value);
  const clamp01 = (value) => Math.min(Math.max(value, 0), 1);
  const smoothstep = (from, to, value) => {
    const t = clamp01((value - from) / (to - from || 1e-6));
    return t * t * (3 - 2 * t);
  };

  const noiseFor = (kind, size) => {
    if (kind === 'mist') {
      return {
        frequency: Math.min(Math.max(4 / size, 0.004), 0.02),
        octaves: 3,
        edge: 0.35,
        blur: 10,
        block: 0
      };
    }
    if (kind === 'pixel') {
      const block = 2 * Math.round(Math.min(Math.max(size / 32, 6), 24) / 2);
      return { frequency: 0.5 / block, octaves: 1, edge: 0.06, blur: 0, block };
    }
    return { frequency: 0.6, octaves: 1, edge: 0.15, blur: 0, block: 0 };
  };

  const createNoiseMask = (target, kind, floor, extraBlur) => {
    const box = target.getBoundingClientRect();
    const { frequency, octaves, edge, blur, block } = noiseFor(
      kind,
      Math.sqrt(Math.max(box.width * box.height, 1))
    );
    const node = (name, attrs, parent) => {
      const child = document.createElementNS(SVG_NS, name);
      Object.entries(attrs).forEach(([key, value]) => child.setAttribute(key, String(value)));
      parent.appendChild(child);
      return child;
    };
    const svg = node('svg', { width: 0, height: 0, 'aria-hidden': 'true' }, document.body);
    svg.style.cssText = 'position:absolute;width:0;height:0;overflow:hidden;pointer-events:none';
    const id = `fade-content-mask-${(maskCount += 1)}`;
    const filter = node(
      'filter',
      { id, x: '-10%', y: '-10%', width: '120%', height: '120%', 'color-interpolation-filters': 'sRGB' },
      svg
    );
    node(
      'feTurbulence',
      {
        type: 'fractalNoise',
        baseFrequency: frequency,
        numOctaves: octaves,
        seed: Math.floor(Math.random() * 1000),
        result: 'noise'
      },
      filter
    );
    let source = 'noise';
    if (block > 0) {
      const dot = block / 2 - 1;
      node(
        'feColorMatrix',
        { in: 'noise', type: 'matrix', values: '1 0 0 0 0 1 0 0 0 0 1 0 0 0 0 0 0 0 0 1', result: 'gray' },
        filter
      );
      node('feFlood', { x: dot, y: dot, width: 2, height: 2, 'flood-color': '#000', result: 'dot' }, filter);
      node('feComposite', { in: 'dot', in2: 'dot', width: block, height: block, result: 'cell' }, filter);
      node('feTile', { in: 'cell', result: 'grid' }, filter);
      node('feComposite', { in: 'gray', in2: 'grid', operator: 'in', result: 'samples' }, filter);
      node('feMorphology', { in: 'samples', operator: 'dilate', radius: dot, result: 'blocks' }, filter);
      source = 'blocks';
    }
    node(
      'feColorMatrix',
      { in: source, type: 'matrix', values: '0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 1.43 0 0 0 -0.21' },
      filter
    );
    const curve = node('feFuncA', { type: 'table' }, node('feComponentTransfer', { result: 'mask' }, filter));
    node('feComposite', { in: 'SourceGraphic', in2: 'mask', operator: 'in' }, filter);

    const url = `url(#${id})`;
    const blurFrom = blur + extraBlur;
    const state = { progress: 0 };
    let drawn = -1;

    const render = () => {
      const progress = state.progress;
      if (progress === drawn) return;
      drawn = progress;
      if (progress >= 1) {
        target.style.filter = '';
        target.style.visibility = 'inherit';
        return;
      }
      const front = progress * (1 + 2 * edge) - edge;
      curve.setAttribute(
        'tableValues',
        LEVELS.map((level) =>
          (floor + (1 - floor) * (1 - smoothstep(front - edge, front + edge, level))).toFixed(3)
        ).join(' ')
      );
      target.style.filter = blurFrom > 0 ? `${url} blur(${(blurFrom * (1 - progress)).toFixed(2)}px)` : url;
      target.style.visibility = progress <= 0 && floor <= 0 ? 'hidden' : 'inherit';
    };

    render();

    return {
      state,
      render,
      remove: () => {
        svg.remove();
        target.style.filter = '';
      }
    };
  };

  const getLooks = (effect, blur, initialOpacity) => {
    const soften = (amount) => `blur(${amount}px)`;
    if (effect === 'focus') {
      return [
        { from: { autoAlpha: initialOpacity }, to: { autoAlpha: 1 }, share: 0.6 },
        { from: { filter: soften(12 + blur), scale: 0.97 }, to: { filter: soften(0), scale: 1 }, share: 1 }
      ];
    }
    if (effect === 'develop') {
      return [
        { from: { autoAlpha: initialOpacity }, to: { autoAlpha: 1 }, share: 0.5 },
        {
          from: { filter: `grayscale(1) contrast(0.55) brightness(1.3) ${soften(blur)}` },
          to: { filter: `grayscale(0) contrast(1) brightness(1) ${soften(0)}` },
          share: 1
        }
      ];
    }
    if (blur > 0) {
      return [
        {
          from: { autoAlpha: initialOpacity, filter: soften(blur) },
          to: { autoAlpha: 1, filter: soften(0) },
          share: 1
        }
      ];
    }
    return [{ from: { autoAlpha: initialOpacity }, to: { autoAlpha: 1 }, share: 1 }];
  };

  function parseBool(val, fallback) {
    if (val === undefined) return fallback;
    if (val === '' || val === 'true') return true;
    if (val === 'false') return false;
    return fallback;
  }

  class FadeContent {
    constructor(el, options = {}) {
      this.el = el;
      const ds = el.dataset || {};
      this.opts = {
        container: options.container ?? ds.container ?? null,
        effect: options.effect ?? ds.effect ?? 'fade',
        blur: options.blur ?? (ds.blur === 'true' ? true : ds.blur !== undefined ? Number(ds.blur) : false),
        duration: Number(options.duration ?? ds.duration ?? 1),
        ease: options.ease ?? ds.ease ?? 'power2.out',
        delay: Number(options.delay ?? ds.delay ?? 0),
        threshold: Number(options.threshold ?? ds.threshold ?? 0.1),
        initialOpacity: Number(options.initialOpacity ?? ds.initialOpacity ?? 0),
        stagger: Number(options.stagger ?? ds.stagger ?? 0),
        staggerFrom: options.staggerFrom ?? ds.staggerFrom ?? 'start',
        trigger: options.trigger ?? ds.trigger ?? 'scroll',
        once: options.once !== undefined ? Boolean(options.once) : parseBool(ds.once, true),
        exit: options.exit !== undefined ? Boolean(options.exit) : parseBool(ds.exit, false),
        scrub:
          options.scrub !== undefined
            ? options.scrub
            : ds.scrub === 'true'
            ? true
            : ds.scrub && ds.scrub !== 'false'
            ? Number(ds.scrub)
            : false,
        disappearAfter: Number(options.disappearAfter ?? ds.disappearAfter ?? 0),
        disappearDuration: Number(options.disappearDuration ?? ds.disappearDuration ?? 0.5),
        disappearEase: options.disappearEase ?? ds.disappearEase ?? 'power2.in',
        onStart: options.onStart,
        onComplete: options.onComplete,
        onDisappearanceComplete: options.onDisappearanceComplete
      };

      this.masks = [];
      this.follow = null;
      this.init();
    }

    initFallback() {
      const el = this.el;
      const targets = this.opts.stagger > 0 && el.children.length ? Array.from(el.children) : [el];
      const reduce = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;
      if (reduce) {
        el.style.visibility = 'visible';
        this.opts.onComplete?.();
        return;
      }

      const dur = Math.max(toSeconds(this.opts.duration) || 1, 0.2);
      targets.forEach((t, idx) => {
        t.style.opacity = String(clamp01(this.opts.initialOpacity));
        t.style.transition = `opacity ${dur}s ease ${idx * toSeconds(this.opts.stagger)}s, filter ${dur}s ease ${idx * toSeconds(this.opts.stagger)}s, transform ${dur}s ease ${idx * toSeconds(this.opts.stagger)}s`;
        if (this.opts.effect === 'focus') {
          t.style.filter = 'blur(10px)';
          t.style.transform = 'scale(0.97)';
        }
      });
      el.style.visibility = 'visible';

      const reveal = () => {
        this.opts.onStart?.();
        targets.forEach((t) => {
          t.style.opacity = '1';
          t.style.filter = 'none';
          t.style.transform = 'none';
        });
        setTimeout(() => this.opts.onComplete?.(), dur * 1000);
      };

      if (this.opts.trigger === 'mount' || !('IntersectionObserver' in window)) {
        requestAnimationFrame(reveal);
        return;
      }

      const io = new IntersectionObserver(
        (entries) => {
          entries.forEach((entry) => {
            if (entry.isIntersecting) {
              reveal();
              if (this.opts.once) io.unobserve(el);
            }
          });
        },
        { threshold: clamp01(this.opts.threshold) }
      );
      io.observe(el);
    }

    init() {
      const gsap = window.gsap;
      const ScrollTrigger = window.ScrollTrigger;
      if (!gsap || !ScrollTrigger) {
        this.initFallback();
        return;
      }

      gsap.registerPlugin(ScrollTrigger);
      const el = this.el;
      const o = this.opts;
      const scroller = typeof o.container === 'string' ? document.querySelector(o.container) : o.container;
      const reduce = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;

      this.ctx = gsap.context(() => {
        const targets = o.stagger > 0 && el.children.length ? Array.from(el.children) : [el];
        gsap.set(el, { visibility: 'visible' });

        if (reduce) {
          o.onComplete?.();
          return;
        }

        const seconds = Math.max(toSeconds(o.duration) || 0, 0.01);
        const blurAmount = o.blur === true ? 10 : Math.max(Number(o.blur) || 0, 0);
        const startOpacity = clamp01(Number(o.initialOpacity) || 0);
        const staggerVars = o.stagger > 0 ? { stagger: { each: toSeconds(o.stagger), from: o.staggerFrom } } : {};
        const noisy = NOISE_EFFECTS.includes(o.effect);
        const looks = noisy ? [] : getLooks(o.effect, blurAmount, startOpacity);

        if (noisy) {
          this.masks = targets.map((target) => createNoiseMask(target, o.effect, startOpacity, blurAmount));
        }
        const proxies = this.masks.map((mask) => mask.state);
        const draw = () => this.masks.forEach((mask) => mask.render());

        const reveal = (timeline, position) => {
          if (noisy) {
            timeline.fromTo(
              proxies,
              { progress: 0 },
              { progress: 1, duration: seconds, ease: o.ease, ...staggerVars, onUpdate: draw },
              position
            );
            return;
          }
          looks.forEach((look) =>
            timeline.fromTo(
              targets,
              look.from,
              { ...look.to, duration: seconds * look.share, ease: o.ease, ...staggerVars },
              position
            )
          );
        };

        const conceal = (timeline, vars) => {
          if (noisy) {
            timeline.to(proxies, { progress: 0, ...vars, onUpdate: draw }, 0);
            return;
          }
          looks.forEach((look) => timeline.to(targets, { ...look.from, ...vars }, 0));
        };

        const settle = () => {
          if (noisy) {
            this.masks.forEach((mask) => mask.remove());
            this.masks = [];
            return;
          }
          gsap.set(targets, { clearProps: 'filter,transform' });
        };

        const scrubbing = o.scrub && o.trigger !== 'mount';
        const replaying = !o.once || o.exit;
        const disappearing = o.disappearAfter > 0 && !replaying && !scrubbing;

        const tl = gsap.timeline({
          paused: true,
          onStart: () => o.onStart?.(),
          onComplete: () => {
            o.onComplete?.();
            if (scrubbing) return;
            if (disappearing) {
              const out = gsap.timeline({
                delay: toSeconds(o.disappearAfter),
                onComplete: () => o.onDisappearanceComplete?.()
              });
              conceal(out, {
                duration: Math.max(toSeconds(o.disappearDuration) || 0, 0.01),
                ease: o.disappearEase,
                ...staggerVars
              });
              return;
            }
            if (!replaying || !noisy) settle();
          }
        });

        reveal(tl, scrubbing ? 0 : Math.max(toSeconds(o.delay) || 0, 0));

        if (o.trigger === 'mount') {
          tl.play();
          return;
        }

        const measure = () => {
          const view = scroller ? scroller.getBoundingClientRect() : { top: 0, height: window.innerHeight };
          const scrolled = scroller ? scroller.scrollTop : window.scrollY;
          const box = el.getBoundingClientRect();
          return {
            height: view.height,
            scrolled,
            limit: scroller
              ? scroller.scrollHeight - scroller.clientHeight
              : document.documentElement.scrollHeight - window.innerHeight,
            top: box.top - view.top + scrolled,
            bottom: box.bottom - view.top + scrolled
          };
        };

        if (scrubbing) {
          const smoothing = o.scrub === true ? 0 : Math.max(Number(o.scrub) || 0, 0);
          const update = () => {
            const { height, scrolled, limit, top, bottom } = measure();
            const zone = height * Math.min(Math.max((1 - 2 * o.threshold) * 0.4, 0.05), 0.4);
            const revealed = Math.min(top - height * (1 - o.threshold) + zone, limit);
            let visible = clamp01((scrolled - revealed) / zone + 1);
            if (o.exit) {
              const outStart = Math.max(bottom - height * o.threshold - zone, 0);
              const outEnd = Math.max(bottom - height * o.threshold, outStart + zone / 2);
              visible = Math.min(visible, 1 - clamp01((scrolled - outStart) / (outEnd - outStart)));
            }
            visible = Math.round(visible * 1000) / 1000;
            if (smoothing > 0) {
              this.follow = gsap.to(tl, { progress: visible, duration: smoothing, ease: 'power3.out', overwrite: true });
            } else {
              tl.progress(visible);
            }
          };
          ScrollTrigger.create({
            trigger: el,
            scroller: scroller || undefined,
            start: 'top bottom',
            end: 'bottom top',
            onUpdate: update,
            onRefresh: update
          });
          update();
          return;
        }

        ScrollTrigger.create({
          trigger: el,
          scroller: scroller || undefined,
          start: () => {
            const { height, limit, top } = measure();
            const start = top - height * (1 - o.threshold);
            return start > limit ? limit - 1 : start;
          },
          end: o.exit ? `bottom ${o.threshold * 100}%` : undefined,
          once: !replaying,
          onEnter: () => tl.play(),
          onLeave: o.exit ? () => tl.reverse() : undefined,
          onEnterBack: o.exit ? () => tl.play() : undefined,
          onLeaveBack: o.once ? undefined : () => tl.reverse()
        });
      }, el);
    }

    destroy() {
      this.follow?.kill();
      this.ctx?.revert();
      this.masks.forEach((m) => m.remove());
      this.masks = [];
    }
  }

  function initAllFadeContent() {
    document.querySelectorAll('[data-fade-content]').forEach((el) => {
      if (!el._bfFadeContent) {
        el._bfFadeContent = new FadeContent(el);
      }
    });
  }

  document.addEventListener('DOMContentLoaded', initAllFadeContent);
  window.addEventListener('load', () => {
    if (window.ScrollTrigger) {
      window.ScrollTrigger.refresh();
    }
  });

  window.FadeContent = FadeContent;
  window.initFadeContent = initAllFadeContent;
})();
