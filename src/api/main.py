"""API FastAPI do Crivo — predicao de consumo diario e integracao da aplicacao web."""
import hmac
import math
import os
import secrets
import string
import time
from datetime import date
from pathlib import Path
from typing import Any, Dict, Optional

from fastapi import Cookie, FastAPI, HTTPException, Request, Response
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel, Field

from src.api.schemas.modelos import (
    AlertaItem,
    HistoricoItem,
    LeituraCreate,
    LeituraResponse,
    LoginPayload,
    PredioResponse,
    PredioUpdate,
    RegisterPayload,
    ResultadoResponse,
    UnidadeCreate,
    UnidadeResponse,
    UsuarioResponse,
)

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

app = FastAPI(
    title="CRIVO API",
    description="API de monitoramento preditivo, decomposição tarifária e detecção de anomalias por Machine Learning.",
    version="1.0.0",
)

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
    import joblib

    return joblib.load(ARQUIVO_MODELO)


# ── Saúde e Previsão Supervisionada (Marco 3) ──────────────────────────────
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


# ── Regras de Segurança e Sessão ───────────────────────────────────────────
EMAIL_DEMO_AUTORIZADO = "gestor_exemplo@gmail.com"
SENHA_DEMO_AUTORIZADA = "1Aunieva"
MAX_TENTATIVAS_LOGIN = 5
BLOQUEIO_LOGIN_SEGUNDOS = 30
SESSAO_TTL_SEGUNDOS = 30 * 60
_SIMBOLOS_PERMITIDOS = set("!@#$%^&*()_+-=[]{};':\"\\|,.<>/?~`")

SESSOES_ATIVAS: Dict[str, Dict[str, Any]] = {}
TENTATIVAS_FALHAS: Dict[str, Dict[str, float]] = {}


def _chave_cliente(request: Request) -> str:
    return request.client.host if request.client and request.client.host else "default"


def _senha_atende_politica(senha: str) -> bool:
    if len(senha) < 8 or any(ch.isspace() for ch in senha):
        return False
    tem_maiuscula = any("A" <= ch <= "Z" for ch in senha)
    tem_numero_ou_simbolo = any(
        ch in string.digits or ch in _SIMBOLOS_PERMITIDOS for ch in senha
    )
    return tem_maiuscula and tem_numero_ou_simbolo


def _obter_bloqueio_restante(chave: str, agora: Optional[float] = None) -> int:
    agora_ts = time.time() if agora is None else agora
    reg = TENTATIVAS_FALHAS.get(chave)
    if not reg:
        return 0
    bloqueado_ate = reg.get("bloqueado_ate", 0.0)
    if bloqueado_ate > 0.0 and agora_ts >= bloqueado_ate:
        TENTATIVAS_FALHAS.pop(chave, None)
        return 0
    if bloqueado_ate > agora_ts:
        return max(1, math.ceil(bloqueado_ate - agora_ts))
    return 0


def _registrar_falha_login(chave: str, agora: Optional[float] = None) -> int:
    agora_ts = time.time() if agora is None else agora
    reg = TENTATIVAS_FALHAS.get(chave) or {"tentativas": 0, "bloqueado_ate": 0.0}
    tentativas = int(reg.get("tentativas", 0)) + 1
    bloqueado_ate = (
        agora_ts + BLOQUEIO_LOGIN_SEGUNDOS if tentativas >= MAX_TENTATIVAS_LOGIN else 0.0
    )
    TENTATIVAS_FALHAS[chave] = {
        "tentativas": float(tentativas),
        "bloqueado_ate": bloqueado_ate,
    }
    return _obter_bloqueio_restante(chave, agora_ts)


# ── Estado em Memória ──────────────────────────────────────────────────────
USUARIO_ATUAL = {
    "id": "usr-gestor-demo",
    "nome": "Gestor Exemplo",
    "email": EMAIL_DEMO_AUTORIZADO,
    "cargo": "Síndico / Gestor Predial",
}

