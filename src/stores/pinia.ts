import { createPinia, setActivePinia } from 'pinia';

/** One Pinia for the app, also usable outside components (the API client reads the session). */
export const pinia = createPinia();
setActivePinia(pinia);
