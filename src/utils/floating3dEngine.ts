// Lightweight 60fps 3D Mouse Tracking, Proximity Tilt, Subtle Wobble & Dynamic Shadow Engine
// Uses CSS custom properties + requestAnimationFrame without triggering React re-renders.

interface TrackedState {
  rx: number;
  ry: number;
  rz: number;
  ty: number;
  sc: number;
  sx: number;
  sy: number;
  alpha: number;
  tRx: number;
  tRy: number;
  tRz: number;
  tTy: number;
  tSc: number;
  tSx: number;
  tSy: number;
  tAlpha: number;
  lastActiveAt: number;
}

const ELIGIBLE_SELECTOR = [
  'main .rounded-3xl',
  'main .rounded-2xl',
  'main .rounded-xl',
  'main div.rounded-lg',
  'main section.rounded-lg',
  'main article.rounded-lg',
  'main form.rounded-lg',
  'aside .rounded-xl',
].join(', ');

function isEligibleElement(el: HTMLElement): boolean {
  if (!el || !el.isConnected) return false;
  if (
    el.closest(
      '.no-3d, .print-only-sheet, #f4-print-isolation-root, [role="dialog"], .fixed'
    )
  ) {
    return false;
  }
  const tag = el.tagName;
  // Skip form inputs, selects, textareas, and buttons
  if (
    tag === 'INPUT' ||
    tag === 'SELECT' ||
    tag === 'TEXTAREA' ||
    tag === 'OPTION' ||
    tag === 'BUTTON'
  ) {
    return false;
  }
  // If user is actively typing/selecting inside this container, keep it completely steady
  if (el.querySelector('input:focus, select:focus, textarea:focus')) {
    return false;
  }
  const rect = el.getBoundingClientRect();
  if (rect.width < 105 || rect.height < 48) return false;
  // Avoid tilting huge full-viewport wrapper sections that contain multiple inner cards
  if (
    el.classList.contains('tab-stage-enter') ||
    el.classList.contains('space-y-6') ||
    el.classList.contains('space-y-5')
  ) {
    return false;
  }
  return true;
}

function findDeepestEligible(startEl: Element | null): HTMLElement | null {
  let curr: HTMLElement | null = startEl as HTMLElement | null;
  while (curr && curr !== document.body) {
    if (curr.matches && curr.matches(ELIGIBLE_SELECTOR) && isEligibleElement(curr)) {
      return curr;
    }
    curr = curr.parentElement;
  }
  return null;
}

