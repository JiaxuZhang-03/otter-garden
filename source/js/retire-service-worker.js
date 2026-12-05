'use strict';

// Remove Service Workers and caches left by an earlier version of this site.
if ('serviceWorker' in navigator) {
  window.addEventListener('load', async () => {
    try {
      const registrations = await navigator.serviceWorker.getRegistrations();
      await Promise.all(
        registrations
          .filter(registration => registration.scope === window.location.origin + '/')
          .map(registration => registration.unregister())
      );

      if ('caches' in window) {
        const keys = await caches.keys();
        await Promise.all(keys.filter(key => !key.startsWith('otter-games-')).map(key => caches.delete(key)));
      }
    } catch (error) {
      console.warn('Unable to retire the legacy site cache.', error);
    }
  });
}
