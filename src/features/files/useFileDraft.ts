import { useState } from 'react';

import { t } from '@/i18n';
import { showError } from '@/lib/confirm';
import type { PickedFile } from '@/lib/files';
import { MAX_FILES_PER_ITEM } from '@/lib/limits';
import { pickDocuments, pickPhotos, takePhoto, type PickResult } from '@/lib/upload';
import type { Attachment } from '@/types/firestore';

export type FileSource = 'document' | 'photo' | 'camera';

/**
 * Κατάσταση επεξεργασίας συνημμένων μιας φόρμας: ποια υπάρχοντα αρχεία κρατούνται, ποια
 * αφαιρέθηκαν και ποια νέα προστέθηκαν (δεν έχουν ανέβει ακόμα). Το ανέβασμα γίνεται στην αποθήκευση.
 */
export function useFileDraft(original: readonly Attachment[]) {
  const [removedPaths, setRemovedPaths] = useState<string[]>([]);
  const [added, setAdded] = useState<PickedFile[]>([]);

  const keep = original.filter((a) => !removedPaths.includes(a.path));
  const removed = original.filter((a) => removedPaths.includes(a.path));
  const total = keep.length + added.length;

  const report = (result: PickResult) => {
    if (result.rejected.length > 0) {
      showError(
        result.rejected
          .map((r) =>
            r.problem === 'size'
              ? t('homework.fileTooBig', { name: r.name })
              : t('homework.fileWrongType', { name: r.name }),
          )
          .join('\n'),
      );
    }
    setAdded((current) => [...current, ...result.files]);
  };

  const add = async (source: FileSource) => {
    const remaining = MAX_FILES_PER_ITEM - total;
    if (remaining <= 0) return showError(t('homework.tooManyFiles', { max: MAX_FILES_PER_ITEM }));
    try {
      if (source === 'camera') {
        const result = await takePhoto();
        if (!result) return showError(t('homework.cameraDenied'));
        report(result);
      } else {
        report(await (source === 'photo' ? pickPhotos(remaining) : pickDocuments(remaining)));
      }
    } catch {
      showError(t('authErrors.unknown'));
    }
  };

  const remove = (path: string) => {
    if (keep.some((a) => a.path === path)) setRemovedPaths((r) => [...r, path]);
    else setAdded((a) => a.filter((f) => f.uri !== path));
  };

  /** Όλα τα αρχεία (υπάρχοντα + νέα) ως γραμμές προβολής. */
  const items = [...keep, ...added.map((f) => ({ path: f.uri, name: f.name, size: f.size ?? 0 }))];

  return { keep, removed, added, total, items, add, remove };
}
