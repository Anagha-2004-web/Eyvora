import api from './client';

export const fetchEyviConfig = () => api.get('/api/assistant/config');

export const sendEyviMessage = (payload) => api.post('/api/assistant/chat', payload);
