export function createLifecycle() {
  const active = new Set();
  return {
    register(module) {
      active.add(module);
    },
    async flush() {
      for (const module of active) await module.flush();
    },
  };
}
