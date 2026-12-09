import { useEffect, useMemo, useRef } from 'react';
import { useFrame, type ThreeEvent } from '@react-three/fiber';
import { Group, MathUtils, type Plane } from 'three';
import type { BookSlot } from '../model/layout';
import { getBookAppearance } from '../model/appearance';
import { createBookTexture } from './bookTextures';

type BookMeshProps = {
  slot: BookSlot;
  selected: boolean;
  previewed: boolean;
  active: boolean;
  reducedMotion: boolean;
  clippingPlanes?: Plane[] | null;
  onPreview: (id: string | null) => void;
  onSelect: (id: string) => void;
};

export function BookMesh({ slot, selected, previewed, active, reducedMotion, clippingPlanes = null, onPreview, onSelect }: BookMeshProps) {
  const groupRef = useRef<Group>(null);
  const { book } = slot;
  const appearance = getBookAppearance(book);
  const restingY = 0.56 + slot.row * 0.98 + appearance.height / 2;
  const spine = useMemo(() => createBookTexture(book, 'spine'), [book]);
  const cover = useMemo(() => selected ? createBookTexture(book, 'cover') : null, [book, selected]);

  useEffect(() => () => spine.dispose(), [spine]);
  useEffect(() => () => cover?.dispose(), [cover]);

  useFrame(({ invalidate }, delta) => {
    const group = groupRef.current;
    if (!group) return;
    const targets = {
      x: selected ? 0 : slot.x,
      y: selected ? 1.78 : restingY,
      z: selected ? 2.04 : previewed ? 1.2 : 1.04,
      rotation: selected ? -Math.PI / 2 : 0,
      scale: selected ? 1.4 : 1,
    };
    const smooth = (current: number, target: number) => reducedMotion ? target : MathUtils.damp(current, target, 10, Math.min(delta, 0.05));
    group.position.set(smooth(group.position.x, targets.x), smooth(group.position.y, targets.y), smooth(group.position.z, targets.z));
    group.rotation.y = smooth(group.rotation.y, targets.rotation);
    group.scale.setScalar(smooth(group.scale.x, targets.scale));
    const remaining = Math.abs(group.position.x - targets.x) + Math.abs(group.position.y - targets.y)
      + Math.abs(group.position.z - targets.z) + Math.abs(group.rotation.y - targets.rotation) + Math.abs(group.scale.x - targets.scale);
    if (remaining > 0.001) invalidate();
  });

  const handleOver = (event: ThreeEvent<PointerEvent>) => {
    event.stopPropagation();
    if (active) onPreview(book.id);
  };

  return (
    <group
      ref={groupRef}
      position={[slot.x, restingY, 1.04]}
      onPointerOver={handleOver}
      onPointerOut={() => active && onPreview(null)}
      onClick={(event) => { event.stopPropagation(); if (active) onSelect(book.id); }}
    >
      <mesh castShadow={selected}>
        <boxGeometry args={[appearance.width, appearance.height, 0.54]} />
        <meshStandardMaterial color="#e8dfc9" roughness={0.9} clippingPlanes={clippingPlanes} clipShadows />
      </mesh>
      <mesh position={[0, 0, 0.274]}>
        <planeGeometry args={[appearance.width, appearance.height]} />
        <meshStandardMaterial map={spine} roughness={0.85} clippingPlanes={clippingPlanes} />
      </mesh>
      <mesh position={[appearance.width / 2 + 0.002, 0, 0]} rotation={[0, Math.PI / 2, 0]}>
        <planeGeometry args={[0.55, appearance.height]} />
        <meshStandardMaterial key={cover ? 'textured' : 'solid'} map={cover} color={cover ? '#ffffff' : appearance.background} roughness={0.85} clippingPlanes={clippingPlanes} />
      </mesh>
      <mesh position={[-appearance.width / 2 - 0.002, 0, 0]} rotation={[0, -Math.PI / 2, 0]}>
        <planeGeometry args={[0.55, appearance.height]} />
        <meshStandardMaterial color={appearance.background} roughness={0.85} clippingPlanes={clippingPlanes} />
      </mesh>
    </group>
  );
}
