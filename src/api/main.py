"""API FastAPI para predicao de consumo diario e integracao da aplicacao web."""
import os
from datetime import date
from pathlib import Path

import joblib
from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel, Field

RAIZ = Path(__file__).resolve().parents[2]
ARQUIVO_MODELO = RAIZ / "models_saved" / "modelo_consumo.joblib"


class PedidoPrevisao(BaseModel):
    data: date
    temperatura_c: float = Field(..., ge=-10, le=60)


class RespostaPrevisao(BaseModel):
    data: date
    temperatura_c: float
    fim_de_semana: bool
    consumo_previsto_litros: float


ORIGENS_PADRAO = ["http://localhost:5173", "http://127.0.0.1:5173"]
_cors_env = os.getenv("CORS_ORIGINS", "")
ORIGENS_CORS = [origem.strip() for origem in _cors_env.split(",") if origem.strip()] or ORIGENS_PADRAO

app = FastAPI(title="CRIVO API", version="1.0.0")
app.add_middleware(
    CORSMiddleware,
    allow_origins=ORIGENS_CORS,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


def carregar_modelo():
    if not ARQUIVO_MODELO.exists():
        raise HTTPException(status_code=503, detail="Modelo ainda nao foi treinado")
    return joblib.load(ARQUIVO_MODELO)


@app.get("/api/v1/health")
def health():
    return {"status": "ok", "modelo_disponivel": ARQUIVO_MODELO.exists()}


@app.post("/api/v1/previsao", response_model=RespostaPrevisao)
def prever(pedido: PedidoPrevisao):
    pacote = carregar_modelo()
    fim_de_semana = pedido.data.weekday() >= 5
    entrada = {
        "fim_de_semana": [1 if fim_de_semana else 0],
        "temperatura_c": [pedido.temperatura_c],
    }

    import pandas as pd

    quadro = pd.DataFrame(entrada)
    previsto = float(pacote["modelo"].predict(quadro[pacote["features"]])[0])
    previsto = max(previsto, 0.0)

    return RespostaPrevisao(
        data=pedido.data,
        temperatura_c=pedido.temperatura_c,
        fim_de_semana=fim_de_semana,
        consumo_previsto_litros=round(previsto, 1),
    )

