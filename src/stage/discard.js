/** Frees the memory of an object and of everything inside it. */
export function discard(object) {
  object.traverse((node) => {
    node.geometry?.dispose();
    for (const material of [node.material].flat().filter(Boolean)) {
      material.map?.dispose();
      material.dispose();
    }
    node.dispose?.();
  });
}
