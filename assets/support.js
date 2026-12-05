/* Static QR display only. The website neither starts nor confirms a payment. */
(() => {
  const entries = [...document.querySelectorAll('[data-support-open]')];
  if (!entries.length || typeof HTMLDialogElement === 'undefined' || !HTMLDialogElement.prototype.showModal) return;

  const files = {
    wechat: new URL('./support/wechat.png', document.currentScript.src).href,
    alipay: new URL('./support/alipay.jpg', document.currentScript.src).href,
  };
  let dialog;
  let opener;

  function createDialog() {
    dialog = document.createElement('dialog');
    dialog.id = 'support-dialog';
    dialog.className = 'support-dialog';
    dialog.setAttribute('aria-labelledby', 'support-title');
    dialog.setAttribute('aria-describedby', 'support-intro');
    dialog.innerHTML = `
      <button type="button" class="support-close" aria-label="关闭赞赏窗口" autofocus>×</button>
      <header class="support-heading">
        <span class="support-cup" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="M4 9h12v7a4 4 0 0 1-4 4H8a4 4 0 0 1-4-4Z"/><path d="M16 10h2a3 3 0 0 1 0 6h-2M3 22h15M8 3v3M12 2v4"/></svg></span>
        <div><h2 id="support-title">请我喝杯咖啡</h2><p>Buy me a coffee</p></div>
      </header>
      <p id="support-intro" class="support-intro">如果这些作品帮到了你，欢迎随意支持一下。</p>
      <div class="support-tabs" role="tablist" aria-label="支持方式">
        <button type="button" class="support-tab" role="tab" id="support-tab-wechat" aria-controls="support-panel-wechat" aria-selected="true" tabindex="0">微信赞赏</button>
        <button type="button" class="support-tab" role="tab" id="support-tab-alipay" aria-controls="support-panel-alipay" aria-selected="false" tabindex="-1">支付宝</button>
      </div>
      <section id="support-panel-wechat" class="support-panel" role="tabpanel" aria-labelledby="support-tab-wechat">
        <div class="support-code support-code--wechat"><img src="${files.wechat}" width="1344" height="1344" alt="JayHai 的微信赞赏码"></div>
        <p class="support-scan">打开微信扫一扫</p>
        <div class="support-actions"><a class="support-save" href="${files.wechat}" download="JayHai-微信赞赏码.png">保存微信原图</a><a class="support-original" href="${files.wechat}" target="_blank" rel="noopener noreferrer" aria-label="查看微信赞赏码完整图片（新窗口）">查看完整图片</a></div>
      </section>
      <section id="support-panel-alipay" class="support-panel" role="tabpanel" aria-labelledby="support-tab-alipay" hidden>
        <div class="support-code support-code--alipay"><img src="${files.alipay}" width="1182" height="1772" alt="支付宝收款二维码"></div>
        <p class="support-scan">打开支付宝扫一扫</p>
        <div class="support-actions"><a class="support-save" href="${files.alipay}" download="JayHai-支付宝收钱码.jpg">保存支付宝原图</a><a class="support-original" href="${files.alipay}" target="_blank" rel="noopener noreferrer" aria-label="查看支付宝收款码完整图片（新窗口）">查看完整图片</a></div>
      </section>
      <p class="support-note">自愿支持，金额随意。</p>`;
    document.body.append(dialog);

    const tabs = [...dialog.querySelectorAll('[role="tab"]')];
    function selectTab(tab, focus = false) {
      for (const entry of tabs) {
        const selected = entry === tab;
        entry.setAttribute('aria-selected', String(selected));
        entry.tabIndex = selected ? 0 : -1;
        dialog.querySelector(`#${entry.getAttribute('aria-controls')}`).hidden = !selected;
      }
      if (focus) tab.focus();
    }
    for (const tab of tabs) {
      tab.addEventListener('click', () => selectTab(tab));
      tab.addEventListener('keydown', (event) => {
        const key = event.key;
        if (!['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(key)) return;
        event.preventDefault();
        const index = tabs.indexOf(tab);
        const next = key === 'Home' ? 0 : key === 'End' ? tabs.length - 1 :
          (index + (key === 'ArrowRight' ? 1 : -1) + tabs.length) % tabs.length;
        selectTab(tabs[next], true);
      });
    }
    dialog.querySelector('.support-close').addEventListener('click', () => dialog.close());
    dialog.addEventListener('click', (event) => {
      if (event.target !== dialog) return;
      const box = dialog.getBoundingClientRect();
      if (event.clientX < box.left || event.clientX > box.right || event.clientY < box.top || event.clientY > box.bottom) dialog.close();
    });
    dialog.addEventListener('close', () => {
      document.documentElement.classList.remove('support-is-open');
      opener?.focus({ preventScroll: true });
    });
  }

  for (const entry of entries) {
    entry.setAttribute('aria-haspopup', 'dialog');
    entry.addEventListener('click', (event) => {
      if (event.button !== 0 || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
      event.preventDefault();
      if (!dialog) createDialog();
      opener = entry;
      dialog.showModal();
      document.documentElement.classList.add('support-is-open');
    });
  }
})();
