"use client";

import { useEffect, useRef } from "react";
import styles from "./landing.module.css";

function isDarkTheme(): boolean {
  if (typeof window === "undefined") return false;
  const attr = document.documentElement.dataset.theme;
  if (attr === "dark") return true;
  if (attr === "light") return false;
  return window.matchMedia("(prefers-color-scheme: dark)").matches;
}

function prefersReducedMotion(): boolean {
  if (typeof window === "undefined") return true;
  return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

const VERTEX_SHADER = `
attribute vec2 a_pos;
varying vec2 v_uv;
void main() {
  v_uv = a_pos * 0.5 + 0.5;
  gl_Position = vec4(a_pos, 0.0, 1.0);
}
`;

/* Architectural Fluted Light Beams + Liquid Silk Fragment Shader (inspired by React Bits Beams & Silk) */
const FRAGMENT_SHADER = `
precision highp float;
varying vec2 v_uv;

uniform vec2 u_res;
uniform float u_time;
uniform vec2 u_mouse;
uniform float u_dark;

float hash(vec2 p) {
  return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123);
}

float noise(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  vec2 u = f * f * (3.0 - 2.0 * f);
  return mix(
    mix(hash(i + vec2(0.0, 0.0)), hash(i + vec2(1.0, 0.0)), u.x),
    mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), u.x),
    u.y
  );
}

float fbm(vec2 p) {
  float v = 0.0;
  float a = 0.5;
  mat2 rot = mat2(0.80, -0.60, 0.60, 0.80);
  for (int i = 0; i < 4; i++) {
    v += a * noise(p);
    p = rot * p * 2.02;
    a *= 0.5;
  }
  return v;
}

void main() {
  vec2 uv = v_uv;
  float aspect = u_res.x / max(u_res.y, 1.0);
  vec2 p = vec2((uv.x - 0.5) * aspect, uv.y - 0.5);

  /* Rotate coordinate frame for architectural diagonal fluted beams */
  float angle = -0.34;
  mat2 rot = mat2(cos(angle), -sin(angle), sin(angle), cos(angle));
  vec2 q = rot * p;

  /* Smooth pointer parallax deflection */
  vec2 m = vec2((u_mouse.x - 0.5) * aspect, (1.0 - u_mouse.y) - 0.5);
  float mouseDist = length(p - m);
  float mousePull = exp(-mouseDist * mouseDist * 2.8);

  /* Silk-like domain warp */
  float t = u_time * 0.28;
  float warp1 = fbm(vec2(q.x * 1.45 - t * 0.45, q.y * 1.15 + t * 0.3));
  float warp2 = fbm(vec2(q.x * 2.3 + warp1 * 1.6 + t * 0.22, q.y * 1.75 - warp1 * 1.2));

  /* Fluted architectural glass ribs modulated by silk flow */
  float fluteCoord = q.x * 13.5 + warp1 * 3.8 + warp2 * 2.1 + mousePull * 1.15;
  float rib = 0.5 + 0.5 * sin(fluteCoord);
  float sharpRib = pow(rib, 2.6);
  float specular = pow(0.5 + 0.5 * sin(fluteCoord + 0.65 + warp2 * 0.9), 9.0);

  /* Sculptural sweeping light beam envelope — richer on right & lower-horizon crest */
  float beamCenter = 0.24 * sin(q.y * 2.2 - t * 0.65) + 0.14 * cos(q.x * 1.6 + t * 0.4);
  float beamBand = exp(-pow((q.x - 0.22 - beamCenter) * 1.45, 2.0));
  float secondaryBand = exp(-pow((q.x + 0.48 - beamCenter * 0.6) * 2.1, 2.0)) * 0.52;
  float energy = clamp(beamBand * 0.95 + secondaryBand + mousePull * 0.24, 0.0, 1.25);

  /* Subtle horizontal silk fold sheen */
  float silkWave = 0.5 + 0.5 * sin(q.y * 5.2 + warp2 * 4.5 - t * 0.9);
  float highlight = clamp(energy * (0.42 + sharpRib * 0.68) * (0.68 + silkWave * 0.42), 0.0, 1.0);
  float glint = clamp(energy * specular * 0.85, 0.0, 1.0);

  /* Palette grounded strictly in tokens.css (#FAFAFA / #141415 + Sky Blue #0EA5E9 / #38BDF8) */
  vec3 darkBg = vec3(0.078, 0.078, 0.082);        /* #141415 */
  vec3 darkSlate = vec3(0.098, 0.125, 0.158);
  vec3 darkSky = vec3(0.055, 0.647, 0.914);       /* #0EA5E9 */
  vec3 darkIce = vec3(0.490, 0.827, 0.988);       /* #7DD3FC */

  vec3 darkColor = mix(darkBg, darkSlate, smoothstep(0.05, 0.65, energy) * 0.85);
  darkColor = mix(darkColor, darkSky, smoothstep(0.14, 0.86, highlight) * 0.72);
  darkColor += darkIce * glint * 0.55;

  vec3 lightBg = vec3(0.980, 0.980, 0.980);       /* #FAFAFA */
  vec3 lightMist = vec3(0.878, 0.949, 0.996);     /* #E0F2FE */
  vec3 lightSky = vec3(0.220, 0.741, 0.973);      /* #38BDF8 */
  vec3 lightDeep = vec3(0.055, 0.647, 0.914);     /* #0EA5E9 */

  vec3 lightColor = mix(lightBg, lightMist, smoothstep(0.04, 0.58, energy) * 0.92);
  lightColor = mix(lightColor, lightSky, smoothstep(0.18, 0.85, highlight) * 0.52);
  lightColor = mix(lightColor, lightDeep, glint * 0.42);
  lightColor += vec3(1.0) * glint * 0.28;

  vec3 col = mix(lightColor, darkColor, u_dark);

  /* Preserve clean legibility around upper-left editorial headline and melt cleanly into page bg at bottom */
  float titleZone = exp(-pow((uv.x - 0.22) * 2.5, 2.0) - pow((uv.y - 0.56) * 2.6, 2.0));
  vec3 baseBg = mix(lightBg, darkBg, u_dark);
  col = mix(col, baseBg, titleZone * 0.46);

  float bottomFade = smoothstep(0.0, 0.24, uv.y);
  float visibility = smoothstep(0.02, 0.20, energy + highlight + glint);
  float alpha = bottomFade * visibility;

  gl_FragColor = vec4(col * alpha, alpha);
}
`;

function compileShader(gl: WebGLRenderingContext, type: number, source: string) {
  const shader = gl.createShader(type);
  if (!shader) return null;
  gl.shaderSource(shader, source);
  gl.compileShader(shader);
  if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
    gl.deleteShader(shader);
    return null;
  }
  return shader;
}

