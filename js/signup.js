(function() {
      'use strict';

      const form = document.getElementById('signupForm');
      const nameInput = document.getElementById('name');
      const emailInput = document.getElementById('email');
      const passwordInput = document.getElementById('password');
      const confirmInput = document.getElementById('confirmPassword');
      const errorDiv = document.getElementById('errorMessage');
      const submitBtn = document.getElementById('signupBtn');

      // ── Helper: show error ──
      function setError(msg) {
        if (!msg) {
          errorDiv.classList.remove('show');
          errorDiv.textContent = '';
          return;
        }
        errorDiv.textContent = msg;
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

      async function handleSignup(name, email, password) {

        try{

          const response = await fetch(SIGNUP_ENDPOINT, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ username: name, email, password })
          });

          if (!response.ok) {
              const errText = await response.text();
              throw new Error(`${response.status}: ${errText}`);
          }

          const signed_up = await response.json();

          console.log('Signup successful:', signed_up);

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
        submitBtn.textContent = 'Signing Up...';

        // 1. Gather values
        const name = nameInput.value.trim();
        const email = emailInput.value.trim().toLowerCase();
        const password = passwordInput.value;
        const confirm = confirmInput.value;

        // 2. Validation
        if (!name || !email || !password || !confirm) {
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

        if (password !== confirm) {
          setError('Passwords do not match.');
          submitBtn.disabled = false;
          submitBtn.textContent = prev_btn;
          return;
        }

        handleSignup(name, email, password);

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


// SIGNUP_ENDPOINT = "https://important-uncouth-blazer.ngrok-free.dev/signup";
// SIGNUP_ENDPOINT = "http://127.0.0.1:8000/signup";

