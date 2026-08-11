/**
 * @license
 * Copyright 2010-2025 Three.js Authors
 * SPDX-License-Identifier: MIT
 */
function t(t) {
  for (let e = t.length - 1; e >= 0; --e) if (t[e] >= 65535) return !0;
  return !1;
}
function e(t) {
  return ArrayBuffer.isView(t) && !(t instanceof DataView);
}
function n(t) {
  return document.createElementNS("http://www.w3.org/1999/xhtml", t);
}
function i() {
  const t = n("canvas");
  return ((t.style.display = "block"), t);
}
function r(...t) {
  t.shift();
}
function s(...t) {
  t.shift();
}
function a(...t) {
  t.shift();
}
function o(...t) {
  const e = t.join(" ");
  e in xl || ((xl[e] = !0), s(...t));
}
function l(t, e, n) {
  return new Promise(function (i, r) {
    setTimeout(function s() {
      switch (t.clientWaitSync(e, t.SYNC_FLUSH_COMMANDS_BIT, 0)) {
        case t.WAIT_FAILED:
          r();
          break;
        case t.TIMEOUT_EXPIRED:
          setTimeout(s, n);
          break;
        default:
          i();
      }
    }, n);
  });
}
function c() {
  const t = (4294967295 * Math.random()) | 0,
    e = (4294967295 * Math.random()) | 0,
    n = (4294967295 * Math.random()) | 0,
    i = (4294967295 * Math.random()) | 0;
  return (
    Ml[255 & t] +
    Ml[(t >> 8) & 255] +
    Ml[(t >> 16) & 255] +
    Ml[(t >> 24) & 255] +
    "-" +
    Ml[255 & e] +
    Ml[(e >> 8) & 255] +
    "-" +
    Ml[((e >> 16) & 15) | 64] +
    Ml[(e >> 24) & 255] +
    "-" +
    Ml[(63 & n) | 128] +
    Ml[(n >> 8) & 255] +
    "-" +
    Ml[(n >> 16) & 255] +
    Ml[(n >> 24) & 255] +
    Ml[255 & i] +
    Ml[(i >> 8) & 255] +
    Ml[(i >> 16) & 255] +
    Ml[(i >> 24) & 255]
  ).toLowerCase();
}
function h(t, e, n) {
  return Math.max(e, Math.min(n, t));
}
function u(t, e) {
  return ((t % e) + e) % e;
}
function d(t, e, n, i, r) {
  return i + ((t - e) * (r - i)) / (n - e);
}
function p(t, e, n) {
  return t !== e ? (n - t) / (e - t) : 0;
}
function f(t, e, n) {
  return (1 - n) * t + n * e;
}
function m(t, e, n, i) {
  return f(t, e, 1 - Math.exp(-n * i));
}
function g(t, e = 1) {
  return e - Math.abs(u(t, 2 * e) - e);
}
function _(t, e, n) {
  return t > e ? (n > t ? (t = (t - e) / (n - e)) * t * (3 - 2 * t) : 1) : 0;
}
function v(t, e, n) {
  return t > e
    ? n > t
      ? (t = (t - e) / (n - e)) * t * t * (t * (6 * t - 15) + 10)
      : 1
    : 0;
}
function x(t, e) {
  return t + Math.floor(Math.random() * (e - t + 1));
}
function y(t, e) {
  return t + Math.random() * (e - t);
}
function M(t) {
  return t * (0.5 - Math.random());
}
function S(t) {
  void 0 !== t && (Sl = t);
  let e = (Sl += 1831565813);
  return (
    (e = Math.imul(e ^ (e >>> 15), 1 | e)),
    (e ^= e + Math.imul(e ^ (e >>> 7), 61 | e)),
    ((e ^ (e >>> 14)) >>> 0) / 4294967296
  );
}
function T(t) {
  return t * Tl;
}
function b(t) {
  return t * bl;
}
function E(t) {
  return !(t & (t - 1)) && 0 !== t;
}
function A(t) {
  return Math.pow(2, Math.ceil(Math.log(t) / Math.LN2));
}
function w(t) {
  return Math.pow(2, Math.floor(Math.log(t) / Math.LN2));
}
function R(t, e, n, i, r) {
  const a = Math.cos,
    o = Math.sin,
    l = a(n / 2),
    c = o(n / 2),
    h = a((e + i) / 2),
    u = o((e + i) / 2),
    d = a((e - i) / 2),
    p = o((e - i) / 2),
    f = a((i - e) / 2),
    m = o((i - e) / 2);
  switch (r) {
    case "XYX":
      t.set(l * u, c * d, c * p, l * h);
      break;
    case "YZY":
      t.set(c * p, l * u, c * d, l * h);
      break;
    case "ZXZ":
      t.set(c * d, c * p, l * u, l * h);
      break;
    case "XZX":
      t.set(l * u, c * m, c * f, l * h);
      break;
    case "YXY":
      t.set(c * f, l * u, c * m, l * h);
      break;
    case "ZYZ":
      t.set(c * m, c * f, l * u, l * h);
      break;
    default:
      s(
        "MathUtils: .setQuaternionFromProperEuler() encountered an unknown order: " +
          r,
      );
  }
}
function C(t, e) {
  switch (e.constructor) {
    case Float32Array:
      return t;
    case Uint32Array:
      return t / 4294967295;
    case Uint16Array:
      return t / 65535;
    case Uint8Array:
      return t / 255;
    case Int32Array:
      return Math.max(t / 2147483647, -1);
    case Int16Array:
      return Math.max(t / 32767, -1);
    case Int8Array:
      return Math.max(t / 127, -1);
    default:
      throw new Error("Invalid component type.");
  }
}
function P(t, e) {
  switch (e.constructor) {
    case Float32Array:
      return t;
    case Uint32Array:
      return Math.round(4294967295 * t);
    case Uint16Array:
      return Math.round(65535 * t);
    case Uint8Array:
      return Math.round(255 * t);
    case Int32Array:
      return Math.round(2147483647 * t);
    case Int16Array:
      return Math.round(32767 * t);
    case Int8Array:
      return Math.round(127 * t);
    default:
      throw new Error("Invalid component type.");
  }
}
function I() {
  const t = {
      enabled: !0,
      workingColorSpace: nl,
      spaces: {},
      convert: function (t, e, n) {
        return !1 !== this.enabled && e !== n && e && n
          ? (this.spaces[e].transfer === rl &&
              ((t.r = L(t.r)), (t.g = L(t.g)), (t.b = L(t.b))),
            this.spaces[e].primaries !== this.spaces[n].primaries &&
              (t.applyMatrix3(this.spaces[e].toXYZ),
              t.applyMatrix3(this.spaces[n].fromXYZ)),
            this.spaces[n].transfer === rl &&
              ((t.r = N(t.r)), (t.g = N(t.g)), (t.b = N(t.b))),
            t)
          : t;
      },
      workingToColorSpace: function (t, e) {
        return this.convert(t, this.workingColorSpace, e);
      },
      colorSpaceToWorking: function (t, e) {
        return this.convert(t, e, this.workingColorSpace);
      },
      getPrimaries: function (t) {
        return this.spaces[t].primaries;
      },
      getTransfer: function (t) {
        return t === tl ? il : this.spaces[t].transfer;
      },
      getToneMappingMode: function (t) {
        return (
          this.spaces[t].outputColorSpaceConfig.toneMappingMode || "standard"
        );
      },
      getLuminanceCoefficients: function (t, e = this.workingColorSpace) {
        return t.fromArray(this.spaces[e].luminanceCoefficients);
      },
      define: function (t) {
        Object.assign(this.spaces, t);
      },
      _getMatrix: function (t, e, n) {
        return t.copy(this.spaces[e].toXYZ).multiply(this.spaces[n].fromXYZ);
      },
      _getDrawingBufferColorSpace: function (t) {
        return this.spaces[t].outputColorSpaceConfig.drawingBufferColorSpace;
      },
      _getUnpackColorSpace: function (t = this.workingColorSpace) {
        return this.spaces[t].workingColorSpaceConfig.unpackColorSpace;
      },
      fromWorkingColorSpace: function (e, n) {
        return (
          o(
            "ColorManagement: .fromWorkingColorSpace() has been renamed to .workingToColorSpace().",
          ),
          t.workingToColorSpace(e, n)
        );
      },
      toWorkingColorSpace: function (e, n) {
        return (
          o(
            "ColorManagement: .toWorkingColorSpace() has been renamed to .colorSpaceToWorking().",
          ),
          t.colorSpaceToWorking(e, n)
        );
      },
    },
    e = [0.64, 0.33, 0.3, 0.6, 0.15, 0.06],
    n = [0.2126, 0.7152, 0.0722],
    i = [0.3127, 0.329];
  return (
    t.define({
      [nl]: {
        primaries: e,
        whitePoint: i,
        transfer: il,
        toXYZ: Nl,
        fromXYZ: Ul,
        luminanceCoefficients: n,
        workingColorSpaceConfig: { unpackColorSpace: el },
        outputColorSpaceConfig: { drawingBufferColorSpace: el },
      },
      [el]: {
        primaries: e,
        whitePoint: i,
        transfer: rl,
        toXYZ: Nl,
        fromXYZ: Ul,
        luminanceCoefficients: n,
        outputColorSpaceConfig: { drawingBufferColorSpace: el },
      },
    }),
    t
  );
}
function L(t) {
  return 0.04045 > t
    ? 0.0773993808 * t
    : Math.pow(0.9478672986 * t + 0.0521327014, 2.4);
}
function N(t) {
  return 0.0031308 > t ? 12.92 * t : 1.055 * Math.pow(t, 0.41666) - 0.055;
}
function U(t) {
  return ("undefined" != typeof HTMLImageElement &&
    t instanceof HTMLImageElement) ||
    ("undefined" != typeof HTMLCanvasElement &&
      t instanceof HTMLCanvasElement) ||
    ("undefined" != typeof ImageBitmap && t instanceof ImageBitmap)
    ? Fl.getDataURL(t)
    : t.data
      ? {
          data: Array.from(t.data),
          width: t.width,
          height: t.height,
          type: t.data.constructor.name,
        }
      : (s("Texture: Unable to serialize Texture."), {});
}
function D(t, e, n, i, r) {
  for (let s = 0, a = t.length - 3; a >= s; s += 3) {
    oc.fromArray(t, s);
    const a =
        r.x * Math.abs(oc.x) + r.y * Math.abs(oc.y) + r.z * Math.abs(oc.z),
      o = e.dot(oc),
      l = n.dot(oc),
      c = i.dot(oc);
    if (Math.max(-Math.max(o, l, c), Math.min(o, l, c)) > a) return !1;
  }
  return !0;
}
function O(t, e, n) {
  return (
    0 > n && (n += 1),
    n > 1 && (n -= 1),
    1 / 6 > n
      ? t + 6 * (e - t) * n
      : 0.5 > n
        ? e
        : 2 / 3 > n
          ? t + 6 * (e - t) * (2 / 3 - n)
          : t
  );
}
function F(t, e, n, i, r, s, a, o) {
  let l;
  if (
    ((l =
      1 === e.side
        ? i.intersectTriangle(a, s, r, !0, o)
        : i.intersectTriangle(r, s, a, 0 === e.side, o)),
    null === l)
  )
    return null;
  (Vh.copy(o), Vh.applyMatrix4(t.matrixWorld));
  const c = n.ray.origin.distanceTo(Vh);
  return c < n.near || c > n.far
    ? null
    : { distance: c, point: Vh.clone(), object: t };
}
function B(t, e, n, i, r, s, a, o, l, c) {
  (t.getVertexPosition(o, Dh),
    t.getVertexPosition(l, Oh),
    t.getVertexPosition(c, Fh));
  const h = F(t, e, n, i, Dh, Oh, Fh, kh);
  if (h) {
    const t = new Rl();
    (oh.getBarycoord(kh, Dh, Oh, Fh, t),
      r && (h.uv = oh.getInterpolatedAttribute(r, o, l, c, t, new Al())),
      s && (h.uv1 = oh.getInterpolatedAttribute(s, o, l, c, t, new Al())),
      a &&
        ((h.normal = oh.getInterpolatedAttribute(a, o, l, c, t, new Rl())),
        h.normal.dot(i.direction) > 0 && h.normal.multiplyScalar(-1)));
    const e = { a: o, b: l, c: c, normal: new Rl(), materialIndex: 0 };
    (oh.getNormal(Dh, Oh, Fh, e.normal), (h.face = e), (h.barycoord = t));
  }
  return h;
}
function z(t) {
  const e = {};
  for (const n in t) {
    e[n] = {};
    for (const i in t[n]) {
      const r = t[n][i];
      r &&
      (r.isColor ||
        r.isMatrix3 ||
        r.isMatrix4 ||
        r.isVector2 ||
        r.isVector3 ||
        r.isVector4 ||
        r.isTexture ||
        r.isQuaternion)
        ? r.isRenderTargetTexture
          ? (s(
              "UniformsUtils: Textures of render targets cannot be cloned via cloneUniforms() or mergeUniforms().",
            ),
            (e[n][i] = null))
          : (e[n][i] = r.clone())
        : Array.isArray(r)
          ? (e[n][i] = r.slice())
          : (e[n][i] = r);
    }
  }
  return e;
}
function k(t) {
  const e = {};
  for (let n = 0; n < t.length; n++) {
    const i = z(t[n]);
    for (const t in i) e[t] = i[t];
  }
  return e;
}
function V(t) {
  const e = [];
  for (let n = 0; n < t.length; n++) e.push(t[n].clone());
  return e;
}
function H(t) {
  const e = t.getRenderTarget();
  return null === e
    ? t.outputColorSpace
    : !0 === e.isXRRenderTarget
      ? e.texture.colorSpace
      : Dl.workingColorSpace;
}
function G(t, e, n, i, r, s, a) {
  const o = t.geometry.attributes.position;
  if (
    (Hu.fromBufferAttribute(o, r),
    Gu.fromBufferAttribute(o, s),
    n.distanceSqToSegment(Hu, Gu, qu, Yu) > i)
  )
    return;
  qu.applyMatrix4(t.matrixWorld);
  const l = e.ray.origin.distanceTo(qu);
  return l < e.near || l > e.far
    ? void 0
    : {
        distance: l,
        point: Yu.clone().applyMatrix4(t.matrixWorld),
        index: a,
        face: null,
        faceIndex: null,
        barycoord: null,
        object: t,
      };
}
function W(t, e, n, i, r, s, a) {
  const o = nd.distanceSqToPoint(t);
  if (n > o) {
    const n = new Rl();
    (nd.closestPointToPoint(t, n), n.applyMatrix4(i));
    const l = r.ray.origin.distanceTo(n);
    if (l < r.near || l > r.far) return;
    s.push({
      distance: l,
      distanceToRay: Math.sqrt(o),
      point: n,
      index: e,
      face: null,
      faceIndex: null,
      barycoord: null,
      object: a,
    });
  }
}
function X() {
  function t(t, s, a, o) {
    ((e = t),
      (n = a),
      (i = -3 * t + 3 * s - 2 * a - o),
      (r = 2 * t - 2 * s + a + o));
  }
  let e = 0,
    n = 0,
    i = 0,
    r = 0;
  return {
    initCatmullRom: function (e, n, i, r, s) {
      t(n, i, s * (i - e), s * (r - n));
    },
    initNonuniformCatmullRom: function (e, n, i, r, s, a, o) {
      let l = (n - e) / s - (i - e) / (s + a) + (i - n) / a,
        c = (i - n) / a - (r - n) / (a + o) + (r - i) / o;
      ((l *= a), (c *= a), t(n, i, l, c));
    },
    calc: function (t) {
      const s = t * t;
      return e + n * t + i * s + r * (s * t);
    },
  };
}
function j(t, e, n, i, r) {
  const s = 0.5 * (i - e),
    a = 0.5 * (r - n),
    o = t * t;
  return (
    (2 * n - 2 * i + s + a) * (t * o) +
    (-3 * n + 3 * i - 2 * s - a) * o +
    s * t +
    n
  );
}
function q(t, e) {
  const n = 1 - t;
  return n * n * e;
}
function Y(t, e) {
  return 2 * (1 - t) * t * e;
}
function K(t, e) {
  return t * t * e;
}
function J(t, e, n, i) {
  return q(t, e) + Y(t, n) + K(t, i);
}
function Z(t, e) {
  const n = 1 - t;
  return n * n * n * e;
}
function $(t, e) {
  const n = 1 - t;
  return 3 * n * n * t * e;
}
function Q(t, e) {
  return 3 * (1 - t) * t * t * e;
}
function tt(t, e) {
  return t * t * t * e;
}
function et(t, e, n, i, r) {
  return Z(t, e) + $(t, n) + Q(t, i) + tt(t, r);
}
function nt(t, e, n = 2) {
  const i = e && e.length,
    r = i ? e[0] * n : t.length;
  let s = it(t, 0, r, n, !0);
  const a = [];
  if (!s || s.next === s.prev) return a;
  let o, l, c;
  if ((i && (s = ht(t, e, s, n)), t.length > 80 * n)) {
    ((o = t[0]), (l = t[1]));
    let e = o,
      i = l;
    for (let s = n; r > s; s += n) {
      const n = t[s],
        r = t[s + 1];
      (o > n && (o = n), l > r && (l = r), n > e && (e = n), r > i && (i = r));
    }
    ((c = Math.max(e - o, i - l)), (c = 0 !== c ? 32767 / c : 0));
  }
  return (st(s, a, n, o, l, c, 0), a);
}
function it(t, e, n, i, r) {
  let s;
  if (r === Ut(t, e, n, i) > 0)
    for (let r = e; n > r; r += i) s = It((r / i) | 0, t[r], t[r + 1], s);
  else
    for (let r = n - i; r >= e; r -= i) s = It((r / i) | 0, t[r], t[r + 1], s);
  return (s && Tt(s, s.next) && (Lt(s), (s = s.next)), s);
}
function rt(t, e) {
  if (!t) return t;
  e || (e = t);
  let n,
    i = t;
  do {
    if (
      ((n = !1), i.steiner || (!Tt(i, i.next) && 0 !== St(i.prev, i, i.next)))
    )
      i = i.next;
    else {
      if ((Lt(i), (i = e = i.prev), i === i.next)) break;
      n = !0;
    }
  } while (n || i !== e);
  return e;
}
function st(t, e, n, i, r, s, a) {
  if (!t) return;
  !a && s && mt(t, i, r, s);
  let o = t;
  for (; t.prev !== t.next; ) {
    const l = t.prev,
      c = t.next;
    if (s ? ot(t, i, r, s) : at(t))
      (e.push(l.i, t.i, c.i), Lt(t), (t = c.next), (o = c.next));
    else if ((t = c) === o) {
      a
        ? 1 === a
          ? st((t = lt(rt(t), e)), e, n, i, r, s, 2)
          : 2 === a && ct(t, e, n, i, r, s)
        : st(rt(t), e, n, i, r, s, 1);
      break;
    }
  }
}
function at(t) {
  const e = t.prev,
    n = t,
    i = t.next;
  if (St(e, n, i) >= 0) return !1;
  const r = e.x,
    s = n.x,
    a = i.x,
    o = e.y,
    l = n.y,
    c = i.y,
    h = Math.min(r, s, a),
    u = Math.min(o, l, c),
    d = Math.max(r, s, a),
    p = Math.max(o, l, c);
  let f = i.next;
  for (; f !== e; ) {
    if (
      f.x >= h &&
      f.x <= d &&
      f.y >= u &&
      f.y <= p &&
      yt(r, o, s, l, a, c, f.x, f.y) &&
      St(f.prev, f, f.next) >= 0
    )
      return !1;
    f = f.next;
  }
  return !0;
}
function ot(t, e, n, i) {
  const r = t.prev,
    s = t,
    a = t.next;
  if (St(r, s, a) >= 0) return !1;
  const o = r.x,
    l = s.x,
    c = a.x,
    h = r.y,
    u = s.y,
    d = a.y,
    p = Math.min(o, l, c),
    f = Math.min(h, u, d),
    m = Math.max(o, l, c),
    g = Math.max(h, u, d),
    _ = _t(p, f, e, n, i),
    v = _t(m, g, e, n, i);
  let x = t.prevZ,
    y = t.nextZ;
  for (; x && x.z >= _ && y && y.z <= v; ) {
    if (
      x.x >= p &&
      x.x <= m &&
      x.y >= f &&
      x.y <= g &&
      x !== r &&
      x !== a &&
      yt(o, h, l, u, c, d, x.x, x.y) &&
      St(x.prev, x, x.next) >= 0
    )
      return !1;
    if (
      ((x = x.prevZ),
      y.x >= p &&
        y.x <= m &&
        y.y >= f &&
        y.y <= g &&
        y !== r &&
        y !== a &&
        yt(o, h, l, u, c, d, y.x, y.y) &&
        St(y.prev, y, y.next) >= 0)
    )
      return !1;
    y = y.nextZ;
  }
  for (; x && x.z >= _; ) {
    if (
      x.x >= p &&
      x.x <= m &&
      x.y >= f &&
      x.y <= g &&
      x !== r &&
      x !== a &&
      yt(o, h, l, u, c, d, x.x, x.y) &&
      St(x.prev, x, x.next) >= 0
    )
      return !1;
    x = x.prevZ;
  }
  for (; y && y.z <= v; ) {
    if (
      y.x >= p &&
      y.x <= m &&
      y.y >= f &&
      y.y <= g &&
      y !== r &&
      y !== a &&
      yt(o, h, l, u, c, d, y.x, y.y) &&
      St(y.prev, y, y.next) >= 0
    )
      return !1;
    y = y.nextZ;
  }
  return !0;
}
function lt(t, e) {
  let n = t;
  do {
    const i = n.prev,
      r = n.next.next;
    (!Tt(i, r) &&
      bt(i, n, n.next, r) &&
      Rt(i, r) &&
      Rt(r, i) &&
      (e.push(i.i, n.i, r.i), Lt(n), Lt(n.next), (n = t = r)),
      (n = n.next));
  } while (n !== t);
  return rt(n);
}
function ct(t, e, n, i, r, s) {
  let a = t;
  do {
    let t = a.next.next;
    for (; t !== a.prev; ) {
      if (a.i !== t.i && Mt(a, t)) {
        let o = Pt(a, t);
        return (
          (a = rt(a, a.next)),
          (o = rt(o, o.next)),
          st(a, e, n, i, r, s, 0),
          void st(o, e, n, i, r, s, 0)
        );
      }
      t = t.next;
    }
    a = a.next;
  } while (a !== t);
}
function ht(t, e, n, i) {
  const r = [];
  for (let n = 0, s = e.length; s > n; n++) {
    const a = it(t, e[n] * i, s - 1 > n ? e[n + 1] * i : t.length, i, !1);
    (a === a.next && (a.steiner = !0), r.push(vt(a)));
  }
  r.sort(ut);
  for (let t = 0; t < r.length; t++) n = dt(r[t], n);
  return n;
}
function ut(t, e) {
  let n = t.x - e.x;
  return (
    0 === n &&
      ((n = t.y - e.y), 0 === n) &&
      (n =
        (t.next.y - t.y) / (t.next.x - t.x) -
        (e.next.y - e.y) / (e.next.x - e.x)),
    n
  );
}
function dt(t, e) {
  const n = pt(t, e);
  if (!n) return e;
  const i = Pt(n, t);
  return (rt(i, i.next), rt(n, n.next));
}
function pt(t, e) {
  let n = e;
  const i = t.x,
    r = t.y;
  let s,
    a = -1 / 0;
  if (Tt(t, n)) return n;
  do {
    if (Tt(t, n.next)) return n.next;
    if (r <= n.y && r >= n.next.y && n.next.y !== n.y) {
      const t = n.x + ((r - n.y) * (n.next.x - n.x)) / (n.next.y - n.y);
      if (
        i >= t &&
        t > a &&
        ((a = t), (s = n.x < n.next.x ? n : n.next), t === i)
      )
        return s;
    }
    n = n.next;
  } while (n !== e);
  …238681 tokens truncated…       o(e) && (t.aClockwise = !t.aClockwise));
              }
            }
            function r(t) {
              const n = c(e),
                i = h(e);
              ((t.xRadius *= n), (t.yRadius *= i));
              const r =
                n > Number.EPSILON
                  ? Math.atan2(e.elements[1], e.elements[0])
                  : Math.atan2(-e.elements[3], e.elements[4]);
              ((t.aRotation += r),
                o(e) &&
                  ((t.aStartAngle *= -1),
                  (t.aEndAngle *= -1),
                  (t.aClockwise = !t.aClockwise)));
            }
            const s = t.subPaths;
            for (let t = 0, a = s.length; a > t; t++) {
              const a = s[t].curves;
              for (let t = 0; t < a.length; t++) {
                const s = a[t];
                s.isLineCurve
                  ? (n(s.v1), n(s.v2))
                  : s.isCubicBezierCurve
                    ? (n(s.v0), n(s.v1), n(s.v2), n(s.v3))
                    : s.isQuadraticBezierCurve
                      ? (n(s.v0), n(s.v1), n(s.v2))
                      : s.isEllipseCurve &&
                        (M.set(s.aX, s.aY),
                        n(M),
                        (s.aX = M.x),
                        (s.aY = M.y),
                        l(e) ? i(s) : r(s));
              }
            }
          })(b, T),
          f.push(b),
          (b.userData = { node: n, style: u }));
        const E = n.childNodes;
        for (let e = 0; e < E.length; e++) {
          const n = E[e];
          (p && "style" !== n.nodeName && "defs" !== n.nodeName) || t(n, u);
        }
        d && (g.pop(), g.length > 0 ? T.copy(g[g.length - 1]) : T.identity());
      })(b.documentElement, {
        fill: "#000",
        fillOpacity: 1,
        strokeOpacity: 1,
        strokeWidth: 1,
        strokeLineJoin: "miter",
        strokeLineCap: "butt",
        strokeMiterLimit: 4,
      }),
      { paths: f, xml: b.documentElement }
    );
  }
  static createShapes(t) {
    function e(t, e, i, s) {
      const o = t.x,
        l = e.x,
        c = i.x,
        h = s.x,
        d = t.y,
        p = e.y,
        f = i.y,
        m = s.y,
        g = (h - c) * (d - f) - (m - f) * (o - c),
        _ = (m - f) * (l - o) - (h - c) * (p - d),
        v = g / _,
        x = ((l - o) * (d - f) - (p - d) * (o - c)) / _;
      if ((0 === _ && 0 !== g) || 0 >= v || v >= 1 || 0 > x || x > 1)
        return null;
      if (0 === g && 0 === _) {
        for (let c = 0; 2 > c; c++) {
          if ((n(0 === c ? i : s, t, e), u.loc == r)) {
            const t = 0 === c ? i : s;
            return { x: t.x, y: t.y, t: u.t };
          }
          if (u.loc == a)
            return {
              x: +(o + u.t * (l - o)).toPrecision(10),
              y: +(d + u.t * (p - d)).toPrecision(10),
              t: u.t,
            };
        }
        return null;
      }
      for (let a = 0; 2 > a; a++)
        if ((n(0 === a ? i : s, t, e), u.loc == r)) {
          const t = 0 === a ? i : s;
          return { x: t.x, y: t.y, t: u.t };
        }
      return {
        x: +(o + v * (l - o)).toPrecision(10),
        y: +(d + v * (p - d)).toPrecision(10),
        t: v,
      };
    }
    function n(t, e, n) {
      const i = n.x - e.x,
        d = n.y - e.y,
        p = t.x - e.x,
        f = t.y - e.y,
        m = i * f - p * d;
      if (t.x === e.x && t.y === e.y) return ((u.loc = r), void (u.t = 0));
      if (t.x === n.x && t.y === n.y) return ((u.loc = s), void (u.t = 1));
      if (m < -Number.EPSILON) return void (u.loc = o);
      if (m > Number.EPSILON) return void (u.loc = l);
      if (0 > i * p || 0 > d * f) return void (u.loc = c);
      if (Math.sqrt(i * i + d * d) < Math.sqrt(p * p + f * f))
        return void (u.loc = h);
      let g;
      ((g = 0 !== i ? p / i : f / d), (u.loc = a), (u.t = g));
    }
    const i = 999999999,
      r = 0,
      s = 1,
      a = 2,
      o = 3,
      l = 4,
      c = 5,
      h = 6,
      u = { loc: r, t: 0 };
    let d = i,
      p = -999999999,
      f = t.subPaths.map((t) => {
        const e = t.getPoints();
        let n = -999999999,
          r = i,
          s = -999999999,
          a = i;
        for (let t = 0; t < e.length; t++) {
          const i = e[t];
          (i.y > n && (n = i.y),
            i.y < r && (r = i.y),
            i.x > s && (s = i.x),
            i.x < a && (a = i.x));
        }
        return (
          p > s || (p = s + 1),
          a > d || (d = a - 1),
          {
            curves: t.curves,
            points: e,
            isCW: Rd.isClockWise(e),
            identifier: -1,
            boundingBox: new Wp(new Al(a, r), new Al(s, n)),
          }
        );
      });
    f = f.filter((t) => t.points.length > 1);
    for (let t = 0; t < f.length; t++) f[t].identifier = t;
    const m = f.map((n) =>
        (function (t, n, i, r, s) {
          (null != s && "" !== s) || (s = "nonzero");
          const a = new Al();
          t.boundingBox.getCenter(a);
          const o = (function (t, n, i) {
            const r = new Al();
            n.getCenter(r);
            const s = [];
            return (
              i.forEach((n) => {
                n.boundingBox.containsPoint(r) &&
                  (function (t, n) {
                    const i = [],
                      r = [];
                    for (let s = 1; t.length > s; s++) {
                      const a = t[s - 1],
                        o = t[s];
                      for (let t = 1; t < n.length; t++) {
                        const s = e(a, o, n[t - 1], n[t]);
                        null !== s &&
                          void 0 ===
                            i.find(
                              (t) =>
                                t.t <= s.t + Number.EPSILON &&
                                t.t >= s.t - Number.EPSILON,
                            ) &&
                          (i.push(s), r.push(new Al(s.x, s.y)));
                      }
                    }
                    return r;
                  })(t, n.points).forEach((t) => {
                    s.push({
                      identifier: n.identifier,
                      isCW: n.isCW,
                      point: t,
                    });
                  });
              }),
              s.sort((t, e) => t.point.x - e.point.x),
              s
            );
          })([new Al(i, a.y), new Al(r, a.y)], t.boundingBox, n);
          o.sort((t, e) => t.point.x - e.point.x);
          const l = [],
            c = [];
          o.forEach((e) => {
            e.identifier === t.identifier ? l.push(e) : c.push(e);
          });
          const h = l[0].point.x,
            u = [];
          let d = 0;
          for (; d < c.length && c[d].point.x < h; )
            (u.length > 0 && u[u.length - 1] === c[d].identifier
              ? u.pop()
              : u.push(c[d].identifier),
              d++);
          if ((u.push(t.identifier), "evenodd" === s)) {
            const e = u.length % 2 == 0,
              n = u[u.length - 2];
            return { identifier: t.identifier, isHole: e, for: n };
          }
          if ("nonzero" === s) {
            let e = !0,
              i = null,
              r = null;
            for (let t = 0; t < u.length; t++) {
              const s = u[t];
              e
                ? ((r = n[s].isCW), (e = !1), (i = s))
                : r !== n[s].isCW && ((r = n[s].isCW), (e = !0));
            }
            return { identifier: t.identifier, isHole: e, for: i };
          }
        })(n, f, d, p, t.userData ? t.userData.style.fillRule : void 0),
      ),
      g = [];
    return (
      f.forEach((t) => {
        if (!m[t.identifier].isHole) {
          const e = new Ad();
          ((e.curves = t.curves),
            m
              .filter((e) => e.isHole && e.for === t.identifier)
              .forEach((t) => {
                const n = f[t.identifier],
                  i = new Ed();
                ((i.curves = n.curves), e.holes.push(i));
              }),
            g.push(e));
        }
      }),
      g
    );
  }
  static getStrokeStyle(t, e, n, i, r) {
    return {
      strokeColor: (e = void 0 !== e ? e : "#000"),
      strokeWidth: (t = void 0 !== t ? t : 1),
      strokeLineJoin: (n = void 0 !== n ? n : "miter"),
      strokeLineCap: (i = void 0 !== i ? i : "butt"),
      strokeMiterLimit: (r = void 0 !== r ? r : 4),
    };
  }
  static pointsToStroke(t, e, n, i) {
    const r = [],
      s = [],
      a = [];
    if (0 === wg.pointsToStrokeWithBuffers(t, e, n, i, r, s, a)) return null;
    const o = new Ph();
    return (
      o.setAttribute("position", new Sh(r, 3)),
      o.setAttribute("normal", new Sh(s, 3)),
      o.setAttribute("uv", new Sh(a, 2)),
      o
    );
  }
  static pointsToStrokeWithBuffers(t, e, n, i, r, s, a, o) {
    function l(t, e, n) {
      return (n.subVectors(e, t), n.set(-n.y, n.x).normalize());
    }
    function c(t, e, n) {
      (r &&
        ((r[j] = t.x),
        (r[j + 1] = t.y),
        (r[j + 2] = 0),
        s && ((s[j] = 0), (s[j + 1] = 0), (s[j + 2] = 1)),
        (j += 3),
        a && ((a[q] = e), (a[q + 1] = n), (q += 2))),
        (X += 3));
    }
    function h(t, e, i, r, s) {
      (m.copy(e).sub(t).normalize(), g.copy(i).sub(t).normalize());
      let a = Math.PI;
      const o = m.dot(g);
      (1 > Math.abs(o) && (a = Math.abs(Math.acos(o))), (a /= n), _.copy(e));
      for (let e = 0, i = n - 1; i > e; e++)
        (v.copy(_).rotateAround(t, a),
          c(_, r, s),
          c(v, r, s),
          c(t, r, 0.5),
          _.copy(v));
      (c(v, r, s), c(i, r, s), c(t, r, 0.5));
    }
    function u() {
      (c(T, G, 1), c(S, G, 0), c(A, z, 0), c(T, G, 1), c(A, z, 0), c(w, z, 1));
    }
    function d(t, e, n) {
      e
        ? t
          ? (c(T, G, 1),
            c(S, G, 0),
            c(A, z, 0),
            c(T, G, 1),
            c(A, z, 0),
            c(P, z, 1),
            c(A, n, 0),
            c(R, n, 0),
            c(P, n, 0.5))
          : (c(T, G, 1),
            c(S, G, 0),
            c(w, z, 1),
            c(S, G, 0),
            c(P, z, 0),
            c(w, z, 1),
            c(w, n, 1),
            c(P, n, 0),
            c(C, n, 1))
        : t
          ? (c(A, n, 0), c(R, n, 0), c(U, n, 0.5))
          : (c(w, n, 1), c(C, n, 0), c(U, n, 0.5));
    }
    function p(t, e) {
      e &&
        (t
          ? (c(T, G, 1),
            c(S, G, 0),
            c(A, z, 0),
            c(T, G, 1),
            c(A, z, 0),
            c(P, z, 1),
            c(A, G, 0),
            c(U, z, 0.5),
            c(P, z, 1),
            c(U, z, 0.5),
            c(R, G, 0),
            c(P, z, 1))
          : (c(T, G, 1),
            c(S, G, 0),
            c(w, z, 1),
            c(S, G, 0),
            c(P, z, 0),
            c(w, z, 1),
            c(w, G, 1),
            c(P, z, 0),
            c(U, z, 0.5),
            c(U, z, 0.5),
            c(P, z, 0),
            c(C, G, 1)));
    }
    function f(t, n, i, s, o, l) {
      switch (e.strokeLineCap) {
        case "round":
          o ? h(t, i, n, l, 0.5) : h(t, n, i, l, 0.5);
          break;
        case "square":
          if (o)
            (m.subVectors(n, t),
              g.set(m.y, -m.x),
              _.addVectors(m, g).add(t),
              v.subVectors(g, m).add(t),
              s
                ? (_.toArray(r, 3), v.toArray(r, 0), v.toArray(r, 9))
                : (_.toArray(r, 3),
                  1 === a[7] ? v.toArray(r, 9) : _.toArray(r, 9),
                  v.toArray(r, 0)));
          else {
            (m.subVectors(i, t),
              g.set(m.y, -m.x),
              _.addVectors(m, g).add(t),
              v.subVectors(g, m).add(t));
            const e = r.length;
            s
              ? (_.toArray(r, e - 3), v.toArray(r, e - 6), v.toArray(r, e - 12))
              : (v.toArray(r, e - 6),
                _.toArray(r, e - 3),
                v.toArray(r, e - 12));
          }
      }
    }
    const m = new Al(),
      g = new Al(),
      _ = new Al(),
      v = new Al(),
      x = new Al(),
      y = new Al(),
      M = new Al(),
      S = new Al(),
      T = new Al(),
      b = new Al(),
      E = new Al(),
      A = new Al(),
      w = new Al(),
      R = new Al(),
      C = new Al(),
      P = new Al(),
      I = new Al();
    ((n = void 0 !== n ? n : 12),
      (i = void 0 !== i ? i : 0.001),
      (o = void 0 !== o ? o : 0));
    const L = (t = (function (t) {
      let e = !1;
      for (let n = 1, r = t.length - 1; r > n; n++)
        if (t[n].distanceTo(t[n + 1]) < i) {
          e = !0;
          break;
        }
      if (!e) return t;
      const n = [];
      n.push(t[0]);
      for (let e = 1, r = t.length - 1; r > e; e++)
        t[e].distanceTo(t[e + 1]) < i || n.push(t[e]);
      return (n.push(t[t.length - 1]), n);
    })(t)).length;
    if (2 > L) return 0;
    const N = t[0].equals(t[L - 1]);
    let U,
      D,
      O = t[0];
    const F = e.strokeWidth / 2,
      B = 1 / (L - 1);
    let z,
      k,
      V,
      H,
      G = 0,
      W = !1,
      X = 0,
      j = 3 * o,
      q = 2 * o;
    (l(t[0], t[1], m).multiplyScalar(F),
      S.copy(t[0]).sub(m),
      T.copy(t[0]).add(m),
      b.copy(S),
      E.copy(T));
    for (let n = 1; L > n; n++) {
      ((U = t[n]), (D = n === L - 1 ? (N ? t[1] : void 0) : t[n + 1]));
      const i = m;
      if (
        (l(O, U, i),
        _.copy(i).multiplyScalar(F),
        A.copy(U).sub(_),
        w.copy(U).add(_),
        (z = G + B),
        (k = !1),
        void 0 !== D)
      ) {
        (l(U, D, g),
          _.copy(g).multiplyScalar(F),
          R.copy(U).sub(_),
          C.copy(U).add(_),
          (V = !0),
          _.subVectors(D, O),
          0 > i.dot(_) && (V = !1),
          1 === n && (W = V),
          _.subVectors(D, U),
          _.normalize());
        const t = Math.abs(i.dot(_));
        if (t > Number.EPSILON) {
          const n = F / t;
          (_.multiplyScalar(-n),
            v.subVectors(U, O),
            x.copy(v).setLength(n).add(_),
            P.copy(x).negate());
          const i = x.length(),
            r = v.length();
          (v.divideScalar(r), y.subVectors(D, U));
          const s = y.length();
          switch (
            (y.divideScalar(s),
            v.dot(P) < r && y.dot(P) < s && (k = !0),
            I.copy(x).add(U),
            P.add(U),
            (H = !1),
            k ? (V ? (C.copy(P), w.copy(P)) : (R.copy(P), A.copy(P))) : u(),
            e.strokeLineJoin)
          ) {
            case "bevel":
              d(V, k, z);
              break;
            case "round":
              (p(V, k), V ? h(U, A, R, z, 0) : h(U, C, w, z, 1));
              break;
            default:
              const t = (F * e.strokeMiterLimit) / i;
              if (1 > t) {
                if ("miter-clip" !== e.strokeLineJoin) {
                  d(V, k, z);
                  break;
                }
                (p(V, k),
                  V
                    ? (y.subVectors(I, A).multiplyScalar(t).add(A),
                      M.subVectors(I, R).multiplyScalar(t).add(R),
                      c(A, z, 0),
                      c(y, z, 0),
                      c(U, z, 0.5),
                      c(U, z, 0.5),
                      c(y, z, 0),
                      c(M, z, 0),
                      c(U, z, 0.5),
                      c(M, z, 0),
                      c(R, z, 0))
                    : (y.subVectors(I, w).multiplyScalar(t).add(w),
                      M.subVectors(I, C).multiplyScalar(t).add(C),
                      c(w, z, 1),
                      c(y, z, 1),
                      c(U, z, 0.5),
                      c(U, z, 0.5),
                      c(y, z, 1),
                      c(M, z, 1),
                      c(U, z, 0.5),
                      c(M, z, 1),
                      c(C, z, 1)));
              } else
                (k
                  ? (V
                      ? (c(T, G, 1),
                        c(S, G, 0),
                        c(I, z, 0),
                        c(T, G, 1),
                        c(I, z, 0),
                        c(P, z, 1))
                      : (c(T, G, 1),
                        c(S, G, 0),
                        c(I, z, 1),
                        c(S, G, 0),
                        c(P, z, 0),
                        c(I, z, 1)),
                    V ? R.copy(I) : C.copy(I))
                  : V
                    ? (c(A, z, 0),
                      c(I, z, 0),
                      c(U, z, 0.5),
                      c(U, z, 0.5),
                      c(I, z, 0),
                      c(R, z, 0))
                    : (c(w, z, 1),
                      c(I, z, 1),
                      c(U, z, 0.5),
                      c(U, z, 0.5),
                      c(I, z, 1),
                      c(C, z, 1)),
                  (H = !0));
          }
        } else u();
      } else u();
      (N || n !== L - 1 || f(t[0], b, E, V, !0, G),
        (G = z),
        (O = U),
        S.copy(R),
        T.copy(C));
    }
    if (N) {
      if (k && r) {
        let t = I,
          e = P;
        (W !== V && ((t = P), (e = I)),
          V
            ? (H || W) &&
              (e.toArray(r, 0), e.toArray(r, 9), H && t.toArray(r, 3))
            : (!H && W) ||
              (e.toArray(r, 3), e.toArray(r, 9), H && t.toArray(r, 0)));
      }
    } else f(U, A, w, V, !1, z);
    return X;
  }
}
const THREE = {
  Scene: su,
  PerspectiveCamera: Jh,
  WebGLRenderer: zm,
  AmbientLight: Sp,
  DirectionalLight: Mp,
  Box3: Yl,
  Vector3: Rl,
  Vector2: Al,
  Color: uh,
  Group: nu,
  MeshNormalMaterial: Od,
  MeshStandardMaterial: Nd,
  MeshPhongMaterial: Dd,
  MeshLambertMaterial: Fd,
  MeshPhysicalMaterial: Ud,
  MeshMatcapMaterial: kd,
  ShaderMaterial: Xh,
  Texture: Hl,
  TextureLoader: cp,
  RepeatWrapping: Sa,
  ClampToEdgeWrapping: Ta,
  EquirectangularReflectionMapping: xa,
  ACESFilmicToneMapping: 4,
  NoToneMapping: 0,
  SRGBColorSpace: el,
  LinearSRGBColorSpace: nl,
  RGBAFormat: ja,
  LinearMipmapLinearFilter: Pa,
  LinearFilter: Ra,
  NearestFilter: Ea,
  FrontSide: 0,
  BackSide: 1,
  DoubleSide: 2,
  Mesh: Hh,
  Shape: Ad,
  ExtrudeGeometry: Cd,
  AnimationMixer: Hp,
  Quaternion: wl,
  Euler: Pc,
};
export {
  ha as ACESFilmicToneMapping,
  Sp as AmbientLight,
  Hp as AnimationMixer,
  Ms as BackSide,
  Yl as Box3,
  Ta as ClampToEdgeWrapping,
  uh as Color,
  Mp as DirectionalLight,
  Ss as DoubleSide,
  xa as EquirectangularReflectionMapping,
  Pc as Euler,
  Cd as ExtrudeGeometry,
  ys as FrontSide,
  GLTFLoader,
  nu as Group,
  Ra as LinearFilter,
  Pa as LinearMipmapLinearFilter,
  nl as LinearSRGBColorSpace,
  Hh as Mesh,
  Fd as MeshLambertMaterial,
  kd as MeshMatcapMaterial,
  Od as MeshNormalMaterial,
  Dd as MeshPhongMaterial,
  Ud as MeshPhysicalMaterial,
  Nd as MeshStandardMaterial,
  Ea as NearestFilter,
  aa as NoToneMapping,
  Jh as PerspectiveCamera,
  wl as Quaternion,
  ja as RGBAFormat,
  Sa as RepeatWrapping,
  el as SRGBColorSpace,
  wg as SVGLoader,
  su as Scene,
  Xh as ShaderMaterial,
  Ad as Shape,
  THREE,
  Hl as Texture,
  cp as TextureLoader,
  Al as Vector2,
  Rl as Vector3,
  zm as WebGLRenderer,
};

