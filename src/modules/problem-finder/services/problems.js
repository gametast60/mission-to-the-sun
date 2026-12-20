import {
  completeEntry,
  backup,
  parseBackup,
  importLegacy,
  mergeImported,
} from "../domain/model.js";
export function createProblemService(repository) {
  return {
    read: repository.read,
    flush: repository.flush,
    saveDraft: (e) =>
      repository.update((s) => {
        s.drafts = s.drafts
          .filter((r) => r.id !== e.id)
          .concat(structuredClone(e));
      }),
    discardDraft: (id) =>
      repository.update((s) => {
        s.drafts = s.drafts.filter((r) => r.id !== id);
      }),
    save: (draft) => {
      const e = completeEntry(draft);
      return repository.update((s) => {
        s.entries = s.entries.filter((r) => r.id !== e.id).concat(e);
        s.drafts = s.drafts.filter((r) => r.id !== e.id);
      });
    },
    pin: (id) =>
      repository.update((s) => {
        const e = s.entries.find((r) => r.id === id);
        e.review = !e.review;
        e.updatedAt = new Date().toISOString();
      }),
    trash: (id) =>
      repository.update((s) => {
        s.entries.find((r) => r.id === id).deletedAt = new Date().toISOString();
        s.drafts = s.drafts.filter((r) => r.id !== id);
      }),
    purge: (ids) =>
      repository.update((s) => {
        s.entries = s.entries.filter(r => !r.deletedAt || !ids.has(r.id));
      }),
    restore: (id) =>
      repository.update((s) => {
        delete s.entries.find((r) => r.id === id).deletedAt;
      }),
    backup: () => backup(repository.read()),
    prepareRestore: (text) => parseBackup(text),
    replace: (data) => repository.replace(data),
    prepareImport: (text) =>
      mergeImported(repository.read(), importLegacy(text)),
    import: (data) =>
      repository.update((s) => Object.assign(s, mergeImported(s, data).data)),
  };
}
