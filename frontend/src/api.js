import { TRANSLATIONS } from './i18n';

const API_BASE = '/api';

async function compressPhoto(file) {
  const { compressImage } = await import('./utils/imageCompression');
  return compressImage(file);
}

function getPhotoAction(path, options) {
  const method = (options.method || 'GET').toUpperCase();
  if (path.includes('/photo')) return method === 'DELETE' ? 'remove' : 'upload';

  if (
    path.startsWith('/employees/with-account') &&
    typeof FormData !== 'undefined' &&
    options.body instanceof FormData &&
    options.body.has('photo')
  ) {
    return 'account-photo';
  }

  return null;
}

function getPhotoErrorMessage(action, message = '', status) {
  const lang = localStorage.getItem('redrec-lang') === 'en' ? 'en' : 'ar';
  const t = TRANSLATIONS[lang];
  const normalizedMessage = message.toLowerCase();

  if (
    status === 413 ||
    normalizedMessage.includes('file too large') ||
    normalizedMessage.includes('payload too large')
  ) {
    return t.photoTooLarge;
  }
  if (
    normalizedMessage.includes('only png') ||
    normalizedMessage.includes('image type') ||
    normalizedMessage.includes('image format')
  ) {
    return t.photoInvalidType;
  }
  if (action === 'account-photo') {
    if (
      normalizedMessage.includes('cloudinary') ||
      normalizedMessage.includes('no file uploaded') ||
      normalizedMessage.includes('image upload')
    ) {
      return t.photoUploadFailed;
    }
    return null;
  }
  return action === 'remove' ? t.photoRemoveFailed : t.photoUploadFailed;
}

async function request(path, options = {}) {
  const photoAction = getPhotoAction(path, options);
  let response;
  try {
    response = await fetch(`${API_BASE}${path}`, {
      ...options,
      credentials: 'include',
      headers: options.headers
    });
  } catch (fetchError) {
    if (photoAction && photoAction !== 'account-photo') {
      throw new Error(getPhotoErrorMessage(photoAction));
    }
    throw fetchError;
  }
  if (!response.ok) {
    if (
      response.status === 401 &&
      path !== '/auth/login' &&
      path !== '/auth/logout'
    ) {
      window.dispatchEvent(new Event('redrec:auth-expired'));
    }
    let message = `Request failed (${response.status})`;
    try {
      const body = await response.json();
      if (body.message) message = Array.isArray(body.message) ? body.message.join(', ') : body.message;
    } catch {
      // Keep the HTTP status message when the server response is not JSON.
    }
    const localizedPhotoError = photoAction
      ? getPhotoErrorMessage(photoAction, message, response.status)
      : null;
    const error = new Error(localizedPhotoError || message);
    error.status = response.status;
    throw error;
  }
  if (response.status === 204) return null;
  return response.json();
}

function jsonOptions(method, body) {
  return {
    method,
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body)
  };
}

function chooseImage() {
  return new Promise((resolve) => {
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = 'image/png,image/jpeg,image/webp,image/svg+xml';
    input.addEventListener(
      'change',
      () => {
        const file = input.files?.[0] || null;
        input.remove();
        resolve(file);
      },
      { once: true }
    );
    input.addEventListener(
      'cancel',
      () => {
        input.remove();
        resolve(null);
      },
      { once: true }
    );
    document.body.appendChild(input);
    input.click();
  });
}

async function uploadPhoto(entity, recordId) {
  const selectedFile = await chooseImage();
  if (!selectedFile) return null;
  const file = await compressPhoto(selectedFile);
  const formData = new FormData();
  formData.append('file', file);
  const result = await request(`/uploads/${entity}/${recordId}/photo`, {
    method: 'POST',
    body: formData
  });
  return result.url;
}

async function uploadPendingPhoto(entity, file) {
  const compressedFile = await compressPhoto(file);
  const formData = new FormData();
  formData.append('file', compressedFile);
  const result = await request(`/uploads/${entity}/photo`, {
    method: 'POST',
    body: formData
  });
  return result.url;
}

