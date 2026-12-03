# PWA update flow

The updater is adapted from `เอกสาร/แอพทวนศัพท์ V5/src/platform/updater.js`: deduplicate clicks, report actual downloads, flush pending writes before activation, reload once, then verify the active worker revision.

## Build

`tools/build-service-worker.cjs` delegates to `tools/build.cjs`, which recursively includes shipped `src/` and `assets/` plus the entry page and manifest. The SHA-256 content hash includes the worker template and every included asset. `--check` fails when generated `sw.js` differs. Edit the template, never generated `sw.js`.

All listed assets are required, including both modules even if one has not been opened. Failed installation rejects the new worker; the old active worker remains. Cache names include this app's scope and retain one previous revision. Unknown requests are not added to the app cache. IndexedDB records are never cached or cleared by the worker.

## Runtime

1. Check registration and connectivity; reuse a waiting/installing worker.
2. Show checking/downloading, with completed and total file counts.
3. Reject activation if another app tab is open; the worker checks this again before activation.
4. Call every initialized module's `flush()` and wait for writes. A failure blocks activation.
5. Store expected revision in sessionStorage, request activation, await controller change, reload.
6. Compare active revision with the pending revision before displaying success. Keep an unverified pending revision for diagnosis/retry.

Errors and timeouts display a retry action and do not report success. Event listeners are removed after an operation. Legacy `STATUS` and `ACTIVATE` worker messages are supported for the first upgrade from the existing app.

The manifest identity, start URL and scope remain unchanged. A previous cache is not a database rollback. Future schema upgrades need their own versioned migration and recovery plan.
