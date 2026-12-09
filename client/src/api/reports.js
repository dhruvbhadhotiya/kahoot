import { api } from './client.js';
import { readAuth } from './storage.js';

const BASE_URL = (import.meta.env.VITE_API_URL || '').replace(/\/+$/, '');

export const reportsApi = {
  get: (gameId) => api.get(`/games/${gameId}/report`),

  downloadCsv: async (gameId, pin) => {
    const token = readAuth()?.token;
    const response = await fetch(`${BASE_URL}/api/v1/games/${gameId}/report.csv`, {
      headers: token ? { Authorization: `Bearer ${token}` } : {},
    });

    if (!response.ok) {
      let message = 'Could not download the CSV.';
      try {
        const payload = await response.json();
        message = payload?.error?.message || message;
      } catch {
        // non-JSON error
      }
      throw new Error(message);
    }

    const blob = await response.blob();
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement('a');
    anchor.href = url;
    anchor.download = `quizblitz-${pin || gameId}.csv`;
    document.body.appendChild(anchor);
    anchor.click();
    anchor.remove();
    URL.revokeObjectURL(url);
  },
};
