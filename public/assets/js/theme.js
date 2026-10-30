function applyTheme(theme) {
  const root = document.documentElement;
  const btnLight = document.getElementById('theme-light-btn');
  const btnDark = document.getElementById('theme-dark-btn');
  const btnAuto = document.getElementById('theme-auto-btn');

  let isDark = false;
  let activeBtn = btnAuto;

  if (theme === 'dark') {
    isDark = true;
    activeBtn = btnDark;
  } else if (theme === 'light') {
    isDark = false;
    activeBtn = btnLight;
  } else {
    // System preference
    isDark = window.matchMedia('(prefers-color-scheme: dark)').matches;
    activeBtn = btnAuto;
  }

  [btnLight, btnDark, btnAuto].forEach(btn => {
    if (btn) {
      btn.classList.toggle('active', btn === activeBtn);
    }
  });

  if (isDark) {
    root.classList.add('dark');
  } else {
    root.classList.remove('dark');
  }
}

function setTheme(theme) {
  localStorage.setItem('cu_portal_theme', theme);
  applyTheme(theme);
}

// Initialize theme based on preference or saved setting
document.addEventListener('DOMContentLoaded', () => {
  const savedTheme = localStorage.getItem('cu_portal_theme') || 'light';
  applyTheme(savedTheme);

  // Listen to OS theme changes if on system
  window.matchMedia('(prefers-color-scheme: dark)').addEventListener('change', () => {
    if (localStorage.getItem('cu_portal_theme') === 'system') {
      applyTheme('system');
    }
  });
});
