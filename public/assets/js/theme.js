    function applyTheme(theme) {
      const root = document.documentElement;
      const btnLight = document.getElementById('theme-light-btn');
      const btnDark = document.getElementById('theme-dark-btn');
      const btnAuto = document.getElementById('theme-auto-btn');

      // Reset button styles
      [btnLight, btnDark, btnAuto].forEach(btn => {
        if (!btn) return;
        btn.classList.remove('bg-light-surface', 'dark:bg-dark-surface', 'text-primary', 'dark:text-white', 'shadow-xs');
        btn.classList.add('text-light-text-secondary', 'dark:text-dark-text-secondary');
      });

      let isDark = false;
      if (theme === 'dark') {
        isDark = true;
        if (btnDark) {
          btnDark.classList.add('bg-dark-surface', 'text-white', 'shadow-xs');
          btnDark.classList.remove('text-light-text-secondary', 'dark:text-dark-text-secondary');
        }
      } else if (theme === 'light') {
        isDark = false;
        if (btnLight) {
          btnLight.classList.add('bg-light-surface', 'text-primary', 'shadow-xs');
          btnLight.classList.remove('text-light-text-secondary', 'dark:text-dark-text-secondary');
        }
      } else {
        // System preference
        isDark = window.matchMedia('(prefers-color-scheme: dark)').matches;
        if (btnAuto) {
          btnAuto.classList.add('bg-light-surface', 'dark:bg-dark-surface', 'text-primary', 'dark:text-white', 'shadow-xs');
          btnAuto.classList.remove('text-light-text-secondary', 'dark:text-dark-text-secondary');
        }
      }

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
  