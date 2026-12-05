// Carrega o Chart.js sob demanda (só na página de comparação).
const CHART_URL = 'https://cdn.jsdelivr.net/npm/chart.js@4.4.1/dist/chart.umd.js';
let promise;

export function loadChart() {
  if (window.Chart) return Promise.resolve(window.Chart);
  if (!promise) {
    promise = new Promise((resolve, reject) => {
      const s = document.createElement('script');
      s.src = CHART_URL;
      s.async = true;
      s.crossOrigin = 'anonymous';
      s.onload = () => (window.Chart ? resolve(window.Chart) : reject(new Error('Chart.js indisponível')));
      s.onerror = () => {
        promise = null;
        s.remove();
        reject(new Error('Não foi possível carregar o Chart.js.'));
      };
      document.head.append(s);
    });
  }
  return promise;
}
