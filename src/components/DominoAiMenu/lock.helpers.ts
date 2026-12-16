const LOCKED = 1;
const UNLOCKED = 0;

export function newLock() {
  const lockSab = new SharedArrayBuffer(4);
  const lockI32a = new Int32Array(lockSab);
  Atomics.store(lockI32a, 0, UNLOCKED); // initialize the lock to be unlocked
  return lockI32a;
}

export async function acquireLockAsync(lock: Int32Array) {
  while (true) {
    const oldValue = Atomics.compareExchange(lock, 0, UNLOCKED, LOCKED);
    if (oldValue === UNLOCKED) {
      break;
    }
    const result = Atomics.waitAsync(lock, 0, LOCKED);
    if (result.async) {
      await result.value;
    }
  }
}

export function acquireLock(lock: Int32Array) {
  while (true) {
    const oldValue = Atomics.compareExchange(lock, 0, UNLOCKED, LOCKED);
    if (oldValue === UNLOCKED) {
      break;
    }
    Atomics.wait(lock, 0, LOCKED);
  }
}

export function releaseLock(lock: Int32Array) {
  if (Atomics.compareExchange(lock, 0, LOCKED, UNLOCKED) !== LOCKED) {
    throw new Error("Attempted to release a lock that was not locked!");
  }
  Atomics.notify(lock, 0, 1);
}
