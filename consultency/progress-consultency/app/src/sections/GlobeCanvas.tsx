import { useRef, useEffect } from 'react';

interface CountryMarker {
  lat: number;
  lng: number;
  color: [number, number, number];
  name: string;
}

const COUNTRY_MARKERS: CountryMarker[] = [
  { lat: -25.2744, lng: 133.7751, color: [255, 107, 107], name: 'Australia' },
  { lat: 55.3781, lng: -3.4360, color: [79, 172, 254], name: 'UK' },
  { lat: 56.1304, lng: -106.3468, color: [67, 233, 123], name: 'Canada' },
  { lat: 37.0902, lng: -95.7129, color: [250, 200, 90], name: 'USA' },
  { lat: 36.2048, lng: 138.2529, color: [255, 99, 132], name: 'Japan' },
  { lat: 61.9241, lng: 25.7482, color: [54, 162, 235], name: 'Finland' },
  { lat: -40.9006, lng: 174.8860, color: [153, 102, 255], name: 'New Zealand' },
  { lat: 35.9078, lng: 127.7669, color: [255, 159, 64], name: 'South Korea' },
  { lat: 51.1657, lng: 10.4515, color: [75, 192, 192], name: 'Germany' },
];

function lerp(a: number, b: number, t: number) {
  return a + (b - a) * t;
}

function latLngTo3D(lat: number, lng: number, radius: number) {
  const phi = ((90 - lat) * Math.PI) / 180;
  const theta = ((lng + 180) * Math.PI) / 180;
  const x = -(radius * Math.sin(phi) * Math.cos(theta));
  const z = radius * Math.sin(phi) * Math.sin(theta);
  const y = radius * Math.cos(phi);
  return { x, y, z };
}

function rotateY(point: { x: number; y: number; z: number }, angle: number) {
  const x = point.x * Math.cos(angle) - point.z * Math.sin(angle);
  const z = point.x * Math.sin(angle) + point.z * Math.cos(angle);
  return { x, y: point.y, z };
}

function rotateX(point: { x: number; y: number; z: number }, angle: number) {
  const y = point.y * Math.cos(angle) - point.z * Math.sin(angle);
  const z = point.y * Math.sin(angle) + point.z * Math.cos(angle);
  return { x: point.x, y, z };
}

function project(x: number, y: number, z: number, cameraZ: number, cameraX: number, cameraY: number) {
  const scale = (cameraZ * -1) / (cameraZ * -1 - z);
  const x2d = (x - cameraX) * scale;
  const y2d = (y - cameraY) * scale;
  return { x: x2d, y: y2d, scale };
}

