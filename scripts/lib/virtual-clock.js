/**
 * Injected into /preview/<slug> by capture-preview-videos.mjs (virtual mode).
 * Until `window.__vclock.start()` the page runs on real time. After it, time
 * only moves on `tick(ms)`: performance.now, Date.now, rAF, timers and every
 * WAAPI/CSS animation follow the virtual clock, so each screenshot lands on
 * an exact 1/60 s step however slow the capture is.
 */
(() => {
  // Workers keep real time, so make the page use its main-thread fallback.
  delete window.Worker;

  const realPerfNow = performance.now.bind(performance);
  const realDateNow = Date.now;
  const realRaf = window.requestAnimationFrame.bind(window);
  const realCaf = window.cancelAnimationFrame.bind(window);
  const realSetTimeout = window.setTimeout.bind(window);
  const realClearTimeout = window.clearTimeout.bind(window);
  const realSetInterval = window.setInterval.bind(window);
  const realClearInterval = window.clearInterval.bind(window);

  let frozen = false;
  let now = 0;
  let dateOffset = 0;
  let nextId = 1e6;
  let rafQueue = new Map();
  let runningRaf = new Map();
  const timers = new Map();
  const tracked = new WeakMap();
  let seeded = false;

  performance.now = () => (frozen ? now : realPerfNow());
  Date.now = () => (frozen ? now + dateOffset : realDateNow());

  window.requestAnimationFrame = (callback) => {
    if (!frozen) return realRaf(callback);
    const id = nextId++;
    rafQueue.set(id, callback);
    return id;
  };
  window.cancelAnimationFrame = (id) => {
    if (!rafQueue.delete(id) && !runningRaf.delete(id)) realCaf(id);
  };

  const addTimer = (fn, ms, args, repeat) => {
    const id = nextId++;
    // At least 1ms (browsers clamp nested timers too): a setTimeout(fn, 0)
    // chain would otherwise never advance `now` and hang runTimersUntil.
    const delay = Math.max(1, Number(ms) || 0);
    timers.set(id, {
      due: now + delay,
      fn,
      args,
      interval: repeat ? Math.max(1, delay) : 0,
    });
    return id;
  };
  // Real timers still pending when start() runs move onto the virtual clock
  // (mount-time intervals would otherwise fire on wall time between frames).
  const pending = new Map();
  const addRealTimer = (fn, ms, args, repeat) => {
    const delay = Math.max(0, Number(ms) || 0);
    const entry = { fn, args, delay, repeat, createdAt: realPerfNow() };
    const run = () => {
      if (!repeat) pending.delete(entry.id);
      if (typeof fn === "function") fn(...args);
      else (0, eval)(String(fn));
    };
    entry.id = repeat
      ? realSetInterval(run, delay)
      : realSetTimeout(run, delay);
    pending.set(entry.id, entry);
    return entry.id;
  };
  window.setTimeout = (fn, ms, ...args) =>
    frozen ? addTimer(fn, ms, args, false) : addRealTimer(fn, ms, args, false);
  window.setInterval = (fn, ms, ...args) =>
    frozen ? addTimer(fn, ms, args, true) : addRealTimer(fn, ms, args, true);
  const clearAny = (id) => {
    if (timers.delete(id)) return;
    const entry = pending.get(id);
    pending.delete(id);
    if (entry?.repeat) realClearInterval(id);
    else realClearTimeout(id);
  };
  window.clearTimeout = clearAny;
  window.clearInterval = clearAny;

  // Pause every animation the first time it is seen, then seek it to the
  // virtual time elapsed since; finite ones are finished so `finished`
  // promises (which Motion awaits) still resolve.
  const syncAnimations = () => {
    for (const animation of document.getAnimations()) {
      // Scroll and view timelines take percentages, not ms; leave them alone.
      if (animation.timeline !== document.timeline) continue;
      let entry = tracked.get(animation);
      if (!entry) {
        // Ones created while frozen start at 0: their currentTime is measured
        // against the real timeline, so it would jump straight to the end.
        entry = {
          start: seeded ? 0 : Number(animation.currentTime) || 0,
          at: now,
        };
        tracked.set(animation, entry);
        try {
          animation.pause();
        } catch {}
      }
      if (
        animation.playState === "finished" ||
        animation.playState === "idle"
      ) {
        continue;
      }
      const target =
        entry.start + (now - entry.at) * (animation.playbackRate || 1);
      const end = animation.effect?.getComputedTiming?.().endTime;
      if (Number.isFinite(end) && target >= end) {
        try {
          animation.finish();
        } catch {}
      } else {
        animation.currentTime = target;
      }
    }
  };

  const runTimersUntil = (until) => {
    for (let fired = 0; fired < 10000; fired++) {
      let next = null;
      for (const entry of timers) {
        if (entry[1].due <= until && (!next || entry[1].due < next[1].due)) {
          next = entry;
        }
      }
      if (!next) return;
      const [id, timer] = next;
      now = Math.max(now, timer.due);
      if (timer.interval) timer.due += timer.interval;
      else timers.delete(id);
      try {
        if (typeof timer.fn === "function") timer.fn(...(timer.args || []));
        else (0, eval)(String(timer.fn));
      } catch (error) {
        console.error(error);
      }
    }
  };

  window.__vclock = {
    start() {
      if (frozen) return;
      now = realPerfNow();
      dateOffset = realDateNow() - now;
      frozen = true;
      for (const [id, entry] of pending) {
        if (entry.repeat) realClearInterval(id);
        else realClearTimeout(id);
        const interval = Math.max(1, entry.delay);
        const elapsed = now - entry.createdAt;
        const remaining = entry.repeat
          ? interval - (elapsed % interval)
          : Math.max(1, entry.delay - elapsed);
        timers.set(id, {
          due: now + remaining,
          fn: entry.fn,
          args: entry.args,
          interval: entry.repeat ? interval : 0,
        });
      }
      pending.clear();
      syncAnimations();
      seeded = true;
    },
    tick(ms) {
      const until = now + ms;
      runTimersUntil(until);
      now = until;
      runningRaf = rafQueue;
      rafQueue = new Map();
      // Map iteration skips ids cancelled mid-frame (cancel deletes here too).
      for (const callback of runningRaf.values()) {
        try {
          callback(now);
        } catch (error) {
          console.error(error);
        }
      }
      syncAnimations();
      return now;
    },
  };
})();
