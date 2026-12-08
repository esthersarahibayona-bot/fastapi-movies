import html
from fastapi import FastAPI, Path, Query, Request, HTTPException, Depends
from fastapi.responses import HTMLResponse, JSONResponse
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel, Field
from typing import Optional
from user_jwt import createToken, validateToken
from fastapi.security import HTTPBearer
from bd.database import Session, engine, Base
from models.movie import Movie as ModelMovie
from fastapi.encoders import jsonable_encoder

app = FastAPI(
    title='Aprendiendo FastApi',
    description='Una api en los primeros pasos',
    version='0.0.1'
)

# Configuración de CORS para permitir conexiones desde el frontend
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=False,
    allow_methods=["*"],
    allow_headers=["*"],
)

Base.metadata.create_all(bind=engine)


# Filtro de autenticación BearerJWT
class BearerJWT(HTTPBearer):
    async def __call__(self, request: Request):
        auth = await super().__call__(request)
        try:
            data = validateToken(auth.credentials)
        except Exception:
            raise HTTPException(status_code=403, detail='Token inválido')
        if data.get('email') != 'esther@gmail.com':
            raise HTTPException(status_code=403, detail='Credenciales incorrectas')


class User(BaseModel):
    email: str
    password: str


class Movie(BaseModel):
    id: Optional[int] = None
    title: str = Field(min_length=3)
    overview: str
    year: int
    rating: float
    category: str


# Login / Autenticacion
@app.post('/login', tags=['authentication'])
def login(user: User):
    if user.email == 'esther@gmail.com' and user.password == '123':
        token: str = createToken(user.model_dump())
        print(token)
        return JSONResponse(content=token)
    raise HTTPException(status_code=401, detail='Credenciales incorrectas')


# Pagina principal
@app.get("/", tags=['inicio'])
def read_root():
    return HTMLResponse('<h2>Hola mundo!</h2>')


# Visor visual de la Base de Datos en línea
@app.get("/bd", tags=['Base de Datos'])
def view_database():
    db = Session()
    try:
        rows = db.query(ModelMovie).all()
    finally:
        db.close()

    table_rows = ""
    for m in rows:
        table_rows += (
            f"<tr>"
            f"<td>{html.escape(str(m.id))}</td>"
            f"<td><strong>{html.escape(str(m.title))}</strong></td>"
            f"<td>{html.escape(str(m.overview))}</td>"
            f"<td>{html.escape(str(m.year))}</td>"
            f"<td>{html.escape(str(m.rating))}</td>"
            f"<td>{html.escape(str(m.category))}</td>"
            f"</tr>"
        )

    if not table_rows:
        table_rows = '<tr><td colspan="6" style="text-align:center;color:#94a3b8;padding:20px;">No hay registros en la tabla movies.</td></tr>'

    content = f"""<!DOCTYPE html>
<html lang="es">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>Visor BD — movies.sqlite</title>
  <style>
    body {{ font-family: "Segoe UI", system-ui, sans-serif; background: #0f172a; color: #e2e8f0; margin: 0; padding: 28px; }}
    .wrap {{ max-width: 1000px; margin: 0 auto; }}
    .top {{ display: flex; justify-content: space-between; align-items: center; flex-wrap: wrap; gap: 12px; margin-bottom: 18px; }}
    h1 {{ margin: 0; font-size: 1.4rem; color: #ffffff; }}
    .meta {{ color: #94a3b8; font-size: 0.9rem; margin-top: 4px; }}
    .actions {{ display: flex; gap: 10px; }}
    .btn {{ background: #059669; color: #fff; border: none; padding: 8px 14px; border-radius: 6px; font-weight: 600; cursor: pointer; text-decoration: none; font-size: 0.88rem; }}
    .btn:hover {{ background: #047857; }}
    .btn-sec {{ background: #334155; }}
    .btn-sec:hover {{ background: #475569; }}
    .card {{ background: #1e293b; border: 1px solid #334155; border-radius: 10px; overflow-x: auto; }}
    table {{ width: 100%; border-collapse: collapse; font-size: 0.92rem; }}
    th, td {{ text-align: left; padding: 11px 14px; border-bottom: 1px solid #334155; }}
    th {{ background: #0f172a; color: #6ee7b7; font-weight: 700; }}
    tr:hover td {{ background: #263449; }}
  </style>
</head>
<body>
  <div class="wrap">
    <div class="top">
      <div>
        <h1>movies.sqlite — Tabla: movies</h1>
        <div class="meta">Registros actuales: <strong>{len(rows)}</strong></div>
      </div>
      <div class="actions">
        <button class="btn" onclick="location.reload()">Actualizar</button>
        <a class="btn btn-sec" href="/docs">Ir a /docs</a>
      </div>
    </div>
    <div class="card">
      <table>
        <thead>
          <tr>
            <th>id</th>
            <th>title</th>
            <th>overview</th>
            <th>year</th>
            <th>rating</th>
            <th>category</th>
          </tr>
        </thead>
        <tbody>
          {table_rows}
        </tbody>
      </table>
    </div>
  </div>
</body>
</html>"""
    return HTMLResponse(content=content)


