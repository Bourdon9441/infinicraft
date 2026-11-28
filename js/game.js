/* ============================================================
   InfiniCraft — logique du jeu
   ============================================================ */

(() => {
  "use strict";

  const STORAGE_KEY = "infinicraft.save.v1";

  const board = document.getElementById("board");
  const list = document.getElementById("element-list");
  const search = document.getElementById("search");
  const counter = document.getElementById("counter");
  const totalEl = document.getElementById("total");
  const hint = document.getElementById("board-hint");
  const toast = document.getElementById("toast");
  const resetBtn = document.getElementById("reset");
  const soundBtn = document.getElementById("sound-toggle");

  /* ---------- État ---------- */

  const state = {
    discovered: [],          // noms affichés, du plus récent au plus ancien
    items: [],               // { id, name, x, y } — x/y en % du plateau
    nextId: 1,
    sound: true
  };

  const emoji = name => EMOJIS[name] || "❓";

  function normalize(name) {
    return name
      .trim()
      .toLowerCase()
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "");
  }

  function recipeKey(a, b) {
    return [normalize(a), normalize(b)].sort().join("|");
  }

  function combine(a, b) {
    return RECIPES[recipeKey(a, b)] || null;
  }

  /* ---------- Persistance ---------- */

  function save() {
    localStorage.setItem(STORAGE_KEY, JSON.stringify({
      discovered: state.discovered,
      items: state.items,
      nextId: state.nextId,
      sound: state.sound
    }));
  }

  function load() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return false;
      const data = JSON.parse(raw);
      if (!Array.isArray(data.discovered) || !Array.isArray(data.items)) return false;
      state.discovered = data.discovered;
      state.items = data.items;
      state.nextId = data.nextId || state.items.length + 1;
      state.sound = data.sound !== false;
      return true;
    } catch {
      return false;
    }
  }

  /* ---------- Sons ---------- */

  let audioCtx = null;

  function playSound(freq, duration) {
    if (!state.sound) return;
    try {
      audioCtx = audioCtx || new (window.AudioContext || window.webkitAudioContext)();
      const osc = audioCtx.createOscillator();
      const gain = audioCtx.createGain();
      osc.type = "sine";
      osc.frequency.value = freq;
      gain.gain.setValueAtTime(0.08, audioCtx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, audioCtx.currentTime + duration);
      osc.connect(gain).connect(audioCtx.destination);
      osc.start();
      osc.stop(audioCtx.currentTime + duration);
    } catch {
      /* le son est optionnel */
    }
  }

  /* ---------- Notifications ---------- */

  let toastTimer = null;

  function showToast(message, type) {
    toast.textContent = message;
    toast.className = "show " + type;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => { toast.className = ""; }, 2200);
  }

  /* ---------- Liste latérale ---------- */

  function renderList() {
    list.innerHTML = "";
    const filter = normalize(search.value || "");
    state.discovered.forEach(name => {
      const li = document.createElement("li");
      li.dataset.name = name;
      const e = document.createElement("span");
      e.className = "emoji";
      e.textContent = emoji(name);
      const label = document.createElement("span");
      label.textContent = name;
      li.append(e, label);
      if (filter && !normalize(name).includes(filter)) li.classList.add("hidden");
      li.addEventListener("pointerdown", e => {
        e.preventDefault();
        const pos = pointerToBoardPercent(e);
        const item = addItem(name, pos.x, pos.y);
        startDrag(item.id, e, li);
      });
      list.appendChild(li);
    });
    counter.textContent = "Découvertes : " + state.discovered.length;
    totalEl.textContent = "/ " + (Object.keys(RECIPES).length + BASE_ELEMENTS.length) + " possibles";
  }

  function markNew(name) {
    const li = list.querySelector(`li[data-name="${CSS.escape(name)}"]`);
    if (li) {
      list.prepend(li);
      li.classList.add("new");
      setTimeout(() => li.classList.remove("new"), 2000);
    }
  }

  /* ---------- Plateau ---------- */

  function pointerToBoardPercent(e) {
    const rect = board.getBoundingClientRect();
    return {
      x: ((e.clientX - rect.left) / rect.width) * 100,
      y: ((e.clientY - rect.top) / rect.height) * 100
    };
  }

  function clampPercent(pos) {
    return {
      x: Math.min(96, Math.max(2, pos.x)),
      y: Math.min(94, Math.max(4, pos.y))
    };
  }

  function addItem(name, x, y) {
    const item = { id: state.nextId++, name, x, y };
    state.items.push(item);
    const el = renderElement(item);
    board.appendChild(el);
    hint.classList.add("gone");
    save();
    return item;
  }

  function removeItem(id) {
    const item = state.items.find(i => i.id === id);
    if (item) state.items = state.items.filter(i => i.id !== id);
    const el = board.querySelector(`[data-id="${id}"]`);
    if (el) el.remove();
    if (state.items.length === 0) hint.classList.remove("gone");
    save();
  }

  function renderElement(item) {
    const el = document.createElement("div");
    el.className = "element";
    el.dataset.id = item.id;
    const e = document.createElement("span");
    e.className = "emoji";
    e.textContent = emoji(item.name);
    const label = document.createElement("span");
    label.textContent = item.name;
    el.append(e, label);
    positionElement(el, item);
    el.addEventListener("pointerdown", e => {
      e.preventDefault();
      startDrag(item.id, e, el);
    });
    el.addEventListener("dblclick", () => removeItem(item.id));
    return el;
  }

  function positionElement(el, item) {
    el.style.left = item.x + "%";
    el.style.top = item.y + "%";
    el.style.transform = "translate(-50%, -50%)";
  }

  function renderBoard() {
    board.querySelectorAll(".element").forEach(el => el.remove());
    state.items.forEach(item => board.appendChild(renderElement(item)));
    hint.classList.toggle("gone", state.items.length > 0);
  }

  /* ---------- Déplacement et fusion ---------- */

  let drag = null;

  function startDrag(id, pointerEvent, source) {
    const item = state.items.find(i => i.id === id);
    if (!item) return;
    const el = board.querySelector(`[data-id="${id}"]`);
    if (!el) return;
    drag = { id, el, moved: false };
    el.classList.add("dragging");
    el.setPointerCapture?.(pointerEvent.pointerId);
    window.addEventListener("pointermove", onDragMove);
    window.addEventListener("pointerup", onDragEnd, { once: true });
    window.addEventListener("pointercancel", onDragEnd, { once: true });
  }

  function onDragMove(e) {
    if (!drag) return;
    drag.moved = true;
    const item = state.items.find(i => i.id === drag.id);
    if (!item) return;
    const pos = clampPercent(pointerToBoardPercent(e));
    item.x = pos.x;
    item.y = pos.y;
    positionElement(drag.el, item);
    const target = findMergeTarget(e, drag.el);
    board.querySelectorAll(".merge-target").forEach(t => t.classList.remove("merge-target"));
    if (target) target.classList.add("merge-target");
  }

  function onDragEnd(e) {
    if (!drag) return;
    const { id, el } = drag;
    drag = null;
    window.removeEventListener("pointermove", onDragMove);
    el.classList.remove("dragging");
    board.querySelectorAll(".merge-target").forEach(t => t.classList.remove("merge-target"));

    const target = findMergeTarget(e, el);
    if (target) {
      const targetId = Number(target.dataset.id);
      if (targetId !== id) {
        merge(id, targetId);
        return;
      }
    }
    save();
  }

  function findMergeTarget(e, draggedEl) {
    const others = [...board.querySelectorAll(".element")].filter(el => el !== draggedEl);
    let closest = null;
    let closestDist = Infinity;
    others.forEach(el => {
      const rect = el.getBoundingClientRect();
      const cx = rect.left + rect.width / 2;
      const cy = rect.top + rect.height / 2;
      const dist = Math.hypot(e.clientX - cx, e.clientY - cy);
      const maxDist = Math.max(rect.width, rect.height) / 2 + 30;
      if (dist < maxDist && dist < closestDist) {
        closest = el;
        closestDist = dist;
      }
    });
    return closest;
  }

  function merge(idA, idB) {
    const a = state.items.find(i => i.id === idA);
    const b = state.items.find(i => i.id === idB);
    if (!a || !b) return;
    const result = combine(a.name, b.name);
    const x = (a.x + b.x) / 2;
    const y = (a.y + b.y) / 2;
    removeItem(idA);
    removeItem(idB);

    if (!result) {
      showToast("❌ Aucune recette pour cette combinaison… essaie autre chose !", "error");
      playSound(160, 0.2);
      return;
    }

    addItem(result, x, y);

    if (!state.discovered.includes(result)) {
      state.discovered.unshift(result);
      renderList();
      markNew(result);
      showToast("✨ Nouvelle découverte : " + emoji(result) + " " + result + " !", "success");
      playSound(660, 0.3);
      setTimeout(() => playSound(880, 0.25), 120);
    } else {
      showToast(emoji(result) + " " + result, "success");
      playSound(520, 0.15);
    }
    save();
  }

  /* ---------- Réinitialisation ---------- */

  resetBtn.addEventListener("click", () => {
    if (!confirm("Effacer toutes tes découvertes et recommencer à zéro ?")) return;
    localStorage.removeItem(STORAGE_KEY);
    state.discovered = BASE_ELEMENTS.map(el => el.name);
    state.items = [];
    state.nextId = 1;
    renderList();
    renderBoard();
    showToast("Nouvelle partie ! Repars des 4 éléments de base.", "success");
  });

  /* ---------- Recherche et son ---------- */

  search.addEventListener("input", () => {
    const filter = normalize(search.value || "");
    list.querySelectorAll("li").forEach(li => {
      li.classList.toggle("hidden", Boolean(filter) && !normalize(li.dataset.name).includes(filter));
    });
  });

  soundBtn.textContent = state.sound ? "🔊" : "🔇";
  soundBtn.addEventListener("click", () => {
    state.sound = !state.sound;
    soundBtn.textContent = state.sound ? "🔊" : "🔇";
    save();
  });

  /* ---------- Démarrage ---------- */

  if (!load()) {
    state.discovered = BASE_ELEMENTS.map(el => el.name);
  }
  renderList();
  renderBoard();
})();
