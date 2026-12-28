import { supabase } from "./lib/supabase.js";
let channel = null;
const $ = s => document.querySelector(s);
async function leave() {
    const old = channel; channel = null; $("#ready").disabled = true;
    if (old) await supabase.removeChannel(old);
    $("#status").textContent = "퇴장"; $("#members").replaceChildren();
}
$("#leave").addEventListener("click", leave);
$("#join").addEventListener("click", async () => {
    await leave();
    const room = $("#room").value.trim();
    if (!/^[a-zA-Z0-9_-]{1,30}$/.test(room)) { $("#status").textContent = "방 이름을 확인하세요"; return; }
    const c = supabase.channel("arcade:" + room); channel = c;
    c.subscribe(status => { if (channel === c) $("#status").textContent = status; });
});