PREDIO_ATUAL = {
    "id": "prd-1",
    "nome": "Condomínio Exemplo",
    "tipo": "condominio",
    "cidade": "Anápolis",
    "estado": "GO",
    "quantidadeUnidades": 64,
    "tarifaVigenteAgua": 10.0,
    "criadoEm": "2026-06-01T08:00:00Z",
}

UNIDADES = [
    {"id": "und-101", "nome": "Apto 101", "ocupantesEstimados": 2, "areaM2": 65.0, "consumoUltimoMes": 160.0, "destaque": False},
    {"id": "und-202", "nome": "Apto 202", "ocupantesEstimados": 3, "areaM2": 65.0, "consumoUltimoMes": 171.0, "destaque": False},
    {"id": "und-302", "nome": "Apto 302", "ocupantesEstimados": 3, "areaM2": 68.0, "consumoUltimoMes": 187.0, "destaque": True},
]

ALERTAS = [
    {
        "id": "alt-1",
        "titulo": "Uso alto 3 meses seguidos",
        "descricao": "Água, desde junho. Possível vazamento.",
        "tipo": "alta",
        "criadoEm": "2026-08-25T10:00:00Z",
        "status": "pendente",
        "impactoEstimado": "R$ 14,00 / mês",
    },
    {
        "id": "alt-2",
        "titulo": "Reajuste de tarifa aplicado",
        "descricao": "Já considerado no cálculo deste mês.",
        "tipo": "tarifa",
        "criadoEm": "2026-08-01T00:00:00Z",
        "status": "pendente",
    },
]

HISTORICO = [
    {"mes": "2026-03", "valorPago": 160.0, "esperado": 160.0, "reajusteTarifa": 0.0, "usoAcima": 0.0, "variacaoMesAnteriorPct": 0.0, "alertaAtivo": False},
    {"mes": "2026-04", "valorPago": 162.0, "esperado": 162.0, "reajusteTarifa": 0.0, "usoAcima": 0.0, "variacaoMesAnteriorPct": 1.2, "alertaAtivo": False},
    {"mes": "2026-05", "valorPago": 164.0, "esperado": 163.0, "reajusteTarifa": 0.0, "usoAcima": 1.0, "variacaoMesAnteriorPct": 1.2, "alertaAtivo": False},
    {"mes": "2026-06", "valorPago": 173.0, "esperado": 164.0, "reajusteTarifa": 0.0, "usoAcima": 9.0, "variacaoMesAnteriorPct": 5.5, "alertaAtivo": True},
    {"mes": "2026-07", "valorPago": 178.0, "esperado": 165.0, "reajusteTarifa": 0.0, "usoAcima": 13.0, "variacaoMesAnteriorPct": 2.9, "alertaAtivo": True},
    {"mes": "2026-08", "valorPago": 187.0, "esperado": 165.0, "reajusteTarifa": 8.0, "usoAcima": 14.0, "variacaoMesAnteriorPct": 5.1, "alertaAtivo": True},
]

LEITURAS = []


# ── Rotas de Autenticação ──────────────────────────────────────────────────
@app.get("/api/v1/auth/me", response_model=UsuarioResponse)
def get_me(session_id: Optional[str] = Cookie(default=None)):
    if not session_id or session_id not in SESSOES_ATIVAS:
        raise HTTPException(status_code=401, detail="Não autenticado")
    sessao = SESSOES_ATIVAS[session_id]
    if sessao["expira_em"] <= time.time():
        SESSOES_ATIVAS.pop(session_id, None)
        raise HTTPException(status_code=401, detail="Sessão expirada")
    return sessao["usuario"]


