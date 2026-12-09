// Favoris : enregistrés sur l'appareil (localStorage), jamais envoyés nulle part.
import { local } from './common.js';

const read = () => new Set(local.get('fav', []));
export const favs = {
  has: (id) => read().has(id),
  all: () => read(),
  toggle(id) {
    const s = read();
    if (s.has(id)) s.delete(id); else s.add(id);
    local.set('fav', [...s]);
    return s.has(id);
  },
};
