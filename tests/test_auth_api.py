import unittest

from fastapi.testclient import TestClient

from src.api.main import (
    EMAIL_DEMO_AUTORIZADO,
    SENHA_DEMO_AUTORIZADA,
    SESSOES_ATIVAS,
    TENTATIVAS_FALHAS,
    app,
)


class AuthApiSecurityTests(unittest.TestCase):
    def setUp(self) -> None:
        SESSOES_ATIVAS.clear()
        TENTATIVAS_FALHAS.clear()
        self.client = TestClient(app)

    def test_auth_me_sem_cookie_retorna_401(self) -> None:
        res = self.client.get("/api/v1/auth/me")
        self.assertEqual(res.status_code, 401)

    def test_login_rejeita_senha_fora_da_politica(self) -> None:
        res = self.client.post(
            "/api/v1/auth/login",
            json={"email": EMAIL_DEMO_AUTORIZADO, "senha": "fraca"},
        )
        self.assertEqual(res.status_code, 400)

    def test_login_rejeita_credencial_nao_autorizada(self) -> None:
        res = self.client.post(
            "/api/v1/auth/login",
            json={"email": "outro_gestor@gmail.com", "senha": SENHA_DEMO_AUTORIZADA},
        )
        self.assertEqual(res.status_code, 401)

        res_senha_errada = self.client.post(
            "/api/v1/auth/login",
            json={"email": EMAIL_DEMO_AUTORIZADO, "senha": "2Aunieva"},
        )
        self.assertEqual(res_senha_errada.status_code, 401)

    def test_login_valido_autentica_me_e_logout_invalida(self) -> None:
        res_login = self.client.post(
            "/api/v1/auth/login",
            json={"email": "  GESTOR_EXEMPLO@GMAIL.COM ", "senha": SENHA_DEMO_AUTORIZADA},
        )
        self.assertEqual(res_login.status_code, 200)
        body = res_login.json()
        self.assertEqual(body["email"], EMAIL_DEMO_AUTORIZADO)

        res_me = self.client.get("/api/v1/auth/me")
        self.assertEqual(res_me.status_code, 200)
        self.assertEqual(res_me.json()["email"], EMAIL_DEMO_AUTORIZADO)

        res_logout = self.client.post("/api/v1/auth/logout")
        self.assertEqual(res_logout.status_code, 200)

        res_me_pos_logout = self.client.get("/api/v1/auth/me")
        self.assertEqual(res_me_pos_logout.status_code, 401)

    def test_register_publico_bloqueado(self) -> None:
        res = self.client.post(
            "/api/v1/auth/register",
            json={
                "nome": "Teste",
                "email": "teste@gmail.com",
                "senha": SENHA_DEMO_AUTORIZADA,
                "nomePredio": "Predio Teste",
                "tipoPredio": "condominio",
            },
        )
        self.assertEqual(res.status_code, 403)

    def test_bloqueio_apos_cinco_falhas_consecutivas(self) -> None:
        for _ in range(4):
            res = self.client.post(
                "/api/v1/auth/login",
                json={"email": EMAIL_DEMO_AUTORIZADO, "senha": "2Aunieva"},
            )
            self.assertEqual(res.status_code, 401)

        res_bloqueio = self.client.post(
            "/api/v1/auth/login",
            json={"email": EMAIL_DEMO_AUTORIZADO, "senha": "2Aunieva"},
        )
        self.assertEqual(res_bloqueio.status_code, 429)

        # Mesmo com credencial correta durante o bloqueio, continua 429
        res_durante = self.client.post(
            "/api/v1/auth/login",
            json={"email": EMAIL_DEMO_AUTORIZADO, "senha": SENHA_DEMO_AUTORIZADA},
        )
        self.assertEqual(res_durante.status_code, 429)


if __name__ == "__main__":
    unittest.main()
