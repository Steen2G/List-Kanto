import { initializeApp } from "https://www.gstatic.com/firebasejs/11.6.1/firebase-app.js";
import {
  getFirestore,
  collection,
  doc,
  updateDoc,
  onSnapshot,
  query,
  orderBy
} from "https://www.gstatic.com/firebasejs/11.6.1/firebase-firestore.js";
import {
  getAuth,
  signInWithEmailAndPassword,
  signOut,
  onAuthStateChanged
} from "https://www.gstatic.com/firebasejs/11.6.1/firebase-auth.js";

const firebaseConfig = {
  apiKey: "AIzaSyAM_2Y_1iAanChnmBWREa29S8LFIq6ItPA",
  authDomain: "pokemon-generations-30fbf.firebaseapp.com",
  projectId: "pokemon-generations-30fbf",
  storageBucket: "pokemon-generations-30fbf.firebasestorage.app",
  messagingSenderId: "714134953892",
  appId: "1:714134953892:web:d1164a573ff9f589be2b31"
};

const GENERATIONS = {
  kanto: {
    title: "Johto • 100 SEGUNDA GENERACIÓN",
    collection: "gen2_johto",
    background: "assets/background.png"
  }
};

const params = new URLSearchParams(window.location.search);
const activeGenKey = GENERATIONS[params.get("gen")] ? params.get("gen") : "johto";
const activeGen = GENERATIONS[activeGenKey];

const IS_HIDDEN_WHEN_TRUE = true;

const gridEl = document.getElementById("pokedexGrid");
const counterTextEl = document.getElementById("counterText");
const counterPillEl = document.getElementById("counterPill");
const searchFormEl = document.getElementById("searchForm");
const searchInputEl = document.getElementById("searchInput");
const statusMsgEl = document.getElementById("statusMessage");
const bgImageEl = document.getElementById("bgImage");

const btnImportJsonEl = document.getElementById("btnImportJson");
const btnExportJsonEl = document.getElementById("btnExportJson");
const jsonFileInputEl = document.getElementById("jsonFileInput");

const authBadgeEl = document.getElementById("authBadge");
const btnOpenLoginEl = document.getElementById("btnOpenLogin");
const btnLogoutEl = document.getElementById("btnLogout");
const authModalEl = document.getElementById("authModal");
const btnCloseLoginEl = document.getElementById("btnCloseLogin");
const loginFormEl = document.getElementById("loginForm");
const loginEmailEl = document.getElementById("loginEmail");
const loginPasswordEl = document.getElementById("loginPassword");
const loginErrorEl = document.getElementById("loginError");

const app = initializeApp(firebaseConfig);
const db = getFirestore(app);
const auth = getAuth(app);

let currentUser = null;
let pokemonData = [];
let unsubscribeFirestore = null;
const cardRefs = new Map();

function canEditStates() {
  return Boolean(currentUser);
}

function openLoginModal() {
  loginErrorEl.textContent = "";
  loginPasswordEl.value = "";
  authModalEl.hidden = false;
  loginEmailEl.focus();
}

function closeLoginModal() {
  authModalEl.hidden = true;
  loginErrorEl.textContent = "";
}

function syncAuthUI(user) {
  currentUser = user;
  if (user) {
    authBadgeEl.textContent = `Editor: ${user.email}`;
    authBadgeEl.classList.add("is-editor");
    btnOpenLoginEl.hidden = true;
    btnLogoutEl.hidden = false;
  } else {
    authBadgeEl.textContent = "Solo lectura";
    authBadgeEl.classList.remove("is-editor");
    btnOpenLoginEl.hidden = false;
    btnLogoutEl.hidden = true;
  }
}

onAuthStateChanged(auth, (user) => {
  syncAuthUI(user);
});

btnOpenLoginEl.addEventListener("click", openLoginModal);
btnCloseLoginEl.addEventListener("click", closeLoginModal);

authModalEl.addEventListener("click", (e) => {
  if (e.target === authModalEl) closeLoginModal();
});

btnLogoutEl.addEventListener("click", async () => {
  try {
    await signOut(auth);
    setStatus("Sesión cerrada. El tablero está en modo solo lectura.", "normal");
  } catch (err) {
    setStatus(`Error al cerrar sesión: ${err.message}`, "error");
  }
});