# Mostrar todas las peliculas desde la Base de Datos
@app.get('/movies', tags=['Movies'], dependencies=[Depends(BearerJWT())])
def get_movies():
    db = Session()
    try:
        data = db.query(ModelMovie).all()
        return JSONResponse(content=jsonable_encoder(data))
    finally:
        db.close()


# Buscar pelicula por ID desde la Base de Datos
@app.get('/movies/{id}', tags=['Movies'], status_code=200)
def get_movie(id: int = Path(ge=1)):
    db = Session()
    try:
        data = db.query(ModelMovie).filter(ModelMovie.id == id).first()
        if not data:
            return JSONResponse(status_code=404, content={'message': 'Recurso no encontrado'})
        return JSONResponse(status_code=200, content=jsonable_encoder(data))
    finally:
        db.close()


# Buscar peliculas por categoria desde la Base de Datos
@app.get('/movies/', tags=['Movies'], status_code=200)
def get_movies_by_category(
    category: str = Query(min_length=3, max_length=30)
):
    db = Session()
    try:
        data = db.query(ModelMovie).filter(ModelMovie.category == category).all()
        if not data:
            return JSONResponse(status_code=404, content={'message': 'Recurso no encontrado'})
        return JSONResponse(status_code=200, content=jsonable_encoder(data))
    finally:
        db.close()


# Crear una nueva pelicula en la Base de Datos
@app.post('/movies', tags=['Movies'], status_code=201)
def create_movie(movie: Movie):
    db = Session()
    try:
        movie_data = movie.model_dump()
        if not movie_data.get('id'):
            movie_data.pop('id', None)
        newMovie = ModelMovie(**movie_data)
        db.add(newMovie)
        db.commit()
        db.refresh(newMovie)
        return JSONResponse(
            status_code=201,
            content={'message': 'Se ha cargado una nueva pelicula', 'movie': [jsonable_encoder(newMovie)]}
        )
    finally:
        db.close()


# Actualizar pelicula en la Base de Datos
@app.put('/movies/{id}', tags=['Movies'], status_code=200)
def update_movie(id: int, movie: Movie):
    db = Session()
    try:
        data = db.query(ModelMovie).filter(ModelMovie.id == id).first()
        if not data:
            return JSONResponse(status_code=404, content={'message': 'Recurso no encontrado'})

        data.title = movie.title
        data.overview = movie.overview
        data.year = movie.year
        data.rating = movie.rating
        data.category = movie.category
        db.commit()
        return JSONResponse(status_code=200, content={"message": "Película actualizada correctamente"})
    finally:
        db.close()


# Eliminar pelicula de la Base de Datos
@app.delete('/movies/{id}', tags=['Movies'], status_code=200)
def delete_movie(id: int):
    db = Session()
    try:
        data = db.query(ModelMovie).filter(ModelMovie.id == id).first()
        if not data:
            return JSONResponse(status_code=404, content={'message': 'Recurso no encontrado'})

        db.delete(data)
        db.commit()
        return JSONResponse(status_code=200, content={"message": "Película eliminada correctamente"})
    finally:
        db.close()