function initSilkProgram(gl: WebGLRenderingContext) {
  const vs = compileShader(gl, gl.VERTEX_SHADER, VERTEX_SHADER);
  const fs = compileShader(gl, gl.FRAGMENT_SHADER, FRAGMENT_SHADER);
  if (!vs || !fs) {
    if (vs) gl.deleteShader(vs);
    if (fs) gl.deleteShader(fs);
    return null;
  }

  const program = gl.createProgram();
  if (!program) {
    gl.deleteShader(vs);
    gl.deleteShader(fs);
    return null;
  }

  gl.attachShader(program, vs);
  gl.attachShader(program, fs);
  gl.linkProgram(program);
  gl.deleteShader(vs);
  gl.deleteShader(fs);

  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
    gl.deleteProgram(program);
    return null;
  }

  const buffer = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
  gl.bufferData(
    gl.ARRAY_BUFFER,
    new Float32Array([-1, -1, 1, -1, -1, 1, -1, 1, 1, -1, 1, 1]),
    gl.STATIC_DRAW,
  );
  const loc = gl.getAttribLocation(program, "a_pos");
  gl.enableVertexAttribArray(loc);
  gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
  // biome-ignore lint/correctness/useHookAtTopLevel: WebGLRenderingContext.useProgram is not a React hook
  gl.useProgram(program);

  return {
    program,
    buffer,
    uRes: gl.getUniformLocation(program, "u_res"),
    uTime: gl.getUniformLocation(program, "u_time"),
    uMouse: gl.getUniformLocation(program, "u_mouse"),
    uDark: gl.getUniformLocation(program, "u_dark"),
  };
}

/**
 * WebGL Fluted Architectural Silk & Sky-Light Beams backdrop (inspired by React Bits Beams + Silk).
 * Falls back gracefully to a crisp 2D fluted architectural light canvas when WebGL is unavailable.
 */