@app.post("/api/v1/auth/login", response_model=UsuarioResponse)
def login(payload: LoginPayload, response: Response, request: Request):
    chave = _chave_cliente(request)
    restante = _obter_bloqueio_restante(chave)
    if restante > 0:
        raise HTTPException(
            status_code=429,
            detail=f"Muitas tentativas inválidas. Aguarde {restante}s para tentar novamente.",
        )

    if not _senha_atende_politica(payload.senha):
        restante_falha = _registrar_falha_login(chave)
        if restante_falha > 0:
            raise HTTPException(
                status_code=429,
                detail=f"Muitas tentativas inválidas. Acesso bloqueado por {restante_falha}s.",
            )
        raise HTTPException(
            status_code=400,
            detail="A senha deve ter no mínimo 8 caracteres, 1 letra maiúscula, 1 número ou símbolo e nenhum espaço.",
        )

    email_norm = payload.email.strip().lower()
    email_ok = hmac.compare_digest(
        email_norm.encode("utf-8"), EMAIL_DEMO_AUTORIZADO.encode("utf-8")
    )
    senha_ok = hmac.compare_digest(
        payload.senha.encode("utf-8"), SENHA_DEMO_AUTORIZADA.encode("utf-8")
    )

    if not (email_ok and senha_ok):
        restante_falha = _registrar_falha_login(chave)
        if restante_falha > 0:
            raise HTTPException(
                status_code=429,
                detail=f"Muitas tentativas inválidas. Acesso bloqueado por {restante_falha}s.",
            )
        raise HTTPException(
            status_code=401,
            detail="Credenciais inválidas. Somente a conta de gestor autorizada possui acesso nesta demonstração.",
        )

    TENTATIVAS_FALHAS.pop(chave, None)
    token = secrets.token_urlsafe(32)
    usuario = dict(USUARIO_ATUAL)
    SESSOES_ATIVAS[token] = {
        "usuario": usuario,
        "expira_em": time.time() + SESSAO_TTL_SEGUNDOS,
    }
    response.set_cookie(
        key="session_id",
        value=token,
        httponly=True,
        samesite="lax",
        max_age=SESSAO_TTL_SEGUNDOS,
    )
    return usuario


@app.post("/api/v1/auth/register", status_code=403, response_model=UsuarioResponse)
def register(payload: RegisterPayload, response: Response):
    raise HTTPException(
        status_code=403,
        detail="Cadastro público desabilitado no ambiente de demonstração. Acesso exclusivo para gestores e síndicos autorizados.",
    )


@app.post("/api/v1/auth/logout")
def logout(response: Response, session_id: Optional[str] = Cookie(default=None)):
    if session_id:
        SESSOES_ATIVAS.pop(session_id, None)
    response.delete_cookie("session_id")
    return {"ok": True}


# ── Rotas de Prédio ────────────────────────────────────────────────────────
@app.get("/api/v1/predio", response_model=PredioResponse)
def get_predio():
    return PREDIO_ATUAL


@app.patch("/api/v1/predio", response_model=PredioResponse)
def update_predio(payload: PredioUpdate):
    dados = payload.model_dump(exclude_unset=True)
    PREDIO_ATUAL.update(dados)
    return PREDIO_ATUAL


# ── Rotas de Resultado e Diagnóstico ──────────────────────────────────────
@app.get("/api/v1/resultado/{mes}", response_model=ResultadoResponse)
def get_resultado_mes(mes: str):
    item = next((h for h in HISTORICO if h["mes"] == mes), HISTORICO[-1])
    diferenca = item["valorPago"] - item["esperado"]
    if diferenca > 0:
        msg = (
            f"Sua conta subiu R$ {diferenca:.0f}. "
            f"R$ {item['reajusteTarifa']:.0f} foi tarifa, "
            f"R$ {item['usoAcima']:.0f} foi uso. "
            "É o 3º mês seguido de alta, vale checar vazamento."
        )
        tom = "alerta"
    else:
        msg = "Consumo dentro do esperado para o perfil do condomínio."
        tom = "ok"

    return {
        "mes": item["mes"],
        "valorPago": item["valorPago"],
        "esperado": item["esperado"],
        "reajusteTarifa": item["reajusteTarifa"],
        "usoAcimaDoEsperado": item["usoAcima"],
        "mesesSeguidosAlta": 3 if tom == "alerta" else 0,
        "mensagem": msg,
        "tomMensagem": tom,
        "unidadesParecidas": [
            {"nome": "Apto 101", "valorPago": 160.0},
            {"nome": "Apto 202", "valorPago": 171.0},
            {"nome": "Apto 302, acima das parecidas", "valorPago": 187.0, "destaque": True, "nota": "Dados de exemplo."},
        ],
        "alertasDesteMes": ALERTAS,
    }


