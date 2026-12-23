/* Shared GSAP helpers for the MOSAIC advert series.
 *
 * Contract, same as the reference kit:
 *   - never tween a .clip element's opacity; the HyperFrames runtime owns it
 *   - never pair a CSS transform with a GSAP tween on the same property
 *   - all motion is seek-safe: no clocks, no random, no network
 */
(function (global) {
  "use strict";

  var EASE = "power3.out";

  function staggerIn(tl, sels, at, gap, opts) {
    opts = opts || {};
    var gapS = gap || 0.45;
    var dur = opts.duration || 0.55;
    var dy = opts.y === undefined ? 26 : opts.y;
    sels.forEach(function (sel, i) {
      tl.fromTo(sel,
        { y: dy, opacity: 0 },
        { y: 0, opacity: 1, duration: dur, ease: opts.ease || EASE },
        at + i * gapS);
    });
    return at + (sels.length - 1) * gapS + dur;
  }

  function settleIn(tl, sel, at, dur) {
    dur = dur || 1.1;
    tl.fromTo(sel,
      { y: 110, opacity: 0 },
      { y: 0, opacity: 1, duration: dur, ease: "power3.out" },
      at);
    return at + dur;
  }

  function pop(tl, sel, at, dur) {
    tl.fromTo(sel,
      { scale: 0.84, opacity: 0 },
      { scale: 1, opacity: 1, duration: dur || 0.42, ease: "back.out(1.8)" },
      at);
    return at + (dur || 0.42);
  }

  function fadeIn(tl, sel, at, dur) {
    tl.fromTo(sel,
      { opacity: 0 },
      { opacity: 1, duration: dur || 0.5, ease: "none" },
      at);
    return at + (dur || 0.5);
  }

  /* Resolve once fonts and images are decoded, so text metrics do not shift
   * between frame 0 and frame 1. Deliberately does not register a timeline:
   * lint looks for the literal registration inside each composition file. */
  function whenReady(fn) {
    var imgs = Array.prototype.map.call(document.images, function (img) {
      return img.complete ? Promise.resolve() : new Promise(function (res) {
        img.addEventListener("load", res, { once: true });
        img.addEventListener("error", res, { once: true });
      });
    });
    Promise.all([document.fonts.ready].concat(imgs)).then(fn);
  }

  global.KIT = {
    EASE: EASE,
    staggerIn: staggerIn,
    settleIn: settleIn,
    pop: pop,
    fadeIn: fadeIn,
    whenReady: whenReady,
  };
})(window);
