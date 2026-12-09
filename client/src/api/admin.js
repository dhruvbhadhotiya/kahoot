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

export const adminApi = {
  metrics: () => api.get('/admin/metrics'),
  users: (params) => api.get(`/admin/users${toQuery(params)}`),
  updateUser: (id, payload) => api.patch(`/admin/users/${id}`, payload),
  quizzes: (params) => api.get(`/admin/quizzes${toQuery(params)}`),
  moderateQuiz: (id, visibility) =>
    api.patch(`/admin/quizzes/${id}`, { visibility }),
  deleteQuiz: (id) => api.delete(`/admin/quizzes/${id}`),
};
