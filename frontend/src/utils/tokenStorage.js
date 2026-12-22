const TOKEN_KEY = 'tjsl_token';
const USER_KEY = 'tjsl_user';

function save(token, user, persist = true) {
  const storage = persist ? localStorage : sessionStorage;
  const other = persist ? sessionStorage : localStorage;
  storage.setItem(TOKEN_KEY, token);
  storage.setItem(USER_KEY, JSON.stringify(user));
  other.removeItem(TOKEN_KEY);
  other.removeItem(USER_KEY);
}

function loadToken() {
  return localStorage.getItem(TOKEN_KEY) || sessionStorage.getItem(TOKEN_KEY) || null;
}

function loadUser() {
  const raw = localStorage.getItem(USER_KEY) || sessionStorage.getItem(USER_KEY);
  if (!raw) return null;
  try {
    return JSON.parse(raw);
  } catch (_) {
    clear();
    return null;
  }
}

function updateUser(user) {
  const serialized = JSON.stringify(user);
  if (localStorage.getItem(TOKEN_KEY)) localStorage.setItem(USER_KEY, serialized);
  else if (sessionStorage.getItem(TOKEN_KEY)) sessionStorage.setItem(USER_KEY, serialized);
}

function clear() {
  localStorage.removeItem(TOKEN_KEY);
  localStorage.removeItem(USER_KEY);
  sessionStorage.removeItem(TOKEN_KEY);
  sessionStorage.removeItem(USER_KEY);
}

export default { save, loadToken, loadUser, updateUser, clear };
