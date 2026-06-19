        // CENTRALIZED FILE FOR INTERACTIONS WITH BACKEND API (using Axios for convenience, but you can use fetch or any other library)


// const BASE_URL = 'http://localhost:8000'; // Change this to your backend URL
const BASE_URL = 'https://important-uncouth-blazer.ngrok-free.dev'; // Change this to your backend URL

const api = axios.create({
  baseURL: BASE_URL,
  withCredentials: true, // 🔥 CRITICAL: This tells Axios to SEND the HttpOnly cookie
});

// --- AUTOMATE ACCESS TOKEN ---
api.interceptors.request.use(
  (config) => {
    // Get the access token from localStorage (or memory)
    const token = localStorage.getItem('access_token');
    if (token) {
      config.headers.Authorization = `Bearer ${token}`;
    }
    return config;
  },
  (error) => Promise.reject(error)
);

// --- AUTOMATE REFRESH (optional but recommended, connects to your X-New-Access-Token header) ---
api.interceptors.response.use(
  (response) => {
    const newToken = response.headers['x-new-access-token'];
    if (newToken) {
      localStorage.setItem('access_token', newToken);
    }
    console.log('Response received:', response);
    return response;
  },
  async (error) => {
    const originalRequest = error.config;

    // ✅ Only handle 401, if not a retry, and NOT the refresh endpoint itself
    if (
      error.response?.status === 401 &&
      !originalRequest._retry &&
      !originalRequest.url?.includes('/refresh')   // ← skip if already refreshing
    ) {
      originalRequest._retry = true;
      try {
        const refreshResponse = await api.post('/refresh');
        const newAccessToken = refreshResponse.data.access_token;
        if (newAccessToken) {
          localStorage.setItem('access_token', newAccessToken);
          originalRequest.headers.Authorization = `Bearer ${newAccessToken}`;
          return api(originalRequest);
        } else {
          throw new Error('No access token in refresh response');
        }
      } catch (refreshError) {
        // Refresh failed – clear token and redirect to login
        localStorage.removeItem('access_token');
        // window.location.href = 'login.html';
        console.log('Refresh failed, redirecting to login:', refreshError);
        return Promise.reject(refreshError);
      }
    }
    return Promise.reject(error);
  }
);


window.api = api; // Make it globally accessible 

// export default api;