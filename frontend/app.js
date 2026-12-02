// Cambia esta URL por la URL que te dé Render/Railway cuando despliegues la API:
const DEFAULT_API_URL = "http://127.0.0.1:4000";

let apiUrl = localStorage.getItem("apiUrl") || DEFAULT_API_URL;
let jwtToken = localStorage.getItem("jwtToken") || "";

const apiUrlInput = document.getElementById("apiUrlInput");
const saveApiBtn = document.getElementById("saveApiBtn");
const statusBanner = document.getElementById("statusBanner");

const authBadge = document.getElementById("authBadge");
const loginForm = document.getElementById("loginForm");
const emailInput = document.getElementById("emailInput");
const passwordInput = document.getElementById("passwordInput");
const sessionInfo = document.getElementById("sessionInfo");
const tokenPreview = document.getElementById("tokenPreview");
const logoutBtn = document.getElementById("logoutBtn");

const crudSection = document.getElementById("crudSection");
const formTitle = document.getElementById("formTitle");
const cancelEditBtn = document.getElementById("cancelEditBtn");
const movieForm = document.getElementById("movieForm");
const movieIdInput = document.getElementById("movieIdInput");
const titleInput = document.getElementById("titleInput");
const categoryInput = document.getElementById("categoryInput");
const yearInput = document.getElementById("yearInput");
const ratingInput = document.getElementById("ratingInput");
const overviewInput = document.getElementById("overviewInput");
const submitMovieBtn = document.getElementById("submitMovieBtn");

const refreshBtn = document.getElementById("refreshBtn");
const searchIdInput = document.getElementById("searchIdInput");
const searchByIdBtn = document.getElementById("searchByIdBtn");
const searchCatInput = document.getElementById("searchCatInput");
const searchByCatBtn = document.getElementById("searchByCatBtn");
const moviesTableBody = document.getElementById("moviesTableBody");

apiUrlInput.value = apiUrl;

function showStatus(message, isError = false) {
  statusBanner.textContent = message;
  statusBanner.className = `status-banner ${isError ? "status-error" : "status-success"}`;
}

function updateAuthUI() {
  if (jwtToken) {
    authBadge.textContent = "Autenticado (JWT)";
    authBadge.className = "badge badge-online";
    loginForm.classList.add("hidden");
    sessionInfo.classList.remove("hidden");
    tokenPreview.textContent = jwtToken.slice(0, 38) + "...";
    crudSection.classList.remove("hidden");
  } else {
    authBadge.textContent = "No autenticado";
    authBadge.className = "badge badge-offline";
    loginForm.classList.remove("hidden");
    sessionInfo.classList.add("hidden");
    crudSection.classList.add("hidden");
  }
}

saveApiBtn.addEventListener("click", () => {
  const cleanUrl = apiUrlInput.value.trim().replace(/\/+$/, "");
  if (!cleanUrl) {
    showStatus("Ingresa una URL válida para la API.", true);
    return;
  }
  apiUrl = cleanUrl;
  apiUrlInput.value = apiUrl;
  localStorage.setItem("apiUrl", apiUrl);
  showStatus(`URL de la API actualizada a: ${apiUrl}`);
  if (jwtToken) {
    loadMovies();
  }
});

// 1. Iniciar sesión (POST /login)
loginForm.addEventListener("submit", async (e) => {
  e.preventDefault();
  try {
    const res = await fetch(`${apiUrl}/login`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        email: emailInput.value.trim(),
        password: passwordInput.value,
      }),
    });

    const data = await res.json();
    if (!res.ok) {
      showStatus(data.detail || "Credenciales incorrectas", true);
      return;
    }

    jwtToken = data;
    localStorage.setItem("jwtToken", jwtToken);
    updateAuthUI();
    showStatus("Inicio de sesión exitoso. Token JWT recibido.");
    await loadMovies();
  } catch (err) {
    showStatus(`No se pudo conectar con ${apiUrl}. Revisa que la API esté activa y CORS habilitado.`, true);
  }
});

logoutBtn.addEventListener("click", () => {
  jwtToken = "";
  localStorage.removeItem("jwtToken");
  resetMovieForm();
  updateAuthUI();
  showStatus("Sesión cerrada.");
});

// 2. Listar todas las películas (GET /movies protegido con Bearer JWT)
async function loadMovies() {
  try {
    const res = await fetch(`${apiUrl}/movies`, {
      headers: {
        Authorization: `Bearer ${jwtToken}`,
      },
    });
    const data = await res.json();

    if (!res.ok) {
      showStatus(data.detail || "Error al consultar películas (verifica tu token).", true);
      return;
    }
    renderMovies(data);
  } catch (err) {
    showStatus(`Error de conexión al consultar /movies: ${err.message}`, true);
  }
}

// 3. Buscar por ID (GET /movies/{id})
searchByIdBtn.addEventListener("click", async () => {
  const id = searchIdInput.value.trim();
  if (!id) {
    loadMovies();
    return;
  }
  try {
    const res = await fetch(`${apiUrl}/movies/${id}`);
    const data = await res.json();
    if (!res.ok) {
      renderMovies([]);
      showStatus(data.message || "Película no encontrada.", true);
      return;
    }
    renderMovies([data]);
    showStatus(`Película ID ${id} encontrada.`);
  } catch (err) {
    showStatus(`Error al buscar por ID: ${err.message}`, true);
  }
});

