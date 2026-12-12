"use strict";
const el = id => document.getElementById(id);
const build = document.body.dataset.build;
const frame = el("game");
const dialog = el("feedback");
let context = "游戏首页";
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
function showFeedback(place, chapter = "") {
  if (dialog.open) return;
  context = place;
  el("context").textContent = "当前位置 · " + context;
  const locations = el("chapter");
  locations.value = Array.from(locations.options).some(option => option.value === chapter) ? chapter : "";
  el("feedback-status").textContent = "";
  // Keep native dialog visible when the game container owns fullscreen.
  (document.fullscreenElement || document.body).append(dialog);
  dialog.showModal();
  dialog.querySelector('input[name="again"]:checked, input[name="again"]').focus();
}
document.querySelectorAll("[data-feedback]").forEach(button => button.onclick = () => {
  if (ready && typeof frame.contentWindow.requestGuardFeedback === "function") frame.contentWindow.requestGuardFeedback();
  else showFeedback(el("session").hidden ? "游戏首页" : "游戏加载");
});
function openLinkedSurvey() {
  if (location.hash === "#survey") showFeedback("游戏首页");
}
window.addEventListener("hashchange", openLinkedSurvey);
openLinkedSurvey();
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
    const place = [msg.chapter, msg.challenge, msg.wave > 0 ? "第 " + msg.wave + " 波" : "", msg.place, msg.tier].filter(Boolean).join(" · ");
    showFeedback(place, msg.place === "八章结局" ? "已通关八章" : (msg.challenge || msg.chapter));
  } else if (msg.type === "home") location.assign("./");
});
dialog.querySelector(".close").onclick = () => dialog.close();
dialog.addEventListener("close",() => {
  if (location.hash === "#survey") history.replaceState(null, "", location.pathname + location.search);
  if (ready) frame.focus();
});
function draft() {
  if (!el("feedback-form").reportValidity()) return null;
  const chapter = el("chapter").value || "还没开始／记不清";
  const answers = [
    "玩到哪里：" + chapter,
    "还想再玩一局：" + new FormData(el("feedback-form")).get("again"),
    "影响选择：" + (el("topic").value || "未填"),
    "具体时刻：" + (el("note").value.trim() || "未填"),
    "打开问卷的位置：" + context,
    "游戏版本：" + build
  ];
  return { title: "宝宝守护计划 · 玩家问卷 · " + chapter, body: answers.join("\n") };
}
el("feedback-form").onsubmit = event => {
  event.preventDefault();
  const entry = draft(); if (!entry) return;
  if (event.submitter?.value === "github") {
    const url = new URL("https://github.com/cherler/xiamimate-home/issues/new");
    url.searchParams.set("title",entry.title); url.searchParams.set("body",entry.body);
    window.open(url.href,"_blank","noopener,noreferrer");
    el("feedback-status").textContent = "在 GitHub 确认创建 Issue 后，回答才会公开。";
  } else {
    location.href = "mailto:cherler2011@gmail.com?subject=" + encodeURIComponent(entry.title) + "&body=" + encodeURIComponent(entry.body);
    el("feedback-status").textContent = "请在邮箱中点发送。如果邮箱没有打开，可复制回答或使用 GitHub。";
  }
};
el("copy").onclick = async () => {
  const entry = draft(); if (!entry) return;
  try { await navigator.clipboard.writeText(entry.title + "\n" + entry.body); el("feedback-status").textContent = "已复制，可粘贴给开发者。"; }
  catch {
    el("feedback-status").textContent = entry.title + "\n" + entry.body;
    const range = document.createRange(); range.selectNodeContents(el("feedback-status"));
    const selection = getSelection(); selection.removeAllRanges(); selection.addRange(range);
  }
};
