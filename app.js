const JSON_PATH = "list_Kanto.json";
const STORAGE_KEY = "kanto_151_state_v1";

// Según el enunciado: al buscar el nombre exacto, "estado" pasa a false descubriendo imagen y nombre.
// Si en tu JSON true significa descubierto y false oculto, cambia IS_HIDDEN_WHEN_TRUE a false.
const IS_HIDDEN_WHEN_TRUE = true;

const gridEl = document.getElementById("pokedexGrid");
const counterTextEl = document.getElementById("counterText");
const counterPillEl = document.getElementById("counterPill");
const searchFormEl = document.getElementById("searchForm");
const searchInputEl = document.getElementById("searchInput");
const statusMsgEl = document.getElementById("statusMessage");
const btnImportJsonEl = document.getElementById("btnImportJson");
const btnExportJsonEl = document.getElementById("btnExportJson");
const jsonFileInputEl = document.getElementById("jsonFileInput");
const bgImageEl = document.getElementById("bgImage");

let pokemonData = [];
const cardRefs = new Map();

function isCardHidden(estado) {
  return IS_HIDDEN_WHEN_TRUE ? Boolean(estado) : !Boolean(estado);
}

function setRevealedState(item, revealed) {
  item.estado = IS_HIDDEN_WHEN_TRUE ? !revealed : revealed;
}

function createDefaultList() {
  return Array.from({ length: 151 }, (_, i) => {
    const num = i + 1;
    return {
      numero: num,
      nombre: `Pokemon_${num}`,
      imagen: `https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon/${num}.png`,
      estado: IS_HIDDEN_WHEN_TRUE
    };
  });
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

function persistState() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(pokemonData));
  } catch (err) {
    console.warn("No se pudo guardar en localStorage:", err);
  }
}

function downloadJsonFile() {
  const blob = new Blob([JSON.stringify(pokemonData, null, 2)], {
    type: "application/json;charset=utf-8"
  });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = "list_Kanto.json";
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
  setStatus("Archivo list_Kanto.json descargado con el estado actual.", "success");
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

    // Clic derecho para ocultar o mostrar el recuadro
    cardEl.addEventListener("contextmenu", (e) => {
      e.preventDefault();
      const currentlyHidden = isCardHidden(item.estado);
      setRevealedState(item, currentlyHidden);
      renderCardContent(cardEl, item, currentlyHidden);
      updateCounter(true);
      persistState();
      setStatus(
        currentlyHidden
          ? `#${String(item.numero).padStart(3, "0")} ${item.nombre} revelado.`
          : `#${String(item.numero).padStart(3, "0")} ${item.nombre} ocultado.`,
        "success"
      );
    });

    renderCardContent(cardEl, item, false);
    cardRefs.set(item.numero, cardEl);
    gridEl.appendChild(cardEl);
  });
}

function handleSearch(e) {
  e.preventDefault();
  const query = searchInputEl.value.trim().toLowerCase();
  if (!query) {
    setStatus("Escribe el nombre exacto de un Pokémon para buscar.", "error");
    return;
  }

  const match = pokemonData.find(
    (p) => String(p.nombre || "").trim().toLowerCase() === query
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
  persistState();
  searchInputEl.value = "";
  setStatus(`¡Descubierto #${String(match.numero).padStart(3, "0")} ${match.nombre}!`, "success");
}

async function loadInitialData() {
  try {
    const response = await fetch(`${JSON_PATH}?t=${Date.now()}`, { cache: "no-store" });
    if (!response.ok) {
      throw new Error(`HTTP ${response.status}`);
    }
    const parsed = await response.json();
    if (!Array.isArray(parsed) || parsed.length === 0) {
      throw new Error("El JSON no contiene un arreglo válido.");
    }

    // Si hay cambios guardados en localStorage para el mismo conjunto, los respetamos
    const savedRaw = localStorage.getItem(STORAGE_KEY);
    if (savedRaw) {
      try {
        const savedList = JSON.parse(savedRaw);
        if (Array.isArray(savedList) && savedList.length === parsed.length) {
          const savedByNum = new Map(savedList.map((s) => [s.numero, s]));
          pokemonData = parsed.map((item) => {
            const saved = savedByNum.get(item.numero);
            return saved ? { ...item, estado: saved.estado } : item;
          });
          setStatus(`Cargado ${JSON_PATH} (${pokemonData.length} recuadros).`, "success");
          return;
        }
      } catch (_) {
        // Ignorar localStorage corrupto
      }
    }

    pokemonData = parsed;
    persistState();
    setStatus(`Cargado ${JSON_PATH} (${pokemonData.length} recuadros).`, "success");
  } catch (err) {
    console.warn("No se pudo leer list_Kanto.json por fetch:", err);
    pokemonData = createDefaultList();
    setStatus(
      "No se encontró list_Kanto.json (o se abrió con file://). Usando plantilla de 151; puedes cargar tu JSON.",
      "error"
    );
  }
}

bgImageEl.addEventListener("error", () => {
  bgImageEl.style.display = "none";
});

searchFormEl.addEventListener("submit", handleSearch);

btnImportJsonEl.addEventListener("click", () => jsonFileInputEl.click());
btnExportJsonEl.addEventListener("click", downloadJsonFile);

jsonFileInputEl.addEventListener("change", async (e) => {
  const file = e.target.files?.[0];
  if (!file) return;
  try {
    const text = await file.text();
    const parsed = JSON.parse(text);
    if (!Array.isArray(parsed)) throw new Error("Formato inválido");
    pokemonData = parsed;
    persistState();
    buildGrid();
    updateCounter(true);
    setStatus(`Importado ${file.name} (${pokemonData.length} elementos).`, "success");
  } catch (err) {
    setStatus(`Error al leer el archivo JSON: ${err.message}`, "error");
  } finally {
    jsonFileInputEl.value = "";
  }
});

(async function init() {
  await loadInitialData();
  buildGrid();
  updateCounter(false);
})();