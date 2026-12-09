import { api } from './client.js';

export const aiApi = {
  generate: ({ topic, file, count, types, difficulty }) => {
    const form = new FormData();
    form.append('topic', topic || '');
    form.append('count', String(count));
    form.append('types', JSON.stringify(types));
    form.append('difficulty', difficulty);
    if (file) form.append('pdf', file);
    return api.upload('/ai/generate', form);
  },
  regenerate: (payload) => api.post('/ai/regenerate', payload),
  job: (id) => api.get(`/ai/jobs/${id}`),
};