export function SilkBeamsCanvas() {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    let raf = 0;
    let visible = true;
    let width = 0;
    let height = 0;
    let dpr = 1;
    let time = 1.4;
    let targetMx = 0.68;
    let targetMy = 0.42;
    let mx = targetMx;
    let my = targetMy;
    let dark = isDarkTheme();
    const reduced = prefersReducedMotion();

    const gl = canvas.getContext("webgl", {
      alpha: true,
      antialias: true,
      premultipliedAlpha: true,
      powerPreference: "high-performance",
      preserveDrawingBuffer: false,
    });

    const gpu = gl ? initSilkProgram(gl) : null;
    const fallbackCtx = !gpu ? canvas.getContext("2d") : null;

    const drawFrame = () => {
      if (width <= 0 || height <= 0) return;

      if (gl && gpu) {
        gl.viewport(0, 0, canvas.width, canvas.height);
        gl.clearColor(0, 0, 0, 0);
        gl.clear(gl.COLOR_BUFFER_BIT);
        gl.uniform2f(gpu.uRes, canvas.width, canvas.height);
        gl.uniform1f(gpu.uTime, time);
        gl.uniform2f(gpu.uMouse, mx, my);
        gl.uniform1f(gpu.uDark, dark ? 1.0 : 0.0);
        gl.drawArrays(gl.TRIANGLES, 0, 6);
        return;
      }

      if (fallbackCtx) {
        fallbackCtx.clearRect(0, 0, width, height);

        const bars = 26;
        for (let i = 0; i < bars; i++) {
          const u = i / (bars - 1);
          const x = width * (0.15 + u * 0.9);
          const alpha = (0.04 + Math.sin(u * Math.PI) * 0.22).toFixed(3);
          fallbackCtx.strokeStyle = dark
            ? `rgba(56, 189, 248, ${alpha})`
            : `rgba(14, 165, 233, ${alpha})`;
          fallbackCtx.lineWidth = Math.max(12, width / 42);
          fallbackCtx.beginPath();
          fallbackCtx.moveTo(x - 140, 0);
          fallbackCtx.lineTo(x + 120, height);
          fallbackCtx.stroke();
        }
      }
    };

    const resize = () => {
      const rect = canvas.getBoundingClientRect();
      width = Math.max(1, Math.floor(rect.width));
      height = Math.max(1, Math.floor(rect.height));
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.floor(width * dpr);
      canvas.height = Math.floor(height * dpr);
      if (fallbackCtx) {
        fallbackCtx.setTransform(dpr, 0, 0, dpr, 0, 0);
      }
      drawFrame();
    };

    const tick = () => {
      if (visible && !reduced) {
        time += 0.016;
        mx += (targetMx - mx) * 0.05;
        my += (targetMy - my) * 0.05;
        drawFrame();
        raf = window.requestAnimationFrame(tick);
      }
    };

    const onPointerMove = (event: PointerEvent) => {
      if (reduced) return;
      const rect = canvas.getBoundingClientRect();
      if (rect.width <= 0 || rect.height <= 0) return;
      const nx = (event.clientX - rect.left) / rect.width;
      const ny = (event.clientY - rect.top) / rect.height;
      if (nx >= 0 && nx <= 1 && ny >= 0 && ny <= 1) {
        targetMx = nx;
        targetMy = ny;
      }
    };

    const resizeObserver = new ResizeObserver(resize);
    resizeObserver.observe(canvas);

    const intersectionObserver = new IntersectionObserver(
      ([entry]) => {
        visible = entry?.isIntersecting ?? true;
        if (visible && !reduced && !raf) {
          raf = window.requestAnimationFrame(tick);
        } else if (!visible && raf) {
          window.cancelAnimationFrame(raf);
          raf = 0;
        }
      },
      { threshold: 0.01 },
    );
    intersectionObserver.observe(canvas);

    const themeObserver = new MutationObserver(() => {
      dark = isDarkTheme();
      drawFrame();
    });
    themeObserver.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ["data-theme"],
    });

    const media = window.matchMedia("(prefers-color-scheme: dark)");
    const onSchemeChange = () => {
      dark = isDarkTheme();
      drawFrame();
    };
    media.addEventListener("change", onSchemeChange);
    window.addEventListener("pointermove", onPointerMove, { passive: true });

    resize();
    if (!reduced) {
      raf = window.requestAnimationFrame(tick);
    }

    return () => {
      if (raf) window.cancelAnimationFrame(raf);
      resizeObserver.disconnect();
      intersectionObserver.disconnect();
      themeObserver.disconnect();
      media.removeEventListener("change", onSchemeChange);
      window.removeEventListener("pointermove", onPointerMove);
      if (gl && gpu?.buffer) gl.deleteBuffer(gpu.buffer);
      if (gl && gpu?.program) gl.deleteProgram(gpu.program);
    };
  }, []);

  return <canvas ref={canvasRef} className={styles.heroCanvas} />;
}