export default function GlobeCanvas() {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let width = 0;
    let height = 0;
    let cx = 0;
    let cy = 0;
    let radius = 0;
    let animId = 0;
    let dpr = Math.min(window.devicePixelRatio, 2);

    const state = {
      rotX: 0,
      rotY: 0,
      camX: 0,
      camY: 0,
      targetCamX: 0,
      targetCamY: 0,
      dragging: false,
      prevMouse: { x: 0, y: 0 },
      prevTouch: { x: 0, y: 0 },
      ringAngle: 0,
    };

    const RING_TEXT = "LET'S GROW TOGETHER - STUDY ABROAD - ";

    function resize() {
      const container = canvas!.parentElement;
      if (!container) return;
      dpr = Math.min(window.devicePixelRatio, 2);
      width = container.clientWidth;
      height = container.clientHeight;
      canvas!.width = width * dpr;
      canvas!.height = height * dpr;
      canvas!.style.width = width + 'px';
      canvas!.style.height = height + 'px';
      cx = width / 2;
      cy = height / 2;
      radius = Math.min(width, height) * (width < 768 ? 0.4 : 0.35);
    }

    function onMouseMove(e: MouseEvent) {
      const rect = canvas!.getBoundingClientRect();
      const mx = e.clientX - rect.left;
      const my = e.clientY - rect.top;
      state.targetCamX = ((mx - width / 2) / (width / 2)) * 800;
      state.targetCamY = ((my - height / 2) / (height / 2)) * 800;

      if (state.dragging) {
        state.rotY += (e.clientX - state.prevMouse.x) * 0.005;
        state.rotX -= (e.clientY - state.prevMouse.y) * 0.005;
        state.rotX = Math.max(-Math.PI / 4, Math.min(Math.PI / 4, state.rotX));
        state.prevMouse.x = e.clientX;
        state.prevMouse.y = e.clientY;
      }
    }

    function onMouseDown(e: MouseEvent) {
      state.dragging = true;
      state.prevMouse.x = e.clientX;
      state.prevMouse.y = e.clientY;
    }

    function onMouseUp() {
      state.dragging = false;
    }

    function onTouchStart(e: TouchEvent) {
      const t = e.touches[0];
      state.prevTouch.x = t.pageX;
      state.prevTouch.y = t.pageY;
    }

    function onTouchMove(e: TouchEvent) {
      e.preventDefault();
      const t = e.touches[0];
      state.rotY += (t.pageX - state.prevTouch.x) * 0.002;
      state.rotX -= (t.pageY - state.prevTouch.y) * 0.002;
      state.rotX = Math.max(-Math.PI / 4, Math.min(Math.PI / 4, state.rotX));
      state.prevTouch.x = t.pageX;
      state.prevTouch.y = t.pageY;
    }

    function draw() {
      if (!ctx) return;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, width, height);

      cx = width / 2;
      cy = height / 2;
      radius = Math.min(width, height) * (width < 768 ? 0.4 : 0.35);

      const cameraZ = -5;
      state.camX = lerp(state.camX, state.targetCamX, 0.1);
      state.camY = lerp(state.camY, state.targetCamY, 0.1);

      const step = width < 768 ? 0.25 : 0.17;
      const DOT_RADIUS = 1.5;

      interface Dot {
        x: number;
        y: number;
        z: number;
        scale: number;
        alpha: number;
      }

      const dots: Dot[] = [];

      // Latitude lines
      for (let theta = 0; theta < Math.PI; theta += step) {
        for (let phi = 0; phi < 2 * Math.PI; phi += step) {
          const x = radius * Math.sin(theta) * Math.cos(phi);
          const y = radius * Math.sin(theta) * Math.sin(phi);
          const z = radius * Math.cos(theta);
          let r = rotateY({ x, y, z }, state.rotY);
          r = rotateX(r, state.rotX);
          const p = project(r.x, r.y, r.z, cameraZ, state.camX, state.camY);
          const alpha = (r.z + radius) / (2 * radius);
          dots.push({ x: cx + p.x, y: cy + p.y, z: r.z, scale: p.scale, alpha: 0.1 + alpha * 0.5 });
        }
      }

      // Longitude lines
      for (let phi = 0; phi < 2 * Math.PI; phi += step) {
        for (let theta = 0; theta < Math.PI; theta += step) {
          const x = radius * Math.sin(theta) * Math.cos(phi);
          const y = radius * Math.sin(theta) * Math.sin(phi);
          const z = radius * Math.cos(theta);
          let r = rotateY({ x, y, z }, state.rotY);
          r = rotateX(r, state.rotX);
          const p = project(r.x, r.y, r.z, cameraZ, state.camX, state.camY);
          const alpha = (r.z + radius) / (2 * radius);
          dots.push({ x: cx + p.x, y: cy + p.y, z: r.z, scale: p.scale, alpha: 0.1 + alpha * 0.5 });
        }
      }

      dots.sort((a, b) => a.z - b.z);

      for (const dot of dots) {
        ctx.fillStyle = `rgba(66, 70, 157, ${dot.alpha})`;
        ctx.beginPath();
        ctx.arc(dot.x, dot.y, DOT_RADIUS * dot.scale, 0, Math.PI * 2, true);
        ctx.fill();
      }

      // Country markers
      for (const m of COUNTRY_MARKERS) {
        const p3d = latLngTo3D(m.lat, m.lng, radius);
        let r = rotateY(p3d, state.rotY);
        r = rotateX(r, state.rotX);
        const p = project(r.x, r.y, r.z, cameraZ, state.camX, state.camY);

        if (r.z > -radius * 0.3) {
          const mx = cx + p.x;
          const my = cy + p.y;
          const ms = p.scale;

          ctx.fillStyle = `rgba(${m.color[0]}, ${m.color[1]}, ${m.color[2]}, 0.15)`;
          ctx.beginPath();
          ctx.arc(mx, my, DOT_RADIUS * 10 * ms, 0, Math.PI * 2, true);
          ctx.fill();

          ctx.fillStyle = `rgba(${m.color[0]}, ${m.color[1]}, ${m.color[2]}, 0.9)`;
          ctx.beginPath();
          ctx.arc(mx, my, DOT_RADIUS * 4 * ms, 0, Math.PI * 2, true);
          ctx.fill();
        }
      }

      // Text ring
      state.ringAngle += 0.003;
      const RING_RADIUS = radius * 1.6;
      const chars = RING_TEXT.split('');
      const charStep = (2 * Math.PI) / chars.length;

      ctx.font = 'italic 20px "Playfair Display", serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';

      for (let i = 0; i < chars.length; i++) {
        const angle = i * charStep + state.ringAngle;
        const rx = cx + Math.cos(angle) * RING_RADIUS;
        const ry = cy + Math.sin(angle) * RING_RADIUS;
        ctx.save();
        ctx.translate(rx, ry);
        ctx.rotate(angle + Math.PI / 2);
        ctx.fillStyle = 'rgba(66, 70, 157, 0.6)';
        ctx.fillText(chars[i], 0, 0);
        ctx.restore();
      }

      if (!state.dragging) {
        state.rotY -= 0.0005;
      }

      animId = requestAnimationFrame(draw);
    }

    resize();
    animId = requestAnimationFrame(draw);

    window.addEventListener('resize', resize);
    canvas.addEventListener('mousemove', onMouseMove);
    canvas.addEventListener('mousedown', onMouseDown);
    window.addEventListener('mouseup', onMouseUp);
    canvas.addEventListener('touchstart', onTouchStart, { passive: true });
    canvas.addEventListener('touchmove', onTouchMove, { passive: false });

    return () => {
      cancelAnimationFrame(animId);
      window.removeEventListener('resize', resize);
      canvas.removeEventListener('mousemove', onMouseMove);
      canvas.removeEventListener('mousedown', onMouseDown);
      window.removeEventListener('mouseup', onMouseUp);
      canvas.removeEventListener('touchstart', onTouchStart);
      canvas.removeEventListener('touchmove', onTouchMove);
    };
  }, []);

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      style={{
        position: 'absolute',
        top: 0,
        left: 0,
        width: '100%',
        height: '100%',
        zIndex: 0,
        cursor: 'grab',
      }}
    />
  );
}