loginFormEl.addEventListener("submit", async (e) => {
  e.preventDefault();
  loginErrorEl.textContent = "";
  const email = loginEmailEl.value.trim();
  const password = loginPasswordEl.value;

  try {
    await signInWithEmailAndPassword(auth, email, password);
    closeLoginModal();
    setStatus(`Sesión iniciada como ${email}. Ya puedes modificar estados.`, "success");
  } catch (err) {
    loginErrorEl.textContent = "Correo o contraseña incorrectos.";
  }
});

function isCardHidden(estado) {
  return IS_HIDDEN_WHEN_TRUE ? Boolean(estado) : !Boolean(estado);
}

function setRevealedState(item, revealed) {
  item.estado = IS_HIDDEN_WHEN_TRUE ? !revealed : revealed;
}

function setStatus(message, type = "normal") {
  statusMsgEl.textContent = message;
  statusMsgEl.className = "status-message";
  if (type === "success") statusMsgEl.classList.add("success");
  if (type === "error") statusMsgEl.classList.add("error");
}

function updateCounter(animate = false) {
  const total = pokemonData.length;
  const revealedCount = pokemonData.filter((p) => !isCardHidden(p.estado)).length;
  counterTextEl.textContent = `${revealedCount}/${total} revelados`;

  if (animate) {
    counterPillEl.classList.remove("bump");
    void counterPillEl.offsetWidth;
    counterPillEl.classList.add("bump");
  }
}

function renderCardContent(cardEl, item, animateReveal = false) {
  const hidden = isCardHidden(item.estado);
  const formattedNum = `#${String(item.numero).padStart(3, "0")}`;

  cardEl.classList.toggle("is-hidden", hidden);
  cardEl.classList.toggle("is-revealed", !hidden);

  const numEl = cardEl.querySelector(".pkmn-number");
  const imgEl = cardEl.querySelector(".pkmn-sprite");
  const nameEl = cardEl.querySelector(".pkmn-name");

  numEl.textContent = formattedNum;

  if (hidden) {
    nameEl.textContent = "";
    imgEl.removeAttribute("src");
    imgEl.alt = "";
    delete imgEl.dataset.loadedSrc;
  } else {
    nameEl.textContent = item.nombre;
    imgEl.alt = item.nombre;
    if (item.imagen && imgEl.dataset.loadedSrc !== item.imagen) {
      imgEl.dataset.loadedSrc = item.imagen;
      imgEl.src = item.imagen;
    }
    if (animateReveal) {
      cardEl.classList.remove("just-revealed");
      void cardEl.offsetWidth;
      cardEl.classList.add("just-revealed");
    }
  }
}

async function updatePokemonEstadoInFirestore(item) {
  const docId = item._docId || String(item.numero).padStart(3, "0");
  const docRef = doc(db, activeGen.collection, docId);
  await updateDoc(docRef, { estado: item.estado });
}

function buildGrid() {
  gridEl.innerHTML = "";
  cardRefs.clear();

  pokemonData.forEach((item, index) => {
    const cardEl = document.createElement("article");
    cardEl.className = "pkmn-card";
    cardEl.style.setProperty("--idx", index);
    cardEl.dataset.numero = item.numero;

    const numEl = document.createElement("span");
    numEl.className = "pkmn-number";

    const spriteWrap = document.createElement("div");
    spriteWrap.className = "pkmn-sprite-wrap";

    const imgEl = document.createElement("img");
    imgEl.className = "pkmn-sprite";
    imgEl.loading = "lazy";
    imgEl.decoding = "async";

    spriteWrap.appendChild(imgEl);

    const nameEl = document.createElement("div");
    nameEl.className = "pkmn-name";

    cardEl.append(numEl, spriteWrap, nameEl);

    cardEl.addEventListener("contextmenu", async (e) => {
      e.preventDefault();
      if (!canEditStates()) {
        setStatus("Inicia sesión para cambiar el estado de los recuadros.", "error");
        openLoginModal();
        return;
      }

      const previousEstado = item.estado;
      const nextRevealed = isCardHidden(item.estado);
      setRevealedState(item, nextRevealed);
      renderCardContent(cardEl, item, nextRevealed);
      updateCounter(true);

      try {
        await updatePokemonEstadoInFirestore(item);
        setStatus(
          `#${String(item.numero).padStart(3, "0")} ${item.nombre} ${
            nextRevealed ? "revelado" : "ocultado"
          } en Firestore.`,
          "success"
        );
      } catch (err) {
        console.error(err);
        item.estado = previousEstado;
        renderCardContent(cardEl, item, false);
        updateCounter(false);
        setStatus(`Error al guardar en Firestore: ${err.message}`, "error");
      }
    });

    renderCardContent(cardEl, item, false);
    cardRefs.set(item.numero, cardEl);
    gridEl.appendChild(cardEl);
  });
}

