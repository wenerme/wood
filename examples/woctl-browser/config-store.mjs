// Browser-only persistence of explicitly non-secret profile names, selection
// and known backend identifiers. Arbitrary config/env data is never stored.
const limit = 1 << 20;
const identifier = /^[A-Za-z0-9][A-Za-z0-9_.-]*$/;
const exact = (object, fields) => object !== null && typeof object === 'object' && !Array.isArray(object)
  && Object.keys(object).length === fields.length && fields.every(key => Object.hasOwn(object, key));
const name = value => typeof value === 'string' && value.length <= 128 && identifier.test(value) && !/[\r\n]/.test(value);
const backendEntry = entry => exact(entry, ['key','value']) && entry.key === 'backend'
  && (entry.value === 'local' || entry.value === 'remote' || entry.value === '');
const backendEntries = entries => Array.isArray(entries)
  && (entries.length === 0 || (entries.length === 1 && backendEntry(entries[0])));

function requireMetadata(document) {
  if (!exact(document, ['current_context','defaults','profiles']) || !name(document.current_context)
      || !backendEntries(document.defaults) || !Array.isArray(document.profiles) || !document.profiles.length) {
    throw new TypeError('Persistent profiles accept only non-secret metadata');
  }
  const seen = new Set();
  for (const profile of document.profiles) {
    if (!exact(profile, ['name','entries']) || !name(profile.name) || !backendEntries(profile.entries) || seen.has(profile.name)) {
      throw new TypeError('Invalid persistent profile metadata');
    }
    seen.add(profile.name);
  }
  if (!seen.has(document.current_context)) throw new TypeError('Unknown current profile');
  return document;
}
function bounded(text) {
  if (typeof text !== 'string' || !text.isWellFormed() || new TextEncoder().encode(text).length > limit) {
    throw new TypeError('Invalid persistent profile document');
  }
  return text;
}
export function createBrowserConfigStore(storage, key = 'wood.woctl.profiles.v1') {
  if (typeof storage?.getItem !== 'function' || typeof storage?.setItem !== 'function') throw new TypeError('Storage is unavailable');
  return {
    load() {
      const raw = storage.getItem(key);
      if (raw === null) return undefined;
      // Return the original bytes (not reserialized): the Blood boundary
      // also rejects duplicate JSON members and invalid config names.
      requireMetadata(JSON.parse(bounded(raw)));
      return raw;
    },
    save(document) {
      const metadata = requireMetadata(document);
      // Reconstruct only the understood data. Never serialize unknown
      // fields or object methods from app-provided configuration.
      const snapshot = {current_context:metadata.current_context,
        defaults:metadata.defaults.map(({key,value})=>({key,value})),
        profiles:metadata.profiles.map(({name,entries})=>({name,entries:entries.map(({key,value})=>({key,value}))}))};
      const serialized = bounded(JSON.stringify(snapshot));
      storage.setItem(key, serialized);
    },
  };
}
