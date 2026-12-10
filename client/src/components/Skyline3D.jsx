import { useEffect, useRef } from "react";
import * as THREE from "three";

// Bar height = attendance %, bar colour = marks % (coral -> amber -> violet/teal).
export const perfColor = (p) => {
  const lo = new THREE.Color("#ff6b8b");
  const mid = new THREE.Color("#ffd166");
  const hi = new THREE.Color("#9b72ff");
  const t = Math.max(0, Math.min(1, (p - 40) / 55));
  return t < 0.5 ? lo.clone().lerp(mid, t * 2) : mid.clone().lerp(hi, (t - 0.5) * 2);
};

export default function Skyline3D({ subjects }) {
  const mount = useRef(null);

  useEffect(() => {
    const el = mount.current;
    if (!el || !subjects?.length) return;
    const w = () => el.clientWidth || 500;
    const h = 320;
    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(45, w() / h, 0.1, 100);
    const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.setSize(w(), h);
    el.appendChild(renderer.domElement);

    scene.add(new THREE.AmbientLight(0xd8ccff, 0.75));
    const sun = new THREE.DirectionalLight(0xffffff, 1.0);
    sun.position.set(6, 10, 6);
    scene.add(sun);

    const group = new THREE.Group();
    scene.add(group);
    const n = subjects.length;
    const gap = 1.65;
    const floor = new THREE.Mesh(
      new THREE.BoxGeometry(n * gap + 1.2, 0.12, 3.2),
      new THREE.MeshStandardMaterial({ color: 0x161927, roughness: 0.7 })
    );
    floor.position.y = -0.06;
    group.add(floor);

    // 75% attendance reference line
    const ref = new THREE.Mesh(
      new THREE.BoxGeometry(n * gap + 1.2, 0.04, 0.04),
      new THREE.MeshBasicMaterial({ color: 0xffd166 })
    );
    ref.position.set(0, 0.75 * 5.6, 1.35);
    group.add(ref);

    subjects.forEach((s, i) => {
      const hgt = Math.max(0.2, (s.att.cur / 100) * 5.6);
      const bar = new THREE.Mesh(
        new THREE.BoxGeometry(1.05, hgt, 1.05),
        new THREE.MeshStandardMaterial({ color: perfColor(s.score), roughness: 0.35, metalness: 0.15 })
      );
      bar.position.set((i - (n - 1) / 2) * gap, hgt / 2, 0);
      group.add(bar);
    });

    camera.position.set(0, 6.6, 12.5);
    camera.lookAt(0, 2.3, 0);
    group.rotation.y = -0.45;

    let dragging = false;
    let lastX = 0;
    let idle = 0;
    let raf;
    const down = (e) => {
      dragging = true;
      lastX = e.clientX;
    };
    const up = () => {
      dragging = false;
      idle = 0;
    };
    const move = (e) => {
      if (!dragging) return;
      group.rotation.y += (e.clientX - lastX) * 0.01;
      lastX = e.clientX;
    };
    const cv = renderer.domElement;
    cv.style.touchAction = "pan-y";
    cv.addEventListener("pointerdown", down);
    window.addEventListener("pointerup", up);
    window.addEventListener("pointermove", move);

    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const loop = () => {
      raf = requestAnimationFrame(loop);
      idle++;
      if (!dragging && idle > 90 && !reduce) group.rotation.y += 0.0035;
      renderer.render(scene, camera);
    };
    loop();

    const onResize = () => {
      if (!el) return;
      renderer.setSize(w(), h);
      camera.aspect = w() / h;
      camera.updateProjectionMatrix();
    };
    window.addEventListener("resize", onResize);

    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener("resize", onResize);
      window.removeEventListener("pointerup", up);
      window.removeEventListener("pointermove", move);
      cv.removeEventListener("pointerdown", down);
      scene.traverse((o) => {
        if (o.geometry) o.geometry.dispose();
        if (o.material) o.material.dispose();
      });
      renderer.dispose();
      if (cv.parentNode === el) el.removeChild(cv);
    };
  }, [subjects]);

  return (
    <div>
      <div ref={mount} className="skyline-box" aria-label="3D bar chart of attendance and marks per subject" />
      <ul className="skyline-legend">
        {subjects.map((s) => (
          <li key={s.code}>
            <i style={{ background: "#" + perfColor(s.score).getHexString() }} />
            <span>
              <strong>{s.code}</strong> · {s.att.cur.toFixed(0)}% att · {s.score.toFixed(0)}% marks
            </span>
          </li>
        ))}
      </ul>
      <p className="muted small" style={{ marginTop: "0.5rem" }}>
        Height shows attendance %, color reflects marks %, and the gold line marks the 75% threshold. Drag horizontally to rotate.
      </p>
    </div>
  );
}
