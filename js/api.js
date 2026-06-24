        // CENTRALIZED FILE FOR INTERACTIONS WITH BACKEND API (using Axios for convenience, but you can use fetch or any other library)


const BASE_URL = 'http://localhost:8000'; // Change this to your backend URL
// const BASE_URL = 'https://important-uncouth-blazer.ngrok-free.dev'; // Change this to your backend URL

const api = axios.create({
  baseURL: BASE_URL,
  // withCredentials: true, // 🔥 CRITICAL: This tells Axios to SEND the HttpOnly cookie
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
    // If you want to use a header for new token, you can – but we'll rely on response body
    return response;
  },
  async (error) => {
    const originalRequest = error.config;

    if (
      error.response?.status === 401 &&
      !originalRequest._retry &&
      !originalRequest.url?.includes('/refresh')
    ) {
      originalRequest._retry = true;

      const refreshToken = localStorage.getItem('refresh_token');
      if (!refreshToken) {
        // No refresh token → redirect to login
        localStorage.removeItem('access_token');
        localStorage.removeItem('refresh_token');
        window.location.href = 'login.html';
        return Promise.reject(error);
      }

      try {
        const refreshResponse = await api.post('/refresh', {
          refresh_token: refreshToken
        });

        const newAccessToken = refreshResponse.data.access_token;
        const newRefreshToken = refreshResponse.data.refresh_token; // new one

        if (newAccessToken && newRefreshToken) {
          localStorage.setItem('access_token', newAccessToken);
          localStorage.setItem('refresh_token', newRefreshToken);
          originalRequest.headers.Authorization = `Bearer ${newAccessToken}`;
          return api(originalRequest);
        } else {
          throw new Error('Missing tokens in refresh response');
        }
      } catch (refreshError) {
        // Refresh failed – clear tokens and redirect
        localStorage.removeItem('access_token');
        localStorage.removeItem('refresh_token');
        window.location.href = 'login.html';
        return Promise.reject(refreshError);
      }
    }

    if (!error.response) {
      // FastAPI not running, network failure, CORS issue, etc.
      error.userMessage = "🔴 Server is down. Please try again later.";
    } else {
      error.userMessage =
        error.response.data?.detail ||
        `Request failed (${error.response.status})`;
    }

    return Promise.reject(error);
  }
);



window.api = api; // Make it globally accessible 

// export default api;