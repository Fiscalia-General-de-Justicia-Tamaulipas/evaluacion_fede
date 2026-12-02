import { ref } from 'vue';

const cache = new Map<string, number>();

/**
 * Lee la duración real de un video cargando solo sus metadatos,
 * para mostrarla en tarjetas sin escribirla a mano en el catálogo.
 */
export function useVideoDuration(src: string) {
  const duration = ref(cache.get(src) ?? 0);
  if (!duration.value && typeof document !== 'undefined') {
    const video = document.createElement('video');
    video.preload = 'metadata';
    video.muted = true;
    video.onloadedmetadata = () => {
      if (Number.isFinite(video.duration)) {
        cache.set(src, video.duration);
        duration.value = video.duration;
      }
      video.removeAttribute('src');
      video.load();
    };
    video.src = src;
  }
  return duration;
}
