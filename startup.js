(() => {
  const markup = `
    <section class="ipm-startup" id="ipm-startup" aria-live="polite" aria-label="Inicialização do IPM 2.0">
      <div class="startup-grid"></div><div class="startup-scanline"></div>
      <div class="startup-content">
        <div class="robot-eye" aria-hidden="true">
          <div class="eye-orbit orbit-a"></div><div class="eye-orbit orbit-b"></div>
          <div class="eye-orbit orbit-c"></div><div class="eye-core"><div class="eye-pupil"></div><div class="eye-glint"></div></div>
          <div class="eye-cross eye-cross-x"></div><div class="eye-cross eye-cross-y"></div>
        </div>
        <div class="startup-brand">IPM <span>2.0</span></div>
        <div class="startup-version" id="startup-version">VERSÃO 2.0.219</div>
        <div class="startup-status" id="startup-status">PREPARANDO AMBIENTE</div>
        <div class="startup-progress"><span></span></div>
        <div class="startup-caption" id="startup-caption">IPM 2.0 inicializando módulos...</div>
        <div class="startup-telemetry"><span>SECURE CORE</span><i></i><span>SYNC READY</span></div>
        <div class="startup-welcome" id="startup-welcome" hidden><b>Bem-vindo!</b><strong id="startup-user"></strong><small>Seu ambiente está pronto.</small></div>
      </div>
    </section>`;
  document.body.insertAdjacentHTML("afterbegin", markup);
  const root = document.getElementById("ipm-startup");
  const status = document.getElementById("startup-status");
  const caption = document.getElementById("startup-caption");
  const welcomeBox = document.getElementById("startup-welcome");
  let timer;
  const api = {
    loading(message = "IPM 2.0 inicializando módulos...") {
      clearTimeout(timer);
      root.classList.remove("is-welcome");
      root.classList.add("is-visible");
      welcomeBox.hidden = true;
      status.textContent = "PREPARANDO AMBIENTE";
      caption.textContent = message;
    },
    welcome(name) {
      clearTimeout(timer);
      root.classList.add("is-visible", "is-welcome");
      status.textContent = "ACESSO AUTORIZADO";
      caption.textContent = "Módulos carregados com sucesso";
      document.getElementById("startup-user").textContent = name || "Usuário";
      welcomeBox.hidden = false;
      timer = setTimeout(() => api.hide(), 1650);
    },
    hide() {
      clearTimeout(timer);
      root.classList.remove("is-visible", "is-welcome");
    }
  };
  window.IPM_STARTUP = api;
})();
