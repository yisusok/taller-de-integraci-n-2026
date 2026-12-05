import { useEffect, useRef } from 'react';
import gsap from 'gsap';

const STACK_COUNT = 15;
const FACES = [0, 1, 2] as const;

const FACE_ROTATIONS = [
  { ry: 270, shade: 0.36 },
  { ry: 0, shade: 0.94 },
  { ry: 90, shade: 0.28 },
  { ry: 180, shade: 0.05 },
];

const inkColor = (alpha: number): string =>
  `rgba(17, 24, 39, ${alpha.toFixed(2)})`;

const accentColor = (alpha: number): string =>
  `rgba(220, 10, 10, ${Math.min(1, alpha * 1.05).toFixed(2)})`;

const addShadeSequence = (
  tl: gsap.core.Timeline,
  targets: HTMLElement[],
  colorOf: (alpha: number) => string,
  faceIndexOf: (elementIndex: number) => number,
) => {
  const shades = (stepOffset: number) => (elementIndex: number) => {
    const faceIndex = faceIndexOf(elementIndex);
    const shadeIndex = (faceIndex + stepOffset) % 4;
    return colorOf(FACE_ROTATIONS[shadeIndex].shade);
  };

  tl.fromTo(targets, { color: shades(3) }, { color: shades(0) }, 0).to(
    targets,
    { color: shades(1) },
    1,
  );
};

export function SneakerLogoKinetic() {
  const povRef = useRef<HTMLDivElement | null>(null);
  const trayRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const pov = povRef.current;
    const tray = trayRef.current;
    if (!pov || !tray) {
      return;
    }

    const updateScale = () => {
      const rect = pov.getBoundingClientRect();
      const totalHeight = STACK_COUNT * 44;
      const heightRatio = rect.height > 0 ? (rect.height * 0.84) / totalHeight : 1;
      const widthRatio = rect.width > 0 ? (rect.width * 0.86) / 380 : 1;
      const nextScale = Math.max(0.42, Math.min(heightRatio, widthRatio, 1.05));
      gsap.set(tray, { height: totalHeight, scale: nextScale });
    };

    updateScale();

    let observer: ResizeObserver | undefined;
    if (typeof ResizeObserver !== 'undefined') {
      observer = new ResizeObserver(updateScale);
      observer.observe(pov);
    }

    const prefersReduced =
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    const ctx = gsap.context(() => {
      gsap.set('.sk-logo-face', {
        z: 190,
        rotateY: (index: number) => FACE_ROTATIONS[index % 4].ry,
        transformOrigin: '50% 50% -191px',
      });

      const cubes = Array.from(tray.querySelectorAll<HTMLElement>('.sk-logo-cube'));

      cubes.forEach((cube, i) => {
        const words = Array.from(cube.querySelectorAll<HTMLElement>('.sk-logo-word'));
        const accents = Array.from(cube.querySelectorAll<HTMLElement>('.sk-logo-accent'));

        if (prefersReduced) {
          gsap.set(cube, { rotateY: 0 });
          gsap.set(words, { color: inkColor(i === Math.floor(STACK_COUNT / 2) ? 0.94 : 0.22) });
          gsap.set(accents, { color: accentColor(i === Math.floor(STACK_COUNT / 2) ? 1 : 0.35) });
          return;
        }

        const tl = gsap.timeline({
          repeat: -1,
          yoyo: true,
          defaults: { ease: 'power3.inOut', duration: 1 },
        });

        tl.fromTo(
          cube,
          { rotateY: -90 },
          { rotateY: 90, ease: 'power1.inOut', duration: 2 },
        );
        addShadeSequence(tl, words, inkColor, (j) => Math.floor(j / 2));
        addShadeSequence(tl, accents, accentColor, (j) => j);
        tl.progress(i / STACK_COUNT);
      });

      if (!prefersReduced) {
        gsap
          .timeline()
          .fromTo(
            tray,
            { yPercent: -2.5 },
            { yPercent: 2.5, duration: 2.4, ease: 'power1.inOut', yoyo: true, repeat: -1 },
            0,
          )
          .fromTo(
            tray,
            { rotate: -10 },
            { rotate: 10, duration: 4.4, ease: 'power1.inOut', yoyo: true, repeat: -1 },
            0,
          )
          .from(
            '.sk-logo-die',
            { duration: 0.01, opacity: 0, stagger: { each: -0.04, ease: 'power1.in' } },
            0,
          );
      }
    }, pov);

    return () => {
      observer?.disconnect();
      ctx.revert();
    };
  }, []);

  return (
    <div ref={povRef} className="sk-logo-pov" aria-hidden="true">
      <div ref={trayRef} className="sk-logo-tray">
        {Array.from({ length: STACK_COUNT }, (_, idx) => (
          <div key={idx} className="sk-logo-die">
            <div className="sk-logo-cube">
              {FACES.map((faceIdx) => (
                <div key={faceIdx} className="sk-logo-face">
                  <span className="sk-logo-line">
                    <span className="sk-logo-word">SNE</span>
                    <span className="sk-logo-accent">A</span>
                    <span className="sk-logo-word">KER</span>
                  </span>
                </div>
              ))}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
