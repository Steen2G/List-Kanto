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

// Reemplaza con los datos de tu app Web en Project settings -> Your apps
const firebaseConfig = {
  apiKey: "TU_API_KEY",
  authDomain: "TU_PROYECTO.firebaseapp.com",
  projectId: "TU_PROYECTO",
  storageBucket: "TU_PROYECTO.firebasestorage.app",
  messagingSenderId: "TU_SENDER_ID",
  appId: "TU_APP_ID"
};

// Configuración modular por generación (puedes añadir johto, hoenn, etc. en el futuro)
const GENERATIONS = {
  kanto: {
    title: "KANTO • 151 PRIMERA GENERACIÓN",
    collection: "gen1_kanto",
    background: "assets/background.png"
  }
};

const params = new URLSearchParams(window.location.search);
const activeGenKey = GENERATIONS[params.get("gen")] ? params.get("gen") : "kanto";
const activeGen = GENERATIONS[activeGenKey];

// Según el enunciado: al buscar el nombre exacto, "estado" pasa a false descubriendo imagen y nombre.
// Si en tu JSON/Firestore true significa descubierto y false oculto, cambia IS_HIDDEN_WHEN_TRUE a false.
const IS_HIDDEN_WHEN_TRUE = true;

const gridEl = document.getElementById("pokedexGrid");
const counterTextEl = document.getElementById("counterText");
const counterPillEl = document.getElementById("counterPill");
const searchFormEl = document.getElementById("searchForm");
const searchInputEl = document.getElementById("searchInput");
const statusMsgEl = document.getElementById("statusMessage");
const bgImageEl = document.getElementById("bgImage");

const app = initializeApp(firebaseConfig);
const db = getFirestore(app);

let pokemonData = [];
const cardRefs = new Map();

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
      const currentlyHidden = isCardHidden(item.estado);
      const nextRevealed = currentlyHidden;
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
        setStatus(`Error al guardar en Firestore: ${err.message}`, "error");
      }
    });

    renderCardContent(cardEl, item, false);
    cardRefs.set(item.numero, cardEl);
    gridEl.appendChild(cardEl);
  });
}

async function updatePokemonEstadoInFirestore(item) {
  const docId = item._docId || String(item.numero).padStart(3, "0");
  const docRef = doc(db, activeGen.collection, docId);
  await updateDoc(docRef, { estado: item.estado });
}

async function handleSearch(e) {
  e.preventDefault();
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
    setStatus(`Revelado en pantalla, pero falló al guardar en Firestore: ${err.message}`, "error");
  }
}

function subscribeToFirestore() {
  if (bgImageEl && activeGen.background) {
    bgImageEl.src = activeGen.background;
  }

  setStatus(`Conectando con Firestore (${activeGen.collection})...`);
  const q = query(collection(db, activeGen.collection), orderBy("numero", "asc"));

  onSnapshot(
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
