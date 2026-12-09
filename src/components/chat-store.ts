/** localStorage prefix for saved assistant chats; cleared on log out and demo reset. */
export const CHAT_PREFIX = 'sevasetu-chat:'

export function clearSavedChats() {
  try {
    for (const key of Object.keys(localStorage))
      if (key.startsWith(CHAT_PREFIX)) localStorage.removeItem(key)
  } catch {
    // Storage unavailable: nothing was saved.
  }
}
