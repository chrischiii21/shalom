import { useEffect, useRef, useState } from 'react';
import { bridge } from './bridge';
import { SlideView, type LiveState } from './slides';

const DEFAULT_FADE_MS = 400;

function Frame({ state }: { state: LiveState }) {
  if (state.mode === 'black') return <div className="slide w-full bg-black" />;
  return <SlideView slide={state.mode === 'logo' ? { kind: 'logo' } : state.mode === 'clear' ? undefined : state.slide} theme={state.theme} logo={state.logo} />;
}

/** The projector window: draws whatever the operator puts live, nothing else. "Fade" crossfades the new frame in. */
export function Output() {
  const [layers, setLayers] = useState<{ id: number; state: LiveState }[]>([{ id: 0, state: { mode: 'clear' } }]);
  const nextId = useRef(1);

  useEffect(() => {
    const show = (state: LiveState) => {
      const id = nextId.current++;
      const fadeMs = state.transitionMs ?? DEFAULT_FADE_MS;
      setLayers((current) => (state.transition === 'fade' ? [...current.slice(-1), { id, state }] : [{ id, state }]));
      setTimeout(() => setLayers((current) => (current.length > 1 && current.at(-1)?.id === id ? current.slice(-1) : current)), fadeMs + 50);
    };
    bridge.live.get().then(show);
    bridge.live.onUpdate(show);
  }, []);

  return (
    <div className="flex h-full cursor-none items-center justify-center bg-black">
      <div className="relative max-h-full w-full" style={{ maxWidth: 'calc(100vh * 16 / 9)' }}>
        {layers.map((layer, i) => {
          const fadeMs = layer.state.transitionMs ?? DEFAULT_FADE_MS;
          return (
            <div
              key={layer.id}
              className={i === 0 ? '' : 'absolute inset-0'}
              style={i > 0 ? { animation: `sf-fade-in ${fadeMs}ms ease-out both` } : undefined}
            >
              <Frame state={layer.state} />
            </div>
          );
        })}
      </div>
    </div>
  );
}
