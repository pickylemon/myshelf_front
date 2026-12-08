import { useEffect, useRef, type RefObject } from 'react';
import { Canvas, events, useFrame, useThree } from '@react-three/fiber';
import { Group, MathUtils } from 'three';
import type { BookSlot } from '../model/layout';
import { BookMesh } from './BookMesh';

export type ShelfCanvasProps = {
  slots: readonly BookSlot[];
  turn: number;
  activeFace: number;
  selectedId: string | null;
  previewId: string | null;
  reducedMotion: boolean;
  viewportRef: RefObject<HTMLDivElement | null>;
  dragAngle: RefObject<number>;
  onReady: (invalidate: (() => void) | null) => void;
  onUnavailable: () => void;
  onPreview: (id: string | null) => void;
  onSelect: (id: string) => void;
};

function CanvasLifecycle({ onReady, onUnavailable }: Pick<ShelfCanvasProps, 'onReady' | 'onUnavailable'>) {
  const gl = useThree(state => state.gl);
  const invalidate = useThree(state => state.invalidate);
  useFrame(() => {
    if (gl.domElement.dataset.renderer !== 'ready') gl.domElement.setAttribute('data-renderer', 'ready');
  });
  useEffect(() => {
    const canvas = gl.domElement;
    onReady(invalidate);
    canvas.addEventListener('webglcontextlost', onUnavailable);
    return () => {
      canvas.removeEventListener('webglcontextlost', onUnavailable);
      onReady(null);
    };
  }, [gl, invalidate, onReady, onUnavailable]);
  return null;
}

function Wood({ position, size, color = '#ad8157' }: {
  position: [number, number, number]; size: [number, number, number]; color?: string;
}) {
  return (
    <mesh position={position} castShadow receiveShadow>
      <boxGeometry args={size} />
      <meshStandardMaterial color={color} roughness={0.86} />
    </mesh>
  );
}

function RotatingShelf(props: ShelfCanvasProps) {
  const groupRef = useRef<Group>(null);
  const restAngle = 0.34;
  useFrame(({ invalidate }, delta) => {
    const group = groupRef.current;
    if (!group) return;
    const target = restAngle - props.turn * Math.PI / 2 + props.dragAngle.current;
    group.rotation.y = props.reducedMotion ? target : MathUtils.damp(group.rotation.y, target, 9, Math.min(delta, 0.05));
    if (Math.abs(group.rotation.y - target) > 0.0005) invalidate();
  });

  return (
    <group ref={groupRef} rotation={[0, restAngle, 0]}>
      <mesh position={[0, 0.13, 0]} receiveShadow castShadow>
        <cylinderGeometry args={[1.82, 1.86, 0.18, 48]} />
        <meshStandardMaterial color="#765338" roughness={0.85} />
      </mesh>
      <mesh position={[0, 0.32, 0]}>
        <cylinderGeometry args={[0.55, 0.7, 0.24, 32]} />
        <meshStandardMaterial color="#684b36" roughness={0.8} />
      </mesh>
      {[0, 1, 2, 3].map(level => (
        <Wood key={`floor-${level}`} position={[0, 0.5 + level * 0.98, 0]} size={[2.92, 0.1, 2.92]} color={level === 3 ? '#b68c61' : '#a67c52'} />
      ))}
      {[-1.38, 1.38].flatMap(x => [-1.38, 1.38].map(z => (
        <Wood key={`${x}-${z}`} position={[x, 1.97, z]} size={[0.1, 2.94, 0.1]} color="#9b704a" />
      )))}
      {[0, 1, 2, 3].map(face => (
        <group key={face} rotation={[0, face * Math.PI / 2, 0]}>
          <Wood position={[0, 1.97, 0.7]} size={[2.64, 2.94, 0.075]} color="#8f6c4c" />
          {props.slots.filter(slot => slot.face === face).map(slot => (
            <BookMesh
              key={slot.book.id} slot={slot}
              selected={slot.book.id === props.selectedId} previewed={slot.book.id === props.previewId}
              active={face === props.activeFace && props.selectedId === null} reducedMotion={props.reducedMotion}
              onPreview={props.onPreview} onSelect={props.onSelect}
            />
          ))}
        </group>
      ))}
    </group>
  );
}

export default function ShelfCanvas(props: ShelfCanvasProps) {
  return (
    <Canvas
      shadows frameloop="demand" dpr={[1, 1.5]}
      camera={{ position: [0, 3.5, 8.8], fov: 36, near: 0.1, far: 35 }}
      eventSource={props.viewportRef}
      events={state => ({
        ...events(state),
        compute(event, root) {
          const bounds = props.viewportRef.current?.getBoundingClientRect();
          if (!bounds || !bounds.width || !bounds.height) return;
          root.pointer.set(((event.clientX - bounds.left) / bounds.width) * 2 - 1, -((event.clientY - bounds.top) / bounds.height) * 2 + 1);
          root.raycaster.setFromCamera(root.pointer, root.camera);
        },
      })}
      gl={{ antialias: true, powerPreference: 'low-power' }}
      aria-hidden="true"
      fallback={<p>3D 책장을 표시할 수 없습니다. 아래 책 목록에서 계속 살펴보세요.</p>}
      onCreated={({ camera }) => {
        camera.lookAt(0, 1.8, 0);
      }}
    >
      <ambientLight intensity={1.5} />
      <CanvasLifecycle onReady={props.onReady} onUnavailable={props.onUnavailable} />
      <hemisphereLight args={['#fff8e8', '#a8a58c', 1.1]} />
      <directionalLight position={[4, 7, 5]} intensity={2.5} castShadow shadow-mapSize={[1024, 1024]} shadow-camera-left={-5} shadow-camera-right={5} shadow-camera-top={6} shadow-camera-bottom={-4} shadow-bias={-0.001} />
      <directionalLight position={[-5, 4, -3]} intensity={0.6} />
      <RotatingShelf {...props} />
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.005, 0]} receiveShadow>
        <circleGeometry args={[3.4, 64]} />
        <shadowMaterial transparent opacity={0.16} />
      </mesh>
    </Canvas>
  );
}
