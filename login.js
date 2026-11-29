(function () {
  var $ = function (s, r) { return (r || document).querySelector(s); };
  var forms = { in: $('#signin'), up: $('#signup') };
  var alertBox = $('#alert');
  var EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

  /* ---------- switch between Sign in and Create account ---------- */
  function go(mode) {
    forms.in.hidden = mode !== 'in';
    forms.up.hidden = mode !== 'up';
    hideAlert();
    document.title = (mode === 'in' ? 'Sign in' : 'Create account') + ' · DupiCheck';
    $(mode === 'in' ? '#title-in' : '#title-up').focus({ preventScroll: true });
  }
  document.querySelectorAll('[data-go]').forEach(function (b) {
    b.addEventListener('click', function () { go(b.dataset.go); });
  });

  /* ---------- show / hide password ---------- */
  document.querySelectorAll('.toggle').forEach(function (t) {
    t.addEventListener('click', function () {
      var input = document.getElementById(t.dataset.target);
      var show = input.type === 'password';
      input.type = show ? 'text' : 'password';
      t.textContent = show ? 'Hide' : 'Show';
      t.setAttribute('aria-pressed', String(show));
    });
  });

  /* ---------- messages ---------- */
  function showAlert(text, kind) {
    alertBox.textContent = text;
    alertBox.className = 'alert show ' + (kind || 'error');
  }
  function hideAlert() { alertBox.className = 'alert'; alertBox.textContent = ''; }

  function setError(input, message) {
    var box = document.getElementById(input.id + '-err');
    input.setAttribute('aria-invalid', message ? 'true' : 'false');
    box.firstElementChild.textContent = message || box.firstElementChild.textContent;
    box.classList.toggle('show', !!message);
  }
  document.querySelectorAll('.input').forEach(function (i) {
    i.addEventListener('input', function () { setError(i, ''); });
    i.addEventListener('change', function () { setError(i, ''); });
  });

  /* ---------- validation ---------- */
  var rules = {
    'in-email':   function (v) { return !v ? 'Enter your email address' : !EMAIL.test(v) ? 'Enter a valid email, like name@company.com' : ''; },
    'in-pass':    function (v) { return !v ? 'Enter your password' : ''; },
    'up-name':    function (v) { return !v ? 'Enter your full name' : ''; },
    'up-company': function (v) { return !v ? 'Enter your company name' : ''; },
    'up-type':    function (v) { return !v ? 'Choose your type of business' : ''; },
    'up-email':   function (v) { return !v ? 'Enter your work email' : !EMAIL.test(v) ? 'Enter a valid email, like name@company.com' : ''; },
    'up-pass':    function (v) { return !v ? 'Create a password' : v.length < 8 ? 'Use at least 8 characters' : ''; }
  };
  function validate(form) {
    var firstBad = null;
    form.querySelectorAll('.input').forEach(function (input) {
      var msg = rules[input.id](input.value.trim ? (input.type === 'password' ? input.value : input.value.trim()) : input.value);
      setError(input, msg);
      if (msg && !firstBad) firstBad = input;
    });
    if (firstBad) firstBad.focus();
    return !firstBad;
  }

  /* ---------- button states ---------- */
  function setState(btn, state, text) {
    btn.dataset.state = state;
    btn.disabled = state !== 'idle';
    btn.setAttribute('aria-busy', String(state === 'loading'));
    btn.querySelector('.label').textContent = text;
  }

  /* ---------- connect Supabase here later ----------
     Replace these two demo functions with supabase.auth.signInWithPassword()
     and supabase.auth.signUp(), saving company + business type in the profile. */
  function wait(ms) { return new Promise(function (r) { setTimeout(r, ms); }); }
  var sb = supabase.createClient(CFG.url, CFG.key);
  function signIn(d) {
    return sb.auth.signInWithPassword({ email: d.email.trim(), password: d.password }).then(function (r) {
      if (r.error) throw r.error;
      return { company: (r.data.user.user_metadata || {}).company || 'Your company' };
    });
  }
  function signUp(d) {
    return sb.auth.signUp({ email: d.email.trim(), password: d.password,
      options: { data: { name: d.name.trim(), company: d.company.trim(), type: d.type } } }).then(function (r) {
      if (r.error) { var e = new Error(r.error.message); e.show = 1; throw e; }
      if (!r.data.session) { var e2 = new Error('Account created. Check your email to confirm it, then sign in.'); e2.show = 1; e2.info = 1; throw e2; }
      return { company: d.company.trim(), type: d.type };
    });
  }

  function handle(kind, e) {
    e.preventDefault();
    var form = forms[kind], btn = $('button[type="submit"]', form);
    var idleText = kind === 'in' ? 'Sign in' : 'Create account';
    hideAlert();
    if (!validate(form)) return;
    var data = {};
    new FormData(form).forEach(function (v, k) { data[k] = v; });
    setState(btn, 'loading', kind === 'in' ? 'Signing in…' : 'Creating account…');
    (kind === 'in' ? signIn(data) : signUp(data)).then(function (res) {
      try {
        sessionStorage.setItem('b2_company', res.company);
        if (res.type) sessionStorage.setItem('b2_business_type', res.type);
      } catch (_) {}
      setState(btn, 'success', 'Success');
      /* The next page (dashboard) will read b2_company and show it in the header. */
      setTimeout(function () { window.location.href = 'app.html'; }, 700);
    }).catch(function (err) {
      setState(btn, 'idle', idleText);
      showAlert(err && err.show ? err.message : (kind === 'in'
        ? 'Email or password is incorrect. Check both and try again.'
        : 'We couldn’t create your account. Check your internet and try again.'), err && err.info ? 'info' : 'error');
    });
  }
  forms.in.addEventListener('submit', function (e) { handle('in', e); });
  forms.up.addEventListener('submit', function (e) { handle('up', e); });

  sb.auth.getSession().then(function (r) { if (r.data.session) location.replace('app.html'); });

  /* ---------- placeholders until connected ---------- */
  document.querySelectorAll('[data-provider]').forEach(function (b) {
    b.addEventListener('click', function () {
      showAlert(b.dataset.provider + ' sign-in will be available soon. Please use your email and password.', 'info');
    });
  });
  $('#forgot').addEventListener('click', function (e) {
    e.preventDefault();
    showAlert('Password reset will be available soon. Contact your company owner for help.', 'info');
  });
})();
