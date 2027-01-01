// Browser-standard WebAssembly API. No WASI, bundler, Node imports or C glue.
const encoder = new TextEncoder();
const limit = 1 << 20;
function string(value, description) {
  if (typeof value !== 'string' || !value.isWellFormed()) {
    throw new TypeError(description + ' must be a well-formed UTF-16 string');
  }
  return value;
}
function capacity(value, name) {
  if (!Number.isSafeInteger(value) || value < 0 || value > limit) {
    throw new RangeError(name + ' must be between 0 and ' + limit);
  }
  return value;
}
export async function loadWoodCli(wasm) {
  const module = wasm instanceof WebAssembly.Module ? wasm : await WebAssembly.compile(wasm);
  if (WebAssembly.Module.imports(module).length !== 0) {
    throw new TypeError('This freestanding CLI demo accepts no host imports');
  }
  const {exports: e} = await WebAssembly.instantiate(module, {});
  if (!(e.memory instanceof WebAssembly.Memory) || typeof e.blood_alloc !== 'function'
    || typeof e.blood_free !== 'function' || typeof e.wood_cli_browser_run !== 'function') {
    throw new TypeError('Unexpected Wood CLI browser ABI');
  }
  e.__wasm_call_ctors?.();
  let dead = false;
  return {
    run(argv, {env = {}, stdin = new Uint8Array(), stdoutCapacity = 65536, stderrCapacity = 65536,
      config, configCapacity = limit, configStore, signal} = {}) {
      if (dead) throw new Error('Discarded Wood CLI instance after trap');
      if (!Array.isArray(argv)) throw new TypeError('argv must be an array');
      if (!env || typeof env !== 'object' || Array.isArray(env)) throw new TypeError('env must be an object');
      if (!(stdin instanceof Uint8Array)) throw new TypeError('stdin must be Uint8Array');
      capacity(stdin.length, 'stdin length');
      capacity(stdoutCapacity, 'stdout capacity');
      capacity(stderrCapacity, 'stderr capacity');
      if (signal?.aborted) return {abiError:'cancelled'};
      if (configStore !== undefined && (typeof configStore?.load !== 'function' || typeof configStore?.save !== 'function')) {
        throw new TypeError('configStore must supply load and save');
      }
      // Loading a saved snapshot is explicit. Missing storage does not
      // implicitly create an entry or make the legacy guest writable.
      if (config === undefined && configStore !== undefined) {
        try { config = configStore.load(); }
        catch { return {abiError:'config-storage-failure'}; }
      }
      const useConfig = config !== undefined || configStore !== undefined;
      if (useConfig && typeof e.wood_cli_browser_run_config !== 'function') return {abiError:'config-not-supported'};
      if (useConfig) capacity(configCapacity, 'config capacity');
      const invocation = {
        argv: Array.from(argv, x => string(x, 'argument')),
        env: Object.fromEntries(Object.entries(env).map(([k, v]) => [string(k, 'env key'), string(v, 'env value')])),
      };
      if (useConfig) {
        const snapshot = config === undefined ? {current_context:'local',defaults:[],profiles:[{name:'local',entries:[]}]} : config;
        // A raw document string is validated by the guest without JSON.parse
        // discarding duplicate object keys.
        invocation.config_json = string(typeof snapshot === 'string' ? snapshot : JSON.stringify(snapshot), 'config JSON');
      }
      const request = encoder.encode(JSON.stringify(invocation));
      capacity(request.length, 'request length');
      const allocations = [];
      // Refresh typed views after every allocation or guest call, since Wasm
      // memory.grow invalidates earlier views. Never return a borrowed view.
      function allocate(length) {
        const n = Math.max(length, 1);
        const pointer = e.blood_alloc(n, 16) >>> 0;
        if (!pointer) throw new Error('WASM allocation failed');
        allocations.push([pointer, n]);
        return pointer;
      }
      function put(pointer, data) {
        new Uint8Array(e.memory.buffer, pointer, data.length).set(data);
      }
      function get(pointer, length) {
        return new Uint8Array(e.memory.buffer, pointer, length).slice();
      }
      let result, updateBytes;
      try {
        const req = allocate(request.length), input = allocate(stdin.length);
        const stdout = allocate(stdoutCapacity), stderr = allocate(stderrCapacity);
        const outLength = allocate(4), errLength = allocate(4);
        const configOut = useConfig ? allocate(configCapacity) : 0;
        const configLength = useConfig ? allocate(4) : 0;
        put(req, request);
        put(input, stdin);
        // The mutable scalar ABI reads initialized u32s even if overwritten.
        const lengths = new DataView(e.memory.buffer);
        lengths.setUint32(outLength, 0, true);
        lengths.setUint32(errLength, 0, true);
        if (useConfig) lengths.setUint32(configLength, 0, true);
        const args = [req, request.length, input, stdin.length, stdout, stdoutCapacity, stderr, stderrCapacity, outLength, errLength];
        const exitCode = useConfig ? e.wood_cli_browser_run_config(...args, configOut, configCapacity, configLength)
          : e.wood_cli_browser_run(...args);
        const sizes = new DataView(e.memory.buffer);
        const nout = sizes.getUint32(outLength, true), nerr = sizes.getUint32(errLength, true);
        // Never retry an operation automatically. A future command may have
        // irreversible effects, so overflow cannot safely imply replay.
        if (exitCode === -1 || exitCode === -2 || exitCode === -3) return {
          abiError: exitCode === -1 ? 'invalid-request' : exitCode === -2 ? 'output-limit' : 'io-failure',
        };
        const nconfig = useConfig ? sizes.getUint32(configLength, true) : 0;
        if (exitCode < 0 || exitCode > 255 || nout > stdoutCapacity || nerr > stderrCapacity
          || (useConfig && nconfig > configCapacity) || (exitCode !== 0 && nconfig !== 0)) {
          throw new Error('Invalid guest exit or output length');
        }
        result = {exitCode, stdout: get(stdout, nout), stderr: get(stderr, nerr)};
        if (nconfig !== 0) updateBytes = get(configOut, nconfig);
      } catch (error) {
        dead = true;
        throw error;
      } finally {
        // Blood's framed exports/allocator reject re-entry after a trap.
        if (!dead) {
          try {
            for (const [pointer, n] of allocations.reverse()) e.blood_free(pointer, n);
          } catch (error) {
            dead = true;
            throw error;
          }
        }
      }
      // Storage is touched only after guest execution, copies and allocator
      // cleanup all completed successfully. Never commit a partial command.
      if (signal?.aborted) return {abiError:'cancelled'};
      if (updateBytes !== undefined) {
        let update;
        try { update = JSON.parse(new TextDecoder('utf-8', {fatal:true}).decode(updateBytes)); }
        catch { dead = true; throw new Error('Invalid guest config result'); }
        if (configStore !== undefined) {
          try { configStore.save(update); }
          catch { return {abiError:'config-storage-failure'}; }
        }
        result.configUpdate = update;
      }
      return result;
    },
  };
}