async function exportBackup() {
  const response = await fetch(`${API_BASE}/backup/export`, {
    credentials: 'include'
  });
  if (!response.ok) {
    if (response.status === 401) {
      window.dispatchEvent(new Event('redrec:auth-expired'));
    }
    throw new Error(`Backup export failed (${response.status})`);
  }
  const blob = await response.blob();
  const disposition = response.headers.get('Content-Disposition') || '';
  const filename = disposition.match(/filename="([^"]+)"/)?.[1] || 'redrec-backup.json';
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  return { canceled: false };
}

async function exportPdf({ html, defaultFilename }) {
  const { default: html2pdf } = await import('html2pdf.js');
  const frame = document.createElement('iframe');
  frame.setAttribute('aria-hidden', 'true');
  frame.tabIndex = -1;
  Object.assign(frame.style, {
    position: 'fixed',
    left: '-10000px',
    top: '0',
    width: '210mm',
    height: '297mm',
    border: '0'
  });
  document.body.appendChild(frame);

  try {
    const frameDocument = frame.contentDocument;
    if (!frameDocument) throw new Error('Unable to prepare the PDF document.');

    frameDocument.open();
    frameDocument.write(html);
    frameDocument.close();
    await frameDocument.fonts.ready;
    await Promise.all(Array.from(frameDocument.images, (image) => image.decode()));
    const statement = frameDocument.getElementById('statement');
    if (!statement) throw new Error('Unable to find the client statement content.');

    const pdfBlob = await html2pdf()
      .set({
        margin: 0,
        image: { type: 'jpeg', quality: 0.98 },
        html2canvas: {
          scale: 2,
          useCORS: true,
          backgroundColor: '#ffffff'
        },
        jsPDF: { unit: 'mm', format: 'a4', orientation: 'portrait' },
        pagebreak: { mode: ['css', 'legacy'] }
      })
      .from(statement)
      .outputPdf('blob');

    const downloadUrl = URL.createObjectURL(pdfBlob);
    const link = document.createElement('a');
    link.href = downloadUrl;
    link.download = defaultFilename || 'redrec-document.pdf';
    document.body.appendChild(link);
    link.click();
    link.remove();
    window.setTimeout(() => URL.revokeObjectURL(downloadUrl), 1000);
  } finally {
    frame.remove();
  }

  return { canceled: false };
}

