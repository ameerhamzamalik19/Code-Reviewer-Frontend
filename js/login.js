(function() {
      'use strict';

      const form = document.getElementById('loginForm');
      const nameInput = document.getElementById('name');
      const passwordInput = document.getElementById('password');
      const errorDiv = document.getElementById('errorMessage');
      const submitBtn = document.getElementById('loginBtn');

      // ── Helper: show error ──
      function setError(msg) {
        if (!msg) {
          errorDiv.classList.remove('show');
          errorDiv.textContent = '';
          return;
        }
        errorDiv.innerHTML = msg;
        errorDiv.classList.add('show');
      }

      // ── Helper: get users from localStorage ──
      function getUsers() {
        try {
          const data = localStorage.getItem('chatAppUsers');
          return data ? JSON.parse(data) : [];
        } catch (_) {
          return [];
        }
      }

      // ── Helper: save users ──
      function saveUsers(users) {
        localStorage.setItem('chatAppUsers', JSON.stringify(users));
      }

      // ── Helper: start session ──
      function startSession(name, email) {
        localStorage.setItem('sessionUser', JSON.stringify({ name, email }));
      }

      function escapeHtml(text) {
            if (!text) return '';
            const d = document.createElement('div');
            d.textContent = text;
            return d.innerHTML;
      }

      async function handleLogin(name, password) {

        try{

          const response = await fetch(LOGIN_ENDPOINT, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ username: name, password })
          });

          if (!response.ok) {
              const errText = await response.text();
              throw new Error(`${errText}`);
          }

          const logged_in = await response.json();

          console.log('Login successful:', logged_in);

          window.localStorage.setItem('access_token', logged_in.access_token);
          window.localStorage.setItem('refresh_token', logged_in.refresh_token);

          window.location.href = 'index.html';

        }catch(err){
          const errMsg = `<strong>Error:</strong><br>❌ ${escapeHtml(err.message || 'Request failed.')}`;
          setError(errMsg);
          submitBtn.disabled = false;
          submitBtn.textContent = 'Sign Up';
          return;
        }
      }

      // ── Form submission ──
      form.addEventListener('submit', (e) => {
        e.preventDefault();
        setError(null);
        submitBtn.disabled = true;
        const prev_btn = submitBtn.textContent;
        submitBtn.textContent = 'Logging in...';

        // 1. Gather values
        const name = nameInput.value.trim();
        const password = passwordInput.value;

        // 2. Validation
        if (!name || !password) {
          setError('All fields are required.');
          submitBtn.disabled = false;
          submitBtn.textContent = prev_btn;
          
          return;
        }

        if (!/^[A-Za-z0-9_]+$/.test(name)) {
          setError('Username can only contain letters, numbers, and underscores.');
          submitBtn.disabled = false;
          submitBtn.textContent = prev_btn;

          return;
        }

        if (password.length < 6 || password.length > 65) {
          setError('Password must be between 6 and 65 characters.');
          submitBtn.disabled = false;
          submitBtn.textContent = prev_btn;

          return;
        }

        handleLogin(name, password);

      });

      // ── Enable button if form is valid (basic) ──
      // We just handle it on submit.
      // Re-enable button if submission fails.
      form.addEventListener('input', () => {
        if (errorDiv.classList.contains('show')) {
          setError(null);
        }
      });

    })();


// LOGIN_ENDPOINT = "https://important-uncouth-blazer.ngrok-free.dev/login";
// LOGIN_ENDPOINT = "http://127.0.0.1:8000/login";

