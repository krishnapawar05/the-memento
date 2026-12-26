import js from "@eslint/js";
import globals from "globals";
import reactHooks from "eslint-plugin-react-hooks";
import tseslint from "typescript-eslint";

export default tseslint.config(
  { ignores: ["**/dist/**", "artifacts/**"] },
  js.configs.recommended,
  ...tseslint.configs.recommended,
  { files: ["apps/web/**/*.{ts,tsx}", "scripts/verify-phase*.mjs", "scripts/verify-store-preview.mjs"], languageOptions: { globals: globals.browser } },
  {
    files: ["apps/web/src/**/*.{ts,tsx}"],
    plugins: { "react-hooks": reactHooks },
    rules: reactHooks.configs.recommended.rules,
  },
  {
    files: ["**/*.mjs", "apps/api/**/*.ts"],
    languageOptions: { globals: globals.node },
  },
);