export const redrecAPI = {
  login: (credentials) => request('/auth/login', jsonOptions('POST', credentials)),
  changeOwnPassword: (currentPassword, newPassword) =>
    request('/auth/password', jsonOptions('PATCH', { currentPassword, newPassword })),
  logout: () => request('/auth/logout', { method: 'POST' }),
  getCurrentUser: () => request('/auth/me'),
  listUsers: () => request('/auth/users'),
  setUserPassword: (id, newPassword) =>
    request(
      `/auth/users/${encodeURIComponent(id)}/password`,
      jsonOptions('PATCH', { newPassword })
    ),
  createEmployeeAccount: (payload, photo, month) => {
    return (async () => {
      const formData = new FormData();
      Object.entries(payload).forEach(([key, value]) => {
        if (value !== undefined && value !== null) formData.append(key, String(value));
      });
      if (photo) formData.append('photo', await compressPhoto(photo));
      const query = month ? `?month=${encodeURIComponent(month)}` : '';
      return request(`/employees/with-account${query}`, {
        method: 'POST',
        body: formData
      });
    })();
  },
  listTargetClients: () => request('/target-clients'),
  createTargetClient: (payload) =>
    request('/target-clients', jsonOptions('POST', payload)),
  approveTargetClient: (id, payload, month) => {
    const query = month ? `?month=${encodeURIComponent(month)}` : '';
    return request(
      `/target-clients/${encodeURIComponent(id)}/approve${query}`,
      jsonOptions('PATCH', payload)
    );
  },
  declineTargetClient: (id) =>
    request(`/target-clients/${encodeURIComponent(id)}/decline`, {
      method: 'PATCH'
    }),
  deleteUser: (id) => request(`/auth/users/${encodeURIComponent(id)}`, { method: 'DELETE' }),
  updateUserRole: (id, role) =>
    request(
      `/auth/users/${encodeURIComponent(id)}/role`,
      jsonOptions('PATCH', { role })
    ),
  updateUserActive: (id, isActive) =>
    request(
      `/auth/users/${encodeURIComponent(id)}/active`,
      jsonOptions('PATCH', { isActive })
    ),
  getSnapshot: (month) =>
    request(`/snapshot${month ? `?month=${encodeURIComponent(month)}` : ''}`),
  saveClient: (payload, month) => {
    const query = month ? `?month=${encodeURIComponent(month)}` : '';
    const method = payload.id ? 'PUT' : 'POST';
    const path = payload.id ? `/clients/${payload.id}${query}` : `/clients${query}`;
    return request(path, jsonOptions(method, payload));
  },
  deleteClient: (id) => request(`/clients/${id}`, { method: 'DELETE' }),
  updateClientProgress: (clientId, month, field, value) =>
    request(
      `/clients/${clientId}/progress`,
      jsonOptions('PATCH', { month, field, value })
    ),
  uploadPhoto,
  uploadPendingPhoto,
  deletePendingPhoto: (entity, url) =>
    request(`/uploads/${entity}/photo`, jsonOptions('DELETE', { url })),
  removePhoto: (entity, id) =>
    request(`/uploads/${entity}/${id}/photo`, { method: 'DELETE' }),
  addPayment: (payload) => request('/payments', jsonOptions('POST', payload)),
  deletePayment: (id) => request(`/payments/${id}`, { method: 'DELETE' }),
  saveEmployee: (payload, month) => {
    const query = month ? `?month=${encodeURIComponent(month)}` : '';
    const method = payload.id ? 'PUT' : 'POST';
    const path = payload.id ? `/employees/${payload.id}${query}` : `/employees${query}`;
    return request(path, jsonOptions(method, payload));
  },
  updateOwnEmployeePhone: (phone) =>
    request('/employees/me/phone', jsonOptions('PATCH', { phone })),
  deleteEmployee: (id) => request(`/employees/${id}`, { method: 'DELETE' }),
  updateSalary: (payload) => request('/salaries', jsonOptions('PUT', payload)),
  getTask: (id) => request(`/tasks/${encodeURIComponent(id)}`),
  saveTask: (payload) => {
    const method = payload.id ? 'PUT' : 'POST';
    const path = payload.id ? `/tasks/${payload.id}` : '/tasks';
    return request(path, jsonOptions(method, payload));
  },
  deleteTask: (id) => request(`/tasks/${id}`, { method: 'DELETE' }),
  saveLongTask: (payload) => {
    const method = payload.id ? 'PUT' : 'POST';
    const path = payload.id ? `/long-tasks/${payload.id}` : '/long-tasks';
    return request(path, jsonOptions(method, payload));
  },
  deleteLongTask: (id) => request(`/long-tasks/${id}`, { method: 'DELETE' }),
  saveRedRecMonthlyTask: (payload) => {
    const method = payload.id ? 'PUT' : 'POST';
    const path = payload.id
      ? `/redrec-monthly-tasks/${payload.id}`
      : '/redrec-monthly-tasks';
    return request(path, jsonOptions(method, payload));
  },
  deleteRedRecMonthlyTask: (id) =>
    request(`/redrec-monthly-tasks/${id}`, { method: 'DELETE' }),
  getPushVapidPublicKey: () => request('/notifications/vapid-public-key'),
  getPushSubscriptions: () => request('/notifications/subscriptions'),
  getTaskNotifications: () => request('/notifications/task-history'),
  markTaskNotificationRead: (taskId, taskType) =>
    request(
      '/notifications/task-history/read',
      jsonOptions('PATCH', { taskId: Number(taskId), taskType })
    ),
  markAllTaskNotificationsRead: () =>
    request(
      '/notifications/task-history/read-all',
      { method: 'PATCH' }
    ),
  registerPushSubscription: (subscription) =>
    request('/notifications/subscriptions', jsonOptions('POST', subscription)),
  removePushSubscription: (endpoint) =>
    request(
      '/notifications/subscriptions',
      jsonOptions('DELETE', { endpoint })
    ),
  testPushNotification: () =>
    request('/notifications/test', { method: 'POST' }),
  createWorkCategory: (payload) =>
    request('/work-categories', jsonOptions('POST', payload)),
  deleteWorkCategory: (id) =>
    request(`/work-categories/${id}`, { method: 'DELETE' }),
  setSetting: (key, value) => request('/settings', jsonOptions('PUT', { key, value })),
  exportBackup,
  exportPdf,
  getBrandAssets: () => request('/app/brand-assets')
};
