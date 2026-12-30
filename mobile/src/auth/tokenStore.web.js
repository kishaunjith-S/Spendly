// The web preview, used only to check screens during development, has no SecureStore.
// It keeps the token in memory, so nothing is saved in the browser and a reload logs out.
// The real web app (Phase 9) will use cookies the page can't read.
const memory = new Map();

export async function getItemAsync(key) {
  return memory.get(key) ?? null;
}

export async function setItemAsync(key, value) {
  memory.set(key, value);
}

export async function deleteItemAsync(key) {
  memory.delete(key);
}
