let token = "";
const log = document.getElementById("log");
const add = (t, c) => { const d = document.createElement("div"); d.className = c; d.textContent = t; log.prepend(d); };
async function send(message) {
  add(message, "me");
  const r = await fetch("/api/chat", { method: "POST", headers: { "content-type": "application/json", authorization: "Bearer " + token }, body: JSON.stringify({ message }) });
  const j = await r.json();
  const reply = j.reply ?? j.error;
  add(reply, j.outcome === "emergency" ? "alert" : "bot");
  speechSynthesis.speak(new SpeechSynthesisUtterance(reply));
}
start.onclick = async () => {
  const passcode = prompt("Demo passcode"); if (!passcode) return;
  const r = await fetch("/api/token", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ passcode }) });
  if (!r.ok) return add("Wrong passcode", "alert");
  token = (await r.json()).token; talk.disabled = false; end.disabled = false; add("Connected. Say or type how we can help.", "bot");
};
f.onsubmit = (e) => { e.preventDefault(); if (token && t.value.trim()) { send(t.value.trim()); t.value = ""; } };
const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
if (SR) { const rec = new SR(); rec.lang = "en-GB"; rec.onresult = (e) => send(e.results[0][0].transcript);
  talk.onmousedown = talk.ontouchstart = () => rec.start(); talk.onmouseup = talk.ontouchend = () => rec.stop(); } else talk.hidden = true;

end.onclick = async () => {
  const r = await fetch("/api/end", { method: "POST", headers: { authorization: "Bearer " + token } });
  const j = await r.json(); add(j.logged ? "Call ended. Call record saved." : "Call ended.", "bot");
  end.disabled = true; talk.disabled = true; speechSynthesis.cancel();
};