# ── Rotas de Leituras ──────────────────────────────────────────────────────
@app.post("/api/v1/leituras", status_code=201, response_model=LeituraResponse)
def criar_leitura(payload: LeituraCreate):
    novo_id = f"lei-{len(LEITURAS) + 1001}"
    LEITURAS.append({"id": novo_id, **payload.model_dump()})
    if HISTORICO:
        ultimo = HISTORICO[-1]
        ultimo["valorPago"] = payload.valorPago
        excesso = max(0.0, payload.valorPago - ultimo["esperado"] - ultimo["reajusteTarifa"])
        ultimo["usoAcima"] = excesso
    return {"ok": True, "id": novo_id}


# ── Rotas de Unidades ──────────────────────────────────────────────────────
@app.get("/api/v1/unidades", response_model=list[UnidadeResponse])
def listar_unidades():
    return UNIDADES


@app.post("/api/v1/unidades", status_code=201, response_model=UnidadeResponse)
def criar_unidade(payload: UnidadeCreate):
    nova = {
        "id": f"und-{len(UNIDADES) + 101}",
        "nome": payload.nome,
        "ocupantesEstimados": payload.ocupantesEstimados,
        "areaM2": payload.areaM2,
        "consumoUltimoMes": round(payload.ocupantesEstimados * 54.0, 2),
        "destaque": False,
    }
    UNIDADES.append(nova)
    return nova


@app.delete("/api/v1/unidades/{unidade_id}")
def remover_unidade(unidade_id: str):
    global UNIDADES
    UNIDADES = [u for u in UNIDADES if u["id"] != unidade_id]
    return {"ok": True}


# ── Rotas de Alertas e Histórico ───────────────────────────────────────────
@app.get("/api/v1/alertas", response_model=list[AlertaItem])
def listar_alertas():
    return ALERTAS


@app.patch("/api/v1/alertas/{alerta_id}/lido")
def marcar_alerta_lido(alerta_id: str):
    for a in ALERTAS:
        if a["id"] == alerta_id:
            a["status"] = "resolvido"
            return a
    raise HTTPException(status_code=404, detail="Alerta não encontrado")


@app.get("/api/v1/historico", response_model=list[HistoricoItem])
def obter_historico():
    return HISTORICO


# ── Rota de Inferência de Machine Learning com Anomalia (+2σ) ──────────────
@app.get("/api/v1/ml/predicao")
def predizer_consumo_diario(fim_de_semana: int = 0, temperatura_c: float = 26.0, consumo_real_litros: Optional[float] = None):
    """Executa o modelo treinado scikit-learn (modelo_consumo.joblib) para estimar o consumo esperado."""
    import pandas as pd
    from src.services.alertas import calcular_sigma

    pacote = carregar_modelo()
    df_entrada = pd.DataFrame([{"fim_de_semana": fim_de_semana, "temperatura_c": temperatura_c}])
    previsto = float(pacote["modelo"].predict(df_entrada[pacote["features"]])[0])
    sigma = calcular_sigma()
    limite_anomalia = previsto + 2 * sigma

    anomalia = False
    if consumo_real_litros is not None:
        anomalia = consumo_real_litros > limite_anomalia

    return {
        "features": {"fim_de_semana": fim_de_semana, "temperatura_c": temperatura_c},
        "consumo_esperado_litros": round(previsto, 2),
        "limite_superior_2sigma_litros": round(limite_anomalia, 2),
        "sigma_litros": round(sigma, 2),
        "consumo_real_litros": consumo_real_litros,
        "anomalia_detectada": anomalia,
    }
