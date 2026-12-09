import { useEffect, useRef } from "react";
import * as THREE from "three";

// Bar height = attendance %, bar colour = marks % (red → brass → teal).
export const perfColor = (p) => {
  const lo = new THREE.Color("#c2493d"), mid = new THREE.Color("#d9b45a"), hi = new THREE.Color("#2fa39a");
  const t = Math.max(0, Math.min(1, (p - 40) / 55));
  return t < 0.5 ? lo.clone().lerp(mid, t * 2) : mid.clone().lerp(hi, (t - 0.5) * 2);
};

export default function Skyline3D({ subjects }) {
  const mount = useRef(null);

  useEffect(() => {
    const el = mount.current;
    const w = () => el.clientWidth, h = 340;
    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(45, w() / h, 0.1, 100);
    const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.setSize(w(), h);
    el.appendChild(renderer.domElement);

    scene.add(new THREE.AmbientLight(0xffffff, 0.65));
    const sun = new THREE.DirectionalLight(0xffffff, 0.9);
    sun.position.set(6, 10, 6);
    scene.add(sun);

    const group = new THREE.Group();
    scene.add(group);
    const n = subjects.length, gap = 1.7;
    const floor = new THREE.Mesh(
      new THREE.BoxGeometry(n * gap + 1, 0.12, 3),
      new THREE.MeshStandardMaterial({ color: 0x1b2d52 })
    );
    floor.position.y = -0.06;
    group.add(floor);

    // 75% attendance reference line
    const ref = new THREE.Mesh(
      new THREE.BoxGeometry(n * gap + 1, 0.03, 0.03),
      new THREE.MeshBasicMaterial({ color: 0xc9a24b })
    );
    ref.position.set(0, 0.75 * 6, 1.3);
    group.add(ref);

    subjects.forEach((s, i) => {
      const hgt = Math.max(0.15, (s.att.cur / 100) * 6);
      const bar = new THREE.Mesh(
        new THREE.BoxGeometry(1.1, hgt, 1.1),
        new THREE.MeshStandardMaterial({ color: perfColor(s.score), roughness: 0.45 })
      );
      bar.position.set((i - (n - 1) / 2) * gap, hgt / 2, 0);
      group.add(bar);
    });

    camera.position.set(0, 7, 13);
    camera.lookAt(0, 2.6, 0);
    group.rotation.y = -0.5;

    let dragging = false, lastX = 0, idle = 0, raf;
    const down = (e) => { dragging = true; lastX = e.clientX; };
    const up = () => { dragging = false; idle = 0; };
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
      if (!dragging && idle > 90 && !reduce) group.rotation.y += 0.004;
      renderer.render(scene, camera);
    };
    loop();

    const onResize = () => {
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
      el.removeChild(cv);
    };
  }, [subjects]);

  return (
    <div>
      <div ref={mount} className="skyline" aria-label="3D bar chart of attendance and marks per subject" />
      <ul className="legend">
        {subjects.map((s) => (
          <li key={s.code}>
            <i style={{ background: "#" + perfColor(s.score).getHexString() }} />
            {s.code} · {s.att.cur.toFixed(0)}% attendance · {s.score.toFixed(0)}% marks
          </li>
        ))}
      </ul>
      <p className="muted small">Height is attendance, colour is marks. The brass line marks 75%. Drag to rotate.</p>
    </div>
  );
}
