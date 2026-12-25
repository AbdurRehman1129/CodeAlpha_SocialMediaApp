// Login + register page logic.
if (Auth.token) location.replace('index.html');

// Add a show / hide button to every password box.
document.querySelectorAll('input[type="password"]').forEach((input) => {
  const spot = document.createComment('');
  input.replaceWith(spot);            // keep the input's place, then drop the wrapped version in
  spot.replaceWith(passwordToggle(input));
});

const tabLogin = document.getElementById('tabLogin');
const tabRegister = document.getElementById('tabRegister');
const loginForm = document.getElementById('loginForm');
const registerForm = document.getElementById('registerForm');

function showTab(which) {
  const isLogin = which === 'login';
  loginForm.hidden = !isLogin;
  registerForm.hidden = isLogin;
  tabLogin.classList.toggle('active', isLogin);
  tabRegister.classList.toggle('active', !isLogin);
  tabLogin.setAttribute('aria-selected', String(isLogin));
  tabRegister.setAttribute('aria-selected', String(!isLogin));
}
tabLogin.addEventListener('click', () => showTab('login'));
tabRegister.addEventListener('click', () => showTab('register'));
if (location.hash === '#register') showTab('register');

function wire(form, errorId, path) {
  const errorEl = document.getElementById(errorId);
  const button = form.querySelector('button[type="submit"]');
  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    errorEl.textContent = '';
    const body = Object.fromEntries(new FormData(form).entries());
    button.disabled = true;
    const label = button.textContent;
    button.textContent = 'Please wait…';
    try {
      const data = await api(path, { method: 'POST', body });
      Auth.save(data.token, data.user);
      location.href = 'index.html';
    } catch (err) {
      errorEl.textContent = err.message;
      button.disabled = false;
      button.textContent = label;
    }
  });
}
wire(loginForm, 'loginError', '/auth/login');
wire(registerForm, 'registerError', '/auth/register');

if (new URLSearchParams(location.search).has('deleted')) toast('Your account has been deleted', 'success');
