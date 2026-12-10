import { defineConfig } from "oxlint";
import antiSlop from "ultracite/oxlint/anti-slop";
import core from "ultracite/oxlint/core";
import landmines from "ultracite/oxlint/landmines";
import react from "ultracite/oxlint/react";
import tanstack from "ultracite/oxlint/tanstack";

export default defineConfig({
  env: core.env,
  extends: [core, react, tanstack, antiSlop, landmines],
  jsPlugins: landmines.jsPlugins,
  ignorePatterns: [
    ...core.ignorePatterns,
    "src/routeTree.gen.ts",
    "dist/**",
    ".output/**",
    ".wrangler/**",
  ],
  options: { typeAware: true },
  overrides: [
    {
      files: ["**/*.{js,mjs,cjs}"],
      rules: {
        "typescript/no-unsafe-argument": "off",
        "typescript/no-unsafe-assignment": "off",
        "typescript/no-unsafe-call": "off",
        "typescript/no-unsafe-member-access": "off",
        "typescript/no-unsafe-return": "off",
        "typescript/strict-boolean-expressions": "off",
      },
    },
    {
      files: ["**/*.tsx"],
      rules: {
        "typescript/consistent-return": "off",
        "unicorn/filename-case": "off",
      },
    },
  ],
  rules: {
    "func-style": "off",
    "react/function-component-definition": "off",
    "react/jsx-no-useless-fragment": ["error", { allowExpressions: true }],
    "typescript/strict-boolean-expressions": [
      "error",
      { allowNullableBoolean: true, allowNullableString: true },
    ],
  },
});
