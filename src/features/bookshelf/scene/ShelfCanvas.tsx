import { useEffect, useMemo, useRef, type RefObject } from 'react';
import { Canvas, events, useFrame, useThree } from '@react-three/fiber';
import { CanvasTexture, Group, Plane, SRGBColorSpace, Vector3 } from 'three';
import { normalizeFace, type BookSlot } from '../model/layout';
import { applyShelfStep, getPanelOffset, type ShelfExperiment, type ShelfStep } from '../model/experiment';
import { advanceRotation, type ShelfRotation } from '../model/rotation';
import { BookMesh } from './BookMesh';

export type ShelfCanvasProps = {
  experiment: ShelfExperiment;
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
  rotation: RefObject<ShelfRotation>;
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
    let moving: boolean;
    const step = props.step.current;
    if (props.experiment !== 'original' && step) {
      moving = applyShelfStep(props.rotation.current, step, delta, props.reducedMotion);
    } else moving = advanceRotation(props.rotation.current, delta, props.reducedMotion);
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

function Pedestal() {
  return <>
    <mesh position={[0, 0.13, 0]} receiveShadow castShadow>
      <cylinderGeometry args={[1.82, 1.86, 0.18, 48]} />
      <meshStandardMaterial color="#765338" roughness={0.85} />
    </mesh>
    <mesh position={[0, 0.32, 0]}>
      <cylinderGeometry args={[0.55, 0.7, 0.24, 32]} />
      <meshStandardMaterial color="#684b36" roughness={0.8} />
    </mesh>
  </>;
}

function FaceMarker({ face }: { face: number }) {
  const texture = useMemo(() => {
    const canvas = document.createElement('canvas');
    canvas.width = 256; canvas.height = 96;
    const context = canvas.getContext('2d');
    if (!context) throw new Error('면 표식을 그릴 수 없습니다.');
    context.fillStyle = '#eee3cd'; context.fillRect(0, 0, 256, 96);
    context.fillStyle = '#4b4030'; context.font = '600 54px Georgia'; context.textAlign = 'center';
    context.fillText(`0${face + 1}`, 128, 67);
    const result = new CanvasTexture(canvas); result.colorSpace = SRGBColorSpace;
    return result;
  }, [face]);
  useEffect(() => () => texture.dispose(), [texture]);
  return <mesh position={[0, 3.44, 1.47]}>
    <planeGeometry args={[0.48, 0.18]} /><meshStandardMaterial map={texture} roughness={0.8} />
  </mesh>;
}

function RotatingShelf(props: ShelfCanvasProps) {
  const groupRef = useRef<Group>(null);
  const restAngle = 0.34;
  const enhanced = props.experiment === 'cues';
  const angle = enhanced ? 0.12 : restAngle;
  useFrame(() => {
    const group = groupRef.current;
    if (!group) return;
    group.rotation.y = angle - props.rotation.current.position * Math.PI / 2;
  });

  return (
    <group ref={groupRef} rotation={[0, angle, 0]}>
      {!enhanced && <Pedestal />}
      {[0, 1, 2, 3].map(level => (
        <Wood key={`floor-${level}`} position={[0, 0.5 + level * 0.98, 0]} size={[2.92, 0.1, 2.92]} color={level === 3 ? '#b68c61' : '#a67c52'} />
      ))}
      {[-1.38, 1.38].flatMap(x => [-1.38, 1.38].map(z => (
        <Wood key={`${x}-${z}`} position={[x, 1.97, z]} size={[0.1, 2.94, 0.1]} color="#9b704a" />
      )))}
      {[0, 1, 2, 3].map(face => (
        <group key={face} rotation={[0, face * Math.PI / 2, 0]}>
          <Wood position={[0, 1.97, 0.7]} size={[2.64, 2.94, 0.075]} color={enhanced ? ['#8f6c4c', '#657062', '#7c6865', '#66717b'][face] ?? '#8f6c4c' : '#8f6c4c'} />
          {enhanced && <FaceMarker face={face} />}
          <ShelfBooks props={props} face={face} />
        </group>
      ))}
    </group>
  );
}

function SlidingPanel({ props, incoming, clippingPlanes }: { props: ShelfCanvasProps; incoming: boolean; clippingPlanes: Plane[] }) {
  const groupRef = useRef<Group>(null);
  const face = normalizeFace(incoming ? props.targetTurn : props.displayedTurn);
  useFrame(() => {
    const group = groupRef.current;
    if (!group) return;
    const step = props.step.current;
    const progress = props.moving && step ? Math.min(1, Math.max(0, (props.rotation.current.position - step.from) / (step.to - step.from))) : 0;
    const offset = props.moving ? getPanelOffset(props.experiment === 'rail', incoming, progress, Math.sign(props.targetTurn - props.displayedTurn)) : { x: 0, z: 0 };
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
  const rail = props.experiment === 'rail';
  return <group>
    <Wood position={[0, 0.24, 0.58]} size={[3.04, 0.2, 1.8]} color="#765338" />
    <Wood position={[0, 1.97, -0.3]} size={[2.9, 3.04, 0.1]} color="#675440" />
    {[-1.44, 1.44].map(x => <Wood key={x} position={[x, 1.97, 0.58]} size={[0.18, 3.04, 1.8]} color="#9b704a" />)}
    <Wood position={[0, 3.49, 0.58]} size={[3.06, 0.14, 1.8]} color="#b68c61" />
    {rail && [0.4, 3.37].map(y => <group key={y}>
      <Wood position={[0, y, 1.42]} size={[2.7, 0.045, 0.08]} color="#645e50" />
      <Wood position={[0, y, 0.58]} size={[2.7, 0.035, 1.5]} color="#817761" />
    </group>)}
    {/* 뒤 선반을 먼저 그려도 깊이 검사로 앞 선반의 가림이 유지된다. */}
    {props.moving && <SlidingPanel key={`incoming-${props.targetTurn}`} props={props} incoming clippingPlanes={clippingPlanes} />}
    <SlidingPanel key={`current-${props.displayedTurn}`} props={props} incoming={false} clippingPlanes={clippingPlanes} />
  </group>;
}

export default function ShelfCanvas(props: ShelfCanvasProps) {
  const enhanced = props.experiment === 'cues';
  const flatShelf = props.experiment === 'frame' || props.experiment === 'rail';
  return (
    <Canvas
      shadows frameloop="demand" dpr={[1, 1.5]}
      camera={{ position: enhanced ? [0, 2.9, 9.1] : [0, 3.5, 8.8], fov: 36, near: 0.1, far: 35 }}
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
      gl={{ antialias: true, powerPreference: 'low-power', localClippingEnabled: flatShelf }}
      aria-hidden="true"
      fallback={<p>3D 책장을 표시할 수 없습니다. 아래 책 목록에서 계속 살펴보세요.</p>}
      onCreated={({ camera }) => {
        camera.lookAt(0, 1.8, 0);
      }}
    >
      <ambientLight intensity={enhanced ? 0.7 : 1.5} />
      <CanvasLifecycle onReady={props.onReady} onUnavailable={props.onUnavailable} />
      <hemisphereLight args={['#fff8e8', '#a8a58c', enhanced ? 0.7 : 1.1]} />
      <directionalLight position={[4, 7, 5]} intensity={2.5} castShadow shadow-mapSize={[1024, 1024]} shadow-camera-left={-5} shadow-camera-right={5} shadow-camera-top={6} shadow-camera-bottom={-4} shadow-bias={-0.001} />
      <directionalLight position={[-5, 4, -3]} intensity={0.6} />
      <SceneMotion {...props} />
      {enhanced && <Pedestal />}
      {flatShelf ? <SlidingShelf {...props} /> : <RotatingShelf {...props} />}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.005, 0]} receiveShadow>
        <circleGeometry args={[3.4, 64]} />
        <shadowMaterial transparent opacity={0.16} />
      </mesh>
    </Canvas>
  );
}
