import parser from "@typescript-eslint/parser";
export default [
  {
    files: ["**/*.ts", "**/*.tsx"],
    ignores: [".next/**"],
    languageOptions: { parser },
    rules: {
      "no-debugger": "error",
      "no-unreachable": "error",
      "no-dupe-keys": "error",
      "no-constant-condition": "error",
      "no-empty": "error",
      "prefer-const": "error",
    },
  },
];
