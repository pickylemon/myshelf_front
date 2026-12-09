import { useEffect, useMemo, useRef, type RefObject } from 'react';
import { Canvas, events, useFrame, useThree } from '@react-three/fiber';
import { Group, Plane, Vector3 } from 'three';
import { normalizeFace, type BookSlot } from '../model/layout';
import { applyShelfStep, getPanelOffset, type ShelfPosition, type ShelfStep } from '../model/transition';
import { BookMesh } from './BookMesh';

export type ShelfCanvasProps = {
  step: RefObject<ShelfStep | null>;
  moving: boolean;
  targetTurn: number;
  displayedTurn: number;
  onSettled: (turn: number) => void;
  slots: readonly BookSlot[];
  activeFace: number;
  selectedId: string | null;
  previewId: string | null;
  reducedMotion: boolean;
  viewportRef: RefObject<HTMLDivElement | null>;
  position: RefObject<ShelfPosition>;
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

function Wood({ position, size, color = '#ad8157', clippingPlanes = null }: {
  position: [number, number, number]; size: [number, number, number]; color?: string; clippingPlanes?: Plane[] | null;
}) {
  return (
    <mesh position={position} castShadow receiveShadow>
      <boxGeometry args={size} />
      <meshStandardMaterial color={color} roughness={0.86} clippingPlanes={clippingPlanes} clipShadows />
    </mesh>
  );
}

function SceneMotion(props: ShelfCanvasProps) {
  useFrame(({ invalidate }, delta) => {
    if (!props.moving) return;
    const step = props.step.current;
    if (!step) return;
    const moving = applyShelfStep(props.position.current, step, delta, props.reducedMotion);
    if (moving) invalidate();
    else props.onSettled(props.targetTurn);
  });
  return null;
}

function ShelfBooks({ props, face, clippingPlanes = null }: { props: ShelfCanvasProps; face: number; clippingPlanes?: Plane[] | null }) {
  return props.slots.filter(slot => slot.face === face).map(slot => (
    <BookMesh key={slot.book.id} slot={slot}
      selected={slot.book.id === props.selectedId} previewed={slot.book.id === props.previewId}
      active={!props.moving && face === props.activeFace && props.selectedId === null} reducedMotion={props.reducedMotion}
      clippingPlanes={clippingPlanes} onPreview={props.onPreview} onSelect={props.onSelect}
    />
  ));
}

function SlidingPanel({ props, incoming, clippingPlanes }: { props: ShelfCanvasProps; incoming: boolean; clippingPlanes: Plane[] }) {
  const groupRef = useRef<Group>(null);
  const face = normalizeFace(incoming ? props.targetTurn : props.displayedTurn);
  useFrame(() => {
    const group = groupRef.current;
    if (!group) return;
    const step = props.step.current;
    const progress = props.moving && step ? Math.min(1, Math.max(0, (props.position.current.position - step.from) / (step.to - step.from))) : 0;
    const offset = props.moving ? getPanelOffset(incoming, progress, Math.sign(props.targetTurn - props.displayedTurn)) : { x: 0, z: 0 };
    group.position.set(offset.x, 0, offset.z);
  });
  return <group ref={groupRef}>
    <Wood position={[0, 1.97, 0.7]} size={[2.64, 2.94, 0.075]} color="#8f6c4c" clippingPlanes={clippingPlanes} />
    {[0, 1, 2].map(level => <Wood key={level} position={[0, 0.5 + level * 0.98, 1.03]} size={[2.7, 0.1, 0.86]} clippingPlanes={clippingPlanes} />)}
    <ShelfBooks props={props} face={face} clippingPlanes={clippingPlanes} />
  </group>;
}

function SlidingShelf(props: ShelfCanvasProps) {
  const clippingPlanes = useMemo(() => [new Plane(new Vector3(1, 0, 0), 1.35), new Plane(new Vector3(-1, 0, 0), 1.35)], []);
  return <group>
    <Wood position={[0, 0.24, 0.58]} size={[3.04, 0.2, 1.8]} color="#765338" />
    <Wood position={[0, 1.97, -0.3]} size={[2.9, 3.04, 0.1]} color="#675440" />
    {[-1.44, 1.44].map(x => <Wood key={x} position={[x, 1.97, 0.58]} size={[0.18, 3.04, 1.8]} color="#9b704a" />)}
    <Wood position={[0, 3.49, 0.58]} size={[3.06, 0.14, 1.8]} color="#b68c61" />
    {/* 들어오는 선반과 나가는 선반은 같은 프레임 안에서 수평 이동한다. */}
    {props.moving && <SlidingPanel key={`incoming-${props.targetTurn}`} props={props} incoming clippingPlanes={clippingPlanes} />}
    <SlidingPanel key={`current-${props.displayedTurn}`} props={props} incoming={false} clippingPlanes={clippingPlanes} />
  </group>;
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
      gl={{ antialias: true, powerPreference: 'low-power', localClippingEnabled: true }}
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
      <SceneMotion {...props} />
      <SlidingShelf {...props} />
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.005, 0]} receiveShadow>
        <circleGeometry args={[3.4, 64]} />
        <shadowMaterial transparent opacity={0.16} />
      </mesh>
    </Canvas>
  );
}
