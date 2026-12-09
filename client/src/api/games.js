import { api } from './client.js';

const toQuery = (params = {}) => {
  const search = new URLSearchParams();
  Object.entries(params).forEach(([key, value]) => {
    if (value !== undefined && value !== null && value !== '') {
      search.set(key, String(value));
    }
  });
  const query = search.toString();
  return query ? `?${query}` : '';
};

export const gamesApi = {
  create: (payload) => api.post('/games', payload),
  info: (pin) => api.get(`/games/${pin}/info`),
  join: (pin, payload) => api.post(`/games/${pin}/join`, payload),
  hostState: (pin) => api.get(`/games/${pin}/host`),
  list: (params) => api.get(`/games${toQuery(params)}`),
};
