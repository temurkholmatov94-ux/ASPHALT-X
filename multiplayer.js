// ASPHALT-X online rooms: Supabase Realtime Presence + Broadcast.
// Public publishable key is designed for browser use; never put a secret/service-role key here.
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.91.0";

const SUPABASE_URL = "https://uhywjesnwvrzlkgftmxv.supabase.co";
const SUPABASE_PUBLISHABLE_KEY = "sb_publishable_3D6vWV5d1ArIS9NFMbV9Mg_39xgepMz";
const supabase = createClient(SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY);
const $ = (id) => document.getElementById(id);
const createBtn = $("multi-create"), joinBtn = $("multi-join"), leaveBtn = $("multi-leave");
const codeInput = $("multi-room-code"), nameInput = $("multi-name");
const statusEl = $("multi-status"), roomEl = $("multi-room-display"), rosterEl = $("multi-roster");
const playerId = crypto.randomUUID();
let channel = null, roomCode = "", joined = false, lastSent = 0;

function status(message, kind = "") {
  statusEl.textContent = message;
  statusEl.dataset.state = kind;
}
function makeCode() {
  const alphabet = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  const bytes = crypto.getRandomValues(new Uint8Array(8));
  return Array.from(bytes, b => alphabet[b % alphabet.length]).join("");
}
function driverName() {
  return (nameInput.value.trim() || "Racer").slice(0, 18);
}
function renderRoster() {
  if (!channel) {
    rosterEl.innerHTML = '<span class="multi-empty">No room joined yet.</span>';
    return;
  }
  const all = channel.presenceState();
  const drivers = Object.values(all).flat().filter(p => p && p.playerId);
  rosterEl.replaceChildren();
  drivers.forEach((driver, index) => {
    const item = document.createElement("span");
    item.className = "multi-driver" + (driver.playerId === playerId ? " is-you" : "");
    const dot = document.createElement("i");
    const name = document.createElement("b");
    name.textContent = driver.name || "Racer";
    const label = document.createElement("small");
    label.textContent = driver.playerId === playerId ? "YOU" : "ONLINE";
    item.append(dot, name, label);
    rosterEl.append(item);
  });
  if (!drivers.length) rosterEl.textContent = "Waiting for drivers…";
}
async function disconnect(message = "You left the room.") {
  const old = channel;
  channel = null;
  joined = false;
  roomCode = "";
  if (old) {
    try { await old.untrack(); } catch {}
    try { await supabase.removeChannel(old); } catch {}
  }
  roomEl.textContent = "";
  leaveBtn.disabled = true;
  createBtn.disabled = false;
  joinBtn.disabled = false;
  codeInput.disabled = false;
  window.ASPHALT_X_3D?.clearRemote?.();
  renderRoster();
  status(message);
}
async function connectRoom(code) {
  if (joined) await disconnect("Switching rooms…");
  roomCode = code.toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 8);
  if (roomCode.length !== 8) {
    status("Room codes must be 8 characters.", "error");
    return;
  }
  createBtn.disabled = true;
  joinBtn.disabled = true;
  status("Connecting to room…");
  const candidate = supabase.channel("asphaltx-room-" + roomCode, {
    config: { broadcast: { self: false }, presence: { key: playerId } }
  });
  candidate
    .on("presence", { event: "sync" }, renderRoster)
    .on("broadcast", { event: "race-state" }, ({ payload }) => {
      if (channel !== candidate || !joined || !payload || payload.version !== 2 || payload.playerId === playerId) return;
      window.ASPHALT_X_3D?.updateRemote?.(payload);
    });
  candidate.subscribe(async (state, error) => {
    if (state !== "SUBSCRIBED") {
      if (state === "CHANNEL_ERROR" || state === "TIMED_OUT" || error) {
        status("Connection failed. Try again.", "error");
        await supabase.removeChannel(candidate);
        if (channel === candidate) channel = null;
        createBtn.disabled = false;
        joinBtn.disabled = false;
      }
      return;
    }
    const count = Object.values(candidate.presenceState()).flat().length;
    if (count >= 10) {
      status("This room is full (maximum 10 drivers).", "error");
      await supabase.removeChannel(candidate);
      channel = null;
      createBtn.disabled = false;
      joinBtn.disabled = false;
      return;
    }
    channel = candidate;
    joined = true;
    await candidate.track({ playerId, name: driverName(), joinedAt: new Date().toISOString() });
    roomEl.textContent = "ROOM: " + roomCode;
    codeInput.value = roomCode;
    codeInput.disabled = true;
    leaveBtn.disabled = false;
    createBtn.disabled = true;
    joinBtn.disabled = true;
    status("CONNECTED · SHARE THE ROOM CODE", "success");
    renderRoster();
  });
}
createBtn.addEventListener("click", () => connectRoom(makeCode()));
joinBtn.addEventListener("click", () => connectRoom(codeInput.value));
leaveBtn.addEventListener("click", () => disconnect());
codeInput.addEventListener("keydown", e => { if (e.key === "Enter") connectRoom(codeInput.value); });
nameInput.addEventListener("change", async () => {
  if (channel && joined) {
    await channel.track({ playerId, name: driverName(), joinedAt: new Date().toISOString() });
    renderRoster();
  }
});
window.asphaltXMultiplayer = {
  sendState(state) {
    if (!channel || !joined) return;
    const now = performance.now();
    if (now - lastSent < 90) return;
    lastSent = now;
    channel.send({
      type: "broadcast",
      event: "race-state",
      payload: { ...state, playerId, name: driverName(), sentAt: Date.now() }
    }).catch(error => console.warn("Race-state broadcast failed", error));
  }
};
window.addEventListener("pagehide", () => { if (channel) supabase.removeChannel(channel); });