/* 8x8 Bayer ordered dither matrix normalized to [0, 1) */
const BAYER_8 = [
  0, 32, 8, 40, 2, 34, 10, 42, 48, 16, 56, 24, 50, 18, 58, 26, 12, 44, 4, 36, 14, 46, 6, 38, 60,
  28, 52, 20, 62, 30, 54, 22, 3, 35, 11, 43, 1, 33, 9, 41, 51, 19, 59, 27, 49, 17, 57, 25, 15, 47,
  7, 39, 13, 45, 5, 37, 63, 31, 55, 23, 61, 29, 53, 21,
];

export function DitherWordmarkCanvas({ wordmark }: { wordmark: string }) {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const maskCanvas = document.createElement("canvas");
    const maskCtx = maskCanvas.getContext("2d");
    if (!maskCtx) return;

    let raf = 0;
    let visible = true;
    let width = 0;
    let height = 0;
    let dpr = 1;
    let phase = 0;
    let pointerX = -9999;
    let pointerY = -9999;
    let pointerActive = false;
    let dark = isDarkTheme();
    const reduced = prefersReducedMotion();

    let maskData: Uint8ClampedArray | null = null;
    let maskW = 0;
    let maskH = 0;

    const rebuildMask = () => {
      if (width <= 0 || height <= 0) return;
      maskW = Math.max(1, Math.floor(width));
      maskH = Math.max(1, Math.floor(height));
      maskCanvas.width = maskW;
      maskCanvas.height = maskH;
      maskCtx.clearRect(0, 0, maskW, maskH);

      const padX = Math.max(16, Math.min(48, maskW * 0.035));
      const maxTextW = Math.max(100, maskW - padX * 2);
      const fontFamily =
        getComputedStyle(document.documentElement).getPropertyValue("--font-sans").trim() ||
        "sans-serif";
      let fontSize = Math.max(48, Math.min(maskH * 0.86, maskW * 0.22));
      maskCtx.font = `700 ${fontSize}px ${fontFamily}`;
      const measured = maskCtx.measureText(wordmark).width;
      if (measured > maxTextW && measured > 0) {
        fontSize = Math.floor(fontSize * (maxTextW / measured));
        maskCtx.font = `700 ${fontSize}px ${fontFamily}`;
      }
      maskCtx.textBaseline = "alphabetic";
      maskCtx.fillStyle = "#ffffff";

      const baselineY = maskH - Math.max(6, maskH * 0.05);
      maskCtx.fillText(wordmark, padX, baselineY);

      try {
        maskData = maskCtx.getImageData(0, 0, maskW, maskH).data;
      } catch {
        maskData = null;
      }
    };

    const drawFrame = () => {
      if (width <= 0 || height <= 0) return;
      ctx.clearRect(0, 0, width, height);

      const step = width < 520 ? 4 : 5;
      const dotSize = step - 1.35;
      const cols = Math.ceil(width / step);
      const rows = Math.ceil(height / step);

      const baseRgb = dark ? [14, 165, 233] : [2, 132, 199];
      const brightRgb = dark ? [125, 211, 252] : [14, 165, 233];

      for (let r = 0; r < rows; r++) {
        const y = r * step;
        const ny = y / height;
        const bayerRow = (r & 7) * 8;

        for (let c = 0; c < cols; c++) {
          const x = c * step;
          const nx = x / width;

          if (maskData) {
            const mx = Math.min(maskW - 1, Math.floor(x + dotSize * 0.5));
            const my = Math.min(maskH - 1, Math.floor(y + dotSize * 0.5));
            const alpha = maskData[(my * maskW + mx) * 4 + 3];
            if (alpha > 110) continue;
          }

          const crest =
            0.08 * Math.sin(nx * 5.2 + phase) +
            0.045 * Math.cos(nx * 10.4 - phase * 0.7);
          const intensity = Math.max(0, Math.min(1, (ny - 0.06 + crest) / 0.86));
          const threshold = (BAYER_8[bayerRow + (c & 7)] + 0.5) / 64;

          if (intensity <= threshold) continue;

          let boost = 0;
          if (pointerActive) {
            const dx = x - pointerX;
            const dy = y - pointerY;
            const distSq = dx * dx + dy * dy;
            if (distSq < 26000) {
              boost = Math.max(0, 1 - Math.sqrt(distSq) / 160);
            }
          }

          const edgeMix = Math.min(1, intensity * 0.5 + boost * 0.78);
          const red = Math.round(baseRgb[0] + (brightRgb[0] - baseRgb[0]) * edgeMix);
          const green = Math.round(baseRgb[1] + (brightRgb[1] - baseRgb[1]) * edgeMix);
          const blue = Math.round(baseRgb[2] + (brightRgb[2] - baseRgb[2]) * edgeMix);
          const alpha = dark
            ? Math.min(1, 0.38 + intensity * 0.56 + boost * 0.22)
            : Math.min(0.92, 0.34 + intensity * 0.54 + boost * 0.2);

          ctx.fillStyle = `rgba(${red}, ${green}, ${blue}, ${alpha.toFixed(3)})`;
          ctx.fillRect(x, y, dotSize, dotSize);
        }
      }
    };

    const resize = () => {
      const rect = canvas.getBoundingClientRect();
      width = Math.max(1, Math.floor(rect.width));
      height = Math.max(1, Math.floor(rect.height));
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.floor(width * dpr);
      canvas.height = Math.floor(height * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      rebuildMask();
      drawFrame();
    };

    const tick = () => {
      if (visible && !reduced) {
        phase += 0.012;
        drawFrame();
        raf = window.requestAnimationFrame(tick);
      }
    };

    const onPointerMove = (event: PointerEvent) => {
      const rect = canvas.getBoundingClientRect();
      pointerX = event.clientX - rect.left;
      pointerY = event.clientY - rect.top;
      pointerActive = true;
      if (reduced) drawFrame();
    };

    const onPointerLeave = () => {
      pointerActive = false;
      if (reduced) drawFrame();
    };

    const resizeObserver = new ResizeObserver(resize);
    resizeObserver.observe(canvas);

    const intersectionObserver = new IntersectionObserver(
      ([entry]) => {
        visible = entry?.isIntersecting ?? true;
        if (visible && !reduced && !raf) {
          raf = window.requestAnimationFrame(tick);
        } else if (!visible && raf) {
          window.cancelAnimationFrame(raf);
          raf = 0;
        }
      },
      { threshold: 0.01 },
    );
    intersectionObserver.observe(canvas);

    const themeObserver = new MutationObserver(() => {
      dark = isDarkTheme();
      drawFrame();
    });
    themeObserver.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ["data-theme"],
    });

    const media = window.matchMedia("(prefers-color-scheme: dark)");
    const onSchemeChange = () => {
      dark = isDarkTheme();
      drawFrame();
    };
    media.addEventListener("change", onSchemeChange);

    canvas.addEventListener("pointermove", onPointerMove, { passive: true });
    canvas.addEventListener("pointerleave", onPointerLeave);

    let cancelled = false;
    if (document.fonts?.ready) {
      document.fonts.ready.then(() => {
        if (!cancelled) {
          rebuildMask();
          drawFrame();
        }
      });
    }

    resize();
    if (!reduced) {
      raf = window.requestAnimationFrame(tick);
    }

    return () => {
      cancelled = true;
      if (raf) window.cancelAnimationFrame(raf);
      resizeObserver.disconnect();
      intersectionObserver.disconnect();
      themeObserver.disconnect();
      media.removeEventListener("change", onSchemeChange);
      canvas.removeEventListener("pointermove", onPointerMove);
      canvas.removeEventListener("pointerleave", onPointerLeave);
    };
  }, [wordmark]);

  return (
    <canvas
      ref={canvasRef}
      className={styles.ditherCanvas}
      role="img"
      aria-label={wordmark}
    />
  );
}
