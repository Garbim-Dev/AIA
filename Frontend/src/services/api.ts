import axios from 'axios';

const envApiUrl = import.meta.env.VITE_API_URL?.trim();

export const API_BASE_URL = envApiUrl
  ? envApiUrl.replace(/\/+$/, '')
  : '/api';

export const api = axios.create({
  baseURL: API_BASE_URL,
  timeout: 180000, // 3 minutos para pipelines multiagente e leitura de PDFs grandes
});

api.interceptors.request.use((config) => {
  const token = localStorage.getItem('aia_token');
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

api.interceptors.response.use(
  (response) => response,
  (error) => {
    const isLoginRequest = error?.config?.url?.includes('/auth/login');
    if (error?.response?.status === 401 && !isLoginRequest) {
      localStorage.removeItem('aia_token');
      localStorage.removeItem('aia_user');
      if (window.location.pathname !== '/login') {
        window.location.href = '/login';
      }
    }
    return Promise.reject(error);
  },
);

export async function downloadFileFromApi(
  url: string,
  fallbackFilename: string,
): Promise<void> {
  const response = await api.get(url, { responseType: 'blob' });
  const disposition = response.headers['content-disposition'] as
    | string
    | undefined;

  let filename = fallbackFilename;
  if (disposition) {
    const utf8Match = disposition.match(/filename\*=UTF-8''([^;]+)/i);
    const asciiMatch = disposition.match(/filename="?([^";]+)"?/i);
    if (utf8Match?.[1]) {
      filename = decodeURIComponent(utf8Match[1]);
    } else if (asciiMatch?.[1]) {
      filename = asciiMatch[1];
    }
  }

  const blobUrl = window.URL.createObjectURL(new Blob([response.data]));
  const link = document.createElement('a');
  link.href = blobUrl;
  link.setAttribute('download', filename);
  document.body.appendChild(link);
  link.click();
  link.remove();
  window.URL.revokeObjectURL(blobUrl);
}