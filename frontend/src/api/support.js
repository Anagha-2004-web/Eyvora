import api from './client';

/** Public support metadata (email, WhatsApp, hours, FAQs). */
export const fetchSupportConfig = () => api.get('/api/support/config');

/** Store a Contact Us message. The backend also deduplicates retries. */
export const submitContact = (payload) => api.post('/api/support/contact', payload);

/** Store the multi-step lead form answers. */
export const submitLead = (payload) => api.post('/api/lead', payload);

export const fetchAdminContacts = (params) =>
  api.get('/api/admin/support/contacts', { params });

export const updateAdminContact = (id, payload) =>
  api.patch(`/api/admin/support/contacts/${id}`, payload);

export const fetchAdminLeads = (params) =>
  api.get('/api/admin/support/leads', { params });

export const updateAdminLead = (id, payload) =>
  api.patch(`/api/admin/support/leads/${id}`, payload);
