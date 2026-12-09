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

export const quizzesApi = {
  list: (params) => api.get(`/quizzes${toQuery(params)}`),
  get: (id) => api.get(`/quizzes/${id}`),
  create: (payload) => api.post('/quizzes', payload),
  update: (id, payload) => api.patch(`/quizzes/${id}`, payload),
  remove: (id) => api.delete(`/quizzes/${id}`),
  duplicate: (id) => api.post(`/quizzes/${id}/duplicate`),
  uploadImage: (file) => {
    const form = new FormData();
    form.append('file', file);
    return api.upload('/uploads', form);
  },
};

export const libraryApi = {
  list: (params) => api.get(`/library${toQuery(params)}`),
  subjects: () => api.get('/library/subjects'),
  get: (id) => api.get(`/library/${id}`),
};
