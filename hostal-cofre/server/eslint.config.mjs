import js from '@eslint/js'
import parser from '@typescript-eslint/parser'
import typescript from '@typescript-eslint/eslint-plugin'
import globals from 'globals'

export default [
  { ignores: ['dist/**', 'node_modules/**', 'coverage/**', 'check-users.ts', 'clear-lockout.ts', 'fix-all-migrations.ts', 'fix-migration.cjs', 'test-functional.ts'] },
  { files: ['**/*.ts'], languageOptions: { parser, globals: { ...globals.node, ...globals.browser }, parserOptions: { ecmaVersion: 'latest', sourceType: 'module' } },
    plugins: { '@typescript-eslint': typescript }, rules: {
      ...js.configs.recommended.rules,
      ...typescript.configs['eslint-recommended'].overrides[0].rules,
      ...typescript.configs.recommended.rules,
      '@typescript-eslint/no-unused-vars': ['error', { argsIgnorePattern: '^_' }],
      '@typescript-eslint/no-explicit-any': 'warn',
      'no-console': ['error', { allow: ['warn', 'error'] }],
    } },
  { files: ['src/utils/logger.ts', 'src/utils/seed.ts', 'tests/**'], rules: { 'no-console': 'off' } },
]