// 4. Filtrar por categoría (GET /movies/?category=...)
searchByCatBtn.addEventListener("click", async () => {
  const category = searchCatInput.value.trim();
  if (!category) {
    loadMovies();
    return;
  }
  try {
    const res = await fetch(`${apiUrl}/movies/?category=${encodeURIComponent(category)}`);
    const data = await res.json();
    if (!res.ok) {
      renderMovies([]);
      showStatus(data.message || "No se encontraron películas en esa categoría.", true);
      return;
    }
    renderMovies(data);
    showStatus(`Mostrando películas de la categoría "${category}".`);
  } catch (err) {
    showStatus(`Error al filtrar por categoría: ${err.message}`, true);
  }
});

refreshBtn.addEventListener("click", () => {
  searchIdInput.value = "";
  searchCatInput.value = "";
  loadMovies();
  showStatus("Catálogo actualizado desde la base de datos.");
});

// 5. Crear (POST /movies) o Actualizar (PUT /movies/{id})
movieForm.addEventListener("submit", async (e) => {
  e.preventDefault();
  const editId = movieIdInput.value;
  const payload = {
    title: titleInput.value.trim(),
    overview: overviewInput.value.trim(),
    year: Number(yearInput.value),
    rating: Number(ratingInput.value),
    category: categoryInput.value.trim(),
  };

  try {
    const url = editId ? `${apiUrl}/movies/${editId}` : `${apiUrl}/movies`;
    const method = editId ? "PUT" : "POST";

    const res = await fetch(url, {
      method,
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });

    const data = await res.json();
    if (!res.ok) {
      showStatus(data.detail || data.message || "Error al guardar la película.", true);
      return;
    }

    showStatus(data.message || (editId ? "Película actualizada." : "Película creada."));
    resetMovieForm();
    await loadMovies();
  } catch (err) {
    showStatus(`Error de conexión: ${err.message}`, true);
  }
});

function startEditMovie(movie) {
  movieIdInput.value = movie.id;
  titleInput.value = movie.title;
  overviewInput.value = movie.overview;
  yearInput.value = movie.year;
  ratingInput.value = movie.rating;
  categoryInput.value = movie.category;

  formTitle.textContent = `Editando película #${movie.id}`;
  submitMovieBtn.textContent = "Guardar cambios (PUT)";
  cancelEditBtn.classList.remove("hidden");
  window.scrollTo({ top: 0, behavior: "smooth" });
}

function resetMovieForm() {
  movieIdInput.value = "";
  movieForm.reset();
  yearInput.value = 2024;
  ratingInput.value = 8.5;
  formTitle.textContent = "2. Agregar nueva película";
  submitMovieBtn.textContent = "Guardar película";
  cancelEditBtn.classList.add("hidden");
}

cancelEditBtn.addEventListener("click", resetMovieForm);

// 6. Eliminar película (DELETE /movies/{id})
async function deleteMovie(id) {
  if (!confirm(`¿Seguro que deseas eliminar la película ID ${id}?`)) return;
  try {
    const res = await fetch(`${apiUrl}/movies/${id}`, { method: "DELETE" });
    const data = await res.json();
    if (!res.ok) {
      showStatus(data.message || "No se pudo eliminar.", true);
      return;
    }
    showStatus(data.message || "Película eliminada correctamente.");
    await loadMovies();
  } catch (err) {
    showStatus(`Error al eliminar: ${err.message}`, true);
  }
}

function renderMovies(movies) {
  if (!movies || movies.length === 0) {
    moviesTableBody.innerHTML = '<tr><td colspan="7" class="empty-row">No hay películas registradas.</td></tr>';
    return;
  }

  moviesTableBody.innerHTML = "";
  movies.forEach((m) => {
    const tr = document.createElement("tr");

    const tdId = document.createElement("td");
    tdId.textContent = m.id;

    const tdTitle = document.createElement("td");
    tdTitle.innerHTML = `<strong></strong>`;
    tdTitle.firstChild.textContent = m.title;

    const tdOverview = document.createElement("td");
    tdOverview.textContent = m.overview;

    const tdYear = document.createElement("td");
    tdYear.textContent = m.year;

    const tdRating = document.createElement("td");
    tdRating.textContent = m.rating;

    const tdCat = document.createElement("td");
    tdCat.textContent = m.category;

    const tdActions = document.createElement("td");
    const actionsDiv = document.createElement("div");
    actionsDiv.className = "row-actions";

    const editBtn = document.createElement("button");
    editBtn.className = "btn btn-warning btn-sm";
    editBtn.textContent = "Editar";
    editBtn.onclick = () => startEditMovie(m);

    const delBtn = document.createElement("button");
    delBtn.className = "btn btn-danger btn-sm";
    delBtn.textContent = "Eliminar";
    delBtn.onclick = () => deleteMovie(m.id);

    actionsDiv.appendChild(editBtn);
    actionsDiv.appendChild(delBtn);
    tdActions.appendChild(actionsDiv);

    tr.append(tdId, tdTitle, tdOverview, tdYear, tdRating, tdCat, tdActions);
    moviesTableBody.appendChild(tr);
  });
}

updateAuthUI();
if (jwtToken) {
  loadMovies();
}
