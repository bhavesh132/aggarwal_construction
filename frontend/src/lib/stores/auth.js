import { writable, get } from 'svelte/store';

const _token = writable(null);
const _user = writable(null);

export const token = { subscribe: _token.subscribe };
export const user = { subscribe: _user.subscribe };

export const authStore = {
  getToken: () => get(_token),
  setToken: (t) => _token.set(t),
  getUser: () => get(_user),
  setUser: (u) => _user.set(u),
  isLoggedIn: () => !!get(_token),
  logout: () => {
    _token.set(null);
    _user.set(null);
  },
  init: (tokenVal, userVal) => {
    _token.set(tokenVal);
    _user.set(userVal);
  }
};