async function handleSearch(e) {
  e.preventDefault();
  if (!canEditStates()) {
    setStatus("Inicia sesión para revelar Pokémon desde el buscador.", "error");
    openLoginModal();
    return;
  }

  const queryText = searchInputEl.value.trim().toLowerCase();
  if (!queryText) {
    setStatus("Escribe el nombre exacto de un Pokémon para buscar.", "error");
    return;
  }

  const match = pokemonData.find(
    (p) => String(p.nombre || "").trim().toLowerCase() === queryText
  );

  if (!match) {
    searchInputEl.classList.remove("shake");
    void searchInputEl.offsetWidth;
    searchInputEl.classList.add("shake");
    setStatus(`No se encontró coincidencia exacta para "${searchInputEl.value.trim()}".`, "error");
    return;
  }

  const previousEstado = match.estado;
  setRevealedState(match, true);
  const cardEl = cardRefs.get(match.numero);
  if (cardEl) {
    renderCardContent(cardEl, match, true);
    cardEl.scrollIntoView({ behavior: "smooth", block: "center" });
  }

  updateCounter(true);
  searchInputEl.value = "";

  try {
    await updatePokemonEstadoInFirestore(match);
    setStatus(`¡Descubierto #${String(match.numero).padStart(3, "0")} ${match.nombre}!`, "success");
  } catch (err) {
    console.error(err);
    match.estado = previousEstado;
    if (cardEl) renderCardContent(cardEl, match, false);
    updateCounter(false);
    setStatus(`Error al guardar en Firestore: ${err.message}`, "error");
  }
}

btnExportJsonEl?.addEventListener("click", () => {
  const cleanExport = pokemonData.map(({ _docId, ...rest }) => rest);
  const blob = new Blob([JSON.stringify(cleanExport, null, 2)], {
    type: "application/json"
  });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = "list_Kanto.json";
  a.click();
  URL.revokeObjectURL(url);
  setStatus("Archivo list_Kanto.json descargado.", "success");
});

btnImportJsonEl?.addEventListener("click", () => {
  if (!canEditStates()) {
    setStatus("Inicia sesión para aplicar un JSON a Firestore.", "error");
    openLoginModal();
    return;
  }
  jsonFileInputEl?.click();
});

jsonFileInputEl?.addEventListener("change", async (e) => {
  const file = e.target.files?.[0];
  if (!file) return;

  try {
    const text = await file.text();
    const parsed = JSON.parse(text);
    if (!Array.isArray(parsed)) {
      throw new Error("El JSON debe ser un arreglo de Pokémon.");
    }

    let updatedCount = 0;
    for (const entry of parsed) {
      if (typeof entry.estado !== "boolean" || !entry.numero) continue;
      const target = pokemonData.find((p) => Number(p.numero) === Number(entry.numero));
      if (target && target.estado !== entry.estado) {
        target.estado = entry.estado;
        await updatePokemonEstadoInFirestore(target);
        updatedCount++;
      }
    }

    setStatus(`JSON procesado: ${updatedCount} Pokémon actualizados en Firestore.`, "success");
  } catch (err) {
    console.error(err);
    setStatus(`Error al cargar JSON: ${err.message}`, "error");
  } finally {
    e.target.value = "";
  }
});

function subscribeToFirestore() {
  if (unsubscribeFirestore) {
    unsubscribeFirestore();
  }

  if (bgImageEl && activeGen.background) {
    bgImageEl.src = activeGen.background;
  }

  setStatus(`Conectando con Firestore (${activeGen.collection})...`);
  const q = query(collection(db, activeGen.collection), orderBy("numero", "asc"));

  unsubscribeFirestore = onSnapshot(
    q,
    (snapshot) => {
      const firstLoad = pokemonData.length === 0;
      pokemonData = snapshot.docs.map((d) => ({
        _docId: d.id,
        ...d.data()
      }));
      buildGrid();
      updateCounter(!firstLoad);
      setStatus(`Sincronizado con ${activeGen.collection} (${pokemonData.length} Pokémon).`, "success");
    },
    (error) => {
      console.error("Error en onSnapshot:", error);
      setStatus(`Error de conexión con Firestore: ${error.message}`, "error");
    }
  );
}

searchFormEl.addEventListener("submit", handleSearch);
subscribeToFirestore();
