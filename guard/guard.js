"use strict";
const el = id => document.getElementById(id);
const build = document.body.dataset.build;
const frame = el("game");
const dialog = el("feedback");
let context = "试玩首页";
let ready = false;
let watchdog;
function loading(text, failed = false) {
  el("load-status").textContent = text;
  el("load-title").textContent = failed ? "战场未能打开" : "正在准备战场";
  el("retry").hidden = !failed;
  if (failed) el("progress").hidden = true;
}
function monitor() {
  clearTimeout(watchdog);
  if (!ready) watchdog = setTimeout(() => loading("下载或启动耗时较长。可稍候，或重新载入。", true), 90000);
}
function start() {
  ready = false;
  el("welcome").hidden = true;
  el("session").hidden = false;
  el("loading").hidden = false;
  el("progress").hidden = false;
  el("progress").removeAttribute("value");
  loading("正在连接战场");
  frame.src = "./play/" + build + "/";
  monitor();
}
el("start").addEventListener("click",start);
el("retry").addEventListener("click",start);
const full = el("fullscreen");
if (!document.fullscreenEnabled) full.hidden = true;
full.onclick = async () => {
  try { if (document.fullscreenElement) await document.exitFullscreen(); else await el("session").requestFullscreen(); }
  catch { full.textContent = "全屏不可用"; }
};
document.addEventListener("fullscreenchange",() => { full.textContent = document.fullscreenElement ? "退出全屏" : "全屏"; });
function showFeedback(place) {
  if (dialog.open) return;
  context = place;
  el("context").textContent = context;
  el("feedback-status").textContent = "";
  // Keep native dialog visible when the game container owns fullscreen.
  (document.fullscreenElement || document.body).append(dialog);
  dialog.showModal();
  el("note").focus();
}
document.querySelectorAll("[data-feedback]").forEach(button => button.onclick = () => {
  if (ready && typeof frame.contentWindow.requestGuardFeedback === "function") frame.contentWindow.requestGuardFeedback();
  else showFeedback(el("session").hidden ? "试玩首页" : "游戏加载");
});
window.addEventListener("message", event => {
  if (event.origin !== location.origin || event.source !== frame.contentWindow) return;
  const msg = event.data || {};
  if (msg.type === "ready") {
    ready = true;
    clearTimeout(watchdog);
    el("loading").hidden = true;
    if (!dialog.open) frame.focus();
  } else if (msg.type === "progress" && !ready) {
    monitor();
    el("progress").hidden = false;
    if (msg.total > 0) { el("progress").max = msg.total; el("progress").value = msg.loaded; }
    loading(msg.total > 0 && msg.loaded >= msg.total ? "资源就绪，正在绘制地图" : "下载游戏资源中…");
  } else if (msg.type === "error") {
    clearTimeout(watchdog); loading(msg.message || "请检查网络，并使用支持 WebGL 2 的浏览器。", true);
  } else if (msg.type === "feedback") {
    const place = [msg.chapter, msg.wave > 0 ? "第 " + msg.wave + " 波" : "选关", msg.tier].filter(Boolean).join(" · ");
    showFeedback(place);
  } else if (msg.type === "home") location.assign("./");
});
dialog.querySelector(".close").onclick = () => dialog.close();
dialog.addEventListener("close",() => { if (ready) frame.focus(); });
function draft() {
  const note = el("note").value.trim();
  if (!note) { el("note").setCustomValidity("写一句你的想法就好。"); el("note").reportValidity(); return null; }
  return { title: "宝宝守护计划 · 试玩反馈 · " + context, body: note + "\n\n游戏：宝宝守护计划\n位置：" + context + "\n版本：" + build };
}
el("note").oninput = () => el("note").setCustomValidity("");
el("feedback-form").onsubmit = event => {
  event.preventDefault();
  const entry = draft(); if (!entry) return;
  if (event.submitter?.value === "github") {
    const url = new URL("https://github.com/cherler/xiamimate-home/issues/new");
    url.searchParams.set("title",entry.title); url.searchParams.set("body",entry.body);
    window.open(url.href,"_blank","noopener,noreferrer");
  } else location.href = "mailto:cherler2011@gmail.com?subject=" + encodeURIComponent(entry.title) + "&body=" + encodeURIComponent(entry.body);
};
el("copy").onclick = async () => {
  const entry = draft(); if (!entry) return;
  try { await navigator.clipboard.writeText(entry.title + "\n" + entry.body); el("feedback-status").textContent = "已复制，可粘贴给开发者。"; }
  catch { el("feedback-status").textContent = "可选中并复制上方文字。"; el("note").select(); }
};
