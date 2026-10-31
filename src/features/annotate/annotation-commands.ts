import { useDocumentStore } from '@/core/document/store';
import type { Annotation, PageId } from '@/core/document/types';
import { createId } from '@/lib/id';
import { selectAnnotation, useAnnotateStore } from './annotate-store';

type WithoutId<T> = T extends Annotation ? Omit<T, 'id'> : never;

/** Adds an annotation on top of the others and selects it. */
export function addAnnotation(pageId: PageId, annotation: WithoutId<Annotation>): string {
  const id = createId();
  useDocumentStore.getState().updateEdits([pageId], (edits) => {
    edits.annotations.push({ ...annotation, id } as Annotation);
  });
  selectAnnotation(id);
  return id;
}

/** Replaces one annotation. Quick successive changes (typing) share one undo step via `coalesce`. */
export function updateAnnotation(
  pageId: PageId,
  id: string,
  change: (annotation: Annotation) => Annotation,
  coalesce?: string,
): void {
  useDocumentStore.getState().updateEdits(
    [pageId],
    (edits) => {
      const index = edits.annotations.findIndex((a) => a.id === id);
      const current = edits.annotations[index];
      if (current) edits.annotations[index] = change(current as Annotation);
    },
    { coalesce },
  );
}

export function removeAnnotation(pageId: PageId, id: string): void {
  useDocumentStore.getState().updateEdits([pageId], (edits) => {
    edits.annotations = edits.annotations.filter((a) => a.id !== id);
  });
  if (useAnnotateStore.getState().selectedId === id) selectAnnotation(null);
}
