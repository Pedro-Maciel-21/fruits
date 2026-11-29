"use client";

import { useActionState, useState } from "react";
import { login, type Estado } from "./actions";

export default function AdminLogin() {
  const [showPassword, setShowPassword] = useState(false);
  const [estado, acao, enviando] = useActionState<Estado, FormData>(login, {});

  return (
    <main className="login-body">
      <div className="login-container">
        <div className="login-left">
          <h2>Área Restrita</h2>
          <h1>G E S T Ã O</h1>
        </div>

        <div className="login-right">
          <div className="glass-card">
            <h2 className="card-title">Acesso Lojista</h2>

            <form action={acao}>
              <div className="input-group">
                <input
                  type="email"
                  name="email"
                  placeholder="E-mail"
                  required
                  maxLength={254}
                  autoComplete="username"
                />
              </div>

              <div className="input-group password-group">
                <input
                  type={showPassword ? "text" : "password"}
                  name="senha"
                  placeholder="Senha"
                  required
                  maxLength={200}
                  autoComplete="current-password"
                />
                <i
                  className={`fa-regular ${showPassword ? "fa-eye" : "fa-eye-slash"}`}
                  onClick={() => setShowPassword(!showPassword)}
                  style={{ cursor: "pointer" }}
                ></i>
              </div>

              {estado.erro && (
                <p role="alert" style={{ color: "#ff6b6b", marginBottom: "15px", textAlign: "center" }}>
                  {estado.erro}
                </p>
              )}

              <button type="submit" className="btn-entrar" disabled={enviando}>
                {enviando ? "Entrando..." : "Entrar no Painel"}
              </button>
            </form>
          </div>
        </div>
      </div>
    </main>
  );
}