export function initFloating3DEngine(): () => void {
  if (typeof window === 'undefined' || typeof document === 'undefined') {
    return () => {};
  }

  const reducedMotionQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
  const finePointerQuery = window.matchMedia('(hover: hover) and (pointer: fine)');

  if (reducedMotionQuery.matches || !finePointerQuery.matches) {
    return () => {};
  }

  const tracked = new Map<HTMLElement, TrackedState>();
  let rafId: number | null = null;

  const ensureState = (el: HTMLElement): TrackedState => {
    let st = tracked.get(el);
    if (!st) {
      st = {
        rx: 0,
        ry: 0,
        rz: 0,
        ty: 0,
        sc: 1,
        sx: 0,
        sy: 10,
        alpha: 0.1,
        tRx: 0,
        tRy: 0,
        tRz: 0,
        tTy: 0,
        tSc: 1,
        tSx: 0,
        tSy: 10,
        tAlpha: 0.1,
        lastActiveAt: performance.now(),
      };
      tracked.set(el, st);
    }
    return st;
  };

  const applyVars = (el: HTMLElement, st: TrackedState) => {
    el.style.setProperty('--rx', `${st.rx.toFixed(3)}deg`);
    el.style.setProperty('--ry', `${st.ry.toFixed(3)}deg`);
    el.style.setProperty('--rz', `${st.rz.toFixed(3)}deg`);
    el.style.setProperty('--ty', `${st.ty.toFixed(2)}px`);
    el.style.setProperty('--sc', `${st.sc.toFixed(4)}`);
    el.style.setProperty('--sx', `${st.sx.toFixed(1)}px`);
    el.style.setProperty('--sy', `${st.sy.toFixed(1)}px`);
    el.style.setProperty('--s-alpha', `${st.alpha.toFixed(3)}`);
  };

  const resetTargets = (st: TrackedState) => {
    st.tRx = 0;
    st.tRy = 0;
    st.tRz = 0;
    st.tTy = 0;
    st.tSc = 1;
    st.tSx = 0;
    st.tSy = 10;
    st.tAlpha = 0.09;
  };

  const startLoop = () => {
    if (rafId !== null) return;
    const tick = () => {
      const now = performance.now();
      let anyMoving = false;
      const lerp = 0.13;

      tracked.forEach((st, el) => {
        if (!el.isConnected) {
          tracked.delete(el);
          return;
        }

        // If user focused an input inside the card, force neutral
        if (el.querySelector('input:focus, select:focus, textarea:focus')) {
          resetTargets(st);
        }

        // Keep Z-axis completely steady (no shaky wobble)
        st.tRz = 0;

        st.rx += (st.tRx - st.rx) * lerp;
        st.ry += (st.tRy - st.ry) * lerp;
        st.rz += (st.tRz - st.rz) * lerp;
        st.ty += (st.tTy - st.ty) * lerp;
        st.sc += (st.tSc - st.sc) * lerp;
        st.sx += (st.tSx - st.sx) * lerp;
        st.sy += (st.tSy - st.sy) * lerp;
        st.alpha += (st.tAlpha - st.alpha) * lerp;

        applyVars(el, st);

        const settled =
          Math.abs(st.tRx - st.rx) < 0.01 &&
          Math.abs(st.tRy - st.ry) < 0.01 &&
          Math.abs(st.tRz - st.rz) < 0.008 &&
          Math.abs(st.tTy - st.ty) < 0.03 &&
          Math.abs(st.tSc - st.sc) < 0.0002 &&
          Math.abs(st.tSx - st.sx) < 0.05 &&
          Math.abs(st.tSy - st.sy) < 0.05;

        const isAtRest =
          settled &&
          st.tRx === 0 &&
          st.tRy === 0 &&
          st.tRz === 0 &&
          st.tTy === 0 &&
          st.tSc === 1 &&
          now - st.lastActiveAt > 180;

        if (isAtRest) {
          el.classList.remove('is-3d-floating');
          el.style.removeProperty('--rx');
          el.style.removeProperty('--ry');
          el.style.removeProperty('--rz');
          el.style.removeProperty('--ty');
          el.style.removeProperty('--sc');
          el.style.removeProperty('--sx');
          el.style.removeProperty('--sy');
          el.style.removeProperty('--s-alpha');
          tracked.delete(el);
        } else {
          anyMoving = true;
        }
      });

      if (anyMoving) {
        rafId = window.requestAnimationFrame(tick);
      } else {
        rafId = null;
      }
    };
    rafId = window.requestAnimationFrame(tick);
  };

  const updateTargetForElement = (
    el: HTMLElement,
    mouseX: number,
    mouseY: number,
    strength: number
  ) => {
    const rect = el.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return;

    const cx = rect.left + rect.width / 2;
    const cy = rect.top + rect.height / 2;
    const nx = Math.max(-1, Math.min(1, (mouseX - cx) / (rect.width / 2)));
    const ny = Math.max(-1, Math.min(1, (mouseY - cy) / (rect.height / 2)));

    // Keep motion ultra-subtle like the navbar QR Absen button:
    // calm -1.5px lift, micro-tilt (<=0.45deg on small cards, 0deg on tables/large panels), and soft floating shadow
    const isLargeOrTable =
      rect.height > 420 || rect.width > 720 || Boolean(el.querySelector('table'));
    const effectiveMaxDim = Math.max(rect.width, Math.min(rect.height, 920));
    const maxTilt = isLargeOrTable
      ? 0
      : Math.max(0.12, Math.min(0.45, 160 / effectiveMaxDim)) * strength;
    const maxScaleBoost = isLargeOrTable ? 0 : 0.0022;
    const liftPx = isLargeOrTable ? -1.2 : -1.6;

    const st = ensureState(el);
    st.lastActiveAt = performance.now();
    st.tRx = -ny * maxTilt;
    st.tRy = nx * maxTilt;
    st.tRz = 0;
    st.tTy = liftPx * strength;
    st.tSc = 1 + maxScaleBoost * strength;
    // Soft dynamic shadow subtly responds to cursor position
    st.tSx = -nx * 5 * strength;
    st.tSy = (10 - ny * 3) * strength + (1 - strength) * 9;
    st.tAlpha = 0.09 + 0.06 * strength;

    el.classList.add('is-3d-floating');
  };

  const onPointerMove = (e: PointerEvent) => {
    if (reducedMotionQuery.matches) return;

    const hitEl = document.elementFromPoint(e.clientX, e.clientY);
    const primary = findDeepestEligible(hitEl);

    const touched = new Set<HTMLElement>();

    if (primary) {
      updateTargetForElement(primary, e.clientX, e.clientY, 1);
      touched.add(primary);
    }

    // Reset any tracked elements no longer hovered
    tracked.forEach((st, el) => {
      if (!touched.has(el)) {
        resetTargets(st);
      }
    });

    if (tracked.size > 0) {
      startLoop();
    }
  };

  const onPointerLeaveWindow = () => {
    tracked.forEach((st) => resetTargets(st));
    if (tracked.size > 0) startLoop();
  };

  document.addEventListener('pointermove', onPointerMove, { passive: true });
  document.addEventListener('pointerleave', onPointerLeaveWindow, { passive: true });
  window.addEventListener('blur', onPointerLeaveWindow);

  return () => {
    document.removeEventListener('pointermove', onPointerMove);
    document.removeEventListener('pointerleave', onPointerLeaveWindow);
    window.removeEventListener('blur', onPointerLeaveWindow);
    if (rafId !== null) {
      window.cancelAnimationFrame(rafId);
      rafId = null;
    }
    tracked.forEach((_, el) => {
      el.classList.remove('is-3d-floating');
      el.style.removeProperty('--rx');
      el.style.removeProperty('--ry');
      el.style.removeProperty('--rz');
      el.style.removeProperty('--ty');
      el.style.removeProperty('--sc');
      el.style.removeProperty('--sx');
      el.style.removeProperty('--sy');
      el.style.removeProperty('--s-alpha');
    });
    tracked.clear();
  };
}
