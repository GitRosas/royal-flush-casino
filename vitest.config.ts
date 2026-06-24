import { defineConfig } from "vitest/config";
import { fileURLToPath } from "node:url";

// Raiz do projeto (termina em "/").
const root = fileURLToPath(new URL("./", import.meta.url));

export default defineConfig({
  resolve: {
    // Resolve o alias "@/..." usado em todo o codigo (igual ao tsconfig).
    alias: [{ find: /^@\//, replacement: root }],
  },
  test: {
    environment: "node",
    include: ["lib/**/*.test.ts"],
  },
});
