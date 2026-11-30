import { defineConfig } from "vitest/config";
import path from "node:path";

export default defineConfig({
  resolve: {
    alias: {
      "@": path.resolve(__dirname, "src"),
      // "server-only" lança erro fora do Next; nos testes trocamos por um módulo vazio
      "server-only": path.resolve(__dirname, "tests/unit/stubs/server-only.ts"),
    },
  },
  test: {
    include: ["tests/unit/**/*.test.{ts,tsx}"],
    restoreMocks: true,
    coverage: {
      provider: "v8",
      reporter: ["text", "html", "json-summary"],
      reportsDirectory: "docs/testes/cobertura",
      include: [
        "src/lib/**/*.ts",
        "src/proxy.ts",
        "src/app/admin/actions.ts",
        "src/app/loja/CartProvider.tsx",
        "src/app/loja/SiteHeader.tsx",
        "src/app/loja/produtos/ProdutosGrid.tsx",
      ],
    },
  },
});
