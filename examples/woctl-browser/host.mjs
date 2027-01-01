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
    run(argv, {env = {}, stdin = new Uint8Array(), stdoutCapacity = 65536, stderrCapacity = 65536} = {}) {
      if (dead) throw new Error('Discarded Wood CLI instance after trap');
      if (!Array.isArray(argv)) throw new TypeError('argv must be an array');
      if (!env || typeof env !== 'object' || Array.isArray(env)) throw new TypeError('env must be an object');
      if (!(stdin instanceof Uint8Array)) throw new TypeError('stdin must be Uint8Array');
      capacity(stdin.length, 'stdin length');
      capacity(stdoutCapacity, 'stdout capacity');
      capacity(stderrCapacity, 'stderr capacity');
      const request = encoder.encode(JSON.stringify({
        argv: Array.from(argv, x => string(x, 'argument')),
        env: Object.fromEntries(Object.entries(env).map(([k, v]) => [string(k, 'env key'), string(v, 'env value')])),
      }));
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
      try {
        const req = allocate(request.length), input = allocate(stdin.length);
        const stdout = allocate(stdoutCapacity), stderr = allocate(stderrCapacity);
        const outLength = allocate(4), errLength = allocate(4);
        put(req, request);
        put(input, stdin);
        // The mutable scalar ABI reads initialized u32s even if overwritten.
        const lengths = new DataView(e.memory.buffer);
        lengths.setUint32(outLength, 0, true);
        lengths.setUint32(errLength, 0, true);
        const exitCode = e.wood_cli_browser_run(req, request.length, input, stdin.length,
          stdout, stdoutCapacity, stderr, stderrCapacity, outLength, errLength);
        const sizes = new DataView(e.memory.buffer);
        const nout = sizes.getUint32(outLength, true), nerr = sizes.getUint32(errLength, true);
        // Never retry an operation automatically. A future command may have
        // irreversible effects, so overflow cannot safely imply replay.
        if (exitCode === -1 || exitCode === -2 || exitCode === -3) return {
          abiError: exitCode === -1 ? 'invalid-request' : exitCode === -2 ? 'output-limit' : 'io-failure',
        };
        if (exitCode < 0 || exitCode > 255 || nout > stdoutCapacity || nerr > stderrCapacity) {
          throw new Error('Invalid guest exit or output length');
        }
        return {exitCode, stdout: get(stdout, nout), stderr: get(stderr, nerr)};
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
    },
  };
}
