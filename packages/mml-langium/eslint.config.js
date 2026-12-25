import parser from "@typescript-eslint/parser";
import plugin from "@typescript-eslint/eslint-plugin";

export default [{
    files: ["src/**/*.ts"],
    languageOptions: {
        parser,
        parserOptions: {ecmaVersion: 6, sourceType: "module"}
    },
    plugins: {"@typescript-eslint": plugin}
}];
